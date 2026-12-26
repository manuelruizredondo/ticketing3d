import {frameSection,newSection,limitView,zoomSection} from './section-camera.js'
import * as T from 'three'
import {N,TAU,place,point,locate,eyeHeight,levels,layout,clamp,wrap} from './layout.js'
import {flight,smooth,ease,arrive,sitDown} from './flight.js'
import venue from './recinto.js'
import {canopy} from './canopy.js'
import {air} from './aire.js'
import {daylight,sky,lightRig} from './daylight.js'
import {glowMap} from './materials.js'
import {exterior,plaza,cutaway,outdoors} from './exterior.js'
import {structure} from './shell.js'
import {occlusion} from './picking.js'
import {asset} from './assets.js'
import {Seating} from './seating.js'
import {Night} from './noche.js'
import {Crowd} from './gente.js'
import {scenes} from './eventos.js'
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js'
// De la grada más alta a la más baja.
const tops=levels.map(p=>p.id).sort((a,b)=>levels[b].h-levels[a].h)
const V=(x,y,z)=>new T.Vector3(x,y,z), UP=V(0,1,0),look=(p,q)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p,q,UP))
const mix=(a,b,t)=>a+(b-a)*t
const seen=venue.view
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
export class Viewer{
 constructor(el,crest,state,project,renderer,pixels){
  this.el=el;this.state=state;this.project=project
  this.r=renderer
  this.camera=new T.PerspectiveCamera(42,1,.04,2100)
  this.scene=new T.Scene()
  const bowl=new T.Group(),lights=glowMap()
  this.roof=new T.Group()
  this.ground=new T.Group()
  this.scene.add(bowl,this.roof,this.ground)
  const solid=structure(bowl,crest)
  this.blocked=occlusion(solid)
  const banners=new Set()
  bowl.traverse(o=>{if(/^(led|ring)$/.test(o.material?.userData.kind))banners.add(o.material.map)})
  this.banners=[...banners]
  this.boards=canopy(this.roof,lights,crest)
  const night=pixels&&new Night(pixels)
  if(night){
   night.take(bowl);night.take(this.roof)
   if(!night.complete)console.warn('La luz de la noche no corresponde a esta geometría. Ejecuta blender/generar.sh')
  }
  this.roof.traverse(o=>{o.userData.roof=true})
  this.chairs=new Seating(bowl,crest,night)
  this.crowd=new Crowd(bowl,this.chairs,renderer,!!night,seen.crowd)
  this.amount=daylight([bowl,this.roof],()=>this.draw())
  // Humo muy leve sobre el terreno y polvo en el aire.
  this.air=air(this.scene,{time:this.amount.time,solar:this.amount.params},seen.air)
  this.airy=0
  this.boards.draw=()=>this.draw()
  this.scenes=scenes(this,bowl,solid,crest)
  this.screens=on=>this.boards.enable(on)
  if(venue.video&&!reduced.matches&&!navigator.connection?.saveData)Object.assign(this.boards,{club:asset(venue.video),clubName:venue.videoName})
  this.screens(state.screens)
  this.facade=exterior(this.scene,lights,crest)
  this.cap=cutaway(this.scene,lights)
  // Edificio aparte para la vista exterior, si el recinto lo tiene.
  this.bowl=bowl;this.outside=outdoors(this,crest)
  this.sky=sky(this.scene,this.amount,()=>{this.r.initTexture(this.sky.material.map);this.draw()})
  this.haze=new T.FogExp2('#cfdeef',.00164)
  this.haze.density=0
  this.scene.fog=this.haze
  this.ray=new T.Raycaster()
  this.yaw=seen.yaw;this.pitch=this.defaultPitch();this.zoom=1
  this.section=newSection();this.viewport={top:100,bottom:600}
  this.pan=0;this.tilt=0;this.closeZoom=1;this.eyeZoom=1;this.slide=0
  this.vec=V(0,0,0);this.frame=0
  this.setSun=lightRig(this)
  this.setSun(state.sun)
  this.size()
  this.prepare()
 }
 prepare(){
  // Primer dibujo de un píxel bajo la pantalla de carga. El controlador
  // crea los programas, texturas y buffers de detalle antes del primer clic.
  const r=this.r
  this.roof.visible=true
  this.chairs.detail.visible=this.crowd.group.visible=true
  // La explanada también se crea aquí. Hacerlo al pulsar «Exterior»
  // congelaba la imagen unos 300 ms.
  plaza(this.ground)
  this.ground.visible=true
  const ground=[]
  this.ground.traverse(o=>{if(o.frustumCulled){o.frustumCulled=false;ground.push(o)}})
  for(const m of this.chairs.detail.children)m.count=1
  r.setScissor(0,0,1,1)
  r.setScissorTest(true)
  try{r.render(this.scene,this.camera)}
  finally{
   r.setScissorTest(false)
   this.chairs.detail.visible=this.crowd.group.visible=false
   for(const o of ground)o.frustumCulled=true
   this.settle()
  }
 }
 defaultPitch(){return this.el.clientWidth/this.el.clientHeight>1.45?seen.pitch??.68:.748}
 size(){
  this.w=this.el.clientWidth;this.h=this.el.clientHeight
  this.r.setPixelRatio(Math.min(window.devicePixelRatio||1,this.w>1800?1.25:this.w>720?1.5:2))
  this.r.setSize(this.w,this.h,false)
  if(this.composer){this.composer.setPixelRatio(this.r.getPixelRatio());this.composer.setSize(this.w,this.h)}
  this.camera.aspect=this.w/this.h
  if([seen.pitch??.68,.748].includes(this.pitch))this.pitch=this.defaultPitch()
  this.mobile=this.w<=720
  this.cancel();this.el.parentElement.classList.remove('flying');if(this.state.mode==='map')this.chairs.setDetail();this.update(0)
 }
 overview(){
  if(this.state.exterior){
   const b=this.pitch,a=this.yaw
   // Medidas del Camp Nou, o las del recinto. En vertical, `back` aleja la cámara
   // y cierra el campo para que el edificio quepa sin deformarse.
   const o=seen.outer??{near:211,far:342,low:26,high:30,back:1},back=this.w<this.h?o.back:1
   const k=smooth(b,-.052,.48),radius=mix(o.near,o.far,k)*back
   const aim=V(o.x??0,mix(o.low,o.high,k),0)
   const p=V(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(radius).add(aim)
   const landscape=this.w/this.h>=1
   const factor=mix(landscape?.887:.84,.495,k)
   const fov=2*Math.atan(Math.max(mix(.566,.36,k),factor*this.h/this.w,.46*Math.sin(b)+.092)/back/this.zoom)*180/Math.PI
   return {p,q:look(p,aim),fov,dx:0,dy:this.mobile?-11:-8}
  }
  const flat=this.state.flat
  const portrait=this.w/this.h<.85
  let a=flat?0:this.yaw,b=flat?Math.PI/2-.0001:this.pitch
  const t=V(0,seen.aim,0),dist=flat?seen.flat:seen.far
  const p=V(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(dist).add(t)
  const q=look(p,t),inv=q.clone().invert()
  let x0=1,y0=1,x1=-1,y1=-1
  for(let i=0;i<96;i++){
   for(let [d,h,at] of seen.rim?seen.rim.slice(i,i+1):seen.outline){
    const [x,z]=seen.rim?[d,at]:point(i/2,d)
    const v=V(x,h,z).sub(p).applyQuaternion(inv)
    x0=Math.min(x0,v.x/-v.z);x1=Math.max(x1,v.x/-v.z)
    y0=Math.min(y0,v.y/-v.z);y1=Math.max(y1,v.y/-v.z)
   }
  }
  const gutter= this.mobile?10:Math.min(144,this.w*.127)
  const top=(this.h<620&&this.w>this.h?62:this.mobile?92:Math.max(92,this.h*.114))+(seen.head??0)
  const bottom=this.h<620&&this.w>this.h?70:this.mobile?159:Math.max(144,this.h*.148)
  const availH=Math.max(this.h-top-bottom,this.h*.49)
  const scale=Math.min((this.w-gutter*2)/(x1-x0),availH/(y1-y0))*this.zoom
  const fov=2*Math.atan(this.h*.5/scale)*180/Math.PI
  return {p,q,fov,dx:-(x0+x1)*.5*scale,dy:(y0+y1)*.5*scale+(top-bottom)*.5+(portrait?12:0)}
 }
 seatPose(eye=false){
  const {l,s,row,seats,focus}=this.state
  const selected=focus??seats[0]??Math.ceil(layout[l][s].cols/2)
  let c=eye?selected:clamp((seats.length?(seats[0]+seats[seats.length-1])/2:this.state.center||selected)+this.slide,1,layout[l][s].cols)
  const a=place(l,s,row,c),out=V(a.nx,0,a.nz)
  if(eye){
   const p=V(a.x,a.y+eyeHeight,a.z)
   const fov=(this.mobile?91:76)/this.eyeZoom
   const [fx,fz,fy=1]=seen.focus??[0,0]
   const dir=V(fx-a.x,0,fz-a.z).normalize().applyAxisAngle(UP,this.pan)
   dir.y=Math.tan(clamp(-Math.atan2(p.y-fy,Math.hypot(a.x-fx,a.z-fz))*.585+this.tilt,-1.5,1.559))
   return {p,q:look(p,p.clone().add(dir)),fov,dx:0,dy:this.mobile?-24:-4}
  }
  const t=V(a.x,a.y+.52,a.z)
  const span=(Math.max(this.mobile?4.8:5.95,this.state.n+1.66))*a.spacing
  const fov=this.mobile?59:43
  const offset=this.mobile?-.016:-.034
  const dist=Math.max(1.9,span/2/Math.tan(fov*Math.PI/360)*this.h/this.w)/this.closeZoom
  const b=.353
  const p=t.clone().addScaledVector(out,-dist*Math.cos(b)).addScaledVector(UP,dist*Math.sin(b))
  return {p,q:look(p,t),fov,dx:0,dy:offset*this.h,target:t,out}
 }
 aimRoof(up,displays=false){
  const [fx,fz,fy=1]=seen.focus??[0,0]
  const p=this.seatPose(true).p,radius=Math.hypot(p.x-fx,p.z-fz)
  const base=Math.atan2(p.y-fy,radius)*.585
  this.pan=0
  this.tilt=up?base+Math.atan2(seen.roof-p.y,Math.max(radius,8)):0
  this.eyeZoom=up?.91:1
  if(displays){
   // La pantalla de enfrente. En un marcador central, la cara más próxima.
   const list=seen.screens.map(a=>V(...a)).sort((a,b)=>b.distanceToSquared(p)-a.distanceToSquared(p))
   const d=(seen.central?list.at(-1):list[0]).sub(p)
   this.pan=Math.atan2(d.x,d.z)-Math.atan2(fx-p.x,fz-p.z)
   this.pan=Math.atan2(Math.sin(this.pan),Math.cos(this.pan))
   this.tilt=base+Math.atan2(d.y,Math.hypot(d.x,d.z))
   this.eyeZoom=(seen.central?Math.max(.85,Math.min(seen.screenZoom,d.length()/14)):seen.screenZoom)*(this.mobile?.92:1)
  }
 }
 pose(){
  if(this.preview){
   const p=V(...seen.preview.from),[tall,wide,free]=seen.preview.size
   const panel=document.querySelector('dialog.media[open]')?.getBoundingClientRect()
   const side=this.h<=550&&this.w>this.h
   const top=side?8:this.mobile?68:32
   const bottom=side?this.h-8:(panel?.top??this.h*.53)-18
   const width=side?(panel?.left??this.w*.5)-10:this.w
   const fov=2*Math.atan(Math.max(tall,wide*this.h/width,free*this.h/Math.max(100,bottom-top)))*180/Math.PI
   return {p,q:look(p,V(...seen.preview.to)),fov,dx:(width-this.w)*.5,dy:(top+bottom-this.h)*.5}
  }
  if(this.state.mode==='map')return this.overview()
  if(this.state.grid)return frameSection(this.state.l,this.state.s,this.w,this.h,this.viewport,this.section)
  return this.seatPose(this.state.mode==='eye')
 }
 resetSection(){
  this.section=newSection()
 }
 focusRow(row){
  if(this.anim?.kind&&this.anim.kind!=='focus')return
  this.resetSection()
  this.section.row=row
  this.update(730,'focus')
 }
 sectionZoom(factor,x=this.w/2,y=(this.viewport.top+this.viewport.bottom)/2,smooth=true){
  if(this.anim?.kind||!this.state.grid)return
  if(factor===0){this.resetSection();this.update(620,'focus');return}
  else zoomSection(this.section,this.pose(),factor,x-this.w/2,y-(this.viewport.top+this.viewport.bottom)/2)
  this.update(smooth?255:0)
 }
 dragSection(start,dx,dy){
  const a=this.section
  if(a.zoom>1.003){
   const {width,height}=this.pose()
   a.x=start.x+dx/width
   a.y=start.y+dy/height
   limitView(a)
  }else{
   const limit=a.row?.48:1.02
   a.yaw=clamp(start.yaw-dx*.0032,-limit,limit)
   a.tilt=clamp(start.tilt+dy*.002,-.042,.52)
  }
 }
 apply(v){
  const c=this.camera
  // Desde la butaca no hay nada a menos de un palmo. Alejar el plano cercano da
  // más precisión de profundidad y evita que las capas finas parpadeen de lejos.
  c.near=Math.max(this.state.mode==='eye'&&!this.anim?.kind?.match(/sit|plan/)?.22:.065,(v.p.y-80)*.14);c.position.copy(v.p);c.quaternion.copy(v.q);c.fov=v.fov
  c.setViewOffset(this.w,this.h,-v.dx,-v.dy,this.w,this.h)
  c.updateMatrixWorld()
  this.current=v
 }
 lighting(indoor,outer=false,covered=indoor>.04||outer){
  this.amount.value=indoor
  this.sky.visible=this.roof.visible=covered
  this.haze.density=outer?.00103:0
  this.cap.visible=!this.roof.visible
  this.facade.material.color.copy(this.facadeTint).multiplyScalar(this.cap.visible?.62:1)
  this.ground.visible=outer
  if(!this.outside)return
  this.outside.show(outer,!outer&&!covered);this.bowl.visible=!outer
  if(outer)this.roof.visible=this.cap.visible=false
 }
 settle(){
  if(this.preview){this.lighting(1);return}
  const map=this.state.mode==='map'
  this.chairs.distanceMode(map)
  this.blendSection(this.state.grid?1:0)
  this.lighting(map&&!this.state.exterior?0:1,map&&this.state.exterior)
 }
 blendSection(f){
  this.chairs.mixSelection(f)
  this.amount.context.value=1-.94*f
 }
 cancel(){this.anim=null}
 update(ms=0,kind='',onEnd){
  const to=this.pose(),from=this.current
  this.cancel()
  if(!ms||!from||reduced.matches){
   this.apply(to);this.settle()
   this.draw();if(onEnd)onEnd()
   return
  }
  let curve
  if(kind==='in'||kind==='out'){
   const [map,seat]=kind==='in'?[from,to]:[to,from]
   curve=seat.target?flight(map,seat):arrive(map,seat)
  }else if(kind==='sit'||kind==='plan'){
   curve=kind==='sit'?sitDown(from,to,this.h):sitDown(to,from,this.h)
  }else this.settle()
  if(kind==='hop')ms=Math.max(ms,from.q.angleTo(to.q)*318)
  this.anim={ms,from,to,kind,onEnd,curve}
  this.draw()
 }
 draw(){
  if(!this.frame)this.frame=requestAnimationFrame(t=>this.tick(t))
 }
 tick(t){
  this.frame=0
  let done
  if(this.anim){
   this.anim.start??=t
   let {ms,start,from:a,to:b,kind,onEnd,curve}=this.anim
   const v=clamp((t-start)/ms,0,1)
   if(curve){
    const f=kind==='in'||kind==='sit'?v:1-v
    const pose=curve(f)
    this.apply(pose)
    // El selector es una maqueta abierta. Nunca interponer la cubierta
    // entre la cámara y la grada. El recorrido exterior sí cruza el óculo.
    const exterior=!!this.state.exterior,inside=kind==='sit'||kind==='plan'
    const sector=inside||a.sector||b.sector
    if(sector)this.blendSection(inside?1-smooth(f,.09,.63):smooth(f,.39,.91))
    this.lighting(exterior||inside?1:ease(f),exterior&&pose.p.y>53,exterior||inside||pose.p.y<seen.ceiling+.6&&f>.55)
   }else{
    const k=ease(v),pos=a.p.clone().lerp(b.p,k),q=a.q.clone().slerp(b.q,k)
    if(kind==='turn')pos.y+=Math.sin(Math.PI*k)*.32
    if(kind==='hop'){
     const span=a.p.distanceTo(b.p)
     pos.y+=Math.sin(Math.PI*k)*Math.min(.68,span*.048)
    }
    this.apply({p:pos,q,sector:b.sector,side:b.side,fov:mix(a.fov,b.fov,k),dx:mix(a.dx,b.dx,k),dy:mix(a.dy,b.dy,k)})
   }
   if(v<1)this.draw()
   else {this.anim=null;this.apply(b);this.settle();done=onEnd}
  }
  this.sky.position.copy(this.camera.position)
  this.scenes?.frame(this.camera,this.state.mode,this.state.grid)
  this.boards.setVisible(this.roof.visible&&(this.preview||this.state.mode==='eye'||this.state.exterior)&&!document.hidden)
  this.animate(t)
  this.breathe(t)
  if(this.chairs.step(t))this.draw()
  if(this.glowing())this.glow()
  else this.r.render(this.scene,this.camera)
  if(done)done()
  if((!this.anim?.kind||this.anim.kind==='focus')&&!this.preview)this.project(this)
 }
 // Los rótulos de las gradas pasan muy despacio, a medio metro por segundo, y las
 // estrellas titilan. Solo desde la butaca: la maqueta se queda quieta y no gasta.
 animate(t){
  if(this.state.mode!=='eye'||reduced.matches||document.hidden)return
  const dt=Math.min(.1,Math.max(0,(t-(this.clock??t))/1000))
  this.clock=t
  this.amount.time.value+=dt
  for(const map of this.banners)map.offset.x=(map.offset.x+dt*.032)%1
  const b=this.boards
  // Con el vídeo en marcha ya se dibuja a cada fotograma.
  if(b.video&&b.enabled&&b.visible&&!b.paused)return
  this.alive??=setTimeout(()=>{this.alive=undefined;this.draw()},33)
 }
 // El humo aparece al sentarse y se va al volver a la maqueta.
 breathe(t){
  const goal=this.state.mode==='eye'&&!this.preview?1:0,dt=Math.min(50,t-(this.breath??t))
  this.breath=t
  this.airy=!goal&&!this.anim||reduced.matches?goal:goal+(this.airy-goal)*Math.exp(-dt/450)
  // El público entra a la vez que uno se sienta.
  const {l,s,row,seats,focus,crowd}=this.state,here=goal&&crowd
  if(here){
   const id=[l,s,row,focus,...seats].join()
   if(id!==this.seated){
    this.seated=id
    this.crowd.around(this.seatPose(true).p,(a,b,r,c)=>a===l&&b===s&&r===row&&seats.includes(c))
   }
  }
  if(this.crowd.step(here?1:0,dt,this.amount.time.value,reduced.matches))this.draw()
  this.air(this.airy,this.h*this.r.getPixelRatio()*.5/Math.tan(this.camera.fov*Math.PI/360),seen.smoke)
 }
 // Resplandor de los focos y las líneas de color. Solo de noche y dentro.
 glowing(){return !this.mobile&&this.sky.visible&&this.state.sun.day<.55}
 glow(){
  if(!this.composer){
   const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4})
   this.composer=new EffectComposer(this.r,target)
   this.composer.setPixelRatio(this.r.getPixelRatio());this.composer.setSize(this.w,this.h)
   this.bloom=new UnrealBloomPass(new T.Vector2(this.w,this.h),...seen.bloom)
   // Un píxel no válido no debe extenderse con el desenfoque del resplandor.
   const high=this.bloom.materialHighPassFilter
   high.fragmentShader=high.fragmentShader.replace('float v = luminance','if(!(dot(abs(texel.rgb),vec3(1.))<1e4))texel=vec4(0.,0.,0.,1.);\nfloat v = luminance')
   this.composer.addPass(new RenderPass(this.scene,this.camera));this.composer.addPass(this.bloom);this.composer.addPass(new OutputPass())
  }
  // Al elegir butaca se atenúa: el anillo de ledes queda junto a la primera fila.
  this.bloom.strength=seen.bloom[0]*(1-this.state.sun.day)*mix(.2,1,this.amount.context.value)
  this.composer.render()
 }
 // Foto de lo que se ve al frente desde la butaca, sin girar la cabeza. Se dibuja
 // con la proporción de la foto y se copia antes de que el navegador la muestre.
 photo(w,h){
  const c=this.camera,keep=[this.pan,this.tilt,this.eyeZoom]
  this.pan=this.tilt=0;this.eyeZoom=1
  const {p,q}=this.seatPose(true)
  this.apply({p,q,fov:66,dx:0,dy:0})
  this.scenes?.frame(c,'eye',false)
  c.clearViewOffset();c.aspect=w/h;c.updateProjectionMatrix()
  this.sky.position.copy(c.position)
  if(this.glowing())this.glow();else this.r.render(this.scene,c)
  const out=document.createElement('canvas');out.width=w;out.height=h
  out.getContext('2d').drawImage(this.r.domElement,0,0,w,h)
  ;[this.pan,this.tilt,this.eyeZoom]=keep
  c.aspect=this.w/this.h;this.update()
  return out.toDataURL('image/jpeg',.84)
 }
 screen(v){
  const p=this.vec.set(...v).project(this.camera)
  return {x:(1+p.x)*this.w*.5,y:(1-p.y)*this.h*.5,vis:p.z<=1&&p.z>=-1}
 }
 pick(x,y){
  this.ray.setFromCamera({x:x*2/this.w-1,y:1-y*2/this.h},this.camera)
  if(this.state.mode==='seats'||this.state.mode==='eye'){
   const hit=this.chairs.pick(this.ray,this.state.grid)
   if(!hit)return
   if(this.state.mode==='eye'){
    const {l,s,row,focus}=this.state
    if(hit.l===l&&hit.s===s&&hit.r===row&&hit.c===focus)return
   }
   // Los escalones, muros y rótulos no son puntos de acceso a
   // una butaca oculta al otro lado de la grada.
   return this.blocked(this.ray.ray,hit.distance-.025)?null:hit
  }
  if(this.state.mode!=='map'||this.state.exterior)return
  // Intersección con el perfil inclinado de cada grada.
  const ray=this.ray.ray
  if(ray.direction.y>=-.025)return
  let best=Infinity,answer=null
  for(const l of tops){
   const level=levels[l],rows=level.rows
   for(let i=rows;i>=1;i--){
    const y=level.h+(i-1)*level.rise+.65
    const t=(y-ray.origin.y)/ray.direction.y
    const v=ray.at(t,this.vec)
    const d=level.base+(i-.5)*level.depth
    let a=wrap(Math.atan2(v.x,-v.z)*N/TAU),j=Math.round(a)
    for(let k=j-3;k<=j+3;k++){
     const [a1,b1]=point(k-.5,d),[a2,b2]=point(k+.5,d)
     let delta=clamp(((v.x-a1)*(a2-a1)+(v.z-b1)*(b2-b1))/((a2-a1)**2+(b2-b1)**2),0,1)
     const [ax,az]=point(k-.5+delta,d)
     let m=(ax-v.x)**2+(az-v.z)**2
     const hit=m<best&&m<2.1&&locate(l,i,k-.5+delta)
     if(hit){best=m;answer=hit}
    }
   }
   if(best<.77)break
  }
  return answer
 }
}
