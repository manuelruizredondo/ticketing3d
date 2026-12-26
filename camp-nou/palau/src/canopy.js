import {S,N,cuts,point} from './layout.js'
import {batch} from './materials.js'
import {ends} from './shell.js'
import {Boards} from './screens.js'
import {faceTexture,cornerTexture,ribbonTexture,bannerTexture} from './letreros.js'
import {Color} from 'three'
// Muro de la sala: anillo del anfiteatro por el norte y del abanico por el sur,
// cerrados por dos paredes rectas en las bandas.
const hall=(()=>{
 const out=[],push=(u,d)=>{const [x,z]=point(u,d);out.push([x,z])}
 for(const u of cuts(S('Sborde'),S('Nborde')+N,30.8))push(u,30.8)
 const [a,b]=ends(43)
 for(const u of cuts(a,b,43))push(u,43)
 return out
})()
const walls=hall.map((p,i)=>[p,hall[(i+1)%hall.length]]).filter(([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])>.05)
const sides=walls.map(([a,b])=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l;return [nx,nz,a[0]*nx+a[1]*nz]})
const inside=(x,z)=>sides.every(([a,b,d])=>x*a+z*b<=d)
// Alturas: cubierta y cordones de las cerchas.
const roof=32,low=27,high=31
const white=f=>new Color(2.4*f,2.32*f,2.2*f)
function cube(group,crest){
 const maps=[faceTexture(crest,false),faceTexture(crest,true)],ring=ribbonTexture(crest)
 const front=batch(group,maps[0]),corner=batch(group,cornerTexture(crest),'cartel'),hoop=batch(group,ring,'led'),box=batch(group)
 const h=4.3,w=3.3,y0=11.9,y1=15.7
 // Punto a t metros hacia la derecha de quien mira la cara de ángulo a.
 const at=(a,d,t,y)=>[Math.sin(a)*d+Math.cos(a)*t,y,Math.cos(a)*d-Math.sin(a)*t]
 const face=(b,a,d,t,y,z,col,uv=[0,0,1,1],lean=0)=>b.quad(at(a,d,-t,y),at(a,d,t,y),at(a,d+lean,t,z),at(a,d+lean,-t,z),col,...uv)
 const cd=(h+w)/Math.SQRT2,cw=(h-w)/Math.SQRT2
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,c=a+Math.PI/4
  face(front,a,h,w,y0,y1,'#ffffff');face(corner,c,cd,cw,y0,y1,'#ffffff')
  for(const [e,d,t] of [[a,h,w],[c,cd,cw]]){
   for(const y of [y0,y1])box.beam(at(e,d+.02,-t,y),at(e,d+.02,t,y),.12,'#0b0c10')
   for(const s of [-1,1])box.beam(at(e,d+.02,s*t,y0),at(e,d+.02,s*t,y1),.1,'#0b0c10')
   face(box,e,d-.02,t,y1,y1+.55,'#101116');box.quad(at(e,d,-t,y1+.55),at(e,d,t,y1+.55),[0,y1+.7,0],[0,y1+.7,0],'#17181d')
   // Aro inferior, más ancho que el cubo, con los ledes en el borde y por debajo.
   // El rótulo entero cae en cada cara; en los chaflanes, solo las franjas.
   const g=1.13,D=d*g,W=t*g,u=e===a?.25:.07,q=W/30.4
   face(hoop,e,D,W,10.6,11.55,'#ffffff',[u-q,0,u+q,1])
   box.quad(at(e,d,-t,y0),at(e,d,t,y0),at(e,D,W,11.55),at(e,D,-W,11.55),'#14151a')
   hoop.quad(at(e,D,-W,10.6),at(e,D,W,10.6),[0,10.6,0],[0,10.6,0],'#8a90b8',0,0,.13,1)
  }
  for(const s of [-1,1])box.beam(at(a,3,s*2,y1+.5),at(a,3,s*2,low),.06,'#8b8d94')
 }
 corner.finish();hoop.finish();box.finish()
 const screen=front.finish()
 screen.material.userData.skip=true
 screen.userData.shared='face'
 return new Boards(screen,maps)
}
export function canopy(parent,lights,crest){
 const dark=batch(parent),steel=batch(parent),flags=batch(parent,bannerTexture(crest)),lamps=batch(parent,null,'glow')
 for(const [a,b] of walls){
  const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/4)),p=(t,y)=>[a[0]+(b[0]-a[0])*t,y,a[1]+(b[1]-a[1])*t]
  for(let i=0;i<n;i++)for(const [y,z,c] of [[9,20,['#2a2b30','#2a2b30','#232429','#232429']],[20,roof,['#232429','#232429','#131419','#131419']]])dark.quad(p(i/n,y),p((i+1)/n,y),p((i+1)/n,z),p(i/n,z),c)
 }
 for(let x=-60;x<72;x+=11)for(let z=-46;z<46;z+=11.5)dark.quad([x,roof,z],[x+11,roof,z],[x+11,roof,z+11.5],[x,roof,z+11.5],'#15161b')
 // Cerchas en las dos direcciones, con montantes y diagonales.
 const truss=(p,n,heavy)=>{
  for(let i=0;i<n;i++){
   const a=p(i),b=p(i+1)
   if(!inside(...a)||!inside(...b))continue
   const A=y=>[a[0],y,a[1]],B=y=>[b[0],y,b[1]],k=heavy?1:.62
   steel.beam(A(low),B(low),.34*k,'#5f6167');steel.beam(A(high),B(high),.34*k,'#4b4d53')
   steel.beam(A(low),A(high),.2*k,'#54565c');steel.beam(i%2?A(low):A(high),i%2?B(high):B(low),.17*k,'#4f5157')
  }
 }
 for(let i=-4;i<=6;i++)truss(j=>[i*11,-45+j*4.5],20,true)
 for(let i=-4;i<=3;i++)truss(j=>[-60.5+j*5.5,i*11+5.5],24,false)
 // Arriostrado horizontal.
 for(let i=-5;i<6;i++)for(let j=-4;j<3;j++){
  const x=i*11,z=j*11+5.5
  if((i+j)%2===0&&inside(x,z)&&inside(x+11,z+11))steel.beam([x,low,z],[x+11,low,z+11],.13,'#494b51')
  else if(inside(x+11,z)&&inside(x,z+11))steel.beam([x+11,low,z],[x,low,z+11],.13,'#494b51')
 }
 // Pasarelas amarillas con los proyectores.
 const yellow='#c99a17'
 const walk=(a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),t=[dx/L,dz/L],n=[-t[1],t[0]],p=(s,o,y)=>[a[0]+t[0]*s+n[0]*o,y,a[1]+t[1]*s+n[1]*o]
  const m=Math.round(L/4)
  for(let i=0;i<m;i++){
   const s=i*L/m,e=(i+1)*L/m
   for(const o of [-.55,.55]){steel.beam(p(s,o,26.2),p(e,o,26.2),.26,yellow);steel.beam(p(s,o,27.25),p(e,o,27.25),.06,'#a5a8ae');steel.beam(p(s,o,26.2),p(s,o,27.25),.05,'#a5a8ae')}
   steel.quad(p(s,-.5,26.3),p(e,-.5,26.3),p(e,.5,26.3),p(s,.5,26.3),'#26272c')
   // Proyector: carcasa y lámpara.
   const c=(s+e)/2,q=p(c,.95,25.95),r=Math.atan2(t[1],t[0])
   steel.box(q[0],q[1]+.14,q[2],.9,.2,.5,'#1b1c21',r)
   const lamp=(u,v)=>p(c+u,.95+v,q[1]+.03)
   lamps.quad(lamp(-.4,-.2),lamp(.4,-.2),lamp(.4,.2),lamp(-.4,.2),white(2.6))
  }
 }
 for(const s of [-1,1]){walk([-44,s*8.5],[56,s*8.5]);walk([-38,s*20],[48,s*20]);walk([s*21,-20],[s*21,20])}
 walk([46,-20],[46,20])
 // Líneas de luz bajo las cerchas, sobre la grada.
 for(const s of [-1,1])for(let i=-7;i<9;i++){
  const x=i*5.5+.6,z=s*33
  lamps.quad([x,26.65,z-.09],[x+4.3,26.65,z-.09],[x+4.3,26.65,z+.09],[x,26.65,z+.09],white(.8));steel.box(x+2.15,26.76,z,4.5,.16,.3,'#1b1c21')
 }
 // Lonas de las bandas, inclinadas hacia la pista.
 for(const s of [-1,1])for(let i=0;i<7;i++){
  const w=6.9,x0=-22.5+i*w,v=i%2===0?0:.5,q=(t,h)=>[s>0?x0+w*(1-.006-.988*t):x0+w*(.006+.988*t),21.7+3.9*h,s*(45-2.7*h)]
  for(let k=0;k<6;k++)for(let j=0;j<3;j++)flags.quad(q((k+1)/6,j/3),q(k/6,j/3),q(k/6,(j+1)/3),q((k+1)/6,(j+1)/3),'#ffffff',v+(k+1)/12,j/3,v+k/12,(j+1)/3)
  for(const h of [0,1])steel.beam([x0,21.7+3.9*h,s*(45.05-2.7*h)],[x0+w,21.7+3.9*h,s*(45.05-2.7*h)],.1,'#2b2c31')
 }
 dark.finish();steel.finish();flags.finish();lamps.finish()
 return cube(parent,crest)
}
