// Vuelca el edificio, la plaza y la ciudad para hornear su luz en Blender.
//   node --import ./registro.mjs blender/5_exterior.mjs <trabajo>
import fs from 'node:fs'
globalThis.document={createElement:()=>({getContext:()=>({})})}
const T=await import('three')
const f=await import('../src/fachada.js')
const out=process.argv[2],parts=[],chunks=[];let off=0
const write=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);const o=off;off+=b.length;return o}
const put=(root,kind,p,c,i)=>parts.push({root,kind,n:p.length/3,t:i.length,p:write(new Float32Array(p)),c:write(new Float32Array(c)),i:write(new Uint32Array(i))})
for(const [root,make] of [['edificio',f.building],['plaza',f.plaza],['ciudad',f.city]]){
 const g=new T.Group();make(g)
 g.traverse(o=>{if(o.isMesh)put(root,o.material.userData.kind,o.geometry.attributes.position.array,o.geometry.attributes.color.array,o.geometry.index.array)})
}
// Árboles, gente y coches: dan sombra y tiñen la luz, pero no se hornean.
const pos=[],col=[],ix=[],add=(g,c)=>{const n=pos.length/3,p=g.attributes.position;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));col.push(...c)};for(let i=0;i<p.count;i++)ix.push(n+i)}
const m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),tone=[[.10,.17,.05],[.45,.22,.03],[.38,.05,.04]]
for(const [x,y,z,w,h,a,t] of f.foliage())add(new T.IcosahedronGeometry(1,1).applyMatrix4(m.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(a,a*1.7,0)),new T.Vector3(w,h,w))),tone[t])
for(const [x,y,z,h] of f.trees())add(new T.CylinderGeometry(.13,.2,h*.6,5,1,true).toNonIndexed().translate(x,y+h*.3,z),[.12,.09,.06])
for(const [x,y,z,a,k] of f.people())add(new T.BoxGeometry(.42,1.7*k,.26).toNonIndexed().rotateY(a).translate(x,y+.85*k,z),[.2,.2,.24])
for(const [x,z,a] of f.cars())add(new T.BoxGeometry(4.4,1.3,1.8).toNonIndexed().rotateY(a).translate(x,f.street+.8,z),[.4,.4,.42])
put('sueltos','mate',pos,col,ix)
const ring=(r,o,n)=>Array.from({length:n},(_,i)=>r.at(i*r.length/n,o))
fs.writeFileSync(out+'/exterior.bin',Buffer.concat(chunks))
fs.writeFileSync(out+'/exterior.json',JSON.stringify({parts,near:f.near,far:f.far,street:f.street,deck:f.deck,lamps:f.lamps(),wall:ring(f.ring,-1.9,64),skin:ring(f.ring,15,40),annex:f.annex}))
console.table(parts.map(({root,kind,n,t})=>({root,kind,n,tri:t/3})))
