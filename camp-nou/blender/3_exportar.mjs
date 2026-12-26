// Vuelca la geometría del estadio para hornear la noche en Blender.
//   node blender/3_exportar.mjs <trabajo>
import fs from 'node:fs'
// Los rótulos y el césped se dibujan en un canvas que aquí no hace falta.
const fake=()=>new Proxy(function(){},{get:(_,k)=>k==='width'||k==='height'?1:k==='data'?new Uint8ClampedArray(4):k===Symbol.toPrimitive?()=>0:fake(),apply:()=>fake(),set:()=>true})
globalThis.document={createElement:()=>({getContext:()=>fake(),set width(v){},get width(){return 1},height:1})}
const {Group}=await import('three')
const {structure}=await import('../src/shell.js')
const {canopy}=await import('../src/canopy.js')
const {levels,layout,place,portal,N,axes}=await import('../src/layout.js')
const {probes}=await import('../src/noche.js')
const out=process.argv[2],bowl=new Group(),roof=new Group()
structure(bowl,null);canopy(roof,null,null)
const parts=[],chunks=[];let off=0
const write=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);const o=off;off+=b.length;return o}
for(const [name,root] of [['grada',bowl],['cubierta',roof]])root.traverse(o=>{
 if(!o.isMesh)return
 o.updateMatrixWorld()
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld),p=g.attributes.position,c=g.attributes.color
 const field=!c
 const rgb=c?c.array:new Float32Array(p.count*3).map((_,i)=>[.055,.16,.035][i%3])
 parts.push({root:name,kind:field?'field':o.material.userData.kind||'',opacity:o.material.transparent?o.material.opacity:1,n:p.count,t:g.index.count,p:write(p.array),c:write(new Float32Array(rgb)),i:write(new Uint32Array(g.index.array))})
})
// Los respaldos de cada fila, como una tira: dan color y sombra a la luz rebotada.
const pos=[],col=[],ix=[]
for(const {s,l,cols} of layout.flat())for(let r=1;r<=levels[l].rows;r++){
 for(let c=1;c<=cols;c+=3){
  const e=Math.min(cols,c+2)
  if(portal(l,s,r,c)||portal(l,s,r,e))continue
  const a=place(l,s,r,c),b=place(l,s,r,e),n=pos.length/3,h=.26
  const rgb=l>=2&&l!==3?[.035,.05,.30]:[.42,.012,.02]
  for(const [q,k,y,d] of [[a,1,.40,.03],[b,-1,.40,.03],[b,-1,.86,.21],[a,1,.86,.21]]){pos.push(q.x+q.tx*h*-k*-1+q.nx*d,q.y+y,q.z+q.tz*h*-k*-1+q.nz*d);col.push(...rgb)}
  ix.push(n,n+1,n+2,n,n+2,n+3)
 }
}
parts.push({root:'butacas',kind:'',opacity:1,n:pos.length/3,t:ix.length,p:write(new Float32Array(pos)),c:write(new Float32Array(col)),i:write(new Uint32Array(ix))})
// Puntos donde se mide la luz que recibe una butaca: por arriba, por delante y por detrás.
const pp=[],pi=[]
for(const {l,r,u} of probes()){
 const {d,y}=layout[l][0].rowsData[r-1],a=axes(u,d),e=.04
 for(const [h,k,A,B] of [[.62,-.02,[a.tx,0,a.tz],[a.nx,0,a.nz]],[.70,-.03,[-a.tx,0,-a.tz],[0,1,0]],[.66,.29,[a.tx,0,a.tz],[0,1,0]]]){
  const n=pp.length/3,c=[a.x+a.nx*k,y+h,a.z+a.nz*k]
  for(const [i,j] of [[-1,-1],[1,-1],[0,1]])pp.push(...c.map((v,q)=>v+A[q]*i*e+B[q]*j*e))
  pi.push(n,n+1,n+2)
 }
}
parts.push({root:'sondas',kind:'',opacity:1,n:pp.length/3,t:pi.length,p:write(new Float32Array(pp)),c:write(new Float32Array(pp.length).fill(.5)),i:write(new Uint32Array(pi))})
fs.writeFileSync(out+'/estadio.bin',Buffer.concat(chunks));fs.writeFileSync(out+'/estadio.json',JSON.stringify(parts))
console.table(parts.map(({root,kind,n,t})=>({root,kind,n,tri:t/3})))
