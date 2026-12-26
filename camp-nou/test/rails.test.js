import {levels,layout,place,portal,soffit} from '../src/layout.js'
import {barriers} from '../src/barriers.js'
import assert from 'node:assert/strict'
import test from 'node:test'
const key=(x,y,z)=>Math.floor(x/2)+','+Math.floor(y/2)+','+Math.floor(z/2)
const hash=new Map()
for(const {l,s,cols} of layout.flat()){
 for(let r=1;r<=layout[l][s].rows;r++)for(let c=1;c<=cols;c++){
  if(portal(l,s,r,c))continue
  const p=place(l,s,r,c)
  // Caja local conservadora que engloba asiento, respaldo y herrajes.
  const k=key(p.x,p.y+.44,p.z)
  if(!hash.has(k))hash.set(k,[])
  hash.get(k).push(p)
 }
}
function overlap({a,b,width},p){
 const local=([x,y,z])=>[(x-p.x)*p.tx+(z-p.z)*p.tz,y-p.y-.444,(x-p.x)*p.nx+(z-p.z)*p.nz-.01]
 const begin=local(a),end=local(b),half=[.47*p.spacing,.445,.296]
 let start=0,stop=1
 for(let i=0;i<3;i++){
  const d=end[i]-begin[i],r=half[i]+.87*width+.02
  if(Math.abs(d)<1e-8){if(Math.abs(begin[i])>r)return false;continue}
  const x=(-r-begin[i])/d,y=(r-begin[i])/d
  start=Math.max(start,Math.min(x,y));stop=Math.min(stop,Math.max(x,y))
  if(start>stop)return false
 }
 return true
}
for(const {id,name} of levels)test('Separación física de todas las barandillas en '+name,()=>{
 const rails=barriers(id),issues=[]
 for(const rail of rails){
  const center=rail.a.map((x,i)=>(x+rail.b[i])/2)
  for(const a of [-2,0,2])for(const b of [-2,0,2])for(const c of [-2,0,2]){
   const found=hash.get(key(center[0]+a,center[1]+b,center[2]+c))||[]
   for(const p of found)if(overlap(rail,p))issues.push([rail.type,p.l,p.s,p.r,p.c])
  }
 }
 assert.equal(issues.length,0,JSON.stringify(issues.slice(0,8)))
})

test('La cámara queda bajo los voladizos incluso en la última fila',()=>{
 for(const [lower,upper] of [[0,1],[1,3],[3,4],[4,2]]){
  const {edge,lip,end}=soffit(upper)
  for(const block of layout[lower].filter(p=>p.first+p.rows===levels[lower].rows)){
   const last=block.rowsData.at(-1)
   assert.ok(last.d+.31<end)
   if(last.d+.31>edge)assert.ok(last.y+1.24+.32<lip)
  }
 }
})
