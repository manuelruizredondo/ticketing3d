import * as T from 'three'
import {TAU} from './layout.js'
import {artwork,batch} from './materials.js'
import {boardTexture} from './letreros.js'
// Suelo de hormigón: llega hasta el fondo de los túneles.
export const area=[84,45]
// Vallas de ledes: distancia al centro de fondos y bandas, y altura.
// `gap` es el hueco de la canasta en las vallas de fondo.
export const boards={x:16,z:9.9,y:.8,gap:1.75}
const field=[35.4,23]
const COURT='#c9a06b',PAINT='#17409c'
function court(crest){
 return artwork(3540,2300,(c,w,h)=>{
  c.fillStyle=PAINT;c.fillRect(0,0,w,h)
  c.translate(w/2,h/2);c.scale(100,100)
  c.fillStyle=COURT;c.fillRect(-14,-7.5,28,15)
  const arc=(x,y,r,a=0,b=TAU)=>{c.beginPath();c.arc(x,y,r,a,b);c.stroke()}
  c.strokeStyle='#fdfdf8';c.lineWidth=.05
  for(let i=0;i<2;i++){
   c.rotate(Math.PI)
   c.fillStyle=PAINT;c.fillRect(-14,-2.45,5.8,4.9);c.strokeRect(-14,-2.45,5.8,4.9)
   arc(-8.2,0,1.8,-TAU/4,TAU/4)
   c.setLineDash([.35,.4]);arc(-8.2,0,1.8,TAU/4,TAU*.75);c.setLineDash([])
   // Triple: recta a 0,90 m de la banda y arco de 6,75 m desde el aro.
   const t=Math.asin(6.6/6.75),x=-12.425
   c.beginPath();c.moveTo(-14,-6.6);c.lineTo(x+6.75*Math.cos(t),-6.6);c.arc(x,0,6.75,-t,t);c.lineTo(-14,6.6);c.stroke()
   c.beginPath();c.moveTo(-12.8,-1.25);c.lineTo(x,-1.25);c.arc(x,0,1.25,-TAU/4,TAU/4);c.lineTo(-12.8,1.25);c.stroke()
   for(const k of [-1,1]){for(const d of [1.75,2.6,3.45,4.3]){c.fillStyle='#fdfdf8';c.fillRect(-14+d,k*2.45-.05+k*.075,.05,.1)}
    c.fillRect(-14.15,k*7.475-.025,.15,.05);c.beginPath();c.moveTo(-14+8.325,k*7.5);c.lineTo(-14+8.325,k*7.65);c.stroke()}
  }
  c.strokeRect(-14,-7.5,28,15)
  c.beginPath();c.moveTo(0,-7.65);c.lineTo(0,7.65);c.stroke()
  c.fillStyle=PAINT;c.beginPath();c.arc(0,0,1.8,0,TAU);c.fill();c.fillStyle=COURT;c.beginPath();c.arc(0,0,1.42,0,TAU);c.fill();arc(0,0,1.8)
  if(crest)c.drawImage(crest,-1.12,-1.14,2.24,2.28)
  c.fillStyle='#fff';c.font='900 .92px Arial';c.textAlign='center';c.textBaseline='middle'
  // Rótulos del faldón azul, legibles desde cada banda.
  c.font='900 .7px Arial'
  for(const k of [0,1]){c.save();c.rotate(k*Math.PI);c.fillText('PALAU BLAUGRANA',-10,10.75);c.fillText('FC BARCELONA',10,10.75);c.restore()}
 })
}
const plane=(parent,mat,w,h,y,nx,nz)=>{
 const m=new T.Mesh(new T.PlaneGeometry(w,h,nx,nz),mat)
 m.rotation.x=-Math.PI/2;m.position.y=y;parent.add(m)
 return m
}
export function pitch(parent,crest){
 const ground=new T.MeshBasicMaterial({color:'#d9d6d0'});ground.userData.kind='suelo'
 // El parqué va 12 mm por encima: el suelo se aparta para que no se mezclen de lejos.
 Object.assign(ground,{polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:16})
 plane(parent,ground,...area,0,4,4)
 const wood=new T.MeshBasicMaterial({map:court(crest)});wood.userData.kind='parquet'
 const own=[plane(parent,wood,...field,.012,4,4)]
 const b=batch(parent),steel=batch(parent),map=boardTexture(crest),led=batch(parent,map,'led'),clock=batch(parent,null,'glow')
 // Cara de ledes con el texto a escala real, legible desde el lado que mira.
 const L=2*boards.x,y=boards.y
 for(const j of [-1,1]){
  for(const [out,edge] of [[0,1],[.16,-1]]){
   const z=j*(boards.z+out),x=j*(boards.x+out),X=15.6,Z=9.4,G=boards.gap,k=-j*edge
   led.quad([-k*X,.04,z],[k*X,.04,z],[k*X,y,z],[-k*X,y,z],'#ffffff',.5-X/L,0,.5+X/L,1)
   for(const [p,q] of [[-Z,-G],[G,Z]])led.quad([x,.04,-k*p],[x,.04,-k*q],[x,y,-k*q],[x,y,-k*p],'#ffffff',.5+p/L,0,.5+q/L,1)
  }
  b.box(0,.4,j*(boards.z+.08),31.3,.82,.1,'#0b0d14')
  for(const q of [-1,1])b.box(j*(boards.x+.08),.4,q*(9.4+boards.gap)/2,.1,.82,9.4-boards.gap,'#0b0d14')
  // Canasta: contrapeso acolchado, brazo, tablero, aro y red.
  const p=x=>j*x
  b.box(p(16.45),.62,0,1.05,1.2,1.15,'#14307f');b.box(p(16.45),.14,0,1.25,.28,1.35,'#1a1c24')
  for(const z of [-.3,.3])steel.beam([p(16.6),1.1,z],[p(15.7),2.75,z*.8],.17,'#e9eaee')
  b.quad([p(16.02),.3,-.5],[p(16.02),.3,.5],[p(15.45),2.5,.34],[p(15.45),2.5,-.34],'#17368f')
  for(const z of [-.5,.5])b.quad([p(16.02),.3,z],[p(16.9),.3,z],[p(15.85),2.62,z*.68],[p(15.45),2.5,z*.68],'#122a74')
  steel.box(p(14.3),2.98,0,2.95,.16,.24,'#eceef2')
  for(const z of [-.22,.22]){steel.beam([p(15.7),2.75,z],[p(12.92),3.5,z],.09,'#dfe2e8');steel.beam([p(15.7),2.9,z],[p(12.92),2.98,z],.09,'#dfe2e8')}
  const X=p(12.8),edge=.05
  for(const [y1,y2,z1,z2] of [[2.9,2.9,-.9,.9],[3.95,3.95,-.9,.9],[2.9,3.95,-.9,-.9],[2.9,3.95,.9,.9],[3.05,3.05,-.295,.295],[3.5,3.5,-.295,.295],[3.05,3.5,-.295,-.295],[3.05,3.5,.295,.295]])steel.beam([X,y1,z1],[X,y2,z2],edge,'#ffffff')
  b.box(X,2.87,0,.09,.07,1.86,'#14307f')
  const rim=[p(12.425),3.05,0],R=.225,n=16,at=(i,r,h,o=0)=>[rim[0]+r*Math.cos((i+o)*TAU/n),h,r*Math.sin((i+o)*TAU/n)]
  steel.box(p(12.7),3.04,0,.16,.05,.16,'#e2541b')
  for(let i=0;i<n;i++){
   steel.beam(at(i,R,3.05),at(i+1,R,3.05),.026,'#ef5a1c')
   steel.beam(at(i,R,3.04),at(i,.15,2.82,1),.010,'#f4f4f2');steel.beam(at(i,R,3.04),at(i,.15,2.82,-1),.010,'#f4f4f2')
   steel.beam(at(i,.15,2.82),at(i,.12,2.62,1),.010,'#f4f4f2');steel.beam(at(i,.15,2.82),at(i,.12,2.62,-1),.010,'#f4f4f2')
  }
  // Reloj de posesión.
  b.box(p(13),4.42,0,.22,.56,.78,'#0a0b10');steel.beam([p(13),3.95,0],[p(13),4.2,0],.06,'#c9ccd2')
  const seg=(z,h,w,t)=>{for(const s of [-1,1])clock.quad([p(13)+s*.14,h,z-w/2],[p(13)+s*.14,h,z+w/2],[p(13)+s*.14,h+t,z+w/2],[p(13)+s*.14,h+t,z-w/2],'#ff2a1c')}
  for(const z of [-.16,.16]){for(const h of [4.22,4.40,4.58])seg(z,h,.17,.035);seg(z+(z<0?.085:-.085),4.41,.035,.2);seg(z+(z<0?-.085:.085),4.23,.035,.2)}
  // Banquillos, en la banda de Lateral, tras la valla de ledes.
  for(let i=0;i<12;i++){
   const x=j*(6.6+i*.62)
   b.box(x,.46,-10.75,.52,.09,.5,'#a3123c');b.box(x,.78,-11.02,.52,.62,.07,'#8a0e32');b.box(x,.22,-10.78,.36,.42,.34,'#15171e')
  }
 }
 // Mesa de anotadores, en la banda de Lateral.
 b.box(0,.40,-9.45,9.4,.78,.5,'#10183a');b.box(0,.80,-9.43,9.5,.045,.62,'#eceef2')
 led.quad([-4.8,.05,-9.17],[4.8,.05,-9.17],[4.8,.76,-9.17],[-4.8,.76,-9.17],'#ffffff',.14,0,.36,1)
 for(let i=-4;i<=4;i++){b.box(i*1.05,.95,-9.49,.36,.24,.02,'#20242e');b.box(i*1.05,.835,-9.39,.36,.02,.24,'#2a2e38')}
 const ads=led.finish();ads.userData.shared='boards'
 own.push(ads,b.finish(),steel.finish(),clock.finish())
 // Cristal del tablero.
 const glass=batch(parent)
 for(const j of [-1,1])glass.quad([j*12.79,2.9,-.9],[j*12.79,2.9,.9],[j*12.79,3.95,.9],[j*12.79,3.95,-.9],'#cfe0f5')
 const pane=glass.finish();Object.assign(pane.material,{transparent:true,opacity:.16,depthWrite:false});pane.renderOrder=2;own.push(pane)
 // Todo menos el hormigón se retira cuando no hay baloncesto (escenas.js).
 for(const o of own)o.userData.basket=true
 return ads
}
