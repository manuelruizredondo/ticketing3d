import test from 'node:test'
import assert from 'node:assert/strict'
// Dos caras en el mismo plano parpadean al mover la cámara: no puede haber ninguna.
const fake=()=>new Proxy(function(){},{get:(_,k)=>k==='width'||k==='height'?1:k==='data'?new Uint8ClampedArray(4):k===Symbol.toPrimitive?()=>0:fake(),apply:()=>fake(),set:()=>true})
test('la grada no tiene caras superpuestas',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>fake(),set width(v){},get width(){return 1},height:1})}
 const {Group}=await import('three'),{structure}=await import('../src/shell.js'),root=new Group(),faces=[]
 structure(root,null)
 root.traverse(o=>{
  if(o.material?.userData.kind!=='concrete')return
  const p=o.geometry.attributes.position,ix=o.geometry.index.array
  for(let i=0;i<ix.length;i+=3){
   const v=[0,1,2].map(j=>[p.getX(ix[i+j]),p.getY(ix[i+j]),p.getZ(ix[i+j])]),a=v[1].map((x,j)=>x-v[0][j]),b=v[2].map((x,j)=>x-v[0][j])
   const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],L=Math.hypot(...n)
   if(L>.02)faces.push({v,n:n.map(x=>x/L)})
  }
 })
 const cells=new Map(),size=1.5
 faces.forEach(({v},i)=>{
  const lo=[0,1,2].map(j=>Math.floor(Math.min(...v.map(p=>p[j]))/size)),hi=[0,1,2].map(j=>Math.floor(Math.max(...v.map(p=>p[j]))/size))
  for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){const k=(x+99)*1e6+(y+99)*1e3+z+99;(cells.get(k)??cells.set(k,[]).get(k)).push(i)}
 })
 // Recorta un triángulo con otro para medir lo que comparten.
 const clip=(P,T)=>{
  for(let i=0;i<3&&P.length;i++){
   const a=T[i],b=T[(i+1)%3],s=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),o=[]
   P.forEach((p,k)=>{const q=P[(k+1)%P.length],u=s(p),w=s(q);if(u>=0)o.push(p);if(u*w<0){const t=u/(u-w);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}})
   P=o
  }
  return P
 }
 const area=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-p[1]*q[0]},0)/2
 const seen=new Set(),bad=[]
 for(const list of cells.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
  const A=faces[list[i]],B=faces[list[j]]
  if(Math.abs(A.n[0]*B.n[0]+A.n[1]*B.n[1]+A.n[2]*B.n[2])<.9995)continue
  const id=Math.min(list[i],list[j])*1e6+Math.max(list[i],list[j]);if(seen.has(id))continue;seen.add(id)
  if(Math.max(...B.v.map(p=>Math.abs((p[0]-A.v[0][0])*A.n[0]+(p[1]-A.v[0][1])*A.n[1]+(p[2]-A.v[0][2])*A.n[2])))>.012)continue
  const m=A.n.map(Math.abs),ax=m[0]>=m[1]&&m[0]>=m[2]?[1,2]:m[1]>=m[2]?[0,2]:[0,1],flat=t=>{const P=t.v.map(p=>[p[ax[0]],p[ax[1]]]);return area(P)<0?P.reverse():P}
  if(area(clip(flat(A),flat(B)))>.02)bad.push(A.v[0].map(x=>+x.toFixed(2)).join(' '))
 }
 assert.equal(bad.length,0,bad.length+': '+bad.slice(0,8).join(' | '))
})
