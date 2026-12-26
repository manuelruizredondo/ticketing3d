import {DoubleSide,MeshBasicMaterial,SRGBColorSpace,Vector2,VideoTexture} from 'three'

// Las tres mallas usan el mismo reloj y la misma textura de vídeo. El
// rótulo superior ocupa 55 de las 592 líneas del diseño original.
export function fitScale(aspect,fill=false){
 const ratio=2.46/aspect
 const fit=fill?Math.min:Math.max
 return [fit(1,ratio),fit(1,1/ratio)]
}
function makeMaterial(texture,strip,scale){
 const mat=new MeshBasicMaterial({side:DoubleSide,map:texture})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.boardScale={value:scale}
  shader.uniforms.boardStrip={value:strip}
  shader.fragmentShader='uniform vec2 boardScale;\nuniform sampler2D boardStrip;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   const float videoHeight=537.0/592.0;
   if(vMapUv.y>videoHeight){
    diffuseColor*=texture2D(boardStrip,vMapUv);
   }else{
    vec2 uvMovie=(vec2(vMapUv.x,vMapUv.y/videoHeight)-0.5)*boardScale+0.5;
    if(any(greaterThan(abs(uvMovie-0.5),vec2(0.5))))diffuseColor.rgb=vec3(0.002);
    else diffuseColor*=sRGBTransferEOTF(texture2D(map,uvMovie));
   }
  `)
 }
 return mat
}
function release(video){
 if(!video)return
 video.onerror=video.onloadeddata=video.onseeked=video.ontimeupdate=null
 video.pause()
 URL.revokeObjectURL(video.src)
 video.removeAttribute('src')
 video.load()
}
export class Boards{
 constructor(mesh,maps){
  this.mesh=mesh
  this.staticMat=mesh.material
  this.maps=maps
  this.scale=new Vector2(1,1)
  this.fill=this.enabled=this.visible=this.paused=false
  this.video=this.pending=null
  // Vídeo que se pone solo la primera vez que se ven las pantallas.
  this.club=''
  this.draw=this.onChange=this.onTime=()=>{}
 }
 enable(on){
  this.enabled=!!on
  this.staticMat.map=this.maps[+this.enabled]
  this.mesh.material=this.enabled&&this.video?this.material:this.staticMat
  this.sync()
  this.draw()
 }
 setVisible(visible){
  if(this.visible===visible)return
  this.visible=visible
  this.sync()
 }
 setFit(fill){
  this.fill=fill
  const v=this.video
  if(v)this.scale.set(...fitScale(v.videoWidth/v.videoHeight,this.fill||!v.own))
  this.draw()
 }
 sync(){
  const v=this.video
  if(!v){
   if(this.club&&this.visible&&this.enabled&&!this.pending)this.open(this.club,'Vídeo del FC Barcelona')
   return
  }
  if(!this.visible||!this.enabled||this.paused){
   v.pause()
   this.stopFrame()
   return
  }
  if(v.paused)v.play().catch(e=>{
   if(this.video!==v||e.name==='AbortError')return
   this.paused=true;this.stopFrame()
   // Sin reproducción automática se queda el escudo: el principio del vídeo es casi negro.
   if(!v.own)v.currentTime=v.duration-1
   this.onChange('Pulsa Reproducir para iniciar el vídeo.')
  })
  if(this.frame==null)this.nextFrame()
 }
 nextFrame(){
  const v=this.video
  const redraw=()=>{
   this.frame=null
   if(this.video!==v||this.paused||!this.visible||!this.enabled)return
   this.draw()
   this.nextFrame()
  }
  this.frame=v.requestVideoFrameCallback?v.requestVideoFrameCallback(redraw):requestAnimationFrame(redraw)
 }
 stopFrame(){
  if(this.frame==null)return
  if(this.video.cancelVideoFrameCallback)this.video.cancelVideoFrameCallback(this.frame)
  else cancelAnimationFrame(this.frame)
  this.frame=null
 }
 toggle(){
  this.paused=this.enabled&&!this.paused
  this.enable(true)
  this.onChange()
 }
 cancel(){
  release(this.pending)
  this.pending=null
 }
 remove(){
  this.cancel()
  this.stopFrame()
  this.mesh.material=this.staticMat
  if(this.video){
   this.material.map.dispose()
   this.material.dispose()
   this.material=null
   release(this.video)
   this.video=null
  }
  this.name=''
  this.paused=false
  this.draw()
 }
 load(file){this.open(URL.createObjectURL(file),file.name,true)}
 open(src,name,own=false){
  // Conservar lo que ya se ve hasta poder decodificar el primer fotograma.
  this.cancel()
  const v=this.pending=document.createElement('video')
  v.own=own
  v.muted=v.defaultMuted=v.playsInline=v.loop=true
  v.preload='auto'
  const error='No se ha podido reproducir el archivo. Prueba con un MP4 (H.264) o WebM.'
  v.onerror=()=>{
   if(this.pending!==v)return
   this.cancel()
   if(!own)this.club=''
   this.onChange(own?error:'')
  }
  v.onloadeddata=()=>{
   if(this.pending!==v)return
   if(!v.videoWidth||!v.videoHeight)return v.onerror()
   this.pending=null
   this.remove()
   this.video=v
   this.name=name
   const texture=new VideoTexture(v)
   texture.colorSpace=SRGBColorSpace
   texture.needsUpdate=true
   this.material=makeMaterial(texture,this.maps[0],this.scale)
   v.onerror=()=>{
    if(this.video!==v)return
    this.remove()
    if(!own)this.club=''
    this.onChange(own?error:'')
   }
   v.onseeked=()=>{texture.needsUpdate=true;this.draw();this.onTime()}
   v.ontimeupdate=()=>this.onTime()
   this.setFit(this.fill)
   this.enable(true)
   this.onChange()
  }
  v.src=src
  this.onChange()
  v.load()
 }
}
