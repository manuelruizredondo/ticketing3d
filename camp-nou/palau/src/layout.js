// Palau Blaugrana. Cada posición se expresa en metros. El eje X va de canasta a
// canasta, Z de banda a banda e Y=0 es el parqué.
//
// Las medidas salen de las imágenes del proyecto: con la pista de 28×15 m como
// patrón se calibraron dos vistas aéreas opuestas y se midieron en ellas los
// bordes, las alturas, los pasillos y el número de filas y butacas.
//
// La planta es un polígono de 16 caras. No es simétrica: en bandas y Gol Nord hay
// un anfiteatro volado, y en Gol Sud una grada alta en abanico, mucho más honda.
export const eyeHeight=1.24,numberHeight=.66
export const N=48, TAU=2*Math.PI, step=TAU/N
export const wrap=(v,m=N)=>(v%m+m)%m
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
// Precio por zona: Lateral, Gol Sud, Tribuna, Gol Nord y córner. Simulados.
export const levels=[
 {id:0,name:'Pista',short:'Pista',base:-9.525,h:0,rise:0,depth:.85,rows:11,price:[180,130,210,130,130]},
 {id:1,name:'Grada inferior',short:'Inferior',base:.3,h:.95,rise:.343,depth:.823,rows:23,price:[72,48,85,48,55]},
 {id:2,name:'Anfiteatro',short:'Anfiteatro',base:15.75,h:11.45,rise:.58,depth:.853,rows:14,price:[38,26,42,26,30]},
 {id:3,name:'Palcos',short:'Palcos',base:19.5,h:10.9,rise:.3,depth:.85,rows:2,price:[160,160,185,160,160]},
 {id:4,name:'Grada alta',short:'Alta',base:22.9,h:10.6,rise:.443,depth:.811,rows:23,price:[24,22,24,22,24]},
 {id:5,name:'Fondo de pista',short:'Fondo',base:-2.57,h:.6,rise:.26,depth:.748,rows:12,price:[95,95,95,95,95]}
]
export const areas=['Lateral','Gol Sud','Tribuna','Gol Nord','Córner']
// Bordes del polígono en d=0, semilargos de banda y fondo, pasillos y muro que
// corta el abanico a los lados.
export const inner={x:26,z:14.7,side:21.35,end:10.05}
export const plan={aisle:5.85,wide:17.9,back:7,edge:25.2,wall:45.5,fan:3.1}
const turn=TAU/16
const facet=(inner.x-inner.side)/(Math.cos(turn)+Math.cos(2*turn)+Math.cos(3*turn))
// --- Líneas radiales ------------------------------------------------------
// Cada línea sale de un punto del borde interior y avanza un metro hacia fuera
// por cada metro de d: son los quiebros del polígono y los ejes de los pasillos.
const table={},low=[],high=[]
const add=(name,{x,z,vx,vz,nx=vx,nz=vz,at},where)=>{
 const s=at??wrap(Math.atan2(x+22*vx,-(z+22*vz))/step)
 const e=table[name]={name,s,x,z,vx,vz,nx,nz}
 if(where!=='alto')low.push(e)
 if(where!=='bajo')high.push(e)
}
for(const [k,z] of [['N',-1],['S',1]]){
 for(const x of [-plan.wide,-plan.aisle,plan.aisle,plan.wide])add(k+x,{x,z:z*inner.z,vx:0,vz:z})
 add(k+'borde',{x:plan.edge,z:z*inner.z,vx:0,vz:z},'alto')
}
for(const [k,x] of [['O',-1],['E',1]])for(const [q,z] of [['-',-1],['+',1]]){
 add(k+q+'7',{x:x*inner.x,z:z*plan.back,vx:x,vz:0})
 if(x>0)for(const [n,o] of [['a',-plan.fan],['b',plan.fan]])add(k+q+'7'+n,{x:x*inner.x,z:z*(plan.back+.2+o),vx:x,vz:0},'alto')
}
for(const [q,sx,sz] of [['NE',1,-1],['SE',1,1],['SO',-1,1],['NO',-1,-1]]){
 const v=[[inner.side,inner.z]]
 for(let k=1;k<=3;k++)v.push([v[k-1][0]+facet*Math.cos(k*turn),v[k-1][1]-facet*Math.sin(k*turn)])
 const normal=k=>[Math.sin(k*turn),Math.cos(k*turn)]
 v.forEach(([x,z],k)=>{
  const a=normal(k),b=normal(k+1),t=1+a[0]*b[0]+a[1]*b[1],n=k===0?a:b
  add(q+'v'+(k+1),{x:sx*x,z:sz*z,vx:sx*(a[0]+b[0])/t,vz:sz*(a[1]+b[1])/t,nx:sx*n[0],nz:sz*n[1]})
 })
 for(let k=1;k<=3;k++){
  const [nx,nz]=normal(k),x=(v[k-1][0]+v[k][0])/2,z=(v[k-1][1]+v[k][1])/2
  add(q+'c'+k,{x:sx*x,z:sz*z,vx:sx*nx,vz:sz*nz})
  // Los pasillos del abanico flanquean cada acceso: a, hacia la banda; b, hacia el fondo.
  if(sx>0)for(const [n,o] of [['a',-plan.fan],['b',plan.fan]])add(q+'c'+k+n,{x:sx*(x+o*nz),z:sz*(z-o*nx),vx:sx*nx,vz:sz*nz},'alto')
 }
 // Costado de la grada retráctil.
 add(q+'ala',{x:sx*inner.x,z:sz*9.8,vx:sx,vz:sz*.1,nx:sx,nz:0,at:wrap(Math.atan2(sx*48,-sz*13)/step)},'bajo')
}
for(const list of [low,high]){
 list.sort((a,b)=>a.s-b.s)
 list.unshift({...list.at(-1),s:list.at(-1).s-N});list.push({...list[1],s:list[1].s+N})
}
export const S=name=>table[name].s
// A partir de aquí cuentan los pasillos del abanico.
const split=21
const put=({x,z,vx,vz,nx,nz},d)=>d<0?[x+nx*d,z+nz*d]:[x+vx*d,z+vz*d]
const seek=(s,d)=>{
 const list=d>split?high:low
 s=wrap(s)
 let lo=0,hi=list.length-1
 while(hi-lo>1){const m=(lo+hi)>>1;if(list[m].s<=s+1e-9)lo=m;else hi=m}
 return [list[lo],list[hi],(s-list[lo].s)/(list[hi].s-list[lo].s)]
}
export function point(s,d){
 const [a,b,f]=seek(s,d),[x,z]=put(a,d),[u,v]=put(b,d)
 return [x+(u-x)*f,z+(v-z)*f]
}
// El vector normal apunta hacia el exterior, la tangente crece en sentido horario.
export function axes(s,d){
 const [a,b]=seek(s,d),[x,z]=point(s,d),[p,q]=put(a,d),[u,v]=put(b,d)
 const len=Math.hypot(u-p,v-q),tx=(u-p)/len,tz=(v-q)/len
 return {x,z,tx,tz,nx:tz,nz:-tx}
}
// Tramos rectos entre a y b a la distancia d.
export function cuts(a,b,d){
 const list=d>split?high:low,out=[a]
 for(const k of [-N,0,N])for(const e of list)if(e.s+k>a+1e-6&&e.s+k<b-1e-6&&e.s>=0&&e.s<N)out.push(e.s+k)
 return [...out,b].sort((p,q)=>p-q)
}
const track=(a,b,d)=>{
 let L=0
 const k=cuts(a,b,d),segs=[]
 for(let i=0;i<k.length-1;i++){
  const p=point(k[i],d),q=point(k[i+1],d),n=Math.hypot(q[0]-p[0],q[1]-p[1])
  if(n<1e-4)continue
  segs.push({u:k[i],v:k[i+1],p,q,from:L,to:L+=n})
 }
 return {segs,length:L}
}
export const reach=(a,b,d)=>track(a,b,d).length
// Posición a m metros de a, siguiendo la fila.
export const along=(a,b,d,m)=>{
 const {segs}=track(a,b,d),g=segs.find(g=>m<=g.to)??segs.at(-1)
 return g.u+(g.v-g.u)*(m-g.from)/(g.to-g.from)
}
// --- Sectores -------------------------------------------------------------
// Medio pasillo a cada lado de una línea, y el que rodea a un vomitorio.
export const half=.7,around=2,pit=.75
export const gate={from:7,to:12}
const all=(a,b,ha=half,hb=half)=>()=>[a,b,ha,hb]
const rings=levels.map(()=>[])
const put2=(l,zone,rows,o={})=>rings[l].push({zone,row:rows,...o})
// Recorre una esquina de la banda al fondo y la orienta en sentido horario.
const corner=(q,fn)=>{
 const flip=q==='SE'||q==='NO',end=q[1]==='E'?'E':'O',c=n=>S(q+n)
 const lateral=S((q[0])+(q[1]==='E'?'':'-')+plan.wide),back=S(end+(q[0]==='N'?'-':'+')+'7')
 const go=f=>i=>{
  const r=f(i)
  if(!r)return null
  let [a,b,ha,hb]=flip?[r[1],r[0],r[3],r[2]]:r
  if(b<a)a-=N
  return [a,b,ha,hb]
 }
 const list=[];fn({c,lateral,back,out:(l,f,o)=>list.push([l,go(f),o])})
 return flip?list.reverse():list
}
const inferior=q=>corner(q,({c,lateral,back,out})=>{
 const one=i=>i>=5?half:0,mid=i=>i>=14?half:0,wall=.12
 out(1,i=>[lateral,c('c1'),half,one(i)])
 if(q!=='SO'){
  // El túnel de la pista ocupa la cara central hasta la fila 8.
  out(1,i=>i<8?[c('c1'),c('v2'),one(i),wall]:[c('c1'),c('c2'),one(i),mid(i)])
  out(1,i=>i<4?null:i<8?[c('v3'),c('c3'),wall,half]:[c('c2'),c('c3'),mid(i),half])
  out(1,i=>i<4?null:i<8?[c('c3'),c('v4'),half,wall]:[c('c3'),back,half,half])
 }else{
  // En esta esquina el túnel es más hondo y corre junto al fondo.
  out(1,i=>i<5?[c('c1'),c('v2'),one(i),wall]:i<14?[c('c1'),c('v3'),one(i),wall]:[c('c1'),c('c2'),one(i),half])
  out(1,i=>i<14?null:i<15?[c('c2'),c('v3'),half,wall]:[c('c2'),c('c3'),half,half])
  out(1,i=>i<8?null:i<15?[c('v4'),back,wall,half]:[c('c3'),back,half,half])
 }
})
const anfiteatro=q=>corner(q,({c,lateral,back,out})=>{
 const g=i=>i>=gate.from&&i<gate.to?around:half
 out(2,i=>i<6?null:[lateral,c('c1'),g(i),g(i)])
 // Los palcos ocupan las primeras filas hasta el segundo quiebro.
 out(2,i=>i<6?[c('v2'),c('c2'),.15,g(i)]:[c('c1'),c('c2'),g(i),g(i)])
 out(2,i=>[c('c2'),c('c3'),g(i),g(i)]);out(2,i=>[c('c3'),back,g(i),g(i)])
})
// Recorta una fila del abanico contra el muro lateral del edificio.
const seen=plan.wall-.05
export const trim=(a,b,ha,hb,d)=>{
 const z=s=>Math.abs(point(s,d)[1]),A=z(a+1e-7),B=z(b-1e-7)
 if(A<=seen&&B<=seen)return [a,b,ha,hb]
 if(A>seen&&B>seen)return null
 let p=a,q=b
 for(let i=0;i<40;i++){const m=(p+q)/2;if(z(m)>seen===A>seen)p=m;else q=m}
 return A>seen?[p,b,.7,hb]:[a,p,ha,.7]
}
const abanico=q=>corner(q,({c,back,out})=>{
 const e=q[0],k=S('E'+(e==='N'?'-':'+')+'7b'),border=S(e+'borde')
 const D=i=>levels[4].base+(i+.5)*levels[4].depth
 const row=(a,b,ha=half,hb=half,from=0)=>i=>i<from?null:q==='SE'?(r=>r&&[r[1],r[0],r[3],r[2]])(trim(b,a,hb,ha,D(i))):trim(a,b,ha,hb,D(i))
 out(4,row(border,c('c1a'),.15))
 out(4,row(c('c1a'),c('c1b'),half,half,4));out(4,row(c('c1b'),c('c2a')))
 out(4,row(c('c2a'),c('c2b'),half,half,4));out(4,row(c('c2b'),c('c3a')))
 out(4,row(c('c3a'),c('c3b'),half,half,4));out(4,row(c('c3b'),k))
})
const lateral=(k,first,l,zone,from,extra)=>{
 const x=k==='N'?[-plan.wide,-plan.aisle,plan.aisle,plan.wide]:[plan.wide,plan.aisle,-plan.aisle,-plan.wide]
 for(let j=0;j<3;j++){
  let a=S(k+x[j]),b=S(k+x[j+1]);if(b<a)a-=N
  put2(l,zone,i=>i<from?null:[a,b,extra?.(i,x[j])??half,extra?.(i,x[j+1])??half])
 }
}
const send=(l,parts,zone=4)=>{for(const [level,f,o] of parts)if(level===l)put2(l,zone,f,o)}
const g2=i=>i>=gate.from&&i<gate.to?around:half
// Sectores en sentido horario desde el centro de Lateral.
lateral('N',0,1,0,0);send(1,inferior('NE'));put2(1,1,i=>i<8?null:[S('E-7'),S('E+7'),half,half]);send(1,inferior('SE'))
lateral('S',0,1,2,0,(i,x)=>i>=14&&Math.abs(x)<6?1.95:half);send(1,inferior('SO'));put2(1,3,i=>i<8?null:[S('O+7'),S('O-7'),half,half]);send(1,inferior('NO'))
const short=(k,zone)=>{
 const [q,r]=k==='E'?['NE','SE']:['SO','NO'],[a,b]=k==='E'?['E-7','E+7']:['O+7','O-7']
 put2(5,zone,all(S(q+'ala'),S(a),.12,half));put2(5,zone,all(S(a),S(b)));put2(5,zone,all(S(b),S(r+'ala'),half,.12))
 // Sillas de pista. En Gol Sud hay además dos filas a cada lado de la canasta.
 const u=z=>along(S(a),S(b),-8,plan.back+(k==='E'?z:-z))
 if(k==='E')for(const [p,q] of [[-7,-2.2],[2.2,7]])put2(0,zone,i=>i<2?[u(p),u(q),0,0]:null,{cap:2})
 put2(0,zone,i=>i<2||i>6?null:[S(q+'ala'),S(a),0,half]);put2(0,zone,i=>i<2||i>6?null:[S(a),S(b),half,half]);put2(0,zone,i=>i<2||i>6?null:[S(b),S(r+'ala'),half,0])
}
short('E',1)
{
 const mid=S('S'+plan.aisle)+(S('S-'+plan.aisle)-S('S'+plan.aisle))/2
 put2(0,2,i=>i===7?[S('S'+plan.wide),mid,2,1]:null);put2(0,2,i=>i===7?[mid,S('S-'+plan.wide),1,2]:null)
 lateral('S',0,0,2,8)
}
short('O',3);lateral('N',0,0,0,8)
// Anfiteatro y palcos: del borde del abanico al otro, pasando por Gol Nord.
{
 const [a,b]=[S('Sborde'),S('S'+plan.wide)]
 put2(2,2,i=>i<6?null:[a,b,.15,g2(i)]);lateral('S',0,2,2,6,g2)
 send(2,anfiteatro('SO'));put2(2,3,i=>[S('O+7'),S('O-7'),g2(i),g2(i)]);send(2,anfiteatro('NO'))
 lateral('N',0,2,0,6,g2);put2(2,0,i=>i<6?null:[S('N'+plan.wide),S('Nborde'),g2(i),.15])
 const box=(u,v,n,zone)=>{for(let j=0;j<n;j++){const p=u+(v-u)*j/n,q=u+(v-u)*(j+1)/n;put2(3,zone,()=>[p,q,.3,.3],{vip:true})}}
 const w=-plan.wide,n=-plan.aisle
 box(a,b,2,2);box(b,S('S'+plan.aisle),3,2);box(S('S'+plan.aisle),S('S'+n),3,2);box(S('S'+n),S('S'+w),3,2);box(S('S'+w),S('SOv1'),2,2);box(S('SOv1'),S('SOv2'),3,4)
 box(S('NOv2'),S('NOv1'),3,4);box(S('NOv1'),S('N'+w),2,0);box(S('N'+w),S('N'+n),3,0);box(S('N'+n)-N,S('N'+plan.aisle),3,0);box(S('N'+plan.aisle),S('N'+plan.wide),3,0);box(S('N'+plan.wide),S('Nborde'),2,0)
}
{
 const k=['E-7b','E-7a','E+7a','E+7b'].map(S)
 send(4,abanico('NE'))
 put2(4,1,i=>i<4?null:[k[0],k[1],half,half],{cut:true});put2(4,1,all(k[1],k[2]));put2(4,1,i=>i<4?null:[k[2],k[3],half,half],{cut:true})
 send(4,abanico('SE'))
}
const letter=['','','','P','','F'],hundred=[0,100,300,0,200,0]
export const layout=rings.map((ring,l)=>{
 const level=levels[l]
 return ring.map((p,s)=>{
  const rowsData=[];let first=-1
  for(let i=0;i<level.rows;i++){
   const r=p.row(i),d=level.base+(i+.5)*level.depth
   if(!r)continue
   const [a,b,ha,hb]=r,{segs,length}=track(a,b,d),free=length-ha-hb,n=Math.floor(free/(p.vip?.56:.53))
   if(n<2)continue
   if(first<0)first=i
   rowsData.push({d,y:level.h+i*level.rise,a,b,ha,hb,segs,length,n,spacing:Math.min(free/n,.6)})
   const q=rowsData.at(-1);q.pad=hb+(free-n*q.spacing)/2
  }
  const cols=Math.max(...rowsData.map(r=>r.n)),same=k=>rowsData.every(r=>Math.abs(r[k]-rowsData[0][k])<1e-6)
  // Las filas cortas conservan el número de la columna: van centradas, o
  // alineadas con el lado que no se mueve.
  const side=same('a')===same('b')?.5:same('b')?0:1
  for(const r of rowsData)r.off=Math.floor((cols-r.n)*side)
  const a=Math.min(...rowsData.map(r=>r.a)),b=Math.max(...rowsData.map(r=>r.b)),u=(a+b)/2,zone=p.zone
  const x=point(u,10)[0]
  return {l,s,code:letter[l]+(letter[l]?s+1:l?hundred[l]+s+1:String(s+1).padStart(2,'0')),zone,a,b,u,first,rows:rowsData.length,cols,vip:!!p.vip,rowsData,price:level.price[zone],
   side:zone===4?'Córner '+(x>0?'Sud':'Nord'):areas[zone],name:level.name,short:level.short,
   base:level.base+first*level.depth,h:level.h+first*level.rise,rise:level.rise,depth:level.depth}
 })
})
// Punto de la fila a m metros del lado b, que es donde empieza la numeración.
const at=(q,m)=>{
 const v=q.length-m,g=q.segs.find(g=>v<=g.to)??q.segs.at(-1),t=(v-g.from)/(g.to-g.from)
 return {g,t}
}
const offset=(q,c)=>q.pad+(c-q.off-.5)*q.spacing
export const seatAngle=(l,s,r,c)=>{const q=layout[l][s].rowsData[r-1],{g,t}=at(q,offset(q,c));return g.u+(g.v-g.u)*t}
export const span=(l,s,r)=>{const q=layout[l][s].rowsData[r-1];return [q.off+1,q.off+q.n]}
export const blocks=layout.flat()
export const key=(l,s)=>l*200+s
export const code=(l,s)=>layout[l][s].code
export const zone=(l,s)=>layout[l][s].zone
export const side=(l,s)=>layout[l][s].side
export const cost=(l,s)=>layout[l][s].price
export const find=code=>blocks.find(p=>p.code===code)
export const apart=(u,v)=>{const d=wrap(u-v);return Math.min(d,N-d)}
export const near=(l,u,r=1)=>layout[l].reduce((x,p)=>{
 const d=apart(p.u,u)+.01*Math.abs(p.first+p.rows/2-r)
 return d<x.d?{p,d}:x
},{d:Infinity}).p
// Columnas que no existen en una fila corta.
export function portal(l,s,r,c){
 const q=layout[l][s].rowsData[r-1],k=c-q.off
 return k<1||k>q.n
}
export function locate(l,row,u){
 for(const p of layout[l]){
  const r=row-p.first
  if(r<1||r>p.rows)continue
  const q=p.rowsData[r-1],v=wrap(u-q.a)+q.a
  if(v>=q.b)continue
  const g=q.segs.find(g=>v<=g.v)??q.segs.at(-1),m=q.length-(g.from+(g.to-g.from)*(v-g.u)/(g.v-g.u))
  return {l,s:p.s,r,c:q.off+clamp(Math.ceil((m-q.pad)/q.spacing),1,q.n)}
 }
 return null
}
export function place(l,s,r,c){
 const row=layout[l][s].rowsData[r-1],{g,t}=at(row,offset(row,c)),n=g.to-g.from
 // Fuera de los extremos se prolonga la recta de la fila.
 const tx=(g.q[0]-g.p[0])/n,tz=(g.q[1]-g.p[1])/n
 return {x:g.p[0]+(g.q[0]-g.p[0])*t,z:g.p[1]+(g.q[1]-g.p[1])*t,tx,tz,nx:tz,nz:-tx,y:row.y,d:row.d,spacing:row.spacing,u:g.u+(g.v-g.u)*clamp(t,0,1),l,s,r,c}
}
// Punto donde se mide la luz de la fila r en la dirección u: si ahí no hay
// butacas, el de la butaca más cercana de esa fila.
export function probe(l,r,u){
 let best=null
 for(const p of layout[l]){
  const q=p.rowsData[r-1-p.first]
  if(!q)continue
  const m=.0008,lo=q.a+(q.b-q.a)*m,hi=q.b-(q.b-q.a)*m,mid=(lo+hi)/2,v=mid+wrap(u-mid+N/2)-N/2,w=clamp(v,lo,hi)
  if(!best||Math.abs(v-w)<best.gap)best={gap:Math.abs(v-w),u:w}
 }
 const level=levels[l]
 return {u:best?.u??u,d:level.base+(r-.5)*level.depth,y:level.h+(r-1)*level.rise}
}
// Butacas del abanico pegadas al muro de los palcos: no ven la pista y no se venden.
// La línea a la esquina contraria de la pista tiene que pasar por delante del muro.
export function blind(l,s,r,c){
 if(l!==4)return false
 const {x,z}=place(l,s,r,c),t=(x-plan.edge)/(x-13)
 return x<plan.edge+12&&Math.abs(z)-(Math.abs(z)+7)*t>34.2
}
export {occupied,options,nearest,best,proposal} from './grupos.js'
