import {icon as I} from './icons.js'
import {solarDay,barcelonaNow,hhmm,exposure,sunnyIntervals} from './sun.js'
import {place} from './layout.js'

const $=q=>document.querySelector(q)
const short=new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const shortDate=s=>short.format(new Date(s.date+'T12:00Z')).replace('.','')
export const momentLabel=s=>shortDate(s)+' · '+hhmm(s.minute)
export function seatLight(state,c=state.focus){
 if(!c||!state.row)return ''
 return exposure(place(state.l,state.s,state.row,c),state.sun)
}
export function timeControls(compact=false){
 return '<div class="timeInputs"><label>Fecha<input aria-label="Fecha simulada" data-time="date" type="date" min="2000-01-01" max="2099-12-31" required></label>'+
 '<label>Hora<input data-time="time" aria-label="Hora de Barcelona" type="time" step="60" required></label>'+
 '<button data-time="now" class="sunNow">Ahora</button></div>'+
 '<div class="dayTimeline"><div class="dayRail"><div class="directSun"></div><input data-time="range" type="range" min="0" max="1439" step="1" aria-label="Simular hora del día"></div>'+
 '<div class="hours">'+[0,6,12,18,24].map(h=>'<button data-minute="'+Math.min(1439,h*60)+'">'+(h===24?'23:59':String(h).padStart(2,'0')+(compact?' h':':00'))+'</button>').join('')+'</div></div>'
}
export function setupSun(state,onSun){
 const button=$('#sunButton'),panel=$('#sunPanel')
 panel.innerHTML='<div class="sunHeading"><strong>Sol y sombra</strong><button title="Cerrar" aria-label="Cerrar simulador" data-close-sun>'+I('close',18)+'</button></div>'+
  '<p>Hora local de Barcelona</p>'+timeControls()+
  '<div class="sunResult"></div><p class="sunNotice">Estimación con la cubierta terminada y cielo despejado. La luz real puede variar con las obras y el tiempo.</p>'
 let memo='',times=[]
 function refresh(){
  const {sun,l,s,row,focus,mode}=state
  const schedule=solarDay(sun.date),seat=mode==='eye'&&focus
  let label=seat?seatLight(state):sun.night?'Noche':'Sol y sombra'
  const icon=sun.night?'moon':label==='En sombra'?'shade':'sun'
  const stamp=hhmm(sun.minute)
  button.innerHTML=I(icon,19)+'<b>'+stamp+'</b><span>'+label+'</span>'+I('down',14)
  button.setAttribute('aria-label','Simular sol y sombra · '+stamp+' · '+label)
  button.title=momentLabel(sun)+' · '+label+' · Barcelona'
  button.dataset.state=icon
  const solar=state.grid?$('#planSun'):panel
  if(!solar)return
  const dt=solar.querySelector('[data-time=date]'),tm=solar.querySelector('[data-time=time]'),range=solar.querySelector('[data-time=range]')
  if(dt.value!==sun.date)dt.value=sun.date
  if(tm.value!==stamp)tm.value=stamp
  range.value=sun.minute
  range.setAttribute('aria-valuetext',stamp+', Barcelona')
  const rail=solar.querySelector('.dayRail')
  rail.style.setProperty('--dawn',schedule.sunrise/14.4+'%')
  rail.style.setProperty('--dusk',schedule.sunset/14.4+'%')
  if(state.grid)return
  const result=panel.querySelector('.sunResult')
  if(seat){
   const key=[sun.date,l,s,row,focus].join('/')
   if(memo!==key){
    memo=key
    times=sunnyIntervals(place(l,s,row,focus),schedule)
   }
   const windowLabel=times.length?'Sol directo de '+times.map(([a,b])=>hhmm(a)+' a '+hhmm(b)).join(' y de '):'Sin sol directo durante el día'
   solar.querySelector('.directSun').innerHTML=times.map(([a,b])=>'<i style="left:'+a/14.4+'%;width:'+(b-a)/14.4+'%"></i>').join('')
   result.innerHTML='<div>'+I(icon,20)+'<b>Butaca '+focus+' · '+label.toLowerCase()+'</b></div><small>'+windowLabel+'</small>'
  }else{
   solar.querySelector('.directSun').innerHTML=''
   result.innerHTML='<div>'+I('dawn',18)+'<b>'+hhmm(schedule.sunrise)+'</b>'+I('dusk',18)+'<b>'+hhmm(schedule.sunset)+'</b></div><small>Amanecer y puesta de sol estimados</small>'
  }
 }
 function close(){
  panel.hidden=true
  button.setAttribute('aria-expanded','false')
 }
 button.onclick=()=>{
  if(!panel.hidden)return close()
  refresh()
  panel.hidden=false
  button.setAttribute('aria-expanded','true')
 }
 function replace(date,minute){
  if(!date||!Number.isFinite(minute))return
  state.sun=solarDay(date).at(minute)
  refresh()
  onSun()
 }
 function read(e){
  const input=e.target,k=input.dataset.time
  if(!k||!input.value||!input.validity?.valid)return
  if(k==='date')replace(input.value,state.sun.minute)
  if(k==='range')replace(state.sun.date,Number(input.value))
  if(k==='time'){
   const [h,m]=input.value.split(':').map(Number)
   replace(state.sun.date,h*60+m)
  }
 }
 document.addEventListener('input',read)
 document.addEventListener('change',e=>{
  if(e.target.matches('[data-time]')&&!e.target.validity?.valid)refresh()
 })
 document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-close-sun')){close();button.focus()}
  if(b.dataset.time==='now'){
   const {date,minute}=barcelonaNow()
   replace(date,minute)
  }
  if(b.dataset.minute!=null)replace(state.sun.date,+b.dataset.minute)
 })
 document.addEventListener('pointerdown',e=>{
  if(!button.contains(e.target)&&!panel.contains(e.target))close()
 },true)
 document.addEventListener('keydown',e=>{
  if(!panel.hidden&&e.key==='Escape'){
   close();button.focus();e.stopImmediatePropagation()
  }
 },true)
 return {refresh,close,go:minute=>replace(state.sun.date,minute)}
}
