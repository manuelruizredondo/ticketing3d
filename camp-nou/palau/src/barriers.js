import {levels,layout,reach,along,cuts,S,half,gate,N} from './layout.js'
import {P} from './materials.js'
// Alturas y distancias comunes a la estructura y a las barandillas.
export const deck=8.84,fan={front:22.45,back:22.75,top:11.1},rim={anf:20.05,alta:21.45}
export const tunnels=[
 ...['NE','SE','NO'].map(q=>({q,sides:['v2','v3'],row:8,shut:4})),{q:'SO',sides:['v3','v4'],row:15,shut:8}
].map(t=>{
 const [a,b]=t.sides.map(n=>S(t.q+n)).sort((x,y)=>x-y)
 return {...t,a,b,d:levels[1].base+t.row*levels[1].depth,y:levels[1].h+t.row*levels[1].rise}
})
export const pits=layout[4].filter(p=>p.first===4&&p.cols<12)
// Punto a m metros de un extremo de [a,b]: desde a si m>=0, desde b si es negativo.
export const inset=(a,b,d,m)=>m>=0?along(a,b,d,m):along(a,b,d,reach(a,b,d)+m)
export function barriers(l){
 const {base,h,rise,depth,rows}=levels[l],rails=[]
 const add=(a,b,width,color)=>rails.push({a,b,width,color})
 const shine='#b7bac0',post='#94979f'
 // Pasamanos y barrotes entre dos puntos.
 const rail=(p,q,tall,every=.45)=>{
  const up=(v,k=tall)=>[v[0],v[1]+k,v[2]],n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])/every))
  add(up(p),up(q),.045,shine);add(up(p,.1),up(q,.1),.026,post)
  for(let i=0;i<=n;i++){const w=p.map((v,k)=>v+(q[k]-v)*i/n);add(w,up(w),i===0||i===n?.045:.018,post)}
 }
 const row=i=>base+i*depth
 if(l===1)for(const t of tunnels){
  const k=cuts(t.a,t.b,t.d-.06)
  for(let i=0;i<k.length-1;i++)rail(P(k[i]+1e-6,t.d-.06,t.y),P(k[i+1]-1e-6,t.d-.06,t.y),.95)
 }
 // Costados abiertos: cada extremo de fila sin vecina.
 for(const {u,from,to,sign} of open(l)){
  if(l===2||l===4)continue
  const v=u+sign*.0012
  for(let i=from;i<=to;i+=3){
   const j=Math.min(to,i+3)
   if(j>i)rail(P(v,row(i)+.05,h+i*rise),P(v,row(j)+.05,h+j*rise),.92,.6)
  }
 }
 if(l===2){
  for(const p of layout[2]){
   // Pasamanos sobre el antepecho.
   const q=p.rowsData[0],lateral=p.first===6,[d,y]=lateral?[20.7,15.5]:[15.62,12.25],k=cuts(q.a,q.b,d)
   for(let i=0;i<k.length-1;i++)add(P(k[i]+1e-7,d,y+.2),P(k[i+1]-1e-7,d,y+.2),.04,'#a7aab2')
  }
 }
 if(l===4){
  const f=fan.back-.12
  for(const p of layout[4]){
   if(pits.includes(p))continue
   const k=cuts(p.a,p.rowsData[0].b,f)
   for(let i=0;i<k.length-1;i++)add(P(k[i]+1e-7,f,fan.top+.2),P(k[i+1]-1e-7,f,fan.top+.2),.04,'#a7aab2')
  }
  for(const p of pits){
   for(const m of [half,-half])for(let i=1;i<4;i++)rail(P(inset(p.a,p.b,row(i),m),row(i),h+i*rise),P(inset(p.a,p.b,row(i+1),m),row(i+1),h+(i+1)*rise),.9,.5)
  }
 }
 // Asideros en el centro de las escaleras altas.
 if(l===2||l===4)for(const p of layout[l]){
  const last=p.first+p.rows-1
  for(let i=p.first+1;i<last-1;i+=3){
   const q=p.rowsData[i-p.first]
   if(Math.abs(q.ha-half)>.01||l===2&&i+1>=gate.from&&i<=gate.to||Math.abs(q.a-p.rowsData[0].a)>1e-6&&l===4)continue
   const d=row(i)+.2,y=h+i*rise,u=q.a+1e-6
   add(P(u,d,y+.85),P(u,d+depth,y+rise+.85),.04,'#a7aab2');add(P(u,d,y),P(u,d,y+.85),.034,post);add(P(u,d+depth,y+rise),P(u,d+depth,y+rise+.85),.034,post)
  }
 }
 // Dos tramos seguidos comparten el poste de la unión: se queda uno.
 const seen=new Set()
 return rails.filter(({a,b})=>{const k=[...a,...b].map(v=>Math.round(v*50)).join();return !seen.has(k)&&seen.add(k)})
}
// Extremos de fila que no tocan a otro sector, agrupados por filas seguidas.
export function open(l){
 const out=[],same=(x,y)=>Math.abs((x-y+N*1.5)%N-N/2)<1e-5
 for(let i=0;i<levels[l].rows;i++){
  const list=layout[l].map(p=>p.rowsData[i-p.first]).filter((q,k)=>q&&i>=layout[l][k].first)
  for(const q of list)for(const [u,sign,o] of [[q.a,1,'b'],[q.b,-1,'a']]){
   if(list.some(t=>same(t[o],u)))continue
   const e=out.find(e=>same(e.u,u)&&e.to===i-1&&e.sign===sign)
   if(e)e.to=i;else out.push({u,sign,from:i,to:i})
  }
 }
 return out
}
