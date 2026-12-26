import venue from './recinto.js'
import {asset} from './assets.js'
import {barcelonaNow,solarDay,exposure,dayShare} from './sun.js'
import {setupSun,seatLight,momentLabel} from './sundial.js'
import {sectorPlan} from './sector.js'
import {WebGLRenderer} from 'three'
import {Viewer} from './view.js'
import {readNight} from './noche.js'
import {outdoors} from './exterior.js'
import {Ambience} from './sonido.js'
import {P} from './materials.js'
import {icon as I} from './icons.js'
import {encode,decode,address,eventOf} from './enlace.js'
import {events,configure} from './eventos.js'
import {areas,levels,layout,blocks,zone,wrap,clamp,place,side,occupied,proposal,nearest,code,cost,find,near,apart} from './layout.js'
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q))
const canvas=$('#scene'),root=$('#viewer'),dialog=$('#modal'),dock=$('#dock'),pins=$('#pins'),numbers=$('#numbers'),strip=$('#strip'),floor=$('#floor'),tip=$('#tip')
const spot=$('#spot')
const today=barcelonaNow().date
const summer=Number(today.slice(0,4))+(today.slice(5)>'06-21'?1:0)+'-06-21'
// El estadio se abre de noche, con las luces encendidas.
const nightTime=22*60+30,dayTime=17*60
let lowest,highest
function priceRange(){
 const list=blocks.filter(p=>!p.closed).map(p=>p.price)
 lowest=Math.floor(Math.min(...list)/5)*5;highest=Math.max(...list)
}
priceRange()
const st={tint:false,sun:solarDay(summer).at(nightTime),mode:'map',n:2,...venue.start,seats:[],row:1,focus:null,flat:false,exterior:false,screens:true,crowd:true,max:highest,level:-1,grid:false,event:events[0]?.id}
let view,drag,renderer,hover,toastTimer,zoneHover,reference=0,gl=true,tour=null,plan=null
const dial=setupSun(st,()=>{
 view?.setSun(st.sun)
 st.tint=st.sun.day>.5
 paintSwitch()
 if(st.grid){plan?.clear();plan?.light()}
 else if(atMap())updateZoneLight()
 else if(isEye())announceSeat()
})
const dark=()=>st.sun.day<.5
// Añade la exposición al sol donde la hay.
const lit=(text,f,...a)=>venue.sun?text+' · '+f(...a):text
// La copia autónoma va sin sonido: pesaría el doble.
const sound=window.CAMP_ASSETS?null:new Ambience(asset('ambiente.m4a'),paintSound)
const soundLabel=()=>sound.on?'Silenciar el ambiente':'Activar el sonido ambiente'
function paintSound(){
 const b=$('#controls [data-action=sound]')
 if(!b)return
 b.innerHTML=I(sound.on?'sound':'mute')
 b.title=soundLabel();b.setAttribute('aria-label',b.title)
 if(sound.failed)b.hidden=true
}
function paintSwitch(){
 const b=$('#controls [data-action=light]')
 if(!b)return
 b.innerHTML=I(dark()?'sun':'moon')
 b.title=dark()?'Ver de día':'Ver de noche';b.setAttribute('aria-label',b.title)
}
const euros=n=>n+' €'
const btn=(a,t,cls='',attrs='')=>'<button data-action="'+a+'" class="'+cls+'" '+attrs+'>'+t+'</button>'
const ico=(a,i,t,cls='circle',attrs='')=>btn(a,I(i),cls,'title="'+t+'" aria-label="'+t+'" '+attrs)
const off=x=>x?'disabled':''
const allowed=(l,s)=>!layout[l][s].closed&&(st.level<0||l===st.level)&&cost(l,s)<=st.max
const filtered=()=>st.level!==-1||st.max<highest
const atMap=()=>st.mode==='map'
const isEye=()=>st.mode==='eye'
const activeSeat=()=>st.focus??st.seats[0]
const groupPrice=()=>cost(st.l,st.s)*st.seats.length
const fullGroup=()=>st.seats.length===st.n
function say(t){$('#live').textContent=t}
function note(t){const e=$('#toast');clearTimeout(toastTimer);e.textContent=t;e.hidden=false;toastTimer=setTimeout(()=>e.hidden=true,3200)}
// Sector más barato de una zona, el más centrado de los que tienen ese precio.
// El córner se representa con el que queda entre Lateral y Gol Sud.
function cheapest(z){
 const u=z===4?7:z*12
 return blocks.filter(p=>p.zone===z&&allowed(p.l,p.s)).sort((a,b)=>a.price-b.price||apart(a.u,u)-apart(b.u,u))[0]
}
function highlight(){
 view?.chairs.filter(allowed,(l,s)=>zoneHover!==undefined?zone(l,s)===zoneHover&&l===cheapest(zoneHover)?.l:(l===hover?.l&&s===hover?.s))
 view?.draw()
}
const countHTML=()=>'<div class="counter">'+ico('less','minus','Quitar una entrada','',off(st.n<=1))+'<b aria-live="polite">'+st.n+'</b>'+ico('more','plus','Añadir una entrada','',off(st.n>=6))+'</div>'
function render(){
 tip.hidden=true
 root.dataset.mode=st.mode
 sound?.at(isEye()?'eye':st.grid?'seats':st.exterior?'outside':'map')
 dial.close()
 root.classList.toggle('inSector',st.grid)
 if(!st.grid){plan=null;floor.className='';floor.innerHTML=''}
 root.querySelector('header').inert=st.grid||!!tour
 canvas.inert=!!tour
 canvas.setAttribute('aria-label',st.grid?'Butacas 3D del sector '+code(st.l,st.s)+'. Usa las flechas y pulsa Intro para sentarte.':venue.model+'. Usa las flechas para girar y las teclas más y menos para ampliar.')
 root.classList.toggle('outside',st.exterior&&atMap())
 root.classList.toggle('model',!!view?.outside?.shell&&atMap())
 $('[data-action=tour]').hidden=!gl||!atMap()
 $('[data-action=media]').hidden=!gl
 $('[data-action=media]').classList.toggle('hasVideo',!!view?.boards.video?.own)
 $('#steps').innerHTML=['Sector','Butaca','Vista','Resumen'].map((t,i)=>{
  let k=atMap()?0:isEye()?2:1,act=['home','backSeats','eye','summary'][i]
  return (i?'<em></em>':'')+btn(act,'<b>'+(i<k?I('check',15):i+1)+'</b>'+t,i===k?'current':i<k?'done':'',i===k?'aria-current="step"':off(i>=2&&!fullGroup()||atMap()&&i>0))
 }).join('')
 const switcher=(a,icon,text,sel)=>btn(a,I(icon,17)+text,sel?'on':'','aria-pressed="'+sel+'"')
 $('#lower').innerHTML=atMap()&&gl?'<div class="switch">'+switcher('3d','cube','3D',!st.flat&&!st.exterior)+switcher('2d','map','2D',st.flat)+(venue.outside?switcher('outside','stadium','Exterior',st.exterior):'')+'</div>':isEye()?'<div class="switch">'+switcher('roof','stadium',st.roof?venue.look:'Cubierta',!!st.roof&&!st.display)+switcher('screens','screen','Ver pantalla',!!st.display&&!!st.screens)+'</div>':''
 $('#controls').innerHTML=(gl&&!st.grid?'<div class="toolbox">'+ico('zoomIn','plus','Acercar','')+'<i></i>'+ico('zoomOut','minus','Alejar','')+'</div>'+ico('reset','reset','Recentrar')+(venue.sun?ico('light',dark()?'sun':'moon',dark()?'Ver de día':'Ver de noche'):st.exterior&&atMap()&&view.outside?ico('dusk',view.outside.night?'sun':'moon',view.outside.night?'Ver de día':'Ver de noche'):''):'')+(isEye()?ico('crowd','people',st.crowd?'Vaciar las gradas':'Llenar las gradas',st.crowd?'circle on':'circle','aria-pressed="'+st.crowd+'"'):'')+(sound&&!sound.failed?ico('sound',sound.on?'sound':'mute',soundLabel()):'')+ico('full',document.fullscreenElement?'exit':'full','Pantalla completa')
 pins.innerHTML='';numbers.innerHTML='';strip.innerHTML=atMap()&&events.length&&!st.exterior?eventBar():''
 if(strip.innerHTML)$('.events .on').scrollIntoView({block:'nearest',inline:'center'})
 floor.hidden=gl&&!st.grid
 if(atMap())renderMap()
 else if(st.grid){dock.innerHTML='';renderPlan()}
 else renderSeats()
 dial.refresh()
 view?.draw()
}
const eventBar=()=>'<div class="events" role="group" aria-label="Evento">'+events.map(e=>btn('event',e.name,e.id===st.event?'on':'','data-event="'+e.id+'" aria-pressed="'+(e.id===st.event)+'"')).join('')+'</div>'
const eventName=id=>events.find(e=>e.id===id)?.name
// Cambia la pista, las gradas que se venden y los precios.
function setEvent(id){
 if(id===st.event||!events.some(e=>e.id===id))return
 st.event=id
 const e=configure(id)
 priceRange()
 Object.assign(st,{...venue.start,max:highest,level:-1,seats:[],row:1,focus:null})
 view?.scenes.show(e,layout)
}
function changeEvent(id){
 if(id===st.event)return
 clearHover();setEvent(id)
 if(view){view.yaw=venue.view.yaw;view.pitch=view.defaultPitch();view.zoom=1}
 render();highlight();fly(900)
 say(eventName(id)+'. Entradas desde '+euros(Math.min(...blocks.filter(p=>!p.closed).map(p=>p.price))))
}
function renderMap(){
 if(st.exterior){
  dock.innerHTML='<div class="hint">'+I('orbit',18)+'Arrastra para recorrer el exterior</div><div class="dock facadebar">'+btn('front',I('stadium',18)+'Fachada','secondary')+btn('overhead',I('orbit',19)+'Cubierta','secondary')+btn('3d',I('seat',18)+'Elegir zona','primary')+'</div>'
  return
 }
 let panels=[0,1,2,3].map(z=>{
  const p=cheapest(z)
  if(!p)return ''
  return '<div class="anchor" data-z="'+z+'"><svg width="1" height="1" aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0"/></svg><i class="dot"></i>'+btn('area','<strong>'+areas[z]+'</strong><span>Desde <b>'+euros(p.price)+'</b></span>','tag','data-z="'+z+'"')+'</div>'
 }).join('')
 pins.innerHTML=gl?panels:''
 const hint=!gl||st.flat?'Elige un sector para ver todas sus butacas':'Arrastra para girar · Pulsa un sector para ver sus butacas'
 dock.innerHTML='<div class="hint">'+I('orbit',18)+hint+'</div><div class="dock mapdock"><span class="row">'+I('ticket',22)+'Entradas</span>'+countHTML()+'<div class="divider"></div>'+btn('filters',I('filter',18)+'<span>Filtros</span>','filter'+(filtered()?' active':''),'aria-label="Filtros"')+btn('list',I('list',18)+'Ver zonas','primary')+'</div>'
 if(!gl)fallbackMap()
 updateZoneLight()
 for(let el of $$('.anchor button')){
  el.onpointerenter=()=>{clearHover();zoneHover=+el.dataset.z;highlight();markZone(zoneHover)}
  el.onpointerleave=()=>clearHover()
 }
}
function project(v){
 if(tour)return
 if(st.grid)return plan?.project?.(v,hover)
 if(!atMap())return
 const pin=venue.pins,origin=v.screen([0,pin.center,0])
 for(let el of $$('.anchor')){
  const z=+el.dataset.z,b=el.querySelector('button'),line=el.querySelector('line')
  const [d,high]=z===2?pin.tribune:[pin.d,pin.y]
  let u=z*12
  if(z===2)u+=st.flat||Math.cos(v.yaw)>0?3.26:-3.24
  if(pin.at)u=pin.at[z]
  let a=v.screen(P(u,d,high)),edge=v.screen(P(u,...pin.edges?.[z]??pin.edge))
  const x=a.x-origin.x,y=a.y-origin.y
  let w=b.offsetWidth,h=b.offsetHeight
  const hor=Math.abs(x)>1.45*Math.abs(y)
  let tx=edge.x,ty=edge.y
  if(hor){tx+=Math.sign(x)*(v.mobile?-24:w*.58);ty+=Math.sign(y)*(v.mobile?27:4)}
  else{ty+=y<0?-(v.mobile?32:4):v.mobile?91:80;tx+=x*.07
   if(!v.mobile&&z===2&&y>0&&!st.flat)tx+=Math.sign(x||1)*Math.min(83,v.w*.065)}
  if(z===2&&!hor){
   tx+=Math.sign(x||1)*Math.min(52,v.w*.044)
   ty=y<0?edge.y-27:edge.y+74
  }
  const dist=Math.hypot(tx-a.x,ty-a.y)
  if(dist<50){ty=a.y+Math.sign(y)*68}
  tx=clamp(tx,w/2+(v.mobile?10:22),v.w-w/2-(v.mobile?10:22))
  const short=v.h<620&&v.w>v.h
  const head=events.length?(short?40:v.mobile?14:66):0
  ty=clamp(ty,h/2+head+(short?33:v.mobile?109:76),v.h-h/2-(short?68:v.mobile?178:Math.max(136,v.h*.0315+117)))
  if(v.mobile&&hor&&!short)ty=clamp(ty,h/2+head+122,v.h-h/2-187)
  el.style.transform='translate('+a.x.toFixed(1)+'px,'+a.y.toFixed(1)+'px)'
  b.style.left=(tx-a.x-w/2)+'px';b.style.top=(ty-a.y-h/2)+'px'
  line.setAttribute('x2',tx-a.x);line.setAttribute('y2',ty-a.y)
  el.style.visibility=!a.vis||a.x<-10||a.y<-10||a.x>v.w+10||a.y>v.h+10?'hidden':'visible'
 }
}
async function load(){
 $$('[data-icon]').forEach(i=>i.outerHTML=I(i.dataset.icon))
 const crest=$('#crest');await crest.decode().catch(()=>{})
 try{
  renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  outdoors.fetch()
  const pixels=await readNight(asset('noche.webp')).catch(e=>{console.warn(e);return null})
  view=new Viewer(canvas,crest,st,project,renderer,pixels)
  await view.outside?.house().catch(e=>console.warn(e))
  view.settle()
 }catch(err){console.error(err);gl=false;canvas.hidden=true;st.flat=true}
 if(gl)openLink()
 render()
 if(!gl)note('WebGL 2 no está disponible. Se ha activado la vista simplificada.')
 requestAnimationFrame(()=>requestAnimationFrame(()=>{$('#loader').style.opacity=0;setTimeout(()=>$('#loader')?.remove(),500)}))
}
window.addEventListener('resize',()=>{plan?.fit();if(view){clearHover();view.size()}})
load()
function select(name,arr,chosen,label){
 return '<label class="picker"><select id="'+name+'" aria-label="'+label+'">'+arr.map(([k,t,d])=>'<option value="'+k+'" '+(chosen==k?'selected ':'')+off(d)+'>'+t+'</option>').join('')+'</select>'+I('down',15)+'</label>'
}
function groupLabel(){
 if(!st.seats.length)return 'Elige '+st.n+(st.n===1?' asiento':' asientos')
 const contiguous=st.seats.at(-1)-st.seats[0]+1===st.seats.length
 return (st.seats.length===1?'Butaca ':'Butacas ')+(contiguous&&st.seats.length>2?st.seats[0]+'–'+st.seats.at(-1):st.seats.join(', '))
}
function renderPlan(){
 const {l,s}=st
 const sectorsHere=layout[l].filter(p=>allowed(l,p.s))
 const sector=select('sector',sectorsHere.map(p=>[p.s,p.side+' · '+p.code]),s,'Sector')
 const tier=select('tier',levels.filter(e=>layout[e.id].some(p=>allowed(e.id,p.s))).map(e=>[e.id,e.name]),l,'Grada')
 plan=sectorPlan(floor,st,{group:availableGroup,showTip,hideTip:()=>tip.hidden=true,choose,allowed,go,selector:sector+tier,quantity:countHTML(),webgl:gl,view,paint,clearHover,overSeat,say})
 say(side(l,s)+', sector '+code(l,s)+', '+layout[l][s].rows+' filas. Elige una butaca.')
}
function moveSector(dir){
 const list=layout[st.l].map(p=>p.s).filter(s=>allowed(st.l,s))
 if(list.length>1)go(st.l,list[wrap(list.indexOf(st.s)+dir,list.length)])
}
function renderSeats(){
 const {l,s,row:r,seats}=st
 if(!isEye())return
 const change=btn('home',I('left',16)+'Sectores','pill back')
 const selector='<div class="eyeheading"><strong>'+side(l,s)+' · '+code(l,s)+'</strong><span>Fila '+r+'</span>'+select('eyeSeat',seats.map(c=>[c,'Butaca '+c]),activeSeat(),'Cambiar vista de butaca')+'</div>'
 const saved=compared.length
 strip.innerHTML=change+selector+btn('compare',I('compare',17)+'<span>Comparar</span>'+(saved?'<b>'+saved+'</b>':''),'pill','aria-label="Comparar esta butaca con otra'+(saved?', '+saved+(saved===1?' guardada':' guardadas'):'')+'"')+ico('share','share','Compartir esta butaca','pill shareSeat')
 const hint='<div class="hint">'+I('orbit',18)+'Arrastra para mirar · Pulsa otra butaca para cambiar</div>'
 const info='<div class="amount"><div>'+groupLabel()+'</div><small>'+seats.length+' × '+euros(cost(l,s))+' <span>·</span> <b>'+euros(groupPrice())+'</b></small></div>'
 dock.innerHTML=hint+'<div class="dock seatsdock">'+info+'<div class="actions">'+btn('backSeats',I('seat',19)+'Cambiar asientos','secondary')+btn('summary','Resumen','primary',off(!fullGroup()))+'</div></div>'
 announceSeat()
}
// Comparación: hasta tres butacas, con la foto de lo que se ve desde cada una.
const compared=[],most=3
const seatId=p=>[p.event,p.l,p.s,p.row,p.focus].join('/')
function keepSeat(){
 const {l,s,row,seats,focus,n}=st,p={l,s,row,seats:[...seats],focus:activeSeat(),n,event:st.event}
 p.id=seatId(p);p.photo=view.photo(640,420)
 const {x,y,z}=place(l,s,row,p.focus)
 const [fx,fz]=venue.view.focus??[0,0]
 p.away=Math.round(Math.hypot(x-fx,y,z-fz));p.price=cost(l,s);p.side=side(l,s);p.eventName=eventName(p.event);p.from=venue.from??'del centro'
 const at=compared.findIndex(q=>q.id===p.id)
 if(at>=0)compared[at]=p
 else{compared.push(p);if(compared.length>most)compared.shift()}
}
function compare(){
 const cheap=Math.min(...compared.map(p=>p.price)),close=Math.min(...compared.map(p=>p.away)),many=compared.length>1
 const here=isEye()?seatId({...st,focus:activeSeat()}):''
 const cards=compared.map((p,i)=>'<article><img src="'+p.photo+'" alt="Vista desde el sector '+code(p.l,p.s)+', fila '+p.row+', butaca '+p.focus+'"><div class="between"><h3>'+side(p.l,p.s)+' · '+code(p.l,p.s)+'</h3><strong>'+euros(p.price)+'</strong></div><p>'+(p.eventName?p.eventName+' · ':'')+'Fila '+p.row+' · Butaca '+p.focus+'</p><p>'+(many&&p.price===cheap&&compared.some(q=>q.price>cheap)?'<mark>La más barata</mark>':'')+(many&&p.away===close&&compared.some(q=>q.away>close)?'<mark>La más cercana</mark>':'')+'A '+p.away+' m '+p.from+'</p><div class="actions">'+(p.id===here?'<span class="here">'+I('eye',16)+'Estás aquí</span>':btn('compareGo','Sentarme aquí','secondary','data-i="'+i+'"'))+ico('compareDrop','trash','Quitar de la comparación','circle','data-i="'+i+'"')+'</div></article>').join('')
 const free=compared.length<most?'<article class="slot">'+btn('compareMore',I('plus',22)+(many?'Añadir otra butaca':'Elegir otra butaca'),'')+'</article>':''
 pop('compare','Comparar butacas','<div class="cards">'+cards+free+'</div>',many?'Lo que se ve de frente desde cada una':'Elige otra butaca y pulsa de nuevo «Comparar»')
}
function sitAt({l,s,seats,focus,row,n,event}){
 dialog.close()
 if(event)setEvent(event)
 Object.assign(st,{n,level:-1,max:highest,l,s,row,seats:[...seats],focus})
 choose(focus,row,l,s)
}
// En el móvil se abre el menú de compartir; en el ordenador se copia el enlace.
async function share(button){
 const url=address(venue.route,encode({...st,event:st.event===events[0]?.id?null:st.event,minutes:venue.sun?st.sun.minute:null}))
 const title=venue.name+' · '+(events.length?eventName(st.event)+' · ':'')+'Sector '+code(st.l,st.s)+', fila '+st.row
 if(navigator.share&&matchMedia('(pointer:coarse)').matches){
  try{await navigator.share({title,url});return}
  catch(e){if(e.name==='AbortError')return}
 }
 try{
  await navigator.clipboard.writeText(url)
  if(dialog.open&&button)button.innerHTML=I('check',18)+'Copiado'
  else note('Enlace copiado: abre esta misma vista')
  say('Enlace copiado')
 }catch{
  pop('share','Compartir esta butaca','<p>Copia este enlace. Abre esta misma vista.</p><input id="seatLink" readonly aria-label="Enlace a la butaca" value="'+url.replace(/&/g,'&amp;')+'">')
  $('#seatLink').select()
 }
}
// Un enlace compartido abre directamente la vista desde la butaca.
function openLink(){
 const text=location.hash.slice(1),wanted=eventOf(text)
 if(wanted){setEvent(wanted);view.yaw=venue.view.yaw;view.update()}
 if(!text.includes('asiento='))return
 const p=decode(text)
 if(!p)return note('Ese enlace no lleva a una butaca disponible.')
 Object.assign(st,{l:p.l,s:p.s,row:p.row,seats:p.seats,focus:p.seats[0],n:p.seats.length,mode:'eye',grid:false})
 if(p.minutes!=null&&venue.sun)dial.go(p.minutes)
 view.chairs.setDetail(p.l,p.s)
 paint();view.update()
}
function announceSeat(){
 const {s,l,row,focus,sun}=st
 say([side(l,s),'sector '+code(l,s),'fila '+row,'butaca '+focus,...venue.sun?[momentLabel(sun),seatLight(st)]:[],euros(groupPrice())].join(', '))
}
function updateZoneLight(){
 for(const el of $$('.anchor button')){
  const p=cheapest(+el.dataset.z)
  if(p)el.title=lit('Sector '+p.code,dayShare,p.l,p.s,st.sun)
 }
}
function fallbackMap(){
 floor.innerHTML='<div class="basic"><img alt="'+venue.inside+'" src="'+image(venue.main)+'"><div>'+areas.map((a,z)=>{
  const p=cheapest(z)
  return !p?'':btn('area',a+' · '+euros(p.price),'pill','data-z="'+z+'"')
 }).join('')+'</div></div>'
}
function paint(hi=[],over=null){
 if(!view||atMap())return
 view.chairs.full=isEye()&&st.crowd
 view.chairs.paint(st.row,st.seats,hi,isEye()||st.grid,over);view.draw()
}
function fly(ms,kind=''){
 if(!view)return
 root.classList.toggle('flying',!!kind&&kind!=='focus')
 view.update(ms,kind,()=>{root.classList.remove('flying');if(atMap()){view.chairs.setDetail();view.draw()}})
}
function clearHover(){
 view?.chairs.clearMark()
 spot.hidden=true
 hover=null;zoneHover=undefined
 tip.hidden=true;canvas.style.cursor=''
 $$('.hit').forEach(el=>el.classList.remove('hit'))
 if(atMap())highlight();else paint()
}
function go(l,s,r,c){
 if(!allowed(l,s))return note('Esta zona queda fuera de tus filtros.')
 const wasMap=atMap()
 dialog.close()
 clearHover()
 // Solo el recorrido automático lleva una propuesta. En la selección
 // manual aún no hay fila, butaca ni acceso al resumen.
 const pick=tour?proposal(l,s,st.n,r,c):{row:0,seats:[],focus:null}
 Object.assign(st,{l,s,mode:'seats',grid:!tour,...pick,roof:false,display:false})
 if(view){
  view.resetSection()
  view.slide=0;view.closeZoom=tour?1.22:1;view.eyeZoom=1;view.pan=0;view.tilt=0
  view.chairs.filter(()=>true,()=>false)
  view.chairs.setDetail(l,s)
 }
 paint();render()
 if(wasMap)fly(tour?3300:1680,'in')
 else if(view)fly(clamp(470+view.current.p.distanceTo(view.pose().p)*5,470,1400),'focus')
}
function home(){
 if(atMap())return reset()
 say('Vista general del '+venue.noun)
 dialog.close()
 clearHover()
 const wasPlan=st.grid
 st.mode='map';st.grid=false;st.seats=[];st.focus=null
 render();highlight();fly(wasPlan?1440:1740,'out')
}
function availableGroup(l,s,r,c){
 if(!allowed(l,s)||occupied(l,s,r,c))return []
 if(st.l===l&&st.s===s&&st.row===r&&st.seats.includes(c))return st.seats
 return nearest(l,s,r,st.n,c,true)
}
function choose(c,r=st.row,l=st.l,s=st.s){
 if(!allowed(l,s))return note('Esta zona queda fuera de tus filtros.')
 if(occupied(l,s,r,c))return note('Esta butaca está ocupada.')
 const seats=availableGroup(l,s,r,c)
 if(!seats.length)return note('No quedan '+st.n+' butacas juntas aquí. Prueba en otra fila.')
 const moving=isEye(),wasPlan=st.grid
 const distance=moving?view.current.p.distanceTo(place(l,s,r,c)):0
 clearHover()
 Object.assign(st,{l,s,row:r,seats,focus:c,roof:false,display:false})
 if(view){
  view.slide=0
  view.chairs.setDetail(l,s)
  if(gl){
   st.mode='eye';st.grid=false
   view.pan=view.tilt=0;view.eyeZoom=1
  }
 }
 paint();render()
 if(!gl)return
 if(moving)fly(clamp(300+Math.sqrt(distance)*78,330,1340),'hop')
 else if(wasPlan)fly(1860,'sit')
 else fly(830,'turn')
}
function changeView(eye){
 if(!gl||atMap()||eye===isEye()||eye&&!fullGroup())return
 st.mode=eye?'eye':'seats'
 st.grid=!eye&&!tour
 if(eye){st.roof=st.display=false;view.pan=0;view.tilt=0;view.eyeZoom=1}
 else{view.slide=0;view.resetSection()}
 clearHover();render();fly(tour?1190:eye?1860:1550,tour?'turn':eye?'sit':'plan')
}
// Encuadres de la vista exterior: [giro, inclinación, zoom].
const outer={start:[.094,-.023,1],front:[.012,-.068,1.22],top:[-.36,1.04,.94],...venue.view.outer}
const frame=([yaw,pitch,zoom])=>Object.assign(view,{yaw,pitch,zoom})
function reset(){
 if(!view)return
 if(atMap())frame(st.exterior?outer.start:[venue.view.yaw,view.defaultPitch(),1])
 else if(isEye()){view.pan=0;view.tilt=0;view.eyeZoom=1;st.roof=st.display=false;render()}
 else{view.slide=0;view.closeZoom=1}
 clearHover();fly(520)
}
function zoom(f,smooth=true,x,y){
 if(!view||tour||view.anim?.kind)return
 if(st.grid){clearHover();view.sectionZoom(f,x,y,smooth);return}
 if(atMap())view.zoom=clamp(view.zoom*f,.73,3)
 else if(isEye())view.eyeZoom=clamp(view.eyeZoom*f,.79,2.1)
 else view.closeZoom=clamp(view.closeZoom*f,.68,1.8)
 clearHover();fly(smooth?240:0)
}
const image=k=>asset(k+'.webp')
const {photos}=venue
const closeButton=()=>ico('close','close','Cerrar')
function pop(type,title,html,subtitle=''){
 dialog.className=type
 dialog.innerHTML='<div class="topline"><div><h2 id="modalTitle">'+title+'</h2>'+(subtitle?'<p>'+subtitle+'</p>':'')+'</div>'+closeButton()+'</div>'+html
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function timeLabel(seconds){
 const t=Math.floor(seconds)||0
 return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
function videoTime(){
 if(!view?.preview||!dialog.open)return
 const video=view.boards.video
 if(!video||!Number.isFinite(video.duration))return
 const slider=$('#videoTime')
 slider.max=video.duration
 slider.value=video.currentTime
 $('#timing').textContent=timeLabel(video.currentTime)+' / '+timeLabel(video.duration)
}
function updateMedia(error=''){
 const board=view.boards
 st.screens=board.enabled
 if(!view.preview||!dialog.open)return
 const {video,enabled,paused,fill,pending}=board
 $('#screenStatus').textContent=pending?'Abriendo vídeo…':video?board.name:enabled?'Escudo del FC Barcelona':'Pantallas apagadas'
 $('#screenStatus').title=video?board.name:''
 $('#mediaError').hidden=!error
 $('#mediaError').textContent=error
 $('#videoTools').hidden=!video
 $('#videoTools .videoFit').hidden=!video?.own
 $('#videoToggle').innerHTML=paused||!enabled?I('play',18):I('pause',18)
 $('#videoToggle').title=paused||!enabled?'Reproducir':'Pausar'
 $('#videoToggle').setAttribute('aria-label',$('#videoToggle').title)
 $('#fitVideo').value=fill?'fill':'fit'
 $('#power').textContent=enabled?'Apagar':'Encender'
 $('#power').setAttribute('aria-pressed',String(enabled))
 $('#pickFile').innerHTML=I('film',19)+(video?.own?'Cambiar vídeo':'Elegir vídeo')
 $('#pickFile').className=video?.own?'secondary':'primary'
 $('#mediaDone').className=video?.own?'primary':'secondary'
 videoTime()
 view.update()
}
function openMedia(){
 if(!view)return
 clearHover()
 root.classList.add('programming')
 view.preview=true
 const board=view.boards
 if(!board.video)view.screens(true)
 const info='<div class="mediaSource">'+I('screen',18)+'<span id="screenStatus"></span>'+btn('power','','power','id="power"')+'</div>'
 const input='<input type="file" id="videoFile" accept="video/*,.mp4,.webm,.mov,.m4v" hidden>'
 const playback='<div id="videoTools" hidden><div class="videoTrack">'+btn('toggleVideo',I('play',18),'circle','id="videoToggle" aria-label="Reproducir"')+'<input type="range" id="videoTime" aria-label="Posición del vídeo" min="0" step=".01" value="0" max="1"><span id="timing"></span></div><div class="videoFit">'+select('fitVideo',[['fit','Ajustar al marco'],['fill','Rellenar pantalla']],board.fill?'fill':'fit','Encuadre del vídeo')+btn('removeVideo',I('trash',15)+'Volver al del club','removeVideo')+'</div></div>'
 const actions='<div class="actions">'+btn('videoFile','','primary','id="pickFile" autofocus')+btn('close','Listo','secondary','id="mediaDone"')+'</div>'
 pop('media','Pantallas del '+venue.noun,info+input+playback+'<p class="mediaNote">'+venue.screens+' Si eliges uno tuyo, se queda en esta pestaña hasta que la recargues.</p><p id="mediaError" role="alert" hidden></p>'+actions)
 $('#videoFile').onchange=e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(file)board.load(file)
 }
 $('#fitVideo').onchange=e=>board.setFit(e.target.value==='fill')
 $('#videoTime').oninput=e=>{
  if(board.video)board.video.currentTime=+e.target.value
  videoTime()
 }
 board.onTime=videoTime
 board.onChange=updateMedia
 updateMedia()
}
function closeMedia(){
 if(view.boards.pending?.own){view.boards.cancel();view.boards.sync()}
 root.classList.remove('programming')
 view.preview=false
 if(isEye()&&st.screens){
  st.roof=st.display=true;view.aimRoof(true,true)
 }
 render();view.update()
}
document.addEventListener('visibilitychange',()=>{
 if(!view)return
 if(document.hidden)view.boards.setVisible(false)
 else view.draw()
})

function gallery(i){
 reference=wrap(i,photos.length)
 const [k,desc]=photos[reference]
 pop('gallery',venue.name,'<div class="photo"><img alt="'+desc+'" src="'+image(k)+'">'+ico('prev','left','Imagen anterior')+ico('next','right','Imagen siguiente')+'</div><div class="between"><b>'+desc+'</b><small>'+(reference+1)+' / '+photos.length+'</small></div><div class="thumbs">'+photos.map(([t,d],j)=>btn('photo','<img alt="'+d+'" src="'+image(t)+'">',j===reference?'selected':'','data-i="'+j+'"')).join('')+'</div>','Imágenes del proyecto')
}
function help(){
 const guidance=[
  ['cube','Elige un sector',gl?'Gira la maqueta y pulsa en la grada. La cámara se coloca frente al sector y muestra todas las filas. También puedes entrar desde una etiqueta o desde «Ver zonas».':'Tu navegador necesita WebGL 2 para mostrar el '+venue.noun+' en 3D. En la vista simplificada puedes elegir una zona y consultar las butacas.'],
  ['seat','Elige tu butaca',gl?'La fila 1 es la más próxima al '+venue.ground+'. Usa «Filas» para acercarte a una fila o amplía con +, la rueda o dos dedos. Pulsa una butaca libre y la cámara te llevará hasta ella. La cruz indica ocupación y el guion indica que el grupo no cabe.':'Pulsa una butaca libre para seleccionarla. Si vas en grupo, las plazas se asignan juntas en la misma fila.'],
  ...(venue.sun?[['sun','Simula el sol y la sombra','Cambia la fecha y la hora local de Barcelona. El naranja indica sol directo y el azul, sombra. El cálculo supone cielo despejado y la cubierta terminada.'+(gl?' Desactiva «Sol y sombra» para recuperar los colores del estadio.':'')]]:[]),
  ...(gl?[
   ['eye','Mira alrededor','Arrastra para girar y pulsa otra butaca libre para cambiarte. '+(venue.sun?'Pulsa la hora para consultar cuándo recibiría sol tu asiento. ':'')+'«Cambiar asientos» vuelve a mostrar el sector de frente.'],
   ['screen','Pantallas','Elige un vídeo local para reproducirlo en bucle y sin sonido en '+venue.screenHelp+'.']
  ]:[])
 ]
 pop('help','Cómo elegir tus entradas',guidance.map(([ico,title,text])=>'<section>'+I(ico,24)+'<div><h3>'+title+'</h3><p>'+text+'</p></div></section>').join('')+'<div class="notice">'+I('info',19)+'<p>'+venue.notice+'</p></div>')
}
function list(){
 const desc=venue.zones
 const rows=areas.map((a,z)=>{
  const p=cheapest(z)
  if(!p)return ''
  return btn('area','<div class="zonepic z'+z+'"><i></i></div><span class="data"><b>'+a+'</b><small>'+desc[z]+'</small></span><span class="cost"><small>Desde</small>'+euros(p.price)+'</span>'+I('right',17),'entry','data-z="'+z+'"')
 }).join('')
 pop('zones','Elige una zona','<div class="entries">'+rows+'</div><div class="between"><small>Precio por entrada · Simulación</small>'+btn('filters',I('filter',17)+'Filtros','pill')+'</div>',st.n+(st.n===1?' entrada':' entradas juntas'))
}
function area(z){
 const p=cheapest(z)
 if(p)go(p.l,p.s)
}
function filters(){
 const levelsUI=[[-1,'Todas'],...levels.filter(l=>layout[l.id].some(p=>!p.closed)).map(l=>[l.id,l.name])]
 pop('filters','Filtros','<div class="between"><label for="price">Máximo por entrada</label><b id="money">'+euros(st.max)+'</b></div><input id="price" type="range" min="'+lowest+'" max="'+highest+'" step="5" value="'+st.max+'"><div class="between"><small>'+euros(lowest)+'</small><small>'+euros(highest)+'</small></div><h3>Grada</h3><div class="choices">'+levelsUI.map(([i,t])=>btn('opt',t,'pill','data-l="'+i+'" aria-pressed="'+(i===st.level)+'"')).join('')+'</div><div class="actions">'+btn('clear','Limpiar','secondary')+btn('apply','Aplicar filtros','primary')+'</div>')
 document.querySelector('#price').oninput=updateFilters
 updateFilters()
}
function updateFilters(){
 let max=+$('#price').value
 let l=+$('.choices [aria-pressed=true]').dataset.l
 $('#money').textContent=euros(max)
 let total=areas.filter((a,z)=>blocks.some(p=>!p.closed&&p.zone===z&&(l===-1||l===p.l)&&p.price<=max)).length
 let apply=$('[data-action=apply]')
 apply.textContent=total?(total===1?'Ver 1 zona':'Ver '+total+' zonas'):'Sin zonas'
 apply.disabled=!total
}
function summary(){
 if(!fullGroup()||atMap())return
 let {l,s,row:r,n}=st
 const [shot,about]=gl&&isEye()&&st.event!==events[0]?.id?[view.photo(720,360),'Vista desde la butaca']:[image(venue.cover[0]),venue.cover[1]]
 let ticket='<div class="ticketimage"><img alt="'+about+'" src="'+shot+'"><div><b>'+(events.length?eventName(st.event)+' · ':'')+venue.name+'</b><span>'+side(l,s)+' · '+layout[l][s].name+'</span></div></div>'
 if(venue.sun)ticket+='<div class="ticketSun">'+I(st.sun.night?'moon':seatLight(st)==='En sombra'?'shade':'sun',18)+momentLabel(st.sun)+' · '+st.seats.map(c=>'N.º '+c+' '+seatLight(st,c).toLowerCase()).join(' · ')+'</div>'
 let cols=[['Sector',code(l,s)],['Fila',r],['Butaca'+(n>1?'s':''),st.seats.join(', ')]]
 ticket+='<div class="ticketdata">'+cols.map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('')+'</div>'
 ticket+='<div class="between"><span>'+n+(n===1?' entrada':' entradas')+' × '+euros(cost(l,s))+'</span><strong>'+euros(groupPrice())+'</strong></div>'
 pop('summary','Tu selección',ticket+'<div class="notice">'+I('info',19)+'<p>Simulación sin reserva ni pago. Las vistas y los precios son orientativos.</p></div><div class="actions">'+btn('share',I('share',18)+'Compartir','secondary')+btn('save',I('save',18)+'Guardar','primary')+'</div>')
}
function save(){
 const {l,s,row:r,n}=st
 const text=[venue.name.toUpperCase(),'Resumen de la selección',...events.length?[eventName(st.event)]:[],'',side(l,s)+' · '+layout[l][s].name,'Sector '+code(l,s)+' · Fila '+r,groupLabel(),...venue.sun?[momentLabel(st.sun)+' · Barcelona',...st.seats.map(c=>'Butaca '+c+' · '+seatLight(st,c))]:[],n+' × '+euros(cost(l,s))+' = '+euros(groupPrice()),'','Simulación. Este resumen no es una entrada ni confirma una reserva.'].join('\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}))
 a.download=venue.file+'-'+code(l,s)+'-fila-'+r+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]')
 if(!b||b.disabled)return
 const {action:a,z,i}=b.dataset
 if(tour&&a!=='stopTour'||!tour&&view?.anim?.kind&&view.anim.kind!=='focus')return
 switch(a){
  case 'less':case 'more':
   st.n=clamp(st.n+(a==='less'?-1:1),1,6)
   if(st.grid){st.seats=[];st.focus=null;st.row=0;paint()}
   render();break
  case 'nextSector':moveSector(1);break
  case 'previousSector':moveSector(-1);break
  case 'bigPlan':plan.scale(1.55);break
  case 'smallPlan':plan.scale(1/1.55);break
  case 'fitPlan':plan.scale(0);break
  case '3d':case '2d':case 'outside':{
   if(st.exterior===(a==='outside')&&st.flat===(a==='2d'))return
   if(a==='outside'&&view.outside&&!view.outside.group){
    note('Preparando el exterior…')
    try{await view.outside.ready()}catch(e){console.error(e);note('No se ha podido cargar el exterior. Inténtalo de nuevo.');break}
    $('#toast').hidden=true
    if(!atMap()||tour)break
   }
   const cut=st.exterior||a==='outside'
   st.flat=a==='2d';st.exterior=a==='outside';view.zoom=1
   if(cut)frame(st.exterior?outer.start:[venue.view.yaw,view.defaultPitch(),1])
   clearHover();render();fly(cut?0:780);break
  }
  case 'front':case 'overhead':
   frame(a==='front'?outer.front:outer.top);fly(1130);break
  case 'roof':
   st.display=false;st.roof=!st.roof;view.aimRoof(st.roof)
   render();fly(830);break
  case 'screens':
   st.roof=st.display=st.screens=true;view.screens(true)
   view.aimRoof(true,true);fly(810);render();break
  case 'event':changeEvent(b.dataset.event);$('.events .on')?.focus({preventScroll:true});break
  case 'light':dial.go(dark()?dayTime:nightTime);say(dark()?'De noche, con las luces encendidas':'De día');break
  case 'dusk':view.outside.toggle();render();say(view.outside.night?'Exterior al anochecer':'Exterior de día');$('#controls [data-action=dusk]')?.focus({preventScroll:true});break
  case 'crowd':st.crowd=!st.crowd;paint();render();say(st.crowd?'Gradas con público':'Gradas vacías');$('#controls [data-action=crowd]')?.focus({preventScroll:true});break
  case 'sound':sound.toggle();say(sound.on?'Sonido ambiente activado':'Sonido ambiente silenciado');break
  case 'media':openMedia();break
  case 'videoFile':$('#videoFile').click();break
  case 'toggleVideo':view.boards.toggle();break
  case 'power':view.screens(!st.screens);updateMedia();break
  case 'removeVideo':view.boards.remove();view.screens(true);updateMedia();$('#pickFile').focus();break
  case 'gallery':gallery(0);break
  case 'tour':runTour();break
  case 'stopTour':endTour();break
  case 'help':help();break
  case 'prev':gallery(reference-1);break
  case 'next':gallery(reference+1);break
  case 'photo':gallery(+i);break
  case 'close':dialog.close();break
  case 'zoomIn':zoom(1.18);break
  case 'zoomOut':zoom(1/1.18);break
  case 'reset':reset();break
  case 'full':
   try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
    else throw Error()
   }catch{note('La pantalla completa no está disponible en este navegador.')}
   break
  case 'filters':filters();break
  case 'opt':
   $$('.choices button').forEach(x=>x.setAttribute('aria-pressed',x===b));updateFilters();break
  case 'clear':$('#price').value=highest;$('.choices button').click();break
  case 'apply':
   st.level=+$('.choices [aria-pressed=true]').dataset.l;st.max=+$('#price').value
   dialog.close();clearHover();render();break
  case 'list':list();break
  case 'area':area(+z);break
  case 'home':home();break
  case 'eye':changeView(true);break
  case 'backSeats':changeView(false);break
  case 'summary':summary();break
  case 'save':save();break
  case 'compare':keepSeat();render();compare();break
  case 'compareGo':sitAt(compared[+i]);break
  case 'compareMore':dialog.close();changeView(false);break
  case 'compareDrop':compared.splice(+i,1);if(compared.length)compare();else dialog.close();if(isEye())render();break
  case 'share':share(b);break
  case 'edit':dialog.close();changeView(false);break
 }
})
document.addEventListener('fullscreenchange',()=>{render();view?.size()})
document.addEventListener('change',e=>{
 const k=+e.target.value
 if(e.target.id==='tier'){
  const {u}=layout[st.l][st.s],p=near(k,u)
  // La grada elegida puede tener este lado fuera del precio máximo.
  const to=allowed(k,p.s)?p:layout[k].filter(q=>allowed(k,q.s)).sort((a,b)=>apart(a.u,u)-apart(b.u,u))[0]
  go(k,to.s)
 }
 if(e.target.id==='sector')go(st.l,k)
 if(e.target.id==='eyeSeat'){clearHover();st.focus=k;dial.refresh();announceSeat();fly(365,'hop')}
})
dialog.addEventListener('click',e=>{
 const r=dialog.getBoundingClientRect()
 if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
})
dialog.addEventListener('close',()=>{
 if(view?.preview)closeMedia()
 clearHover()
})
function showTip(x,y,t){
 tip.innerHTML=t;tip.hidden=false
 tip.style.left=clamp(x+17,10,innerWidth-tip.offsetWidth-12)+'px'
 tip.style.top=(y<78?y+20:y-tip.offsetHeight-19)+'px'
}
function markZone(z){
 const p=cheapest(z)
 if(!p)return
 const rect=$('.tag[data-z="'+z+'"]').getBoundingClientRect()
 showTip(rect.x,rect.y,'Sector '+p.code+' · '+p.name+' <b>'+(venue.sun?dayShare(p.l,p.s,st.sun):euros(p.price))+'</b>')
}
function overSeat(p,x,y){
 const {l,s,r,c}=p
 const group=availableGroup(l,s,r,c)
 const ready=!!group.length
 canvas.style.cursor=ready?'pointer':'not-allowed'
 if(!hover||hover.l!==l||hover.s!==s||hover.r!==r||hover.c!==c){
  view.chairs.clearMark()
  hover=p
  paint(group,{l,s,r,c,ready})
  view.chairs.mark(l,s,r,c,ready)
  spot.hidden=st.grid
  spot.classList.toggle('blocked',!ready)
 }
 spot.style.left=x+'px';spot.style.top=y+'px'
 const label=!allowed(l,s)?'Fuera del filtro':p.busy?'Ocupada':!ready?'Sin '+st.n+' juntas':(venue.sun?exposure(place(l,s,r,c),st.sun)+' · ':'')+euros(cost(l,s))
 showTip(x,y,'Sector '+code(l,s)+' · Fila '+r+' · Butaca '+c+' <b>'+label+'</b>')
}
function pointAt(x,y){
 if(!view||tour||view.anim||dialog.open||drag)return
 const p=view.pick(x,y)
 if(!p||atMap()&&!allowed(p.l,p.s)){if(hover)clearHover();return}
 canvas.style.cursor=p.busy?'not-allowed':'pointer'
 if(atMap()){
  if(hover?.s!==p.s||hover?.l!==p.l){
   hover=p;highlight()
   $$('.tag').forEach(e=>e.classList.toggle('hit',+e.dataset.z===zone(p.l,p.s)))
  }
  const {l,s}=p
  showTip(x,y,side(l,s)+' · Sector '+code(l,s)+' · '+layout[l][s].short+' <b>'+(venue.sun?dayShare(l,s,st.sun)+' · ':'')+euros(cost(l,s))+'</b>')
 }else overSeat(p,x,y)
}
const pointers=new Map()
let pinch,moveTick,lastPointer
const distance=()=>{let [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
 if(!view||tour||view.anim?.kind&&view.anim.kind!=='focus'||e.button!==0)return
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId)
 clearHover()
 if(pointers.size>=2){drag=null;pinch=distance();return}
 drag={x:e.clientX,y:e.clientY,a:view.yaw,b:view.pitch,pan:view.pan,tilt:view.tilt,section:{...view.section},moved:false}
}
canvas.onpointermove=e=>{
 const x=e.clientX,y=e.clientY
 if(!pointers.has(e.pointerId)){
  lastPointer={x,y}
  if(!drag&&e.pointerType!=='touch'&&!moveTick)moveTick=requestAnimationFrame(()=>{moveTick=null;if(!drag)pointAt(lastPointer.x,lastPointer.y)})
  return
 }
 pointers.set(e.pointerId,{x,y})
 if(pointers.size===2){
  const n=distance(),[a,b]=pointers.values();if(pinch>0)zoom(n/pinch,false,(a.x+b.x)/2,(a.y+b.y)/2);pinch=n;return
 }
 if(!drag)return
 const dx=x-drag.x,dy=y-drag.y
 if(!drag.moved&&Math.hypot(dx,dy)<5)return
 drag.moved=true;canvas.classList.add('moving')
 if(atMap()){
  if(st.flat)return
  view.yaw=drag.a-dx*.006
  view.pitch=clamp(drag.b+dy*.004,st.exterior?-.08:venue.view.lowest??.49,1.52)
 }else if(st.grid){
  view.dragSection(drag.section,dx,dy)
 }else if(isEye()){
  view.pan=drag.pan+dx*.0046;view.tilt=clamp(drag.tilt+dy*.0037,-.67,1.58)
 }
 view.update()
}
function release(e){
 pointers.delete(e.pointerId)
 const prev=drag;drag=null
 canvas.classList.remove('moving')
 if(e.type==='pointercancel'||!prev||prev.moved||view.anim?.kind&&view.anim.kind!=='focus')return
 const p=view.pick(e.clientX,e.clientY)
 if(!p)return
 if(atMap())go(p.l,p.s)
 else choose(p.c,p.r,p.l,p.s)
}
canvas.onpointerup=canvas.onpointercancel=release
canvas.onpointerleave=()=>{
 if(moveTick){cancelAnimationFrame(moveTick);moveTick=null}
 if(!drag&&hover)clearHover()
}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.0025,-.2,.2)),false,e.clientX,e.clientY)},{passive:false})
document.addEventListener('keydown',e=>{
 const k=e.key
 if(tour){if(k==='Escape'||k===' ')endTour();return}
 if(dialog.open){
  if(dialog.className==='gallery'&&(k==='ArrowRight'||k==='ArrowLeft'))gallery(reference+(k==='ArrowRight'?1:-1))
  return
 }
 if(view?.anim?.kind)return
 if(k==='Escape'){if(isEye())changeView(false);else if(!atMap())home();else reset();return}
 if(e.target.matches('input,select')||e.metaKey||e.ctrlKey)return
 if(st.grid){
  if(k==='+'||k==='=')plan?.scale(1.55)
  if(k==='-')plan?.scale(1/1.55)
  if(k==='0')plan?.scale(0)
  plan?.keyboard?.(e)
  return
 }
 if(!view)return
 if(k==='+'||k==='=')zoom(1.15)
 if(k==='-')zoom(1/1.15)
 if(!k.startsWith('Arrow'))return
 const dx=k==='ArrowRight'?1:k==='ArrowLeft'?-1:0,dy=k==='ArrowUp'?1:k==='ArrowDown'?-1:0
 if(atMap()&&!st.flat){clearHover();view.yaw+=dx*.13;view.pitch=clamp(view.pitch+dy*.08,st.exterior?-.08:venue.view.lowest??.49,1.52)}
 if(isEye()){clearHover();view.pan-=dx*.13;view.tilt=clamp(view.tilt+dy*.065,-.67,1.58)}
 fly(170)
})

// Recorrido de presentación. La selección manual queda intacta al volver.
function endTour(){
 if(!tour)return
 const {before,orbit}=tour
 tour=null
 Object.assign(st,before)
 Object.assign(view,orbit);view.screens(!!st.screens)
 view.chairs.setDetail()
 $('#tour').hidden=true
 root.classList.remove('touring','flying')
 for(const e of root.children)if(e.id!=='tour')e.inert=false
 clearHover();render();view.update();say('Vista general del '+venue.noun)
 $('[data-action=tour]').focus({preventScroll:true})
}
function runTour(){
 if(!view||tour||!atMap())return
 const before={...st},plan=venue.tour,orbit={yaw:view.yaw,pitch:view.pitch,zoom:view.zoom}
 tour={before,orbit}
 const session=tour
 clearHover()
 root.classList.add('touring')
 for(const e of root.children)if(e.id!=='tour')e.inert=true
 Object.assign(st,{flat:false,exterior:plan.exterior,max:highest,level:-1,n:2});view.screens(st.screens)
 Object.assign(view,{yaw:plan.yaw,pitch:plan.pitch,zoom:plan.zoom})
 view.chairs.filter(()=>true,()=>false)
 view.update()
 const panel=$('#tour')
 panel.hidden=false
 panel.innerHTML='<div class="tourLabel">'+venue.name+'</div><div class="tourbar"><div></div></div>'+btn('stopTour',I('close',17)+'Salir','pill')
 const track=$('.tourbar div'),label=$('.tourLabel')
 $('#tour button').focus({preventScroll:true})
 const t0=performance.now()
 let phase=0
 function animate(t){
  if(session!==tour)return
  const sec=(t-t0)/1000,curve=x=>(1-Math.cos(Math.PI*clamp(x,0,1)))/2
  track.style.width=clamp(sec/24*100,0,100)+'%'
  if(sec<5.6){
   const f=curve(sec/5.6)
   view.yaw=plan.yaw+f*plan.turn;view.pitch=plan.pitch+f*plan.rise;view.zoom=plan.zoom+f*plan.out;view.update()
   if(sec>2.6)label.textContent=plan.label
  }else if(phase===0){
   phase=1
   const p=find(plan.sector);go(p.l,p.s,plan.row)
   label.textContent=p.side+' · Sector '+p.code+' · Fila '+st.row
  }else if(sec>8.95&&sec<10.9&&!view.anim){
   label.textContent=groupLabel()+' · '+euros(groupPrice())
  }else if(sec>=10.9&&phase===1){
   phase=2;changeView(true);label.textContent='Vista desde la butaca '+activeSeat()
  }else if(sec>12.35&&sec<21.45&&!view.anim){
   const f=curve((sec-12.35)/9.1)
   view.pan=.44*Math.sin(f*Math.PI*2);view.tilt=.65*curve((f-.25)/.32)*(1-curve((f-.62)/.33))
   view.eyeZoom=1-.18*Math.sin(f*Math.PI);view.update()
   if(sec>=17&&phase===2){phase=3;view.screens(true);label.textContent=plan.screens}
   if(sec>=19.4)label.textContent=venue.name
  }else if(sec>=21.45&&phase<4){
   phase=4;st.exterior=false;Object.assign(view,{yaw:venue.view.yaw,pitch:view.defaultPitch(),zoom:1});home()
  }
  if(sec>24){endTour();return}
  requestAnimationFrame(animate)
 }
 requestAnimationFrame(animate)
}
