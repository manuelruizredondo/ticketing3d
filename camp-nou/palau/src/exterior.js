import * as T from 'three'
import {S,N,levels,cuts,point} from './layout.js'
import {rim} from './barriers.js'
import {ends} from './shell.js'
import {batch} from './materials.js'
export {outdoors} from './fuera.js'
// La vista exterior está en fuera.js. Aquí, el corte del muro de la maqueta.
export const dusk={value:0}
export const exterior=()=>({material:{color:new T.Color()}})
export const plaza=()=>{}
// Contorno de la grada visto desde arriba, con la altura del remate.
export function outline(){
 const out=[],push=(u,d,y)=>{const [x,z]=point(u,d);out.push([x,z,y])}
 const d2=levels[2].base+levels[2].rows*levels[2].depth+.25,d4=levels[4].base+levels[4].rows*levels[4].depth+.3
 for(const u of cuts(S('Sborde'),S('Nborde')+N,d2))push(u,d2,rim.anf)
 const slope=d=>Math.min(rim.alta,levels[4].h+(d-levels[4].base)/levels[4].depth*levels[4].rise+.9)
 out.push([25.2,-45.5,15.6])
 for(let d=30.8;d<d4;d+=2.2)push(ends(d)[0],d,slope(d))
 const [a,b]=ends(d4)
 for(const u of cuts(a,b,d4))push(u,d4,rim.alta)
 for(let d=30.8+2.2*Math.floor((d4-30.8)/2.2);d>30.7;d-=2.2)push(ends(d)[1],d,slope(d))
 out.push([25.2,45.5,15.6])
 return out.filter(([x,z],i)=>!i||Math.hypot(x-out[i-1][0],z-out[i-1][1])>.05)
}
export function cutaway(scene){
 const group=new T.Group();scene.add(group)
 const edge=batch(group),ring=outline(),n=ring.length
 // Desplaza cada vértice medio metro hacia fuera para dar grosor al muro.
 const wide=ring.map(([x,z,y],i)=>{
  const a=ring[(i+n-1)%n],b=ring[(i+1)%n],unit=(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return [(q[1]-p[1])/l,(p[0]-q[0])/l]}
  // Bisectriz de los dos tramos, para que las esquinas cerradas no se crucen.
  const [ax,az]=unit(a,[x,z]),[bx,bz]=unit([x,z],b),k=.45/Math.max(.3,1+ax*bx+az*bz)
  return [x+(ax+bx)*k,z+(az+bz)*k,y]
 })
 for(let i=0;i<n;i++){
  const a=ring[i],b=ring[(i+1)%n],A=wide[i],B=wide[(i+1)%n]
  if(Math.hypot(a[0]-b[0],a[1]-b[1])<.01)continue
  const v=([x,z],y)=>[x,y,z]
  edge.quad(v(a,a[2]),v(b,b[2]),v(B,b[2]),v(A,a[2]),'#93a6cf')
  edge.quad(v(A,a[2]),v(B,b[2]),v(B,8),v(A,8),['#3a4a74','#3a4a74','#1a2442','#1a2442'])
  edge.quad(v(A,8),v(B,8),v(B,-1.2),v(A,-1.2),['#1a2442','#1a2442','#0a1020','#0a1020'])
 }
 edge.finish()
 return group
}
