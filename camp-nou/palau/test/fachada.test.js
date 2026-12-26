import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
globalThis.document={createElement:()=>({getContext:()=>({})})}
const f=await import('../src/fachada.js')
const {outline}=await import('../src/exterior.js')
const make=fn=>{const g=new T.Group();fn(g);return g.children}
const meshes=[f.building,f.plaza,f.city].flatMap(make)
test('la geometría del exterior no tiene huecos ni valores no válidos',()=>{
 for(const m of meshes)for(const x of m.geometry.attributes.position.array)assert.ok(Number.isFinite(x),m.material.userData.kind)
})
// Si falla: palau/blender/exterior.sh
test('la luz horneada del exterior corresponde a esta geometría',()=>{
 const n=meshes.reduce((t,m)=>t+m.geometry.attributes.position.count,0),{vertices}=JSON.parse(fs.readFileSync(new URL('../blender/exterior.json',import.meta.url)))
 assert.equal(n,vertices)
})
test('las gradas caben dentro de la fachada',()=>{
 const L=f.ring.length,p=Array.from({length:400},(_,i)=>f.ring.at(i*L/400))
 for(const [x,z,y] of outline())for(const [a,b,nx,nz] of p)assert.ok((x-a)*nx+(z-b)*nz<-1,[x,z].join())
 for(const [x,z,y] of outline())assert.ok(f.crown(x,z)>y,'la cubierta tapa la grada')
})
test('nadie pisa la calzada ni atraviesa el edificio, y los árboles no están en la calle',()=>{
 const inside=(x,z,m)=>{for(let i=0;i<200;i++){const [a,b,nx,nz]=f.ring.at(i*f.ring.length/200);if((x-a)*nx+(z-b)*nz>m)return false}return true}
 for(const [x,y,z] of f.people()){assert.ok(!inside(x,z,0));assert.equal(y,f.deck)}
 for(const [x,,z] of f.trees()){assert.ok(!inside(x,z,3));assert.ok(!f.roads.some(([a,b,w,d])=>x>a&&x<a+w&&z>b&&z<b+d))}
})
