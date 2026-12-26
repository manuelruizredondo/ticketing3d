// Edificio del Palau por fuera, según las imágenes del proyecto: piel de lamas que
// baja hasta la plaza en una esquina y sube en la siguiente, anillo inferior de lamas
// blancas, cubierta con surcos y rótulo, plaza elevada, pabellón anexo y ciudad.
// Este módulo también lo usa Blender: el orden de los vértices no puede cambiar sin
// volver a hornear (blender/exterior.sh).
import * as T from 'three'
import {batch,tint} from './materials.js'
import {clamp} from './layout.js'
export const deck=8.6,street=1.4
// Zonas que cubren las dos imágenes de luz del suelo: x, z, ancho y fondo.
export const near=[-260,-190,440,380],far=[-720,-720,1440,1440]
const mix=(a,b,t)=>a+(b-a)*t,smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const seeded=s=>()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296
// Polígono convexo de esquinas redondeadas [x,z,radio], recorrido por su longitud.
export function rounded(pts){
 const n=pts.length,seg=[],dir=(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]);return [(q[0]-p[0])/l,(q[1]-p[1])/l]}
 const c=pts.map((p,i)=>{
  const a=dir(pts[(i+n-1)%n],p),b=dir(p,pts[(i+1)%n]),t=Math.acos(a[0]*b[0]+a[1]*b[1]),k=p[2]*Math.tan(t/2)
  return {a,b,t,r:p[2],s:[p[0]-a[0]*k,p[1]-a[1]*k],e:[p[0]+b[0]*k,p[1]+b[1]*k]}
 })
 let length=0
 const corners=c.map((q,i)=>{
  const w=c[(i+1)%n],mid=length+q.r*q.t/2
  seg.push({q,from:length,len:q.r*q.t});length+=q.r*q.t
  const len=Math.hypot(w.s[0]-q.e[0],w.s[1]-q.e[1]);seg.push({p:q.e,d:q.b,from:length,len});length+=len
  return mid
 })
 const at=(s,off=0)=>{
  s=(s%length+length)%length
  const g=seg.findLast(g=>s>=g.from-1e-9)
  if(g.p){const [nx,nz]=[g.d[1],-g.d[0]],m=s-g.from;return [g.p[0]+g.d[0]*m+nx*off,g.p[1]+g.d[1]*m+nz*off,nx,nz]}
  const {a,r,s:o}=g.q,f=(s-g.from)/r,n0=[a[1],-a[0]],nx=n0[0]*Math.cos(f)+a[0]*Math.sin(f),nz=n0[1]*Math.cos(f)+a[1]*Math.sin(f)
  return [o[0]-n0[0]*r+nx*(r+off),o[1]-n0[1]*r+nz*(r+off),nx,nz]
 }
 return {at,length,corners}
}
// Esquinas: la de la avenida, la del rótulo, la del parque y la del anexo.
export const ring=rounded([[80,-55,27],[80,55,27],[-66,48,24],[-66,-48,24]])
export const plinth=rounded([[110,-80,34],[106,80,32],[-245,78,10],[-245,-80,10]])
const edge=x=>31.2+x*.014
const low=[deck+8.2,26,deck+9.5,24.6]
export const hem=s=>{
 const k=ring.corners,L=ring.length
 s=(s%L+L)%L
 const i=k.findLastIndex(c=>s>=c),j=(i+5)%4,a=i<0?3:i,b=i<0?0:j,A=i<0?k[3]-L:k[a],B=b===0&&i>=0?k[0]+L:k[b]
 return mix(low[a],low[b],smooth(s,A+2,B-14))
}
const flare=d=>3.7*Math.pow(clamp(d/15,0,1),.8)
const lean=y=>-4.8+2.5*Math.pow(clamp((y-deck)/12.5,0,1),1.3)
const outline=Array.from({length:360},(_,i)=>ring.at(i*ring.length/360))
const rim=(x,z)=>{let m=1e9;for(const p of outline)m=Math.min(m,Math.hypot(p[0]-x,p[1]-z));return m}
export const crown=(x,z)=>edge(x)+.5+4.6*(1-Math.exp(-rim(x,z)/17))
// Límites de la planta para cada x.
const span=x=>{let a=0,b=0;for(let i=0;i<360;i++){const p=outline[i],q=outline[(i+1)%360];if((p[0]-x)*(q[0]-x)>0||p[0]===q[0])continue;const z=p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]);a=Math.min(a,z);b=Math.max(b,z)}return [a,b]}
// Letras de palo seco, en una cuadrícula de 6 × 7 con trazo de 1,5.
const glyph=()=>{
 const poly=(...p)=>{const s=new T.Shape();p.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s}
 const O=new T.Shape();O.absellipse(3.2,3.5,3.4,3.6,0,2*Math.PI);const h=new T.Path();h.absellipse(3.2,3.5,1.8,2.05,0,2*Math.PI);O.holes.push(h)
 const U=new T.Shape();U.moveTo(0,7);U.lineTo(0,2.8);U.bezierCurveTo(0,-1,5.8,-1,5.8,2.8);U.lineTo(5.8,7);U.lineTo(4.3,7);U.lineTo(4.3,2.8);U.bezierCurveTo(4.3,.9,1.5,.9,1.5,2.8);U.lineTo(1.5,7);U.closePath()
 const P=new T.Shape();P.moveTo(0,0);P.lineTo(1.5,0);P.lineTo(1.5,2.3);P.lineTo(3.3,2.3);P.bezierCurveTo(6.3,2.3,6.3,7,3.3,7);P.lineTo(0,7);P.closePath()
 const e=new T.Path();e.moveTo(1.5,3.6);e.lineTo(3.1,3.6);e.bezierCurveTo(4.5,3.6,4.5,5.7,3.1,5.7);e.lineTo(1.5,5.7);e.closePath();P.holes.push(e)
 const A=poly([0,0],[1.6,0],[2.15,1.5],[4.45,1.5],[5,0],[6.6,0],[4.1,7],[2.5,7]);const t=new T.Path();t.moveTo(2.6,2.8);t.lineTo(4,2.8);t.lineTo(3.3,4.9);t.closePath();A.holes.push(t)
 return {N:poly([0,0],[1.5,0],[1.5,4.6],[4.4,0],[5.9,0],[5.9,7],[4.4,7],[4.4,2.4],[1.5,7],[0,7]),O,U,P,A,L:poly([0,0],[4.8,0],[4.8,1.4],[1.5,1.4],[1.5,7],[0,7])}
}
// signs: texturas del escudo y del rótulo. En Blender no hacen falta.
export function building(group,signs={}){
 const L=ring.length,V=(s,off,y)=>{const [x,z]=ring.at(s,off);return [x,y,z]}
 const metal=batch(group,null,'metal'),white=batch(group,null,'mate'),glass=batch(group,null,'vidrio'),led=batch(group,null,'led'),line=batch(group,null,'linea'),roof=batch(group,null,'cubierta'),gold=batch(group,null,'metal')
 // Piel superior: una lama cada metro y pico, con la chapa por detrás.
 const n=416,rnd=seeded(77)
 for(let i=0;i<n;i++){
  const s=i*L/n,u=(i+1)*L/n,top=edge(ring.at(s)[0]),top2=edge(ring.at(u)[0]),a=hem(s),b=hem(u),w=.17,c=tint('#a99c70',.92+.16*rnd()),k=5
  for(let j=0;j<k;j++){
   const y=mix(top,a,j/k),z=mix(top,a,(j+1)/k),y2=mix(top2,b,j/k),z2=mix(top2,b,(j+1)/k),o=flare(top-y),q=flare(top-z)
   metal.quad(V(s,o-.8,y),V(u,flare(top2-y2)-.8,y2),V(u,flare(top2-z2)-.8,z2),V(s,q-.8,z),'#7f7656')
   metal.quad(V(s-w,o,y),V(s+w,o,y),V(s+w,q,z),V(s-w,q,z),c)
   for(const e of [-w,w])metal.quad(V(s+e,o-.8,y),V(s+e,o,y),V(s+e,q,z),V(s+e,q-.8,z),tint(c,.9))
  }
  metal.quad(V(s-w,flare(top-a),a),V(s+w,flare(top-a),a),V(s+w,flare(top-a)-.8,a),V(s-w,flare(top-a)-.8,a),c)
  // Canto de luz de la cubierta y albardilla.
  led.quad(V(s,.22,top),V(u,.22,top2),V(u,.22,top2+.5),V(s,.22,top+.5),'#ffffff')
  white.quad(V(s,.22,top+.5),V(u,.22,top2+.5),V(u,-.3,top2+.52),V(s,-.3,top+.52),'#e9e7e2')
  // Falso techo entre la piel y el muro retranqueado.
  white.quad(V(s,flare(top-a)-.8,a),V(u,flare(top2-b)-.8,b),V(u,-7.4,b),V(s,-7.4,a),'#a99c70')
 }
 // Anillo inferior.
 const m=360,floor=s=>Math.min(hem(s),deck+12.5),doors=[.06,.13,.235,.3,.41,.52,.63,.74,.85,.94].map(f=>f*L)
 const door=s=>doors.some(d=>Math.abs(d-s)<3.4)
 for(let i=0;i<m;i++){
  const s=i*L/m,u=(i+1)*L/m,a=floor(s),b=floor(u),w=.2,k=3,y0=door(s)?deck+4.6:deck
  for(let j=0;j<k;j++){
   const y=mix(y0,a,j/k),z=mix(y0,a,(j+1)/k),o=lean(y),q=lean(z)
   white.quad(V(s-w,o,y),V(s+w,o,y),V(s+w,q,z),V(s-w,q,z),'#e6e5e1')
   for(const e of [-w,w])white.quad(V(s+e,o-1.05,y),V(s+e,o,y),V(s+e,q,z),V(s+e,q-1.05,z),'#dcdbd8')
   const Y=mix(deck,a,j/k),Z=mix(deck,a,(j+1)/k),Y2=mix(deck,b,j/k),Z2=mix(deck,b,(j+1)/k)
   glass.quad(V(s,lean(Y)-1.1,Y),V(u,lean(Y2)-1.1,Y2),V(u,lean(Z2)-1.1,Z2),V(s,lean(Z)-1.1,Z),'#2d3946')
  }
  // Terraza y muro del fondo donde la piel sube: vidrio, y paneles dorados hacia el anexo.
  const g=hem(s)-a,h=hem(u)-b
  if(g>1||h>1){
   const o=lean(a)+1.5,p=lean(b)+1.5,[x,z]=ring.at(s)
   white.quad(V(s,o,a+.45),V(u,p,b+.45),V(u,-7.4,b+.45),V(s,-7.4,a+.45),'#e2e0db')
   white.quad(V(s,o,a-.1),V(u,p,b-.1),V(u,p,b+.45),V(s,o,a+.45),'#f3f2ee')
   white.quad(V(s,o,a-.1),V(u,p,b-.1),V(u,-7.4,b-.1),V(s,-7.4,a-.1),'#cfcdc8')
   const back=x<12&&z<0?gold:glass
   back.quad(V(s,-7.4,a+.45),V(u,-7.4,b+.45),V(u,-7.4,hem(u)),V(s,-7.4,hem(s)),back===gold?tint('#a5812f',i%4?1:.72):'#2d3946')
   if(i%2===0&&back===glass)white.beam(V(s,-7.3,a+.45),V(s,-7.3,hem(s)),.16,'#c9c8c4')
   white.beam(V(s,o-.1,a+1.5),V(u,p-.1,b+1.5),.07,'#f3f2ee')
   if(i%8===0&&g>3)white.beam(V(s,o-1,a+.45),V(s+1.6,-.5,hem(s)),.42,'#e9e8e4')
  }
 }
 for(const d of doors){
  const p=(e,o,y)=>V(d+e,lean(y)+o,y)
  white.quad(p(-3.6,1.6,deck+4.5),p(3.6,1.6,deck+4.5),p(3.6,-1,deck+4.5),p(-3.6,-1,deck+4.5),'#efeeea')
  white.quad(p(-3.6,1.6,deck+4.5),p(3.6,1.6,deck+4.5),p(3.6,1.6,deck+4.85),p(-3.6,1.6,deck+4.85),'#f6f5f1')
  for(let e=-3;e<=3;e+=1.5)white.beam(p(e,-1,deck),p(e,-1,deck+4.5),.1,'#54565c')
 }
 // Cubierta: bandas entre surcos que se abren en abanico, con un escalón en cada una.
 const xs=[],cols=72,bands=8
 for(let i=0;i<=cols;i++)xs.push(mix(-66,80,.5-.5*Math.cos(Math.PI*i/cols)))
 const groove=(j,x)=>(j-4)*mix(9.8,14.6,smooth(x,-50,70))+7*Math.sin((x+66)/146*Math.PI*2)*(1-Math.abs(j-4)/5)*.6
 const ends=xs.map(x=>{const [a,b]=span(clamp(x,-65.98,79.98));return [a,b]})
 const cut=(i,j)=>j<=0?ends[i][0]:j>=bands?ends[i][1]:clamp(groove(j,xs[i]),...ends[i])
 const high=(i,z,f)=>{const x=xs[i],r=rim(x,z);return crown(x,z)+1.25*f*smooth(r,3,21)}
 for(let i=0;i<cols;i++)for(let j=0;j<bands;j++){
  const p=(k,f)=>{const z=mix(cut(k,j),cut(k,j+1),f);return [xs[k],high(k,z,f),z]}
  for(let q=0;q<3;q++)roof.quad(p(i,q/3),p(i+1,q/3),p(i+1,(q+1)/3),p(i,(q+1)/3),tint('#eeedea',j%2?1:.975))
  if(j<bands-1){
   const a=p(i,1),b=p(i+1,1),c=high(i,a[2],0),d=high(i+1,b[2],0)
   if(a[1]-c>.02||b[1]-d>.02)line.quad([a[0],c+.02,a[2]+.02],[b[0],d+.02,b[2]+.02],[b[0],b[1],b[2]+.02],[a[0],a[1],a[2]+.02],'#5b5f68')
  }
 }
 // Rótulo sobre la cubierta: se lee mirando hacia Gol Sud.
 const font=glyph(),sign=batch(group,null,'letra'),posts=[]
 let z0=-34.5
 for(const ch of 'NOU PALAU'){
  if(ch===' '){z0+=5;continue}
  const g=new T.ExtrudeGeometry(font[ch],{depth:.9,bevelEnabled:false,curveSegments:9}).toNonIndexed(),p=g.attributes.position,adv={L:5.4}[ch]??7.4
  const at=i=>{const x=52+p.getY(i)*1.12,z=z0+p.getX(i)*1.08;return [x,crown(52,z0+3)+1.7+p.getZ(i)+(x-52)*.05,z]}
  for(let i=0;i<p.count;i+=3)sign.quad(at(i),at(i+1),at(i+2),at(i+2),'#1b1c4a')
  for(const [a,b] of [[.7,.6],[.7,6],[4.6,.6],[4.6,6]])posts.push([52+b*1.12,z0+a*1.08])
  z0+=adv*1.08
 }
 for(const [x,z] of posts)white.beam([x,crown(x,z)-.2,z],[x,crown(x,z)+2,z],.2,'#6f717a')
 metal.finish();white.finish();glass.finish();led.finish();line.finish();roof.finish();gold.finish();sign.finish()
 // Escudo tumbado delante de las letras y rótulo de la fachada.
 const crest=batch(group,signs.crest??null,'cartel'),y=crown(66,17)+1.5
 crest.quad([62,y-.15,9],[62,y-.15,21],[72,y+.1,21],[72,y+.1,9],'#ffffff')
 crest.finish()
 const panel=batch(group,signs.name??null,'cartel'),back=batch(group,null,'mate'),c=(ring.corners[0]+ring.corners[1])/2+15
 for(let i=0;i<8;i++){
  const a=c-9+i*18/8,b=a+18/8,o=y=>lean(y)+.35
  back.quad(V(a,o(12.6)-.06,12.6),V(b,o(12.6)-.06,12.6),V(b,o(17)-.06,17),V(a,o(17)-.06,17),'#e6e5e1')
  panel.quad(V(b,o(12.6),12.6),V(a,o(12.6),12.6),V(a,o(17),17),V(b,o(17),17),'#ffffff',1-(i+1)/8,0,1-i/8,1)
 }
 back.finish();panel.finish()
}
export const annex={x0:-236,x1:-106,z0:-74,z1:26,top:24.6}
export function plaza(group,signs={}){
 const b=batch(group,null,'mate'),skin=batch(group,null,'panel'),stone=batch(group,null,'suelo'),led=batch(group,null,'led')
 const L=plinth.length,V=(s,off,y)=>{const [x,z]=plinth.at(s,off);return [x,y,z]},n=220
 // Losa de la plaza: anillos desde el borde hasta debajo del edificio.
 const centre=[-20,-3]
 for(let i=0;i<n;i++){
  const s=i*L/n,u=(i+1)*L/n,p=(q,f)=>{const [x,z]=plinth.at(q);return [mix(centre[0],x,f),deck,mix(centre[1],z,f)]}
  for(let j=0;j<4;j++)stone.quad(p(s,j/4),p(u,j/4),p(u,(j+1)/4),p(s,(j+1)/4),'#cfc9c0')
  b.quad(V(s,.35,deck+1.05),V(u,.35,deck+1.05),V(u,0,deck+1.05),V(s,0,deck+1.05),'#f1efea')
  b.quad(V(s,0,deck),V(u,0,deck),V(u,0,deck+1.05),V(s,0,deck+1.05),'#e4e1db')
  for(let j=0;j<3;j++){
   const y=k=>mix(deck+1.05,street-.4,k/3),o=k=>.35-1.6*(k/3)**1.6
   b.quad(V(s,o(j),y(j)),V(u,o(j),y(j)),V(u,o(j+1),y(j+1)),V(s,o(j+1),y(j+1)),'#e4e1db')
  }
  led.quad(V(s,.37,deck+.2),V(u,.37,deck+.2),V(u,.37,deck+.27),V(s,.37,deck+.27),'#ffe9c8')
 }
 // Escalinatas hacia las dos calles.
 for(const [x,z,dx,dz,w] of [[107.2,40,1,0,13],[-34,-80.2,0,-1,15],[40,79.8,0,1,12]])for(let i=0;i<24;i++){
  const y=deck-i*.3,d=i*.72,p=(e,t,h)=>[x+dx*(d+e)+dz*t,h,z+dz*(d+e)+dx*t]
  b.quad(p(0,-w,y),p(0,w,y),p(.72,w,y),p(.72,-w,y),'#e6e2da')
  b.quad(p(.72,-w,y),p(.72,w,y),p(.72,w,y-.3),p(.72,-w,y-.3),'#cdc8c0')
  for(const t of [-w,w])b.quad(p(0,t,street-.3),p(.72,t,street-.3),p(.72,t,y),p(0,t,y),'#ddd9d2')
 }
 // Pabellón anexo: paneles translúcidos y dientes de sierra.
 const {x0,x1,z0,z1,top}=annex
 const wall=(a,c,h0,h1,nx,nz)=>{
  const l=Math.hypot(c[0]-a[0],c[1]-a[1]),k=Math.round(l/2.6)
  for(let i=0;i<k;i++){
   const p=(f,o)=>[mix(a[0],c[0],f)+nx*o,mix(a[1],c[1],f)+nz*o],A=p(i/k,i%2?.32:0),B=p((i+1)/k,i%2?.32:0)
   for(let j=0;j<4;j++)skin.quad([A[0],mix(h0,h1,j/4),A[1]],[B[0],mix(h0,h1,j/4),B[1]],[B[0],mix(h0,h1,(j+1)/4),B[1]],[A[0],mix(h0,h1,(j+1)/4),A[1]],tint('#b9ccdc',i%5===2?.9:1))
   if(i%2===0){const C=p(i/k,.4);b.beam([C[0],h0,C[1]],[C[0],h1,C[1]],.12,'#e8edf0')}
  }
 }
 const box=(a,c,e,f,h)=>{wall([c,e],[c,f],deck,h,1,0);wall([a,e],[a,f],deck,h,-1,0);wall([a,e],[c,e],deck,h,0,-1);wall([a,f],[c,f],deck,h,0,1);b.quad([a,h-.6,e],[c,h-.6,e],[c,h-.6,f],[a,h-.6,f],'#c9cbcd')}
 box(x0,x1,z0,z1,top);box(x1-26,x1+3,z0-3,z0+18,top+5);box(x0+30,x0+58,z1-20,z1+3,top+4)
 for(let i=0;i<15;i++){
  const x=x0+4+i*6.6
  if(x+6.6>x1-28)break
  for(let j=0;j<6;j++){
   const a=mix(z0+4,z1-24,j/6),c=mix(z0+4,z1-24,(j+1)/6)-.6
   b.quad([x,top-.5,a],[x+5.6,top+2.1,a],[x+5.6,top+2.1,c],[x,top-.5,c],'#8f959b')
   b.quad([x+5.6,top+2.1,a],[x+5.6,top-.5,a],[x+5.6,top-.5,c],[x+5.6,top+2.1,c],'#5d646c')
  }
 }
 // Quioscos y jardineras de la plaza.
 for(const [x,z,a] of [[94,-48,.6],[99,4,1.57],[66,-72,0],[-86,56,.2],[-20,71,0],[52,71,0]]){
  b.box(x,deck+1.6,z,7,3.2,3.6,'#d9d5cd',a);b.box(x,deck+3.4,z,8.2,.3,4.8,'#f1efea',a)
 }
 b.finish();skin.finish();stone.finish();led.finish()
 if(signs.club!==undefined||!signs.crest){
  const s=batch(group,signs.club??null,'cartel')
  s.quad([x1+3.4,top-6,z0-1],[x1+3.4,top-6,z0+16],[x1+3.4,top+3.6,z0+16],[x1+3.4,top+3.6,z0-1],'#ffffff',1,0,0,1)
  s.quad([x1+1,top-6,z0-3.5],[x1-16,top-6,z0-3.5],[x1-16,top+3.6,z0-3.5],[x1+1,top+3.6,z0-3.5],'#ffffff',1,0,0,1)
  s.finish()
 }
}
// Calles, manzanas y árboles. Semilla fija: la ciudad es siempre la misma.
export const roads=[[-700,-168,1400,34],[142,-700,28,1400],[-700,112,1400,16],[-296,-700,18,1400]]
const onRoad=(x,z,m=0)=>roads.some(([a,b,w,d])=>x>a-m&&x<a+w+m&&z>b-m&&z<b+d+m)
export function city(group){
 const ground=batch(group,null,'calle'),b=batch(group,null,'ciudad'),top=batch(group,null,'mate'),mark=batch(group,null,'marca'),rnd=seeded(4211)
 const pave=(x0,z0,w,d,y,c,k)=>{const n=Math.ceil(w/k),m=Math.ceil(d/k);for(let i=0;i<n;i++)for(let j=0;j<m;j++)ground.quad([x0+w*i/n,y,z0+d*j/m],[x0+w*(i+1)/n,y,z0+d*j/m],[x0+w*(i+1)/n,y,z0+d*(j+1)/m],[x0+w*i/n,y,z0+d*(j+1)/m],c)}
 pave(-720,-720,1440,1440,street-.12,'#a9a59d',90)
 for(const [x,z,w,d] of roads)pave(x,z,w,d,street-.05,'#4a4d54',90)
 // Césped junto a la plaza.
 pave(128,-128,10,150,street-.03,'#5d7a35',40);pave(-280,88,410,20,street-.03,'#56742f',40);pave(-280,-126,235,30,street-.03,'#5a7733',40);pave(4,-126,120,24,street-.03,'#5a7733',40)
 for(const [x,z,w,d] of roads){
  const wide=w>d,l=wide?w:d,t=wide?d:w,k=t>30?[.12,.3,.5,.7,.88]:t>20?[.25,.5,.75]:[.5]
  for(const f of k)for(let s=0;s<l;s+=9){
   const p=(a,c)=>wide?[x+s+a,street-.02,z+t*f+c]:[x+t*f+c,street-.02,z+s+a],q=p(2,0)
   if(roads.some(r=>r[2]>r[3]!==wide&&q[0]>r[0]-6&&q[0]<r[0]+r[2]+6&&q[2]>r[1]-6&&q[2]<r[1]+r[3]+6))continue
   if(Math.abs(wide?q[0]:q[2])>420)continue
   mark.quad(p(0,-.1),p(4.5,-.1),p(4.5,.1),p(0,.1),'#e9e7e1')
  }
 }
 // Pasos de cebra en los cruces de la plaza.
 for(const [x,z,w,d] of [[140-5,-168,0,34],[172,-168,0,34],[142,-131,28,0],[142,-176,28,0]])for(let i=0;i<14;i++){
  const f=(i+.25)/14,x0=w?x+w*f:x,z0=d?z+d*f:z
  mark.quad([x0,street-.02,z0],[x0+(w?1:4),street-.02,z0],[x0+(w?1:4),street-.02,z0+(d?1.2:4)],[x0,street-.02,z0+(d?1.2:4)],'#e9e7e1')
 }
 for(let i=-17;i<=17;i++)for(let j=-17;j<=17;j++){
  const x=i*41+4*rnd(),z=j*41+4*rnd(),r=rnd(),w=25+9*rnd(),d=24+9*rnd(),e=rnd(),f=rnd(),g=rnd()
  if(x>-318&&x<212&&z>-212&&z<178||Math.hypot(x+30,z)>705||r<.06)continue
  if([[-1,-1],[1,-1],[1,1],[-1,1]].some(([a,c])=>onRoad(x+a*w/2,z+c*d/2,3)))continue
  const h=street+(r>.95?42+18*e:13+15*e),c=tint(['#b98a6c','#c9b59a','#a9694f','#d8cdb9','#b8b3aa','#c7a07f'][Math.floor(f*6)],.85+.25*g)
  const X=[x-w/2,x+w/2],Z=[z-d/2,z+d/2]
  const face=(p,q)=>b.quad([p[0],street-.1,p[1]],[q[0],street-.1,q[1]],[q[0],h,q[1]],[p[0],h,p[1]],c)
  face([X[0],Z[0]],[X[1],Z[0]]);face([X[1],Z[0]],[X[1],Z[1]]);face([X[1],Z[1]],[X[0],Z[1]]);face([X[0],Z[1]],[X[0],Z[0]])
  const t=['#b0663f','#a89f92','#b5714a','#9a968f'][Math.floor(g*4)]
  top.box(x,h+.35,z,w+.7,.7,d+.7,t);top.box(x+w*.15*(e-.5),h+1.9,z+d*.2*(f-.5),5+4*g,2.6,5+3*e,'#b9b1a5')
 }
 ground.finish();b.finish();top.finish();mark.finish()
}
// Posición, altura y tono (0 verde, 1 ocre, 2 rojo) de cada árbol.
export function trees(){
 const out=[],rnd=seeded(915),put=(x,z,y=street,h=7+4*rnd())=>{const t=rnd();if(!onRoad(x,z,1.5))out.push([x+rnd()*1.6,y,z+rnd()*1.6,h,t>.95?2:t>.86?1:0])}
 for(let x=-400;x<400;x+=11.5){put(x,-129);put(x,-173);if(rnd()>.4)put(x,-181)}
 for(let z=-420;z<420;z+=11.5){put(137.5,z);put(174,z)}
 for(let x=-290;x<130;x+=9.5){put(x,93+4*rnd());put(x,104+3*rnd());if(rnd()>.3)put(x,134+20*rnd());if(rnd()>.45)put(x,158+18*rnd())}
 for(let x=-280;x<118;x+=10){if(x<-62||x>8)put(x,-108-8*rnd());if((x<-62||x>8)&&rnd()>.5)put(x,-119)}
 for(let z=-120;z<150;z+=10)if(Math.abs(z-42)>17&&rnd()>.25)put(130+3*rnd(),z)
 for(let i=0;i<170;i++){const a=rnd()*6.283,d=250+330*rnd(),x=-30+Math.cos(a)*d,z=Math.sin(a)*d;if((Math.abs(((x%41)+41)%41-20.5)>17)&&!(x>-318&&x<212&&z>-212&&z<178))put(x,z)}
 return out
}
// Gente en la plaza: posición, giro y color de la ropa.
export function people(){
 const out=[],rnd=seeded(3307),cloth=['#23335f','#8f1f36','#e8e4da','#2b2b30','#5c6b7a','#c9a24a','#7a2e4a','#d7d2c8']
 for(let i=0;out.length<330&&i<4000;i++){
  const s=rnd()*ring.length,o=2.5+Math.pow(rnd(),1.4)*34,[x,z]=ring.at(s,o)
  let e=1e9;for(let k=0;k<90;k++){const p=plinth.at(k*plinth.length/90);e=Math.min(e,Math.hypot(p[0]-x,p[1]-z))}
  if(x>105||x<-101||Math.abs(z)>77||e<3)continue
  const m=rnd()>.55?2:1
  for(let k=0;k<m;k++)out.push([x+k*.75,deck,z+k*.3,rnd()*6.28,.94+.12*rnd(),cloth[Math.floor(rnd()*8)]])
 }
 return out
}
export function cars(){
 const out=[],rnd=seeded(61),paint=['#e9e9e6','#1f2126','#7d8288','#8e1f2b','#2d4f8a','#c9b23c']
 const lane=(wide,c,dir,n)=>{for(let i=0;i<n;i++){const s=-380+760*(i+.8*rnd())/n;out.push([wide?s:c,wide?c:s,wide?(dir>0?0:Math.PI):(dir>0?-Math.PI/2:Math.PI/2),paint[Math.floor(rnd()*6)]])}}
 lane(true,-161,1,8);lane(true,-154.5,1,9);lane(true,-147,-1,9);lane(true,-140.5,-1,7);lane(false,146,1,8);lane(false,152,1,7);lane(false,160,-1,8);lane(false,167,-1,6);lane(true,116,1,8);lane(true,124,-1,9)
 return out.filter(([x,z])=>!roads.some((r,i)=>roads.some((q,j)=>i<j&&r[2]>r[3]!==q[2]>q[3]&&x>Math.max(r[0],q[0])-7&&x<Math.min(r[0]+r[2],q[0]+q[2])+7&&z>Math.max(r[1],q[1])-7&&z<Math.min(r[1]+r[3],q[1]+q[3])+7)))
}
// Farolas: de la plaza y de las calles.
export function lamps(){
 const out=[]
 for(let i=0;i<34;i++){const [x,z]=plinth.at((i+.5)*plinth.length/34,-3);out.push([x,deck,z,6])}
 for(let x=-390;x<=400;x+=30)if(!onRoad(x,-130,3))out.push([x,street,-131.5,9],[x+15,street,-170.5,9],[x,street,109.5,8])
 for(let z=-390;z<=400;z+=30)if(!onRoad(140,z,3))out.push([139.7,street,z,9],[172,street,z+15,9])
 return out
}
// Copa de cada árbol: una docena de matas alrededor del tronco. [x,y,z,ancho,alto,giro,tono,claro]
export function foliage(){
 const out=[],rnd=seeded(5077)
 for(const [x,y,z,h,t] of trees())for(let k=0;k<12;k++){
  const a=k*2.4,f=1-k/12,d=(.10+.17*rnd())*h*Math.sqrt(f),r=h*(.13+.07*rnd())
  out.push([x+Math.cos(a)*d,y+h*(.92-.40*f+.08*rnd()),z+Math.sin(a)*d,r,r*(.75+.3*rnd()),a,t,.72+.5*(1-f)+.18*rnd()])
 }
 return out
}
