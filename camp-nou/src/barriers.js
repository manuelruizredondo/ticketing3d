import {N,layout,levels,point} from './layout.js'
// La misma dirección de numeración que place(). Los valores s + 0.5
// y s - 0.5 señalan los dos pasillos que delimitan un sector.
const coord=(u,d,y)=>{const [x,z]=point(u,d);return [x,y,z]}
export function opening(l,s){
 const {rows,base,h,depth,rise}=levels[l],j=s+.5,r=Math.round(rows*.43)
 const right=layout[l][s],left=layout[l][s+1]
 const boundary=a=>a.aisle+2.55*a.rowsData[r].width
 return {a:j-boundary(right),b:j+boundary(left),d:base+r*depth,y:h+r*rise,r,depth,rise}
}
export function barriers(l){
 const {base,h,rise,rows,depth}=levels[l]
 const rails=[]
 function add(u1,d1,y1,u2,d2,y2,width,color,type){
  rails.push({a:coord(u1,d1,y1),b:coord(u2,d2,y2),width,color,type})
 }
 for(let s=0;s<N;s++){
  const j=s+.5
  if(l<3){
   let portalRow=Math.round(rows*.43)
   for(let i=1;i<rows-3;i+=5){
    if(s%2===0&&i+2>=portalRow&&i<=portalRow+4)continue
    for(let k=0;k<2;k++){
     let d=base+(i+k+.28)*depth,y=h+(i+k)*rise
     add(j,d,y+.76,j,d+depth,y+rise+.76,.047,'#a8b8cb','stairs')
     if(k===0)add(j,d,y,j,d,y+.76,.043,'#92a2b9','stairs')
     else add(j,d+depth,y+rise,j,d+depth,y+rise+.76,.043,'#92a2b9','stairs')
    }
   }
   if(s%2===0){
    const {a,b,d,y}=opening(l,s)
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
  }
  if(l!==0){
   const f=base-.25
   for(let i=0;i<10;i++){
    const u=s+i/10
    add(u,f,h+.63,u+.1,f,h+.63,.04,'#a3afbf','front')
    add(u,f,h+.29,u+.1,f,h+.29,.016,'#8692a1','front')
    if(i%2===0)add(u,f,h,u,f,h+.63,.038,'#919dad','front')
   }
  }
 }
 return rails
}
