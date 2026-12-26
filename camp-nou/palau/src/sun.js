import {layout,key,portal,place} from './layout.js'
// Recinto cerrado: siempre con las luces encendidas y sin sol que simular.
const inside={minute:1320,x:0,y:-1,z:0,dx:0,dz:0,day:0,warm:0,night:true}
export const barcelonaNow=()=>({date:new Date().toISOString().slice(0,10),minute:0})
export const solarDay=date=>({date,at:()=>({date,...inside})})
export const exposure=()=>'',dayShare=()=>'',receivesSun=()=>false,lightAlternative=()=>null
const cached=new Map()
export function sectorPoints(l,s){
 const id=key(l,s)
 if(!cached.has(id)){
  const a=[]
  for(let r=1;r<=layout[l][s].rows;r++)for(let c=1;c<=layout[l][s].cols;c++){
   if(portal(l,s,r,c))continue
   const {x,y,z}=place(l,s,r,c)
   a.push({x,y,z,r,c})
  }
  cached.set(id,a)
 }
 return cached.get(id)
}
