// Vuelca la geometría del Palau para hornear la luz en Blender.
//   node --import ./registro.mjs blender/2_exportar.mjs <trabajo>
import fs from 'node:fs'
const fake=()=>new Proxy(function(){},{get:(_,k)=>k==='width'||k==='height'?1:k==='data'?new Uint8ClampedArray(4):k===Symbol.toPrimitive?()=>0:fake(),apply:()=>fake(),set:()=>true})
globalThis.document={createElement:()=>({getContext:()=>fake(),set width(v){},get width(){return 1},height:1})}
const {Group,Color}=await import('three')
const {structure}=await import('../src/shell.js')
const {canopy}=await import('../src/canopy.js')
const {painter}=await import('../src/colores.js')
const {layout,probe,place,portal,axes}=await import('../src/layout.js')
const {probes}=await import('../../src/noche.js')
const out=process.argv[2],bowl=new Group(),roof=new Group()
structure(bowl,null);canopy(roof,null,null)
const parts=[],chunks=[];let off=0
const write=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);const o=off;off+=b.length;return o}
const plain={suelo:[.62,.60,.57],parquet:[.50,.30,.13]}
for(const [name,root] of [['grada',bowl],['cubierta',roof]])root.traverse(o=>{
 if(!o.isMesh)return
 o.updateMatrixWorld()
 const kind=o.material.userData.kind||(o.material.userData.skip?'pantalla':o.material.map?'lona':'')
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld),p=g.attributes.position,c=g.attributes.color,uv=g.attributes.uv
 let rgb=c&&!plain[kind]?Float32Array.from(c.array):Float32Array.from({length:p.count*3},(_,i)=>plain[kind][i%3])
 // Las lonas alternan granate y azul; aquí basta con su color medio.
 if(kind==='lona')for(let i=0;i<p.count;i++)rgb.set(uv.getX(i)<.4999||uv.getX(i)<.5001&&uv.getX(i-i%4)<.4999?[.32,.02,.05]:[.025,.03,.18],i*3)
 parts.push({root:name,kind,opacity:o.material.transparent?o.material.opacity:1,...o.userData.basket&&{en:['suelo']},...o.userData.folding&&{en:['suelo','suelo-libre']},n:p.count,t:g.index.count,p:write(new Float32Array(p.array)),c:write(rgb),i:write(new Uint32Array(g.index.array))})
})
// Cada butaca con pocas caras: su color tiñe la luz rebotada y da sombra al suelo.
const pos=[],col=[],sets={todas:[],banda:[],fondo:[]},paint=painter()
let seed=423
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
for(const list of layout)for(const b of list)for(let r=1;r<=b.rows;r++)for(let c=1;c<=b.cols;c++){
 if(portal(b.l,b.s,r,c))continue
 const ix=sets[b.l===5?'banda':b.l?'todas':b.zone===0||b.zone===2?'banda':'fondo']
 const p=place(b.l,b.s,r,c),k=paint(p,b,b.first+r,rnd),w=p.spacing*.44
 const at=(x,y,z)=>[p.x+p.tx*x+p.nx*z,p.y+y,p.z+p.tz*x+p.nz*z]
 for(const q of [[[-w,.42,.12],[w,.42,.12],[w,.80,.02],[-w,.80,.02]],[[-w,.40,.17],[w,.40,.17],[w,.84,.26],[-w,.84,.26]],[[-.03,0,.2],[.03,0,.2],[.03,.4,.2],[-.03,.4,.2]]]){
  const n=pos.length/3
  for(const v of q){pos.push(...at(...v));col.push(k.r,k.g,k.b)}
  ix.push(n,n+1,n+2,n,n+2,n+3)
 }
}
// `en`: en qué montajes está cada pieza cuando se hornea el suelo (src/escenas.js).
const at={p:write(new Float32Array(pos)),c:write(new Float32Array(col))}
for(const [name,en] of [['todas'],['banda',['suelo','suelo-libre']],['fondo',['suelo']]])parts.push({root:'butacas',kind:'',opacity:1,...en&&{en},n:pos.length/3,t:sets[name].length,...at,i:write(new Uint32Array(sets[name]))})
// El hormigón con la grada retráctil recogida.
bowl.traverse(o=>{
 const cut=o.userData.folding
 if(!cut)return
 const g=o.geometry,ix=Uint32Array.from(g.index.array).filter((_,i)=>!cut.some(([a,b])=>i>=a&&i<b))
 parts.push({root:'butacas',kind:'concrete',opacity:1,en:['suelo-hielo'],n:g.attributes.position.count,t:ix.length,p:write(new Float32Array(g.attributes.position.array)),c:write(new Float32Array(g.attributes.color.array)),i:write(ix)})
})
// Puntos donde se mide la luz que recibe una butaca: por arriba, por delante y por detrás.
const pp=[],pi=[]
for(const {l,r,u} of probes()){
 const {u:v,d,y}=probe(l,r,u),a=axes(v+1e-6,d),e=.04
 for(const [h,k,A,B] of [[.88,.02,[a.tx,0,a.tz],[a.nx,0,a.nz]],[.72,-.08,[-a.tx,0,-a.tz],[0,1,0]],[.68,.34,[a.tx,0,a.tz],[0,1,0]]]){
  const n=pp.length/3,c=[a.x+a.nx*k,y+h,a.z+a.nz*k]
  for(const [i,j] of [[-1,-1],[1,-1],[0,1]])pp.push(...c.map((v,q)=>v+A[q]*i*e+B[q]*j*e))
  pi.push(n,n+1,n+2)
 }
}
parts.push({root:'sondas',kind:'',opacity:1,n:pp.length/3,t:pi.length,p:write(new Float32Array(pp)),c:write(new Float32Array(pp.length).fill(.5)),i:write(new Uint32Array(pi))})
fs.writeFileSync(out+'/palau.bin',Buffer.concat(chunks));fs.writeFileSync(out+'/palau.json',JSON.stringify(parts))
console.table(parts.map(({root,kind,n,t})=>({root,kind,n,tri:t/3})))
