// Enlace a una butaca: sector, fila, asientos y, donde hay sol, la hora.
//   …/#/estadio?asiento=115-14-10.11&hora=17.00
import {find,portal,occupied,code} from './layout.js'
export const encode=({l,s,row,seats,minutes,event})=>{
 const q=['asiento='+[code(l,s),row,seats.join('.')].join('-')]
 if(minutes!=null)q.push('hora='+Math.floor(minutes/60)+'.'+String(Math.round(minutes%60)).padStart(2,'0'))
 if(event)q.push('evento='+event)
 return q.join('&')
}
export const eventOf=text=>new URLSearchParams(text).get('evento')
// Devuelve null si el enlace no lleva a un grupo de butacas libres y contiguas.
export function decode(text){
 const q=new URLSearchParams(text),m=/^([A-Z]?\d+)-(\d+)-(\d+(?:\.\d+){0,5})$/.exec(q.get('asiento')??'')
 if(!m)return null
 const p=find(m[1]),row=+m[2],seats=m[3].split('.').map(Number)
 if(!p||p.closed||row<1||row>p.rows)return null
 if(seats.some((c,i)=>c<1||c>p.cols||i&&c!==seats[i-1]+1||portal(p.l,p.s,row,c)||occupied(p.l,p.s,row,c)))return null
 const h=/^(\d{1,2})\.(\d\d)$/.exec(q.get('hora')??''),minutes=h&&+h[1]<24&&+h[2]<60?h[1]*60+ +h[2]:null
 return {l:p.l,s:p.s,row,seats,minutes}
}
// Dentro de Ticketing3D (iframe) la dirección que vale es la de la página.
export function address(route,query){
 let host=location,inner=false
 try{if(window.parent!==window&&parent.location.origin===location.origin){host=parent.location;inner=true}}catch{}
 return host.origin+host.pathname+'#'+(inner?'/'+route+'?':'')+query
}
