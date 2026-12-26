// Montajes del Palau según las imágenes del proyecto: qué pista se pone, qué gradas
// se despliegan, qué se vende y a cuánto. La geometría de cada uno está en escenas.js.
import venue from './recinto.js'
import {blocks,place,S} from './layout.js'
import {Scenes,cloth as curtain} from './escenas.js'
// Precio por grada y zona: Lateral, Gol Sud, Tribuna, Gol Nord y córner. Simulados.
const futsal=[[32,0,36,0,0],[18,12,22,12,14],[12,9,14,9,10],[55,55,65,55,55],[8,7,8,7,8],[24,24,24,24,24]]
const patines=[[28,0,32,0,0],[16,11,19,11,12],[10,8,12,8,9],[50,50,60,50,50],[7,6,7,6,7],[20,20,20,20,20]]
const hielo=[[0,0,0,0,0],[24,18,28,18,20],[15,11,17,11,12],[65,65,75,65,65],[10,9,10,9,10],[0,0,0,0,0]]
const concierto=[[0,0,0,0,0],[78,92,78,0,84],[52,0,52,0,0],[150,0,150,0,0],[0,48,0,0,42],[0,120,0,0,0]]
const centre=new Map(blocks.map(b=>[b,place(b.l,b.s,Math.ceil(b.rows/2),Math.ceil(b.cols/2)).x]))
const sides=b=>b.l!==0||b.zone===0||b.zone===2
const front=b=>b.l!==0&&centre.get(b)>curtain
const sport=(ground,goal,extra={})=>({ground,zones:['Junto a los banquillos','Detrás de la '+goal+' sur','Frente a los banquillos','Detrás de la '+goal+' norte','Vista diagonal de la pista'],...extra})
export const events=[
 {id:'basket',name:'Baloncesto',venue:sport('parqué','canasta',{zones:venue.zones})},
 // Las sillas de los fondos no caben: la pista mide 40 × 20 m.
 {id:'futsal',name:'Fútbol sala',price:futsal,open:sides,there:sides,venue:sport('terreno','portería')},
 {id:'patines',name:'Hockey patines',price:patines,open:sides,there:sides,venue:sport('terreno','portería')},
 // El hielo, de 60 × 26 m, ocupa el sitio de las sillas y de los fondos retráctiles.
 {id:'hielo',name:'Hockey hielo',price:hielo,open:b=>b.l!==0&&b.l!==5,there:b=>b.l!==0&&b.l!==5,folded:true,venue:sport('hielo','portería',{turf:'HIELO'})},
 // Un telón corta la sala: solo se vende el lado de Gol Sud, frente al escenario.
 {id:'concierto',name:'Concierto',price:concierto,open:front,there:b=>b.l!==0,show:true,venue:{
  ground:'escenario',turf:'ESCENARIO',from:'del escenario',
  zones:['A un lado del escenario','De frente al escenario','Al otro lado del escenario','','En diagonal al escenario'],
  screens:'El vídeo se reproduce en la pantalla del escenario en bucle y sin sonido.',screenHelp:'la pantalla del escenario',
  start:{l:1,s:6},
  tour:{...venue.tour,yaw:.35,label:'El escenario y el abanico de Gol Sud',sector:'107',row:9,screens:'Pantalla del escenario'},
  pins:{...venue.pins,at:[S('N'+curtain)+.9,12,S('S'+curtain)-.9]},
  view:{yaw:.72,focus:[10,0,4],screens:[[7,6.4,0]],central:false,screenZoom:1.25,smoke:[.022,.040,.115],preview:{from:[23,5.5,0],to:[7,6.4,0],size:[.27,.47,.13]}}
 }}
]
// `live` es el objeto que ya leen los demás módulos: se cambia por dentro.
const live=venue.view,shots={...live},{view:_,...base}=venue,prices=blocks.map(b=>b.price)
// Cambia textos, encuadres, precios y sectores a la venta. Devuelve el evento.
export function configure(id){
 const e=events.find(e=>e.id===id)??events[0],{view,...rest}=e.venue
 Object.assign(venue,{from:undefined},base,rest)
 for(const k in live)delete live[k]
 Object.assign(live,shots,view)
 blocks.forEach((b,i)=>{b.price=e.price?e.price[b.l][b.zone]:prices[i];b.closed=!(e.open?.(b)??true);b.absent=!(e.there?.(b)??true)})
 return e
}
export const scenes=(...a)=>new Scenes(...a)
