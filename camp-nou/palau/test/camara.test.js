import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {levels,layout,place,portal,eyeHeight,numberHeight} from '../src/layout.js'
import {newSection,frameSection} from '../../src/section-camera.js'
import {barriers} from '../src/barriers.js'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const seats=function*(step=1){for(const b of layout.flat())for(let r=1;r<=b.rows;r++)for(let c=1;c<=b.cols;c+=step)if(!portal(b.l,b.s,r,c))yield {b,r,c,p:place(b.l,b.s,r,c)}}
const screen=(camera,a,h)=>{
 const v=a.clone().sub(camera.p).applyQuaternion(camera.q.clone().invert()),k=h*.5/(-v.z*Math.tan(camera.fov*Math.PI/360))
 return [v.x*k+camera.dx,-v.y*k+camera.dy+h/2]
}
for(const [w,h,box] of [[1280,720,{top:100,bottom:646}],[390,844,{top:130,bottom:717}],[844,390,{top:72,bottom:331}]])
 test('todas las butacas de cada sector caben en pantalla a '+w+' × '+h,()=>{
  const bad=new Set(),cams=new Map()
  for(const {b,r,c,p} of seats()){
   if(!cams.has(b.code))cams.set(b.code,frameSection(b.l,b.s,w,h,box,newSection()))
   const [x,y]=screen(cams.get(b.code),V(p.x+p.nx*.176,p.y+numberHeight,p.z+p.nz*.176),h)
   if(!(Math.abs(x)<w/2&&y>box.top&&y<box.bottom))bad.add(b.code)
  }
  assert.deepEqual([...bad],[])
 })
test('las barandillas no atraviesan butacas',()=>{
 const all=[...seats()].map(s=>s.p),bad=[]
 for(const {id} of levels)for(const {a,b,width} of barriers(id)){
  const mx=(a[0]+b[0])/2,mz=(a[2]+b[2])/2,L=Math.hypot(b[0]-a[0],b[2]-a[2])/2+.7
  for(const p of all){
   if(Math.abs(p.x-mx)>L||Math.abs(p.z-mz)>L)continue
   const local=([x,y,z])=>[(x-p.x)*p.tx+(z-p.z)*p.tz,y-p.y-.444,(x-p.x)*p.nx+(z-p.z)*p.nz-.01],s=local(a),e=local(b),half=[.44*p.spacing,.42,.25]
   let t0=0,t1=1,hit=true
   for(let i=0;i<3&&hit;i++){
    const d=e[i]-s[i],k=half[i]+width/2
    if(Math.abs(d)<1e-8){if(Math.abs(s[i])>k)hit=false;continue}
    const u=(-k-s[i])/d,v=(k-s[i])/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));if(t0>t1)hit=false
   }
   if(hit)bad.push([id,p.l,p.s,p.r,p.c].join('/'))
  }
 }
 assert.deepEqual(bad.slice(0,10),[],bad.length+' cruces')
})
