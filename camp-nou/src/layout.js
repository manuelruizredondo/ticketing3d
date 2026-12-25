// Cada posición se expresa en metros. El eje X sigue la línea de banda.
export const eyeHeight=1.24,numberHeight=.756
export const N=48, TAU=2*Math.PI, step=TAU/N
export const wrap=(v,m=N)=>(v%m+m)%m
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const levels=[
 {id:0,name:'1.ª grada',short:'Grada 1',base:0,h:0.72,rise:.32,depth:.81,rows:26,price:[115,69,145,69,85]},
 {id:1,name:'2.ª grada',short:'Grada 2',base:19.65,h:12.45,rise:.439,depth:.81,rows:32,price:[99,59,125,59,75]},
 {id:2,name:'3.ª grada',short:'Grada 3',base:49.9,h:36.55,rise:.53,depth:.8,rows:25,price:[75,45,95,45,55]},
 {id:3,name:'VIP inferior',short:'VIP 1',base:44.75,h:29.02,rise:.48,depth:1.04,rows:3,price:[295,195,345,195,245]},
 {id:4,name:'VIP superior',short:'VIP 2',base:47.2,h:32.99,rise:.48,depth:1.04,rows:3,price:[265,175,315,175,225]}
]
export const areas=['Lateral','Gol Sud','Tribuna','Gol Nord','Córner']
export const zone=s=>{let i=Math.round(wrap(s)/12);return Math.abs(wrap(s)-i*12)>4?4:i%4}
export function side(s){
 const z=zone(s)
 return z===4?'Córner '+(wrap(s)<24?'Sud':'Nord'):areas[z]
}
export const code=(l,s)=>[100,200,300,400,500][l]+wrap(s-24)+1
export const cost=(l,s)=>levels[l].price[zone(s)]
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
export const sectors=Array.from({length:N},(_,s)=>s)
export const layout=levels.map(level=>sectors.map(s=>{
 let {base,depth,rows,id:l,rise,h}=level
 const d=base+rows*depth*.5
 const a=point(s-.5,d),b=point(s+.5,d)
 const cols=Math.floor((Math.hypot(b[0]-a[0],b[1]-a[1])-1.38)/(l>=3?.645:.515))
 const aisle=.72/(Math.hypot(b[0]-a[0],b[1]-a[1]))
 const rowsData=Array.from({length:rows},(_,i)=>{
  let dist=base+(i+.5)*depth
  let y=h+i*rise
  let w1=point(s-.5,dist),w2=point(s+.5,dist)
  const w=Math.hypot(w1[0]-w2[0],w1[1]-w2[1])
  const width=(1-2*aisle)/cols
  return {d:dist,y,spacing:w*width,width}
 })
 return {s,l,cols,aisle,rowsData,price:cost(l,s),code:code(l,s)}
}))
export const portal=(l,s,r,c)=> l<3 && (s%2===0 ? c<=3 : c>layout[l][s].cols-3) && r>Math.round(levels[l].rows*.43) && r<=Math.round(levels[l].rows*.43)+4
export function occupied(l,s,r,c){
 if(portal(l,s,r,c))return true
 let k=((l+5)*9301+(s+9)*7127+(r*12727)+c*8179)|0
 k=Math.imul(k^(k>>>16),0x45d9f3b)
 return (Math.imul(k^(k>>>16),0x45d9f3b)>>>0)%100<(l>=3?13:21)
}
export function place(l,s,r,c){
 const part=layout[l][s], row=part.rowsData[r-1]
 const u=s+.5-part.aisle-(c-.5)*row.width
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
 let rows=levels[l].rows,mid=r??Math.ceil(rows*.66)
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
