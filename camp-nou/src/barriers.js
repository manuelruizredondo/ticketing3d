import {N,levels,layout,aisles,point,seatAngle} from './layout.js'
const coord=(u,d,y)=>{const [x,z]=point(u,d);return [x,y,z]}
// Boca del vomitorio: el pasillo y las tres butacas que cede cada sector.
export function opening(l,{prev,next}){
 const {base,h,depth,rise,gate:r}=levels[l]
 const at=(p,c)=>seatAngle(l,p.s,r-p.first+1,c)
 const a=at(prev,3.05),b=at(next,next.cols-2.05)
 // El último sector del anillo y el primero se tocan tras una vuelta entera.
 return {a,b:b+N*Math.round((a-b)/N),d:base+r*depth,y:h+r*rise,r,depth,rise}
}
export function barriers(l){
 const {base,h,rise,depth,gate}=levels[l]
 const rails=[]
 function add(u1,d1,y1,u2,d2,y2,width,color,type){
  rails.push({a:coord(u1,d1,y1),b:coord(u2,d2,y2),width,color,type})
 }
 // Antepecho de una fila que da al vacío o a un pasillo.
 function front(from,to,f,y){
  const n=Math.max(2,Math.round((to-from)*5)*2)
  for(let i=0;i<n;i++){
   const u=from+(to-from)*i/n,v=from+(to-from)*(i+1)/n
   add(u,f,y+.63,v,f,y+.63,.04,'#a3afbf','front')
   add(u,f,y+.29,v,f,y+.29,.016,'#8692a1','front')
   if(i%2===0)add(u,f,y,u,f,y+.63,.038,'#919dad','front')
   if(i===n-1)add(v,f,y,v,f,y+.63,.038,'#919dad','front')
  }
 }
 if(l<3)for(const aisle of aisles[l]){
  const j=aisle.u
  for(let i=aisle.from+1;i<aisle.to-1;i+=5){
   if(aisle.gate&&i+2>=gate&&i<=gate+4)continue
   for(let k=0;k<2;k++){
    let d=base+(i+k+.28)*depth,y=h+(i+k)*rise
    add(j,d,y+.76,j,d+depth,y+rise+.76,.047,'#a8b8cb','stairs')
    if(k===0)add(j,d,y,j,d,y+.76,.043,'#92a2b9','stairs')
    else add(j,d+depth,y+rise,j,d+depth,y+rise+.76,.043,'#92a2b9','stairs')
   }
  }
  if(!aisle.gate)continue
  const {a,b,d,y}=opening(l,aisle)
  for(const k of [a,b])for(let i=0;i<4;i++){
   const x=d+depth*(.13+i*.92),z=y+i*rise*.92
   add(k,x,z+.73,k,x+.92*depth,z+.73+rise*.92,.046,'#adbbce','portal')
   add(k,x,z+.32,k,x+.92*depth,z+.32+rise*.92,.028,'#8f9cb0','portal')
   if(i%2===0)add(k,x,z-.1,k,x,z+.73,.04,'#7c8799','portal')
   if(i===3)add(k,x+.92*depth,z,k,x+.92*depth,z+.73+rise*.92,.04,'#8796ac','portal')
  }
  const back=d+depth*3.81
  for(let i=0;i<4;i++)add(a+(b-a)*i/4,back,y+rise*3.68+.73,a+(b-a)*(i+1)/4,back,y+rise*3.68+.73,.046,'#adbbce','portal')
 }
 if(l!==0)front(0,N,base-.25,h)
 // Los sectores que empiezan tras un pasillo dejan libre la escalera.
 for(const p of layout[l])if(p.first)front(p.a+p.aisle*1.15,p.b-p.aisle*1.15,p.base-.05,p.h-.05)
 return rails
}
