import {Boards} from './screens.js'
import {N,step} from './layout.js'
import {P,tint,artwork,batch,sprite,spotify} from './materials.js'
import * as T from 'three'

const r=(u,w,h=55)=>[(46+w)*Math.sin(u*step),h,-(40+w)*Math.cos(u*step)]
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
function ribbon(obj,w,y,d,z,col){
 for(let i=0;i<288;i++){
  const a=i/6,b=a+1/6
  obj.quad(r(a,w,y),r(b,w,y),r(b,d,z),r(a,d,z),col)
 }
}
function displays(group,crest){
 function displayMap(on){
  return artwork(1536,592,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,w,h)
   if(on){
    g.addColorStop(0,'#061042');g.addColorStop(.4,'#0640ad');g.addColorStop(.7,'#670a4f');g.addColorStop(1,'#bd003c')
   }else{
    g.addColorStop(0,'#171721');g.addColorStop(.62,'#22222b');g.addColorStop(1,'#13131b')
   }
   c.fillStyle=g;c.fillRect(0,0,w,h)
   if(on){
    for(let i=-1;i<=16;i++){
     c.fillStyle='#10043125';c.beginPath();c.moveTo(i*120,0);c.lineTo(i*120+60,0);c.lineTo(i*120-172,h);c.lineTo(i*120-232,h);c.fill()
    }
    c.drawImage(crest,566,103,404,411)
    c.fillStyle='#01011224'
    for(let i=0;i<h;i+=4)c.fillRect(0,i,w,1)
   }
   c.fillStyle='#101019';c.fillRect(0,0,w,55)
   c.font='700 31px Arial';c.fillStyle='white';c.textBaseline='middle'
   spotify(c,598,26,19);c.fillText('Spotify CAMP NOU',627,29)
  })
 }
 const maps=[displayMap(false),displayMap(true)]
 const front=batch(group,maps[0]),support=batch(group)
 const W=2.31
 // Las pantallas de los lados son más estrechas: muestran menos ancho en vez de comprimir la imagen.
 const width=s=>Math.hypot(...r(s-W,4.28,0).map((v,i)=>v-r(s+W,4.28,0)[i]))
 for(const s of [0,16,32]){
  const k=width(s)/width(0),u=t=>.5+(t-.5)*k
  // Frente curvo y voladizo sobre la pasarela. El reverso queda abierto al mantenimiento.
  for(let i=0;i<30;i++){
   const a=s-W+2*W*i/30,b=a+W/15
   front.quad(r(a,7.53,54.95),r(b,7.53,54.95),r(b,1.04,66.94),r(a,1.04,66.94),'white',u(i/30),0,u((i+1)/30),1)
   support.quad(r(a,8.48,54.85),r(b,8.48,54.85),r(b,1.9,67.04),r(a,1.9,67.04),'#383944')
   for(const [w,y] of [[7.52,54.94],[1.03,66.98]]){
    support.beam(r(a,w,y),r(b,w,y),.16,'#11101c')
   }
   for(let j=0;j<4;j++){
    const h=56.2+j*3.48,d=8.9-j*1.78
    support.quad(r(a,d,h),r(b,d,h),r(b,d+2.18,h),r(a,d+2.18,h),'#9d9699')
    support.beam(r(a,d+2.15,h),r(b,d+2.15,h),.23,'#d7d0cd')
    support.beam(r(a,d+2.15,h+1.05),r(b,d+2.15,h+1.05),.058,'#e1d9d5')
    if(i%2===0)support.beam(r(a,d+2.15,h),r(a,d+2.15,h+1.05),.05,'#e7dede')
   }
  }
  for(const a of [-W,W]){
   const u=s+a
   support.quad(r(u,7.50,54.85),r(u,9.3,54.85),r(u,3.54,67.04),r(u,1.02,67.04),'#11111b')
  }
  for(let j=-4;j<=4;j++){
   const u=s+j*.567
   support.beam(r(u,9.82,55.15),r(u,3.6,67.42),.34,'#c7c1bc')
   support.beam(r(u,3.6,67.42),r(u,0,71),.1,'#bcb8b5')
  }
 }
 support.finish()
 const screen=front.finish()
 screen.material.userData.skip=true
 return new Boards(screen,maps)
}
export function canopy(parent,lights,crest){
 const steel=batch(parent),fabric=batch(parent),collar=batch(parent),edge=batch(parent)
 const ledges=[
  [0,70.72,.05,71.52,'#fff9f3'],[0,71.52,1.53,71.56,'#ffffff'],[1.53,71.56,1.58,70.88,'#dddbe0'],
  [0,70.72,1.5,70.82,'#b6b3bc'],[8.24,54.1,8.24,54.91,'#ded8d2'],[8.22,54,10.4,54.06,'#8e878a'],
  [8.24,54.94,10.4,54.94,'#ece8e6'],[10.4,54.94,10.4,54.09,'#c8c0bd'],
  [8.21,54.18,8.21,54.42,'#514953'],[8.25,55.92,8.25,56,'#dedad9'],[8.25,55.48,8.25,55.52,'#dedad9']
 ]
 for(const l of ledges)ribbon(steel,...l)
 const ribs=64
 const top=u=>r(u,.75,71.13),bottom=u=>r(u,9.63,55.21)
 const membrane=(u,t,fold=0)=>{
  const p=mix(bottom(u),P(u,49,60.9),t)
  p[1]+=1.28*fold*(.44+Math.sin(Math.PI*t)*.56)-.93*Math.sin(t*Math.PI)
  return p
 }
 for(let i=0;i<ribs;i++){
  let a=N*i/ribs,b=N*(i+1)/ribs,c=(a+b)/2
  // Cerchas de la corona troncocónica y paños tensados en abanico.
  steel.beam(bottom(a),top(a),.51,'#fffcf6')
  steel.beam(r(a,8.82,54.9),r(a,.08,71.28),.24,'#eae3e1')
  steel.beam(r(a,8.82,54.9),r(a,10.77,55.25),.34,'#cfc9c5')
  steel.beam(bottom(a),top(b),.059,'#938c91')
  steel.beam(bottom(b),top(a),.048,'#f3edeb')
  for(let j=0;j<5;j++){
   const u=a+(b-a)*j/5
   steel.beam(r(u,8.25,54.81),r(u,8.25,55.98),.038,'#ede6e4')
  }
  if(i%2===0){
   const u=r(a,8.32,54.01)
   steel.box(...u,.5,.18,.4,'#262539',step*a)
   steel.beam(r(a,8.64,55.3),r(a,4.2,66.1),.049,'#f2eeeb')
  }
  steel.beam(bottom(a),P(a,49,60.9),.088,'#fff7f5')
  steel.beam(r(a,4.7,64.7),P(b,49,60.9),.062,'#fbf8f6')
  steel.beam(r(a,4.7,64.7),P(a-(b-a),49,60.9),.062,'#fffaf8')
  for(let j=0;j<4;j++){
   let f=j/4,g=f+.25
   const stripe=(u,t)=>mix(r(u,10.22,55.24),r(u,1.53,71.27),t)
   const base=tint('#fffcfc',.75+g*.24+Math.sin(step*a)*.1)
   collar.quad(stripe(a,f),stripe(b,f),stripe(b,g),stripe(a,g),[tint(base,.9),tint(base,.78),base,tint(base,1.24)])
   steel.beam(stripe(a,g),stripe(b,g),.025,'#f6f1ef')
  }
  const span=u=>[r(u,10.55,54.84),P(u,50,59.64)]
  steel.beam(...span(a),.164,'#d5cdca')
  steel.beam(span(a)[0],span(b)[1],.062,'#a49d9e')
  steel.beam(span(b)[0],span(a)[1],.046,'#c5c2c0')
  for(let j=0;j<9;j++){
   const f=j/9,g=(j+1)/9
   const amp=(u,t)=>.96-.19*t**6+.088*Math.sin(u*step)+.047*Math.sin(u*step*3)
   const base=tint('#fffaf9',amp(a,f)),outer=tint('#fffbfa',amp(a,g))
   fabric.quad(membrane(a,f),membrane(c,f,1),membrane(c,g,1),membrane(a,g),[tint(base,.82),tint(base,1.31),tint(outer,1.22),tint(outer,.83)])
   fabric.quad(membrane(c,f,1),membrane(b,f),membrane(b,g),membrane(c,g,1),[base,tint(base,.73),tint(outer,.71),outer])
   steel.beam(membrane(a,f),membrane(a,g),.104,'#d7d1d1')
   const u=mix(...span(a),g),v=mix(...span(b),g)
   steel.beam(u,v,j===7?.13:.052,'#aea5a8')
   if(j===3||j===7)steel.beam(u,membrane(a,g),.067,'#b0a7a5')
  }
 }
 const veil=collar.finish()
 veil.material.transparent=true;veil.material.opacity=.61;veil.material.depthWrite=false;veil.material.forceSinglePass=true
 veil.renderOrder=1
 const skin=fabric.finish()
 skin.material.transparent=true;skin.material.opacity=.914;skin.material.depthWrite=false;skin.material.forceSinglePass=true
 skin.renderOrder=2
 // Borde exterior fotovoltaico y su intradós.
 const solar=artwork(1024,512,(c,w,h)=>{
  c.fillStyle='#243f67';c.fillRect(0,0,w,h)
  for(let i=0;i<16;i++)for(let j=0;j<8;j++){
   c.fillStyle=i%4===0?'#9eb1c44c':'#b0d1ee27'
   c.fillRect(i*64,j*64,1.5,64);c.fillRect(i*64,j*64,64,1)
  }
  c.strokeStyle='#b9ccdc76';c.lineWidth=4;c.strokeRect(0,0,w,h)
 })
 const pv=batch(parent,solar)
 for(let i=0;i<4;i++){
  const d=48.94+i*7,h=61.83-i*.465
  pv.band(d,h,d+7,h-.465,(u)=>tint('#bcdaf9',1.22+.42*Math.cos(step*u-.62)+.26*Math.cos(step*u*3+1)),{repeat:76})
  edge.band(d,h,d+.1,h+.04,'#8d9cb2')
 }
 edge.band(48.94,60.76,48.94,61.83,'#34496a')
 edge.band(48.91,61.82,49.12,61.88,'#d5ddec')
 edge.band(48.9,60.8,76.9,57.59,['#4a4654','#4a4654','#242838','#242838'])
 edge.band(76.93,57.55,76.93,60.02,(u)=>tint('#20344f',1.1+.61*Math.cos(u*step)))
 edge.band(76.94,59.85,76.95,60.12,'#c3d6e4')
 edge.band(76.93,57.54,76.93,57.71,'#838da3')
 for(let i=0;i<96;i++){
  const u=i*.5
  if(i%2===0)edge.beam(P(u,70.73,51.58),P(u,70.73,58.56),.81,'#545468')
  edge.beam(P(u,49,60.8),P(u,73,57.67),.21,'#636174')
  if(i%2===0)sprite(parent,lights,...P(u+.5,69.96,53),11,7,'#e3efff',.28)
 }
 pv.finish();steel.finish();edge.finish()
 return displays(parent,crest)
}
