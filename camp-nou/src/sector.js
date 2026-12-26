import venue from './recinto.js'
import {icon as I} from './icons.js'
import {layout,place,cost,occupied,code,side,options,portal,span,clamp} from './layout.js'
import {sectorPoints,receivesSun,exposure,lightAlternative} from './sun.js'
import {timeControls} from './sundial.js'

const button=(name,body,attrs='')=>'<button data-action="'+name+'" '+attrs+'>'+body+'</button>'
const icon=(name,img,label)=>button(name,I(img,17),'aria-label="'+label+'" title="'+label+'"')
const coords=(r,c)=>r*256+c

// El selector normal usa la cámara y las mallas del estadio. El plano
// de respaldo solo se construye si el navegador no ofrece WebGL 2.
export function sectorPlan(el,st,{group,showTip,hideTip,choose,allowed,go,selector,quantity,webgl,view,paint,clearHover,overSeat,say}){
 const {l,s,n}=st
 const {cols,rows}=layout[l][s],price=cost(l,s)
 const points=sectorPoints(l,s),cells=new Map()
 const seats=[],can=new Set()
 let active=null,preview=[],zoom=1
 for(let r=1;r<=rows;r++){
  for(const a of options(l,s,r,n))for(const c of a)can.add(coords(r,c))
  if(webgl)continue
  let row=''
  for(let c=1;c<=cols;c++){
   if(portal(l,s,r,c)){row+='<span class="passage"></span>';continue}
   const busy=occupied(l,s,r,c),free=can.has(coords(r,c))
   const picked=st.row===r&&st.seats.includes(c)
   const kind=busy?' sold':!free?' single':''
   row+='<button type="button" class="place'+kind+(picked?' selected':'')+'" data-r="'+r+'" data-c="'+c+'" aria-pressed="'+picked+'" aria-disabled="'+!free+'" tabindex="-1"><span>'+(busy?'×':c)+'</span></button>'
  }
  const pad=rows>4?(1-(r-1)/(rows-1))*3.5:0
  seats.push('<div class="seatRow" style="--pad:'+pad.toFixed(2)+'%"><b>'+r+'</b><div class="rowChairs">'+row+'</div><b>'+r+'</b></div>')
 }
 const change=button('home',I('map',17)+'<span>Sectores</span>','class="backPlan" aria-label="Volver a sectores"')
 const sw=icon('previousSector','left','Sector anterior')+selector+icon('nextSector','right','Sector siguiente')
 const keep=st.seats.length?button(webgl?'eye':'summary',I(webgl?'eye':'check',17)+(webgl?'Volver a mi butaca':'Resumen'),'class="keepPlace"'):''
 const title='<div class="planTop">'+change+'<div class="sectorControls">'+sw+'</div><div class="planPrice"><b>'+price+' €</b><span>/ entrada</span>'+quantity+'</div></div>'
 const legend='<div class="planLegend"><button class="lightLink" hidden></button>'+(venue.sun?'<span class="lightKey">'+I('sun',15)+'<b data-lit></b></span><span class="shadeKey">'+I('shade',15)+'<b data-shaded></b></span>':'<span class="freeKey"><b>'+can.size+' libres</b></span>')+'<span class="busyKey"><i>×</i>Ocupada</span>'+(can.size<points.filter(p=>!occupied(l,s,p.r,p.c)).length?'<span class="singleKey"><i></i>Sin grupo</span>':'')+(keep?'<span class="pickedKey"><i></i>Selección</span>':'')+'</div>'
 const jump=webgl?'<label class="picker rowFocus"><select aria-label="Acercar a una fila"><option value="0">Filas</option>'+Array.from({length:rows},(_,i)=>'<option value="'+(i+1)+'">Fila '+(i+1)+'</option>').join('')+'</select>'+I('down',14)+'</label>':''
 const tools='<div class="planMeta"><b class="planHelp">'+(n===1?'Elige tu butaca':'Elige tu butaca · '+n+' juntas')+'</b>'+legend+'<div class="planZoom">'+jump+icon('smallPlan','minus','Alejar sector')+icon('fitPlan','reset','Ver todo el sector')+icon('bigPlan','plus','Ampliar sector')+'</div></div>'
 const toggle=webgl&&venue.sun?'<button class="lightToggle" type="button" role="switch" aria-label="Colorear butacas según sol y sombra"><i></i></button>':''
 const field='<div class="turf"><span>'+venue.turf+'</span></div>'
 el.className=webgl?'plan sceneControls':'plan'
 el.style.setProperty('--cols',cols)
 const backing=webgl?'<div class="aisleLabels" aria-hidden="true"></div>':'<div class="planSpace"><div class="stand">'+field+'<div class="rowStack">'+seats.join('')+'</div></div></div>'
 el.innerHTML=title+tools+'<div class="planViewport" role="group" aria-label="Todas las butacas del sector '+code(l,s)+'">'+backing+'</div>'+
 (venue.sun?'<div class="planBottom"><div class="sunIntro">'+I('sun',24)+'<div><strong>Sol y sombra</strong><small>Barcelona · Estimación</small></div>'+toggle+'</div><div id="planSun">'+timeControls(true)+'</div>'+keep+'</div>':'<div class="planBottom plain">'+keep+'</div>')
 const $=q=>el.querySelector(q)
 const port=$('.planViewport'),space=$('.planSpace'),stand=$('.stand')
 for(const cell of el.querySelectorAll('.place'))cells.set(coords(+cell.dataset.r,+cell.dataset.c),cell)
 const first=st.focus?cells.get(coords(st.row,st.focus)):el.querySelector('.place[aria-disabled=false]')
 if(first)first.tabIndex=0
 const link=$('.lightLink')
 let timer,markers=[],keySeat=null
 function suggest(lit,shade,sun){
  clearTimeout(timer)
  link.hidden=true
  $('.lightKey').hidden=sun.night
  $('.shadeKey').hidden=false
  if(sun.night||lit&&shade||st.seats.length||!lit&&!shade)return
  // Mientras se arrastra el reloj basta con actualizar la luz del sector.
  // Al soltarlo se busca una alternativa real dentro de los filtros activos.
  timer=setTimeout(()=>{
   if(!el.contains(link)||st.sun!==sun)return
   const other=lightAlternative(st,!lit,allowed)
   if(!other)return
   const {l,s}=other,where=side(l,s)+' · '+code(l,s)+' · '+layout[l][s].name
   const how=lit?'sombra':'sol'
   link.className='lightLink '+(lit?'shadeLink':'')
   link.innerHTML=I(lit?'shade':'sun',15)+'Ver '+how+' en '+code(l,s)+I('right',13)
   link.title=where+' · '+cost(l,s)+' € por entrada'
   link.setAttribute('aria-label','Ver '+how+' en '+where+', '+cost(l,s)+' € por entrada')
   link.onclick=()=>go(l,s)
   $(lit?'.shadeKey':'.lightKey').hidden=true
   link.hidden=false
   fit()
  },140)
 }
 function light(){
  const sun=st.sun
  let lit=0,shade=0
  for(const p of points){
   const {r,c}=p
   const exposed=receivesSun(p,sun)
   if(can.has(coords(r,c)))exposed?lit++:shade++
   if(webgl)continue
   const cell=cells.get(coords(r,c)),busy=cell.classList.contains('sold')
   cell.classList.toggle('sunlit',exposed&&!busy)
   const label=busy?'Ocupada':!can.has(coords(r,c))?'Sin grupo':(venue.sun?(sun.night?'Noche':exposed?'Al sol':'En sombra')+', ':'')+price+' €'
   cell.setAttribute('aria-label','Fila '+r+', butaca '+c+' · '+label)
  }
  if(webgl){
   view.chairs.availability(can,p=>receivesSun(p,sun),st.tint)
   const button=$('.lightToggle')
   button?.setAttribute('aria-checked',String(st.tint))
   if(button)button.title=st.tint?'Restaurar colores del estadio':'Colorear butacas según sol y sombra'
   el.classList.toggle('natural',!st.tint)
   paint()
  }
  if(!venue.sun){hideTip();fit();return}
  suggest(lit,shade,sun)
  $('[data-lit]').textContent=lit+' al sol'
  $('[data-shaded]').textContent=shade+(sun.night?' de noche':' en sombra')
  $('.shadeKey svg').outerHTML=I(sun.night?'moon':'shade',15)
  $('.sunIntro svg').outerHTML=I(sun.night?'moon':'sun',24)
  el.classList.toggle('night',sun.night)
  hideTip();fit()
 }
 function fit(center=false,focusX=.5,focusY=.5){
  if(webgl){
   const {top,bottom}=port.getBoundingClientRect()
   view.viewport={top,bottom}
   controls()
   return
  }
  const w=port.clientWidth,h=port.clientHeight
  if(!w||!h)return
  const x=(port.scrollLeft+focusX*w)/Math.max(w,port.scrollWidth)
  const y=(port.scrollTop+focusY*h)/Math.max(h,port.scrollHeight)
  const label=w<650?19:36
  const high=Math.min(Math.max(42,h-32),Math.max(3,rows)*(w<650?38:68))
  const wide=Math.min(w-6,cols*Math.min(80,Math.max(35,high/rows*2.85))+2*label+8)
  const bw=Math.round(wide*zoom),bh=Math.round(high*zoom)
  const cellH=bh/rows,cellW=(bw-label*2)*.91/cols
  space.style.width=Math.max(w,bw)+'px'
  space.style.height=Math.max(h,bh+32)+'px'
  stand.style.width=bw+'px'
  stand.style.setProperty('--rowH',cellH+'px')
  stand.style.setProperty('--chairW',Math.max(4,Math.min(cellH*2.4,cellW*.88))+'px')
  stand.style.setProperty('--number',clamp(Math.min(cellH*.62,cellW*.39),7,17)+'px')
  stand.style.setProperty('--rowLabel',clamp(cellH*.62,8,13)+'px')
  stand.style.setProperty('--labelW',label+'px')
  stand.classList.toggle('tiny',cellW<10.5||cellH<10)
  stand.classList.toggle('zoomed',bw>w)
  stand.classList.toggle('narrow',cellW<21||cellH<18)
  port.scrollLeft=center?(port.scrollWidth-w)/2:x*port.scrollWidth-focusX*w
  port.scrollTop=center?(port.scrollHeight-h)/2:y*port.scrollHeight-focusY*h
  $('[data-action=smallPlan]').disabled=zoom<=1
  $('[data-action=bigPlan]').disabled=zoom>=3.6
 }
 function controls(){
  $('.rowFocus select').value=view.section.row
  $('[data-action=smallPlan]').disabled=view.section.zoom<=1&&!view.section.row
  $('[data-action=bigPlan]').disabled=view.section.zoom>=6
 }
 function scale(factor,fx=.5,fy=.5){
  if(webgl){
   clearHover()
   view.sectionZoom(factor<1&&view.section.row&&view.section.zoom<=1?0:factor)
   controls()
   return
  }
  zoom=factor===0?1:clamp(zoom*factor,1,3.6)
  clear();fit(factor===0,fx,fy)
 }
 function clear(){
  if(webgl){clearHover();return}
  if(!active)return
  for(const other of preview)other.classList.remove('groupHover')
  active.classList.remove('seatHover')
  active.closest('.seatRow').classList.remove('litRow')
  active=null;preview=[];hideTip()
 }
 if(webgl){
  const labels=$('.aisleLabels')
  $('.rowFocus select').onchange=e=>{
   if(view.anim?.kind&&view.anim.kind!=='focus'){controls();return}
   clearHover()
   keySeat=null
   view.focusRow(+e.target.value)
   say(+e.target.value?'Fila '+e.target.value+'. Elige una butaca.':'Todas las filas del sector '+code(l,s))
  }
  if(toggle)$('.lightToggle').onclick=()=>{
   st.tint=!st.tint
   clearHover();light()
   say(st.tint?'Naranja al sol y azul en sombra':'Colores del estadio')
  }
  for(let r=1;r<=rows;r++){
   const el=document.createElement('span')
   el.innerText=r;el.hidden=true;labels.append(el)
   const marker=c=>{
    const p=place(l,s,r,c)
    return [p.x,p.y+.69,p.z]
   }
   const [lo,hi]=span(l,s,r)
   markers.push({r,el,a:marker(lo-1.27),b:marker(hi+1.27)})
  }
  function project(v,hover){
   const {top,bottom}=v.viewport
   let last=null
   for(const {r,el,a,b} of markers){
    const active=hover?.r===r||(!hover&&v.section.row===r)
    if(!active&&r!==1&&r!==rows&&r%(v.section.zoom>=2.4?1:5)!==0){el.hidden=true;continue}
    const near=v.screen(v.current.side<0?b:a)
    if(!near.vis||near.x<9||near.x>v.w-9||near.y<top+6||near.y>bottom-6||!active&&last&&Math.hypot(last.x-near.x,last.y-near.y)<24){
     el.hidden=true;continue
    }
    el.hidden=false
    el.classList.toggle('active',active)
    el.style.transform='translate('+Math.round(near.x)+'px,'+Math.round(near.y-top)+'px) translate(-50%,-50%)'
    last=near
   }
   controls()
  }
  // El sector se mira desde el campo. La primera localidad está a la
  // derecha y la última fila en la parte superior de la pantalla.
  function keyboard(e){
   if(e.target.closest('button,input,select'))return
   if(['Enter',' '].includes(e.key)&&keySeat){
    e.preventDefault();choose(keySeat.c,keySeat.r);return
   }
   if(!e.key.startsWith('Arrow'))return
   e.preventDefault()
   const dr=(e.key==='ArrowUp')-(e.key==='ArrowDown'),dc=(e.key==='ArrowLeft')-(e.key==='ArrowRight')
   let r=keySeat?keySeat.r+dr:(view.section.row||st.row||Math.ceil(rows/2))
   let c=keySeat?keySeat.c+dc:(st.focus||Math.ceil(cols/2))
   while(r>0&&r<=rows&&c>0&&c<=cols&&portal(l,s,r,c)){
    // En filas más cortas se busca la butaca más cercana.
    const [lo,hi]=span(l,s,r)
    if(dr&&(c<lo||c>hi)){c=clamp(c,lo,hi);continue}
    r+=dr;c+=dc
   }
   if(r<=0||r>rows||c<=0||c>cols)return
   const p=place(l,s,r,c)
   p.busy=occupied(l,s,r,c)
   const pt=view.screen([p.x,p.y+.68,p.z])
   if(pt.x<16||pt.x>view.w-16||pt.y<view.viewport.top||pt.y>view.viewport.bottom){
    view.resetSection();view.update()
   }
   keySeat=p
   const v=view.screen([p.x,p.y+.68,p.z])
   overSeat(p,v.x,v.y)
   say('Fila '+r+', butaca '+c+', '+(p.busy?'Ocupada':!can.has(coords(r,c))?'Sin grupo':venue.sun?exposure(p,st.sun):price+' €'))
  }
  light()
  return {light,fit,scale,clear,project,keyboard}
 }
 function inspect(b,x,y){
  if(active!==b){
   clear()
   active=b
   const r=+b.dataset.r,c=+b.dataset.c
   preview=group(l,s,r,c).map(k=>cells.get(coords(r,k)))
   preview.forEach(e=>e.classList.add('groupHover'))
   b.classList.add('seatHover')
   b.closest('.seatRow').classList.add('litRow')
  }
  const r=+b.dataset.r,c=+b.dataset.c
  const value=b.classList.contains('sold')?'Ocupada':!preview.length?'Sin '+n+' juntas':(venue.sun?exposure(place(l,s,r,c),st.sun)+' · ':'')+price+' €'
  showTip(x,y,'Fila '+r+' · Butaca '+c+' <b>'+value+'</b>')
 }
 function point(b){
  const rect=b.getBoundingClientRect()
  inspect(b,rect.left+rect.width/2,rect.top)
 }
 port.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||e.buttons)return
  const b=e.target.closest('.place')
  if(b)inspect(b,e.clientX,e.clientY)
  else clear()
 })
 port.addEventListener('pointerleave',clear)
 port.addEventListener('scroll',clear,{passive:true})
 port.addEventListener('focusin',e=>{
  if(e.target.matches('.place:focus-visible'))point(e.target)
 })
 port.addEventListener('focusout',clear)
 port.addEventListener('click',e=>{
  const b=e.target.closest('.place')
  if(!b||el.closest('.flying')||!el.classList.contains('plan'))return
  const c=+b.dataset.c,r=+b.dataset.r
  if(b.getAttribute('aria-disabled')==='true'){point(b);return}
  clear()
  const rect=b.getBoundingClientRect()
  el.style.transformOrigin=(rect.left+rect.width*.5)+'px '+(rect.top+rect.height*.5)+'px'
  choose(c,r)
 })
 port.addEventListener('keydown',e=>{
  const b=e.target.closest('.place')
  if(!b||!e.key.startsWith('Arrow'))return
  e.preventDefault();e.stopPropagation()
  const dr=(e.key==='ArrowDown')-(e.key==='ArrowUp'),dc=(e.key==='ArrowRight')-(e.key==='ArrowLeft')
  let r=+b.dataset.r+dr,c=+b.dataset.c+dc
  while(r>0&&r<=rows&&c>0&&c<=cols){
   const next=cells.get(coords(r,c))
   if(next){b.tabIndex=-1;next.tabIndex=0;next.focus();point(next);break}
   r+=dr;c+=dc
  }
 })
 port.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault()
  const box=port.getBoundingClientRect()
  scale(Math.exp(-e.deltaY*.01),(e.clientX-box.x)/box.width,(e.clientY-box.y)/box.height)
 },{passive:false})
 const touches=new Map()
 const gap=()=>{const [a,b]=touches.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 port.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touches.set(e.pointerId,e)})
 port.addEventListener('pointermove',e=>{
  if(!touches.has(e.pointerId))return
  const distance=touches.size===2?gap():0
  touches.set(e.pointerId,e)
  if(distance)scale(gap()/distance)
 })
 for(const type of ['pointerup','pointercancel'])port.addEventListener(type,e=>touches.delete(e.pointerId))
 light()
 return {light,fit,scale,clear}
}
