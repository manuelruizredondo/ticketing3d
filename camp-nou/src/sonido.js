// Ambiente del estadio en bucle. Suenan por turnos dos reproductores del mismo archivo:
// el segundo entra mientras el primero termina, así que no se oye el corte.
export const LOOP=499.9657 // lo que tarda la grabación en repetirse; el archivo dura 4 s más
const FADE=2.5
// [volumen, frecuencia de corte]: desde fuera llega bajo y apagado, y en la butaca, entero
const PLACES={outside:[.3,650],map:[.4,6000],seats:[.6,14000],eye:[1,20000]}
const KEY='camp-nou:sonido'
const saved=()=>{try{return localStorage.getItem(KEY)}catch{return null}}
export class Ambience{
 constructor(src,onChange=()=>{}){
  this.src=src
  this.onChange=onChange
  this.on=saved()!=='no'&&!navigator.connection?.saveData
  this.place='map'
  this.ready=false
  // El navegador solo deja sonar después de un gesto.
  const start=e=>{
   if(e.type==='keydown'&&/^(Tab|Shift|Control|Alt|Meta|Escape)$/.test(e.key))return
   for(const t of ['click','keydown'])removeEventListener(t,start)
   this.ready=true
   if(this.on)this.play()
  }
  for(const t of ['click','keydown'])addEventListener(t,start)
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)this.pause()
   else if(this.on&&this.ready)this.play()
  })
 }
 build(){
  const c=this.context=new AudioContext()
  this.filter=new BiquadFilterNode(c,{type:'lowpass',Q:.4})
  this.master=new GainNode(c,{gain:0})
  this.filter.connect(this.master).connect(c.destination)
  this.decks=[0,1].map(()=>{
   const audio=new Audio()
   audio.preload='none';audio.src=this.src
   const gain=new GainNode(c,{gain:0})
   c.createMediaElementSource(audio).connect(gain).connect(this.filter)
   audio.addEventListener('error',()=>this.fail())
   return {audio,gain}
  })
  this.decks[0].gain.gain.value=1
  this.now=0
 }
 fail(){
  if(this.failed)return
  this.failed=true;this.on=false
  this.pause();this.onChange()
 }
 async play(){
  if(this.failed)return
  clearTimeout(this.stopping)
  if(!this.context)this.build()
  this.context.resume()
  clearInterval(this.timer)
  this.timer=setInterval(()=>this.turn(),400)
  this.mix()
  try{await this.decks[this.now].audio.play()}
  catch(e){if(e.name==='NotAllowedError'){this.on=false;this.onChange()}}
 }
 pause(){
  if(!this.context)return
  clearInterval(this.timer)
  this.master.gain.setTargetAtTime(0,this.context.currentTime,.08)
  clearTimeout(this.stopping)
  this.stopping=setTimeout(()=>{for(const d of this.decks)d.audio.pause();this.context.suspend()},400)
 }
 // Relevo: el final del archivo es la misma grabación que el principio.
 turn(){
  const a=this.decks[this.now],b=this.decks[1-this.now]
  if(a.audio.currentTime<LOOP)return
  b.audio.currentTime=Math.max(0,a.audio.currentTime-LOOP)
  b.audio.play().catch(()=>{})
  const t=this.context.currentTime
  for(const [d,to] of [[a,0],[b,1]]){
   d.gain.gain.cancelScheduledValues(t)
   d.gain.gain.setValueAtTime(1-to,t);d.gain.gain.linearRampToValueAtTime(to,t+FADE)
  }
  this.now=1-this.now
  setTimeout(()=>{if(this.decks[this.now]!==a)a.audio.pause()},FADE*1000+200)
 }
 mix(){
  if(!this.context||!this.on)return
  const [volume,cut]=PLACES[this.place],t=this.context.currentTime
  this.master.gain.setTargetAtTime(volume,t,.45)
  this.filter.frequency.setTargetAtTime(cut,t,.35)
 }
 at(place){
  if(place===this.place)return
  this.place=place;this.mix()
 }
 toggle(){
  this.on=!this.on;this.ready=true
  try{localStorage.setItem(KEY,this.on?'si':'no')}catch{}
  if(this.on)this.play()
  else this.pause()
  this.onChange()
 }
}
