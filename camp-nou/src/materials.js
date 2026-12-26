import * as T from 'three'
import {point,N,TAU} from './layout.js'
const palette=new Map()
export function tint(color,f=1){
 if(typeof color==='object')return f===1?color:color.clone().multiplyScalar(f)
 if(!palette.has(color))palette.set(color,new T.Color(color))
 return f===1?palette.get(color):palette.get(color).clone().multiplyScalar(f)
}
export function batch(parent,texture,kind=''){
 const pos=[],rgb=[],uv=[],ix=[]
 function quad(a,b,c,d,co,u=0,v=0,w=1,h=1){
  const n=pos.length/3, ar=Array.isArray(co)
  let col=ar?co.map(x=>tint(x)):tint(co)
  for(let i=0;i<4;i++){const t=ar?col[i]:col;rgb.push(t.r,t.g,t.b)}
  pos.push(...a,...b,...c,...d)
  if(texture)uv.push(u,v,w,v,w,h,u,h)
  ix.push(n,n+1,n+2,n,n+2,n+3)
 }
 function box(x,y,z,w,h,d,col,ang=0){
  const a=Math.cos(ang),b=Math.sin(ang)
  function p(i,j,k){return [x+i*w*a/2-k*d*b/2,y+j*h/2,z+i*w*b/2+k*d*a/2]}
  let A=p(-1,-1,-1),B=p(1,-1,-1),C=p(1,-1,1),D=p(-1,-1,1),E=p(-1,1,-1),F=p(1,1,-1),G=p(1,1,1),H=p(-1,1,1)
  quad(E,F,G,H,col);quad(A,B,F,E,tint(col,.73));quad(B,C,G,F,tint(col,.52));quad(C,D,H,G,tint(col,.78));quad(D,A,E,H,tint(col,.63));quad(A,B,C,D,tint(col,.34))
 }
 function beam(a,b,thick,col){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),dir=B.clone().sub(A).normalize()
  const e=new T.Vector3(0,1,0)
  if(Math.abs(dir.y)>.99)e.set(1,0,0)
  const u=new T.Vector3().crossVectors(dir,e).setLength(thick*.5),v=new T.Vector3().crossVectors(dir,u).setLength(thick*.5)
  let s=[],t=[]
  for(let i=0;i<4;i++){
   const off=u.clone().multiplyScalar(i<2?1:-1).addScaledVector(v,i==0||i==3?-1:1)
   s.push(A.clone().add(off).toArray());t.push(B.clone().add(off).toArray())
  }
  for(let i=0;i<4;i++)quad(s[i],t[i],t[(i+1)%4],s[(i+1)%4],tint(col,[.65,.5,.82,1][i]))
 }
 function band(d,y,e,z,col,{n=N*6,start=0,end=N,repeat=1}={}){
  for(let i=0;i<n;i++){
   const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n
   quad(P(a,d,y),P(b,d,y),P(b,e,z),P(a,e,z),typeof col==='function'?col(a,b,i):col,i*repeat/n,0,(i+1)*repeat/n,1)
  }
 }
 function finish(){
  if(!pos.length)return
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  if(texture)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map:texture||null}))
  // kind: 'concrete' recibe la textura de hormigón, 'led' y 'glow' emiten luz
  mesh.material.userData.kind=kind
  parent.add(mesh)
  return mesh
 }
 return {box,quad,band,beam,finish,get size(){return ix.length}}
}
export const P=(u,d,y)=>{const a=point(u,d);return [a[0],y,a[1]]}
export function artwork(w,h,draw){
 const can=document.createElement('canvas');can.width=w;can.height=h
 const c=can.getContext('2d')
 draw(c,w,h)
 const t=new T.CanvasTexture(can)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.wrapS=T.RepeatWrapping
 return t
}
export function billboard(parent,texture,x,y,z,w,h,ang=0){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}))
 m.position.set(x,y,z);m.rotation.y=ang;parent.add(m);return m
}
export function flag(c,x,y,rad,color){
 c.fillStyle=color;c.beginPath();c.arc(x,y,rad,0,TAU);c.fill()
}
export function spotify(c,x,y,r,color='#fff',bg='#141628'){
 flag(c,x,y,r,color)
 c.save();c.translate(x,y);c.scale(r,r);c.strokeStyle=bg;c.lineCap='round'
 for(let i=0;i<3;i++){c.lineWidth=.165-i*.022;c.beginPath();c.moveTo(-.65+i*.075,-.3+i*.303);c.quadraticCurveTo(.12,-.49+i*.28,.69-i*.09,-.10+i*.29);c.stroke()}
 c.restore()
}
export function ledTexture(crest,dark=false){
 return artwork(2048,64,(c,w,h)=>{
  if(dark)c.fillStyle='#0a1124'
  else {let gr=c.createLinearGradient(0,0,w,0)
   ;['#081950','#103f9e','#1a3887','#990033','#ab073a','#07184e'].forEach((v,i)=>gr.addColorStop(i/5,v));c.fillStyle=gr}
  c.fillRect(0,0,w,h)
  c.textAlign='center';c.textBaseline='middle'
  c.font='900 38px Arial';c.fillStyle='#fff'
  spotify(c,80,32,25,'white','#081950')
  c.fillText('Spotify',182,34);c.fillText('CAMP NOU',399,34)
  c.drawImage(crest,580,4,56,56);c.fillText('FC BARCELONA',812,34)
  c.fillStyle='#ffda47';c.fillText('MÉS QUE UN CLUB',1325,34)
  c.fillStyle='#fff';c.drawImage(crest,1625,4,56,56);c.fillText('FC BARCELONA',1864,34)
 })
}
// Vallas de ledes a pie de campo: paneles de color vivo y letra que llena el alto.
export function boardTexture(crest){
 return artwork(4096,128,(c,w,h)=>{
  c.textAlign='center';c.textBaseline='middle';c.font='900 92px Arial'
  const panel=(x,w,bg,ink,text,logo)=>{
   c.fillStyle=bg;c.fillRect(x,0,w,h);c.fillStyle=ink
   const n=c.measureText(text).width,a=x+(w-n-(logo?124:0))/2
   logo?.(a+50);c.fillStyle=ink;c.fillText(text,a+(logo?124:0)+n/2,68)
  }
  const shield=x=>c.drawImage(crest,x-52,10,106,108)
  panel(0,1024,'#1550e6','#ffffff','CAMP NOU',x=>spotify(c,x,64,50,'#ffffff','#1550e6'))
  panel(1024,1024,'#d10f48','#ffffff','FC BARCELONA',shield)
  panel(2048,1024,'#ffc91f','#0a2a86','MÉS QUE UN CLUB')
  panel(3072,1024,'#1550e6','#ffffff','FC BARCELONA',shield)
 })
}
export function glowMap(){
 return artwork(256,256,(c)=>{
  const g=c.createRadialGradient(128,128,0,128,128,128)
  ;['#ffffffff','#dadfffba','#c0d0ff46','#90baff19','#5394ff00'].forEach((v,i)=>g.addColorStop([0,.045,.18,.43,1][i],v))
  c.fillStyle=g;c.fillRect(0,0,256,256)
 })
}
export function sprite(parent,map,x,y,z,w,h,color,opacity=.55){
 let m=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
 m.position.set(x,y,z);m.scale.set(w,h,1);parent.add(m)
 return m
}
