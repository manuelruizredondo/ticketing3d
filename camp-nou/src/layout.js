// Cada posición se expresa en metros. El eje X sigue la línea de banda.
export const eyeHeight=1.24,numberHeight=.66
export const N=48, TAU=2*Math.PI, step=TAU/N
export const wrap=(v,m=N)=>(v%m+m)%m
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
// Precio por zona: Lateral, Gol Sud, Tribuna, Gol Nord y córner. Entre zonas y
// entre las dos primeras gradas guardan la proporción de los abonos 26/27.
export const levels=[
 {id:0,name:'1.ª grada',short:'Grada 1',base:0,h:0.72,rise:.32,depth:.81,rows:26,gate:11,price:[105,69,165,69,89]},
 {id:1,name:'2.ª grada',short:'Grada 2',base:19.65,h:12.45,rise:.439,depth:.81,rows:32,gate:12,price:[115,79,179,79,95]},
 {id:2,name:'3.ª grada',short:'Grada 3',base:49.9,h:36.55,rise:.53,depth:.8,rows:25,gate:11,price:[75,45,95,45,55]},
 {id:3,name:'VIP inferior',short:'VIP 1',base:44.75,h:29.02,rise:.48,depth:1.04,rows:3,price:[295,195,345,195,245]},
 {id:4,name:'VIP superior',short:'VIP 2',base:47.2,h:32.99,rise:.48,depth:1.04,rows:3,price:[265,175,315,175,225]}
]
export const areas=['Lateral','Gol Sud','Tribuna','Gol Nord','Córner']
export function curve(t,d){
 const sn=Math.sin(t),cs=Math.cos(t),k=.411-.00398*d
 return [(63.55+d)*sn*(1+k*cs*cs),-(44.3+d)*cs*(1+k*sn*sn)]
}
// Distribución por longitud de arco para mantener anchuras regulares incluso en los córners.
const samples=3072, lengths=[0],inverse=[]
for(let i=1,p=curve(0,30);i<=samples;i++){
 const q=curve(i/samples*TAU,30)
 lengths.push(lengths[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1]))
 p=q
}
for(let j=0,i=1;j<=samples;j++){
 const u=lengths[samples]*j/samples
 while(lengths[i]<u && i<samples)i++
 inverse[j]=TAU*(i-1+(u-lengths[i-1])/(lengths[i]-lengths[i-1]))/samples
}
export function point(s,d){
 const idx=wrap(s)*samples/N,i=Math.min(Math.floor(idx),samples-1)
 return curve(inverse[i]+(inverse[i+1]-inverse[i])*(idx-i),d)
}
// El vector normal apunta hacia el exterior, la tangente crece en sentido horario.
export function axes(s,d){
 const [x,z]=point(s,d),[a,b]=point(s-.002,d),[c,e]=point(s+.002,d)
 const len=Math.hypot(c-a,e-b),tx=(c-a)/len,tz=(e-b)/len
 return {x,z,tx,tz,nx:tz,nz:-tx}
}
// Reparto y numeración del plano oficial. Los números crecen en sentido horario
// desde el extremo sur de Tribuna y el último de cada anillo acaba en 00. Los
// valores a y b son los pasillos que delimitan el sector, en cuarentaiochoavos
// de vuelta: 0 es el centro de Lateral, 12 Gol Sud, 24 Tribuna y 36 Gol Nord.
const num=(from,n)=>Array.from({length:n},(_,i)=>String(from+i))
function arc(zone,from,to,codes,weights=[]){
 const w=codes.map((_,i)=>weights[i]??1),unit=(to-from)/w.reduce((x,y)=>x+y)
 let a=from
 return codes.map((code,i)=>({code,zone,a,b:a+=w[i]*unit}))
}
const ends=n=>Array.from({length:n},(_,i)=>i===0||i===n-1?.65:1)
const small=.6
const rings=[
 [
  {gates:1,blocks:[
   ...arc(2,19,29,num(101,6),ends(6)),...arc(4,29,33.5,num(107,2)),...arc(3,33.5,38.5,num(109,2)),...arc(4,38.5,43,num(111,2)),
   ...arc(0,43,53,num(113,6),ends(6)),...arc(4,53,57.5,num(119,3),[1.4,1,1.3]),...arc(1,57.5,62.5,num(122,2)),...arc(4,62.5,67,['124','125','100'],[1.3,1,1.4])]}
 ],
 [
  {rows:16,gates:2,name:'2.ª grada baja',short:'Grada 2 baja',blocks:[
   ...arc(2,19.5,28.5,num(201,11),ends(11)),...arc(4,28.5,33.5,num(212,5),[small]),...arc(3,33.5,38.5,num(217,5)),...arc(4,38.5,43.5,num(222,7),[1,1,small,small]),
   ...arc(0,43.5,52.5,num(229,10),ends(10)),...arc(4,52.5,57.5,num(239,7),[1,1,1,small,small]),...arc(1,57.5,62.5,num(246,5)),...arc(4,62.5,67.5,[...num(251,4),'200'],[1,1,1,1,small])]},
  // La fila 17 es el pasillo que recorre toda la grada entre los dos anillos.
  {first:17,name:'2.ª grada alta',short:'Grada 2 alta',blocks:[
   ...arc(2,19.5,28.5,num(301,11),ends(11)),...arc(4,28.5,33.5,num(312,6),[.75]),...arc(3,33.5,38.5,num(318,5)),...arc(4,38.5,43.5,num(323,8)),
   ...arc(0,43.5,52.5,num(331,10),ends(10)),...arc(4,52.5,57.5,num(341,8)),...arc(1,57.5,62.5,num(349,5)),...arc(4,62.5,67.5,[...num(354,5),'300'],[1,1,1,1,1,.75])]}
 ],
 // El plano deja en obras la tercera grada y los anillos VIP. La numeración
 // es propia y sigue el mismo sentido.
 ...[4,5,6].map(k=>[{gates:k===4?2:0,blocks:arc(0,19.5,67.5,[...num(k*100+1,47),String(k*100)]).map(p=>{
  const u=(p.a+p.b)/2,i=Math.round(u/12)
  return {...p,zone:Math.abs(u-i*12)<=(i%2?2:4)?i%4:4}
 })}])
]
// Localidades a pie de campo que ocupan las primeras filas de otros sectores.
// La fila siguiente queda libre para pasar.
const find0=(l,code)=>rings[l][0].blocks.find(p=>p.code===code)
const part=(l,code,f,g)=>{const {a,b}=find0(l,code);return [a+(b-a)*f,a+(b-a)*g]}
function front(l,rows,blocks,extra){
 const from=blocks[0].a,to=blocks.at(-1).b
 for(const p of rings[l][0].blocks){
  const a=Math.max(p.a,from),b=Math.min(p.b,to)
  if(b-a<1e-6)continue
  if(b-a>p.b-p.a-1e-6)p.first=rows+1
  else p.notch={a,b,rows:rows+1}
 }
 rings[l].push({rows,open:true,...extra,blocks})
}
front(0,7,arc(4,find0(0,'120').a,find0(0,'125').b,num(20,5)).map((p,i)=>({...p,zone:i%4?1:4})),{name:'1.ª grada a pie de campo',short:'Pie de campo'})
{
 const near=part(0,'103',0,.45),far=part(0,'104',.55,1)
 const cut=[part(0,'102',.45,1),near,[near[1],far[0]],far,part(0,'105',0,.55)]
 front(0,4,cut.map(([a,b],i)=>({code:'0'+(i+2),zone:2,a,b})),{vip:true,price:345,name:'VIP a pie de campo',short:'VIP campo'})
 const [a]=part(1,'205',.45,1),[,b]=part(1,'207',0,.55)
 front(1,4,[{code:'000',zone:2,a,b}],{name:'2.ª grada baja',short:'Grada 2 baja'})
}
export const tread=(l,r)=>{const {base,depth,h,rise}=levels[l];return {d:base+(r-.5)*depth,y:h+(r-1)*rise}}
const reach=(u,v,d)=>{const [a,b]=point(u,d),[x,y]=point(v,d);return Math.hypot(a-x,b-y)}
// Las butacas se reparten a distancias iguales también en los córners, donde un
// mismo ángulo no mide lo mismo en toda la fila. Cada fila guarda 16 tramos.
const cuts=16
function spread(a,b,d){
 const n=cuts*4,sum=[0],out=[]
 for(let i=1;i<=n;i++)sum.push(sum[i-1]+reach(a+(b-a)*(i-1)/n,a+(b-a)*i/n,d))
 for(let j=0,i=1;j<=cuts;j++){
  const v=sum[n]*j/cuts
  while(sum[i]<v&&i<n)i++
  out.push(a+(b-a)*(i-1+(v-sum[i-1])/(sum[i]-sum[i-1]))/n)
 }
 return {marks:out,length:sum[n]}
}
export const layout=rings.map((list,l)=>{
 const level=levels[l]
 let s=0
 return list.flatMap(ring=>ring.blocks.map(p=>{
  const first=p.first??ring.first??0,rows=ring.rows?ring.rows-(p.first??0):level.rows-first
  const vip=l>=3||!!ring.vip,{a,b,zone}=p
  const mid=level.base+(first+rows*.5)*level.depth,length=spread(a,b,mid).length
  const cols=Math.floor((length-1.38)/(vip?.645:.515)),aisle=.72*(b-a)/length
  const rowsData=Array.from({length:rows},(_,i)=>{
   const {d,y}=tread(l,first+i+1),{marks,length}=spread(a+aisle,b-aisle,d)
   return {d,y,marks,spacing:length/cols}
  })
  const block={l,s:s++,code:p.code,zone,a,b,u:(a+b)/2,first,rows,cols,aisle,vip,rowsData,price:ring.price??level.price[zone],
   side:zone===4?'Córner '+(wrap((a+b)/2)<24?'Sud':'Nord'):areas[zone],name:ring.name??level.name,short:ring.short??level.short,
   base:level.base+first*level.depth,h:level.h+first*level.rise,rise:level.rise,depth:level.depth}
  if(p.notch){
   // Butacas que cederían su sitio y las que tapan el pasillo del palco.
   const lost=Array.from({length:cols},(_,i)=>i+1).filter(c=>{const u=along(block,1,c);return u>p.notch.a-aisle*.9&&u<p.notch.b+aisle})
   block.notch={rows:p.notch.rows,from:lost[0],to:lost.at(-1)}
  }
  return block
 }))
})
// Posición angular de una butaca. La primera está junto al pasillo b.
function along(block,r,c){
 const {marks}=block.rowsData[r-1],t=cuts*(1-(c-.5)/block.cols),i=clamp(Math.floor(t),0,cuts-1)
 return marks[i]+(marks[i+1]-marks[i])*(t-i)
}
export const seatAngle=(l,s,r,c)=>along(layout[l][s],r,c)
export const blocks=layout.flat()
export const key=(l,s)=>l*200+s
export const code=(l,s)=>layout[l][s].code
export const zone=(l,s)=>layout[l][s].zone
export const side=(l,s)=>layout[l][s].side
export const cost=(l,s)=>layout[l][s].price
export const find=code=>blocks.find(p=>p.code===code)
export const apart=(u,v)=>{const d=wrap(u-v);return Math.min(d,N-d)}
// Sector de una grada más próximo a un punto del anillo.
export const near=(l,u,r=1)=>layout[l].reduce((x,p)=>{
 const d=apart(p.u,u)+.01*Math.abs(p.first+p.rows/2-r)
 return d<x.d?{p,d}:x
},{d:Infinity}).p
// Pasillos de escaleras de cada grada: posición, filas que recorren, sectores
// que separan y si llevan vomitorio. Los números de fila empiezan aquí en 0.
export const aisles=rings.map((list,l)=>{
 const out=[]
 let k=0
 for(const ring of list){
  const row=layout[l].slice(k,k+=ring.blocks.length),n=row.length
  const add=(u,prev,next,gate)=>{
   const top=Math.max(prev?.first??0,next?.first??0)
   const {first,rows}=prev??next
   out.push({u,prev,next,lo:(prev??next).aisle,hi:(next??prev).aisle,from:Math.max(0,top-1),to:first+rows-1,gate:gate&&!!ring.gates})
  }
  if(ring.open)add(row[0].a,null,row[0])
  for(let i=0;i<n-(ring.open?1:0);i++)add(row[i].b,row[i],row[(i+1)%n],i%ring.gates===0&&(i<n-1||n%2===0||ring.gates===1))
  if(ring.open)add(row[n-1].b,row[n-1],null)
 }
 return out
})
for(const list of aisles)for(const {gate,prev,next} of list)if(gate){prev.gateB=true;next.gateA=true}
// Huecos de la grada: vomitorios y filas que ocupa otro sector.
export function portal(l,s,r,c){
 const {first,cols,gateA,gateB,notch}=layout[l][s]
 if(notch&&r<=notch.rows&&c>=notch.from&&c<=notch.to)return true
 const i=first+r-1-levels[l].gate
 return i>=0&&i<4&&(!!gateB&&c<=3||!!gateA&&c>cols-3)
}
// Butaca que corresponde a un punto de la superficie de una grada.
export function locate(l,row,u){
 for(const i of [row,row+1])for(const p of [...layout[l]].reverse()){
  const v=wrap(u-p.a),r=i-p.first
  if(r<1||r>p.rows||v>=p.b-p.a)continue
  const c=clamp(Math.ceil((1-v/(p.b-p.a))*p.cols),1,p.cols)
  return {l,s:p.s,r,c}
 }
 return null
}
export function occupied(l,s,r,c){
 if(portal(l,s,r,c))return true
 let k=((l+5)*9301+(s+9)*7127+(r*12727)+c*8179)|0
 k=Math.imul(k^(k>>>16),0x45d9f3b)
 const {vip,cols}=layout[l][s]
 // En los sectores más estrechos se deja sitio para un grupo de seis.
 return (Math.imul(k^(k>>>16),0x45d9f3b)>>>0)%100<(cols<10?7:vip?13:21)
}
export function place(l,s,r,c){
 const row=layout[l][s].rowsData[r-1],u=seatAngle(l,s,r,c)
 return {...axes(u,row.d),y:row.y,d:row.d,spacing:row.spacing,u,l,s,r,c}
}
export function options(l,s,r,n){
 const {cols}=layout[l][s],out=[]
 for(let a=1,t=0;a<=cols;a++){
  t=occupied(l,s,r,a)?0:t+1
  if(t>=n)out.push(Array.from({length:n},(_,i)=>a-n+1+i))
 }
 return out
}
export function nearest(l,s,r,n,c,contain=false){
 const center=c??(layout[l][s].cols+1)/2
 const dist=a=>Math.abs(a[0]+(a.length-1)/2-center)
 const opts=options(l,s,r,n).filter(a=>!contain||a.includes(c))
 return opts.sort((a,b)=>dist(a)-dist(b))[0]||[]
}
export function best(l,s,n,r){
 let {rows}=layout[l][s],mid=r??Math.ceil(rows*.66)
 for(let i=0;i<rows;i++){
  for(let k of (i===0?[mid]:[mid+i,mid-i])){
   if(k<1||k>rows) continue
   const seats=nearest(l,s,k,n)
   if(seats.length)return {row:k,seats}
  }
 }
 return null
}

// Intradós de cada voladizo. Se mantiene horizontal hasta sobrepasar
// la última fila del nivel inmediatamente inferior.
export const soffit=l=>{
 const {base,h}=levels[l],edge=base-.27
 const bottom=l===1?8.2:l===2?34.4:h-2.6
 const lip=h-.9
 return {edge,lip,end:base+2.1,bottom}
}

// La sugerencia iluminada y el destino del clic deben ser idénticos.
export function proposal(l,s,n,r,c){
 const pick=best(l,s,n,r)
 if(!pick)return null
 if(c!=null&&pick.row===r){
  const seats=nearest(l,s,r,n,c,true)
  pick.seats=seats.length?seats:nearest(l,s,r,n,c)
 }
 const focus=c!=null?clamp(c,pick.seats[0],pick.seats.at(-1)):pick.seats[0]
 return {...pick,focus}
}
