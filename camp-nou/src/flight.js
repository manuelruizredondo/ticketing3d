import * as T from 'three'
import {clamp,eyeHeight,numberHeight} from './layout.js'
const mix=T.MathUtils.lerp
export const smooth=(x,a,b)=>{
 const t=clamp((x-a)/(b-a),0,1)
 return t*t*(3-2*t)
}
// Una única aceleración y frenada. La escala se interpola en logaritmos:
// una reducción del 10 % tiene el mismo peso al principio y junto al asiento.
export const ease=t=>.5-.5*Math.cos(Math.PI*clamp(t,0,1))
const logMix=(a,b,t)=>a*Math.exp(Math.log(b/a)*t)
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a))
const half=fov=>Math.tan(fov*Math.PI/360)
function frame(pose,anchor){
 const d=anchor.clone().sub(pose.p).applyQuaternion(pose.q.clone().invert())
 const depth=-d.z,zoom=half(pose.fov)
 const back=new T.Vector3(0,0,1).applyQuaternion(pose.q)
 const roll=Math.atan2(new T.Vector3(1,0,0).applyQuaternion(pose.q).y,new T.Vector3(0,1,0).applyQuaternion(pose.q).y)
 return {x:d.x/(depth*zoom),y:d.y/(depth*zoom),depth,zoom,roll,
  yaw:Math.atan2(back.x,back.z),pitch:Math.asin(clamp(back.y,-1,1))}
}
// Se interpola la posición proyectada de la butaca, sin órbita alrededor
// del estadio. Invertir la proyección da la posición de cámara en 3D.
// El punto seleccionado avanza en línea recta en la pantalla incluso
// cuando para mirar el respaldo es necesario cambiar de orientación.
export function flight(map,close){
 const target=close.target
 const a=frame(map,target),b=frame(close,target)
 const turn=shortest(b.yaw-a.yaw)
 return progress=>{
  const k=ease(progress)
  if(k===0)return map
  if(k===1)return close
  const depth=logMix(a.depth,b.depth,k)
  const zoom=logMix(a.zoom,b.zoom,k)
  // Alinear la vista con la fila mientras aún hay espacio sobre la grada.
  const yaw=a.yaw+turn*k*(2-k)
  const pitch=mix(a.pitch,b.pitch,k)
  const q=new T.Quaternion().setFromEuler(new T.Euler(-pitch,yaw,a.roll*(1-k),'YXZ'))
  const offset=new T.Vector3(mix(a.x,b.x,k)*zoom,mix(a.y,b.y,k)*zoom,-1)
  const p=target.clone().addScaledVector(offset.applyQuaternion(q),-depth)
  return {p,q,fov:360/Math.PI*Math.atan(zoom),dx:mix(map.dx,close.dx,k),dy:mix(map.dy,close.dy,k)}
 }
}

// El destino es el punto de vista del espectador. La posición horizontal
// recorre el segmento A-B sin órbitas. Al acercarse, el descenso se hace
// más vertical para salvar las filas. El giro nunca da la vuelta larga.
export function arrive(map,eye){
 const delta=map.p.clone().sub(eye.p)
 const reach=Math.hypot(delta.x,delta.z)
 const a=frame(map,eye.p)
 const endAxis=new T.Vector3(0,0,1).applyQuaternion(eye.q)
 const turn=shortest(Math.atan2(endAxis.x,endAxis.z)-a.yaw)
 const pitch=Math.asin(clamp(endAxis.y,-1,1))
 const initial=Math.atan2(delta.y,reach)
 const distance=delta.length(),cushion=2.2
 const rotation=.5-.5*Math.cos(turn)
 // Si la grada queda enfrente hay que orientar la mirada hacia el campo
 // durante el descenso. En el lado cercano basta un cambio de ángulo menor.
 const vertical=.68+2.35*rotation
 return progress=>{
  const k=ease(progress)
  if(k===0)return map
  if(k===1)return eye
  const factor=(logMix(distance+cushion,cushion,k)-cushion)/distance
  const lateral=(1-k)**vertical
  const p=new T.Vector3(eye.p.x+factor*lateral*delta.x,eye.p.y+factor*delta.y,eye.p.z+factor*lateral*delta.z)
  const yaw=a.yaw+turn*k
  const down=Math.atan2(delta.y,reach*lateral)
  const tilt=mix(down+(a.pitch-initial)*(1-k)**2,pitch,k**(2.15+1.35*rotation))
  const q=new T.Quaternion().setFromEuler(new T.Euler(-tilt,yaw,a.roll*(1-k),'YXZ'))
  return {p,q,fov:mix(map.fov,eye.fov,k),dx:mix(map.dx,eye.dx,k),dy:mix(map.dy,eye.dy,k)}
 }
}


// Descenso desde la cámara real del sector. La línea de vuelo une la
// posición actual y los ojos del espectador. Su velocidad depende de la
// distancia aparente y llega a cero en ambos extremos. Al ampliar desde
// una esquina también se conserva el desplazamiento del frustum.
export function sitDown(from,eye,h){
 const offset=from.p.clone().sub(eye.p),distance=offset.length()
 const number=eye.p.clone()
 number.y+=numberHeight-eyeHeight
 const initial=frame(from,number)
 const ax=initial.x*h*.5+from.dx,ay=-initial.y*h*.5+from.dy
 const aimYaw=initial.yaw+shortest(Math.atan2(offset.x,offset.z)-initial.yaw)
 const aimPitch=Math.atan2(from.p.y-number.y,Math.hypot(offset.x,offset.z))
 const back=new T.Vector3(0,0,1).applyQuaternion(eye.q)
 const endYaw=aimYaw+shortest(Math.atan2(back.x,back.z)-aimYaw)
 const endPitch=Math.asin(clamp(back.y,-1,1))
 const rot=(yaw,pitch)=>new T.Quaternion().setFromEuler(new T.Euler(-pitch,yaw,0,'YXZ'))
 const endZoom=half(eye.fov)
 const cushion=clamp(.65*distance*initial.zoom/endZoom,.1,3.8)
 return t=>{
  if(t<=0)return from
  if(t>=1)return eye
  const k=ease(t),focus=1-(1-k)**3,turn=smooth(t,.36,1)
  const fraction=(logMix(distance+cushion,cushion,k)-cushion)/distance
  const p=eye.p.clone().addScaledVector(offset,fraction)
  const fov=360/Math.PI*Math.atan(logMix(initial.zoom,endZoom,k))
  const yaw=mix(initial.yaw,aimYaw,focus),pitch=mix(initial.pitch,aimPitch,focus)
  // El clic converge al centro de la imagen antes de que la mirada
  // se abra al campo. La cámara no gira alrededor de la butaca.
  const projected=frame({p:from.p,q:rot(yaw,pitch),fov},number)
  const dx=mix(ax,eye.dx,focus)-projected.x*h*.5
  const dy=mix(ay,eye.dy,focus)+projected.y*h*.5
  const q=rot(mix(yaw,endYaw,turn),mix(pitch,endPitch,turn))
  return {p,q,fov,dx,dy}
 }
}
