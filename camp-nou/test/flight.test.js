import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {flight,arrive,ease,sitDown} from '../src/flight.js'
import {place,layout,find,portal,eyeHeight,numberHeight} from '../src/layout.js'
import {newSection,frameSection,zoomSection} from '../src/section-camera.js'
const V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0)
const look=(p,q)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p,q,up))
function overview(yaw,pitch,d,fov){
 const aim=V(0,28,0)
 const p=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(d).add(aim)
 return {p,q:look(p,aim),fov,dx:13,dy:-26}
}
function seated(k){
 const p=V(k.x,k.y+eyeHeight,k.z)
 const d=V(-k.x,0,-k.z).normalize()
 d.y=-Math.tan(Math.atan2(p.y-1,Math.hypot(k.x,k.z))*.585)
 return {p,q:look(p,p.clone().add(d)),fov:76,dx:0,dy:-4}
}
function front(k,d){
 const target=V(k.x,k.y+.52,k.z),out=V(k.nx,0,k.nz)
 const p=target.clone().addScaledVector(out,-d*Math.cos(.353)).addScaledVector(up,d*Math.sin(.353))
 return {p,q:look(p,target),fov:43,dx:0,dy:-21,target,out}
}
function screenPoint(camera,anchor,h=720){
 const v=anchor.clone().sub(camera.p).applyQuaternion(camera.q.clone().invert())
 const scale=h*.5/(-v.z*Math.tan(camera.fov*Math.PI/360))
 return new T.Vector2(v.x*scale+camera.dx,-v.y*scale+camera.dy)
}
test('El easing tiene una aceleración, una frenada y velocidad nula en los extremos',()=>{
 const steps=100,vel=Array.from({length:steps},(_,i)=>ease((i+1)/steps)-ease(i/steps))
 assert.ok(vel[0]<.00025&&vel[99]<.00025)
 for(let i=1;i<steps;i++){
  assert.ok(vel[i]>0)
  assert.ok(i<50?vel[i]>vel[i-1]:vel[i]<=vel[i-1]+1e-12)
 }
})
for(const [name,yaw,pitch,d,fov] of [['3D',Math.PI-.235,.68,465,40],['3D girado',-.82,.49,465,30],['2D',0,Math.PI*.5-.0001,1150,13]]){
 test('La trayectoria desde '+name+' es continua hasta los extremos de todos los sectores',()=>{
  const a=overview(yaw,pitch,d,fov)
  for(const {l,s,cols} of layout.flat())for(const [r,c] of [[1,2],[layout[l][s].rows,cols-2]]){
   const b=seated(place(l,s,r,c)),move=arrive(a,b)
   let last=a
   const horizontal=a.p.clone().sub(b.p)
   for(let i=0;i<=160;i++){
    const v=move(i/160)
    assert.ok([...v.p,...v.q,v.fov,v.dx,v.dy].every(Number.isFinite))
    assert.ok(last.q.angleTo(v.q)<.048,'El giro cambia demasiado deprisa')
    assert.ok(v.p.distanceTo(b.p)<=last.p.distanceTo(b.p)+1e-7,'La cámara retrocede')
    assert.ok(v.p.y<=last.p.y+1e-7,'La cámara vuelve a subir')
    const rel=v.p.clone().sub(b.p)
    assert.ok(Math.abs(horizontal.x*rel.z-horizontal.z*rel.x)<1e-6,'Desplazamiento lateral')
    assert.ok(rel.x*horizontal.x+rel.z*horizontal.z>=-1e-6,'La cámara sobrepasa el asiento')
    last=v
   }
   assert.equal(move(0),a)
   assert.equal(move(1),b)
   assert.ok(move(.999).p.distanceTo(b.p)<.001)
   assert.ok(move(.001).p.distanceTo(a.p)<.045)
  }
 })
}
test('Al acercarse a una fila, su punto de referencia avanza en línea recta en la pantalla',()=>{
 const a=overview(Math.PI-.235,.68,465,35)
 for(const {l,s,cols} of layout.flat()){
  const b=front(place(l,s,1,Math.floor(cols/2)),2.8)
  const move=flight(a,b)
  const start=screenPoint(a,b.target),end=screenPoint(b,b.target)
  let last=a
  for(let i=0;i<=100;i++){
   const k=i/100,v=move(k)
   const correct=start.clone().lerp(end,ease(k))
   assert.ok(screenPoint(v,b.target).distanceTo(correct)<1e-5)
   assert.ok(v.p.distanceTo(b.target)<=last.p.distanceTo(b.target)+1e-6)
   last=v
  }
 }
})
test('El recorrido entra por el óculo sin tocar las pantallas',()=>{
 const a=overview(.21,.94,342,58)
 for(const dist of [1.9,3.8,7.1,10.2]){
  const b=front(place(1,find('335').s,4,10),dist)
  const move=flight(a,b)
  for(let i=0;i<=300;i++){
   const {p}=move(i/300)
   if(p.y<54||p.y>72)continue
   const extra=(72-p.y)*.37
   assert.ok(Math.hypot(p.x/(46+extra),p.z/(40+extra))<.96)
  }
 }
})

const screens=[
 [1280,720,{top:100,bottom:646}],
 [390,844,{top:130,bottom:717}],
 [844,390,{top:72,bottom:331}]
]
function label(p){
 return V(p.x+p.nx*.176,p.y+numberHeight,p.z+p.nz*.176)
}
for(const [w,h,box] of screens){
 test('Cámara frontal y todas las butacas encuadradas en todos los sectores a '+w+' × '+h,()=>{
  for(const {l,s,cols,code} of layout.flat()){
   const rows=layout[l][s].rows
   const camera=frameSection(l,s,w,h,box,newSection())
   const first=place(l,s,1,(cols+1)*.5),last=place(l,s,rows,(cols+1)*.5)
   const start=screenPoint(camera,V(first.x,first.y,first.z),h)
   const end=screenPoint(camera,V(last.x,last.y,last.z),h)
   assert.ok(start.y>end.y,'La primera fila debe quedar abajo')
   assert.ok(Math.abs(start.x-end.x)<1e-6,'Eje inclinado en el sector '+code)
   assert.ok(Math.abs(start.x)<.09*w,'Sector descentrado '+code)
   assert.ok(camera.p.distanceTo(first)<camera.p.distanceTo(last))
   assert.ok(Math.abs(V(1,0,0).applyQuaternion(camera.q).y)<1e-6)
   for(let r=1;r<=rows;r++){
    for(let c=1;c<=cols;c++){
     if(portal(l,s,r,c))continue
     const v=screenPoint(camera,label(place(l,s,r,c)),h)
     assert.ok(Math.abs(v.x)<w*.5&&v.y+h*.5>box.top&&v.y+h*.5<box.bottom,'No cabe '+[code,r,c])
    }
   }
  }
 })
 test('Enfoque frontal de cualquier fila completa a '+w+' × '+h,()=>{
  for(const {l,s,cols,code} of layout.flat()){
   for(let row=1;row<=layout[l][s].rows;row++){
    const camera=frameSection(l,s,w,h,box,{...newSection(),row})
    const a=screenPoint(camera,label(place(l,s,row,1)),h)
    const b=screenPoint(camera,label(place(l,s,row,cols)),h)
    assert.ok(a.x>b.x&&a.x<w*.5&&b.x>-w*.5)
    assert.ok(Math.abs(b.y-a.y)<.06*h)
    assert.ok(a.x-b.x>.8*w*(cols-1)/(cols+1.6),'Fila demasiado pequeña en '+[code,row])
    assert.ok(Math.abs(a.x+b.x)<.07*w,'Fila descentrada en '+[code,row])
   }
  }
 })
}
test('El zoom conserva la butaca bajo el cursor sin cambiar el punto de vista',()=>{
 for(const [w,h,box] of screens)for(const {l,s,cols} of layout.flat()){
  const look=newSection()
  const a=frameSection(l,s,w,h,box,look)
  const target=label(place(l,s,1,Math.floor(cols*.76)))
  const pt=screenPoint(a,target,h)
  zoomSection(look,a,2.1,pt.x,pt.y-a.center)
  const b=frameSection(l,s,w,h,box,look)
  assert.ok(screenPoint(b,target,h).distanceTo(pt)<1e-6)
  assert.deepEqual(a.p,b.p)
  assert.deepEqual(a.q,b.q)
 }
})
test('El vuelo por todos los sectores parte del encuadre actual y se detiene en la butaca pulsada',()=>{
 for(const [w,h,box] of screens.slice(0,2))for(const {l,s,cols} of layout.flat()){
  const rows=layout[l][s].rows
  for(const [r,c,look] of [[1,1,newSection()],[rows,cols,{...newSection(),row:rows}],[rows,1,{...newSection(),yaw:.17,tilt:.09}]]){
   const seat=place(l,s,r,c),eye=seated(seat)
   if(look.yaw){
    const orig=frameSection(l,s,w,h,box,look)
    const pt=screenPoint(orig,label(seat),h)
    zoomSection(look,orig,2.6,pt.x,pt.y-orig.center)
   }
   const a=frameSection(l,s,w,h,box,look)
   const move=sitDown(a,eye,h)
   assert.equal(move(0),a)
   assert.equal(move(1),eye)
   for(const [t,base] of [[.00001,a],[.99999,eye]]){
    const sample=move(t)
    assert.ok(sample.p.distanceTo(base.p)<1e-5&&sample.q.angleTo(base.q)<1e-5)
    assert.ok(Math.hypot(sample.fov-base.fov,sample.dx-base.dx,sample.dy-base.dy)<1e-4)
   }
   const path=a.p.clone().sub(eye.p)
   let last=a
   for(let i=1;i<=110;i++){
    const v=move(i/110)
    assert.ok([...v.p,...v.q,v.fov,v.dx,v.dy].every(Number.isFinite))
    assert.ok(v.p.distanceTo(eye.p)<=last.p.distanceTo(eye.p)+1e-7)
    assert.ok(v.p.clone().sub(eye.p).cross(path).length()<1e-6,'La cámara se desvía del trayecto recto')
    assert.ok(last.q.angleTo(v.q)<.09,'Salto al girar hacia el césped')
    last=v
   }
  }
 }
})
test('Al pulsar cada sector la cámara termina de frente aunque se haya girado la maqueta',()=>{
 const views=[overview(Math.PI-.235,.68,465,40),overview(-.82,.49,465,30),overview(0,Math.PI*.5-.0001,1150,13)]
 const [w,h,box]=screens[0]
 for(const {l,s} of layout.flat()){
  const b=frameSection(l,s,w,h,box,newSection())
  const end=screenPoint(b,b.target)
  for(const a of views){
   const move=flight(a,b)
   assert.equal(move(0),a)
   assert.equal(move(1),b)
   const start=screenPoint(a,b.target)
   let last=a
   for(let i=1;i<=110;i++){
    const t=i/110,v=move(t)
    const expected=start.clone().lerp(end,ease(t))
    assert.ok(screenPoint(v,b.target).distanceTo(expected)<1e-5)
    assert.ok(v.p.distanceTo(b.target)<=last.p.distanceTo(b.target)+1e-6)
    assert.ok(last.q.angleTo(v.q)<.09)
    last=v
   }
  }
 }
})
