// Ocupación simulada y grupos de butacas contiguas. Sirve para cualquier recinto.
import {layout,portal,clamp,blind} from './layout.js'
export function occupied(l,s,r,c){
 if(portal(l,s,r,c)||blind?.(l,s,r,c))return true
 let k=((l+5)*9301+(s+9)*7127+(r*12727)+c*8179)|0
 k=Math.imul(k^(k>>>16),0x45d9f3b)
 const {vip,cols}=layout[l][s]
 // En los sectores más estrechos se deja sitio para un grupo de seis.
 return (Math.imul(k^(k>>>16),0x45d9f3b)>>>0)%100<(cols<10?7:vip?13:21)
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
