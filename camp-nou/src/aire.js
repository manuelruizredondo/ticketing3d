import * as T from 'three'
import {artwork} from './materials.js'
// El aire del recinto visto desde la butaca: jirones de humo que derivan sobre
// el terreno y motas de polvo que flotan cerca y brillan con los focos.
// zona: caja con el humo. humo y polvo: color de noche (y de día, si se da).
const spread=(n,f)=>{
 let seed=7741
 const rnd=()=>{
  let t=seed=seed+0x6D2B79F5|0
  t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61)
  return ((t^t>>>14)>>>0)/4294967296
 }
 return Array.from({length:n},(_,i)=>f(rnd,i))
}
// Mancha irregular: muchos copos blandos que se deshacen hacia el borde.
const puff=()=>artwork(256,256,c=>{
 spread(150,r=>{
  const a=r()*Math.PI*2,d=Math.sqrt(r())*84,s=18+r()*46,x=128+Math.cos(a)*d,y=128+Math.sin(a)*d*.8
  const k=.055*Math.max(0,1-(d+s*.3)/128),g=c.createRadialGradient(x,y,0,x,y,s)
  for(const [t,v] of [[0,1],[.35,.62],[.7,.18],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+(k*v).toFixed(4)+')')
  c.fillStyle=g;c.fillRect(x-s,y-s,2*s,2*s)
 })
})
// Se suma sin convertir el color: con decenas de capas casi transparentes, la
// conversión las multiplicaría por doce cuando no hay pase de resplandor.
const common={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
export function air(scene,{time,solar},{zone,puffs,size,smoke,dust,motes=1400,reach=26}){
 const uniforms={uTime:time,uSolar:solar,uAmount:{value:0},uZone:{value:new T.Vector3(...zone)}}
 const night=c=>({value:new T.Color(...c[0])}),day=c=>({value:new T.Color(...c[1])})
 // Humo
 const quad=new T.InstancedBufferGeometry()
 quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));quad.setIndex([0,1,2,0,2,3])
 quad.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(spread(puffs*4,r=>r())),4))
 quad.instanceCount=puffs
 const map=puff();map.colorSpace=T.NoColorSpace
 const clouds=new T.Mesh(quad,new T.ShaderMaterial({...common,uniforms:{...uniforms,map:{value:map},uSize:{value:size},uNight:night(smoke),uDay:day(smoke)},
  vertexShader:`attribute vec4 seed;uniform float uTime,uSize;uniform vec3 uZone;varying vec2 vUv;varying float vFade,vHigh;
  void main(){
   // Cada jirón cruza la caja muy despacio y vuelve a entrar por el otro lado.
   float x=fract(seed.x+uTime*(.0018+.0022*seed.w));
   vec3 at=vec3((x*2.-1.)*uZone.x,uZone.y*(.12+.88*seed.y)+1.4*sin(uTime*.07+seed.z*40.),(seed.z*2.-1.)*uZone.z+3.*sin(uTime*.05+seed.x*30.));
   float s=uSize*(.6+.8*seed.w),a=seed.y*6.283+uTime*.012*(seed.w-.5);
   vec4 p=viewMatrix*vec4(at,1.);
   float away=-p.z;
   p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*vec2(s,s*.62);
   vUv=position.xy*.5+.5;vHigh=at.y/uZone.y;
   vFade=smoothstep(0.,.18,x)*smoothstep(1.,.82,x)*smoothstep(s*.25,s*1.3,away);
   gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:`uniform sampler2D map;uniform vec3 uNight,uDay;uniform vec4 uSolar;uniform float uAmount;varying vec2 vUv;varying float vFade,vHigh;
  void main(){
   float a=texture2D(map,vUv).a;
   gl_FragColor=vec4(mix(uNight*(.7+.6*vHigh),uDay,uSolar.z)*a*vFade*uAmount,1.);
  }`}))
 // Motas: una caja que acompaña a la cámara y se repite, así nunca se acaban.
 const points=new T.BufferGeometry()
 points.setAttribute('position',new T.Float32BufferAttribute(spread(motes*3,r=>r()),3))
 points.setAttribute('seed',new T.Float32BufferAttribute(spread(motes,r=>r()),1))
 const specks=new T.Points(points,new T.ShaderMaterial({...common,uniforms:{...uniforms,uReach:{value:reach},uPixel:{value:1},uNight:night(dust),uDay:day(dust)},
  vertexShader:`attribute float seed;uniform float uTime,uReach,uPixel;varying float vLight;
  void main(){
   vec3 drift=vec3(.16+.1*seed,.05*sin(seed*50.),.07*cos(seed*31.))*uTime+.22*vec3(sin(uTime*.31+seed*60.),sin(uTime*.23+seed*90.),cos(uTime*.27+seed*70.));
   vec3 at=mod(position*uReach+drift-cameraPosition,uReach)-uReach*.5;
   vec4 p=viewMatrix*vec4(at+cameraPosition,1.);
   float d=length(at);
   vLight=smoothstep(uReach*.5,uReach*.28,d)*smoothstep(.5,1.6,d)*(.35+.65*pow(max(.5+.5*sin(uTime*(.5+seed)+seed*120.),0.),3.));
   gl_Position=projectionMatrix*p;
   gl_PointSize=clamp(uPixel*(.006+.010*seed*seed)/max(.3,-p.z),1.6,uPixel*.007);
  }`,
  fragmentShader:`uniform vec3 uNight,uDay;uniform vec4 uSolar;uniform float uAmount;varying float vLight;
  void main(){
   float r=length(gl_PointCoord-.5)*2.;
   gl_FragColor=vec4(mix(uNight,uDay,uSolar.z)*vLight*uAmount*exp(-r*r*3.2),1.);
  }`}))
 for(const o of [clouds,specks]){o.frustumCulled=false;o.renderOrder=6;o.visible=false;scene.add(o)}
 // f: de 0 (maqueta) a 1 (sentado). pixels: píxeles que ocupa un metro a un metro.
 // tone: color del humo, si no es el de siempre.
 const own=clouds.material.uniforms.uNight.value.clone()
 return (f,pixels,tone)=>{
  if(tone)clouds.material.uniforms.uNight.value.setRGB(...tone);else clouds.material.uniforms.uNight.value.copy(own)
  uniforms.uAmount.value=f;clouds.visible=specks.visible=f>.002
  specks.material.uniforms.uPixel.value=pixels
 }
}
