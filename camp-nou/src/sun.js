import {clamp,place,layout,blocks,key,apart,portal,eyeHeight,soffit,occupied} from './layout.js'

// Centro y azimut del eje hacia Gol Sud, estimados a partir de las esquinas
// del campo de OpenStreetMap (vía 35815805). X apunta a Gol Sud y Z a Tribuna.
const rad=Math.PI/180
const lat=41.380893*rad, lon=2.12282, axis=158.094*rad
const zone=new Intl.DateTimeFormat('sv-SE',{
 timeZone:'Europe/Madrid',hourCycle:'h23',year:'numeric',month:'2-digit',
 day:'2-digit',hour:'2-digit',minute:'2-digit'
})
export function barcelonaNow(now=new Date()){
 const p=Object.fromEntries(zone.formatToParts(now).map(({type,value})=>[type,value]))
 return {date:p.year+'-'+p.month+'-'+p.day,minute:60*Number(p.hour)+Number(p.minute)}
}
export function hhmm(min){
 const pad=x=>String(x).padStart(2,'0')
 return pad(Math.floor(min/60))+':'+pad(min%60)
}
function offset(t){
 const b=barcelonaNow(new Date(t))
 return (Date.parse(b.date+'T00:00:00Z')-t)/60000+b.minute
}
let cached
export function solarDay(date){
 if(cached?.date===date)return cached
 const t=Date.parse(date+'T00:00:00Z'),y=new Date(t).getUTCFullYear()
 if(!Number.isFinite(t))throw Error('Fecha incorrecta')
 const start=Date.UTC(y,0,1), length=Date.UTC(y+1,0,1)-start
 const before=offset(t),after=offset(t+43200000)
 const summerSwitch=before<after
 function at(minute){
  minute=clamp(Math.round(minute),0,1439)
  // Los cambios de hora se resuelven en Barcelona aunque se visite
  // desde otra zona horaria. En octubre se usa la primera de las 02:00.
  if(summerSwitch&&minute>=120&&minute<180)minute+=60
  const utc=minute-(minute<180?before:after)
  // Ecuación del tiempo y declinación de NOAA, aproximación anual.
  const g=2*Math.PI*(t-start+(utc-720)*60000)/length
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g))
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g)
  const hour=((utc+eq)/4+lon-180)*rad
  const east=-Math.cos(dec)*Math.sin(hour)
  const north=Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(hour)
  const y=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(hour)
  const x=east*Math.sin(axis)+north*Math.cos(axis),z=east*Math.cos(axis)-north*Math.sin(axis)
  const slope=Math.max(y,.025),height=Math.asin(y)/rad
  const day=clamp((height+6)/14,0,1),warm=clamp(1-Math.abs(height-4)/18,0,1)
  return {date,minute,x,y,z,dx:x/slope,dz:z/slope,height,day,warm,azimuth:(Math.atan2(east,north)/rad+360)%360,night:y<=0}
 }
 const crossing=(lo,hi,rising)=>{
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if((at(mid).y>0)===rising)hi=mid
   else lo=mid
  }
  return hi
 }
 const sunrise=crossing(0,720,true),sunset=crossing(840,1439,false)
 const samples=[]
 for(let i=0;i<1440;i+=5)samples.push(at(i))
 cached={date,at,sunrise,sunset,samples}
 return cached
}

// Son las dos secciones libres de la corona troncocónica en canopy.js.
// El cálculo de visibilidad y el sombreado 3D comparten estas medidas.
export const rings=[[71.45,46,40],[54.1,54.2,48.2]]
// Borde inferior de cada voladizo. La forma implícita de curve() permite
// comprobar si un rayo sale por el hueco, también en las esquinas curvas.
// Para m = sin²(t) cos²(t), x²+z² = 1 + (4k+k²)m y x²z² = m(1+k+k²m)².
export const lips=[1,3,4,2].map(l=>{
 const {edge,lip}=soffit(l)
 const k=.411-.00398*edge
 return [lip,63.55+edge,44.3+edge,k]
})
export function insideTier(x,z,[,a,b,k]){
 const u=x/a,v=z/b
 const m=(u*u+v*v-1)/(4*k+k*k),f=1+k+k*k*m
 return m<0||m<=.25&&u*u*v*v>=m*f*f
}
export function receivesSun(p,sun,offset=eyeHeight){
 if(sun.night)return false
 for(const [h,a,b] of rings){
  const d=h-p.y-offset
  const u=(p.x+sun.dx*d)/a,v=(p.z+sun.dz*d)/b
  if(u*u+v*v>1)return false
 }
 for(const lip of lips){
  const d=lip[0]-p.y-offset
  if(d>0&&!insideTier(p.x+sun.dx*d,p.z+sun.dz*d,lip))return false
 }
 return true
}
export function exposure(p,sun){
 return sun.night?'Noche':receivesSun(p,sun)?'Al sol':'En sombra'
}
export function sunnyIntervals(p,schedule){
 const result=[]
 // Se localiza el cambio en bloques de cinco minutos y se afina al minuto.
 function first(minute,lit){
  while(minute>0&&receivesSun(p,schedule.at(minute-1))===lit)minute--
  return minute
 }
 let t
 for(const sample of schedule.samples){
  if(receivesSun(p,sample)){t??=first(sample.minute,true)}
  else if(t!=null){result.push([t,first(sample.minute,false)]);t=null}
 }
 return result
}
const cachedSeats=new Map()
export function sectorPoints(l,s){
 const id=key(l,s)
 if(!cachedSeats.has(id)){
  const a=[]
  for(let r=1;r<=layout[l][s].rows;r++)for(let c=1;c<=layout[l][s].cols;c++){
   if(portal(l,s,r,c))continue
   const {x,y,z}=place(l,s,r,c)
   a.push({x,y,z,r,c})
  }
  cachedSeats.set(id,a)
 }
 return cachedSeats.get(id)
}
export function dayShare(l,s,sun){
 if(sun.night)return 'Noche'
 const seats=sectorPoints(l,s)
 const n=seats.reduce((k,p)=>k+Number(receivesSun(p,sun)),0)
 return n===0?'En sombra':n===seats.length?'Al sol':clamp(Math.round(100*n/seats.length),1,99)+' % al sol'
}

// Una alternativa tiene que ofrecer un grupo completo, libre, contiguo
// y con la luz indicada. Se busca en el mismo bloque antes de cambiar de zona.
export function lightAlternative({l,s,n,sun},lit,allowed){
 if(sun.night)return null
 const {u,first}=layout[l][s],order=[...new Set([l,1,0,2,3,4])]
 // Primero lo más cercano a lo largo del anillo, por tramos de un sector.
 const far=p=>Math.round(apart(p.u,u))*1000+order.indexOf(p.l)*100+Math.abs(p.first-first)+apart(p.u,u)
 for(const p of blocks.filter(p=>!(p.l===l&&p.s===s)&&allowed(p.l,p.s)).map(p=>[far(p),p]).sort((a,b)=>a[0]-b[0]).map(a=>a[1])){
  let run=0,prev
  for(const q of sectorPoints(p.l,p.s)){
   if(!prev||prev.r!==q.r||prev.c!==q.c-1)run=0
   prev=q
   if(receivesSun(q,sun)!==lit||occupied(p.l,p.s,q.r,q.c)){run=0;continue}
   if(++run>=n)return {l:p.l,s:p.s}
  }
 }
 return null
}
