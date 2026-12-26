// Lo que se monta sobre el hormigón del Palau en cada evento. Las medidas de las
// pistas son las reglamentarias; los colores, los de las imágenes del proyecto.
import * as T from 'three'
import {artwork,batch,tint} from './materials.js'
import {boards as valla} from './pitch.js'
import {occlusion} from './picking.js'
import {scale} from './noche.js'
const TAU=Math.PI*2,NAVY='#141a3e',RED='#c21430'
// --- Piezas ---------------------------------------------------------------
// Rectángulo de esquinas redondas, en el sentido en que se lee desde dentro.
function loop(hx,hz,r){
 const out=[],push=(x,z)=>{const p=out.at(-1);if(!p||Math.hypot(p[0]-x,p[1]-z)>.01)out.push([x,z,p?p[2]+Math.hypot(p[0]-x,p[1]-z):0])}
 const line=(x,z)=>{const [a,b]=out.at(-1),n=Math.max(1,Math.round(Math.hypot(x-a,z-b)/3));for(let i=1;i<=n;i++)push(a+(x-a)*i/n,b+(z-b)*i/n)}
 push(hx-r,hz)
 for(const [k,sx,sz] of [[0,-1,1],[1,-1,-1],[2,1,-1],[3,1,1]])for(let i=0;i<=8;i++){
  const t=(k+i/8)*TAU/4,x=sx*(hx-r)-r*Math.sin(t),z=sz*(hz-r)+r*Math.cos(t)
  if(i)push(x,z);else line(x,z)
 }
 return out
}
// Pinta en metros, con el origen en el centro de la pista.
const painted=(w,h,px,draw)=>artwork(w*px,h*px,(c,W,H)=>{c.translate(W/2,H/2);c.scale(px,px);draw(c)})
const arc=(c,x,y,r,a=0,b=TAU)=>{c.beginPath();c.arc(x,y,r,a,b);c.stroke()}
const line=(c,...p)=>{c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke()}
const dot=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
const badge=(c,crest,r)=>{if(crest)c.drawImage(crest,-r,-r*1.02,2*r,2.04*r)}
function surface(group,map,w,h,kind){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.5}))
 m.material.userData.kind=kind;m.rotation.x=-Math.PI/2;m.position.y=.012;group.add(m)
}
// Luz de lo que no pasa por Blender: pareja, como la del centro de la pista.
function lit(group,light){
 const v=light.map(x=>Math.round(Math.sqrt(x/scale)*255))
 group.traverse(o=>{
  if(!o.isMesh||o.userData.night||o.material.userData.kind||o.material.userData.skip)return
  const n=o.geometry.attributes.position.count,a=new Uint8Array(n*4)
  for(let i=0;i<n*4;i++)a[i]=v[i%4]??255
  o.geometry.setAttribute('noche',new T.BufferAttribute(a,4,true));o.userData.night=true
 })
}
// Valla: ledes por dentro y panel azul por fuera. `gap` deja libre un tramo.
function fence(led,solid,ring,tall,{thick=.12,low=.03,open=()=>false,strip}={}){
 for(let i=0;i<ring.length-1;i++){
  const [a,b,u]=ring[i],[c,d,v]=ring[i+1],L=Math.hypot(c-a,d-b)
  if(open((a+c)/2,(b+d)/2))continue
  const nx=(d-b)/L*thick,nz=-(c-a)/L*thick,o=(x,z)=>[x+nx,z+nz]
  const [e,f]=o(a,b),[g,h]=o(c,d),k=strip?low+.2:low
  led.quad([a,k,b],[c,k,d],[c,tall,d],[a,tall,b],'#ffffff',u/32,0,v/32,1)
  if(strip){solid.quad([a,low,b],[c,low,d],[c,k,d],[a,k,b],strip)}
  solid.quad([e,0,f],[g,0,h],[g,tall,h],[e,tall,f],NAVY);solid.quad([a,tall,b],[c,tall,d],[g,tall,h],[e,tall,f],'#dfe3ee')
 }
}
const netMap=()=>{
 const t=artwork(128,128,c=>{c.strokeStyle='#fff';c.lineWidth=2.4;for(let i=0;i<=8;i++){c.beginPath();c.moveTo(i*16,0);c.lineTo(i*16,128);c.moveTo(0,i*16);c.lineTo(128,i*16);c.stroke()}})
 t.wrapT=T.RepeatWrapping;return t
}
// Portería de ancho w y alto h, con la red de fondo d arriba y D abajo.
function goal(steel,net,{x,dir,w,h,d,D,thick,color}){
 const X=v=>x+dir*v,W=w/2
 for(const z of [-W,W]){
  steel.beam([x,0,z],[x,h,z],thick,color);steel.beam([x,h,z],[X(d),h,z],thick*.6,color)
  steel.beam([x,.03,z],[X(D),.03,z],thick*.6,color);steel.beam([X(d),h,z],[X(D),.03,z],thick*.6,color)
  net.quad([x,0,z],[X(D),0,z],[X(d),h,z],[x,h,z],'#ffffff',0,0,D/.8,h/.8)
 }
 steel.beam([x,h,-W-thick/2],[x,h,W+thick/2],thick,color);steel.beam([X(d),h,-W],[X(d),h,W],thick*.6,color);steel.beam([X(D),.03,-W],[X(D),.03,W],thick*.6,color)
 net.quad([X(D),0,-W],[X(D),0,W],[X(d),h,W],[X(d),h,-W],'#ffffff',0,0,w/.8,h/.8);net.quad([x,h,-W],[x,h,W],[X(d),h,W],[X(d),h,-W],'#ffffff',0,0,w/.8,d/.8)
}
const veil=mesh=>{Object.assign(mesh.material,{transparent:true,opacity:.8,depthWrite:false});mesh.renderOrder=2}
function benches(b,z,xs){
 for(const j of [-1,1])for(const v of xs){
  const x=j*v
  b.box(x,.46,z,.52,.09,.48,'#a3123c');b.box(x,.78,z-.25,.52,.62,.07,'#8a0e32');b.box(x,.22,z,.36,.42,.32,'#15171e')
 }
}
const table=(b,z)=>{
 b.box(0,.40,z,5.2,.78,.45,'#10183a');b.box(0,.80,z,5.3,.045,.56,'#eceef2')
 for(let i=-2;i<=2;i++){b.box(i*.95,.95,z-.05,.36,.24,.02,'#20242e');b.box(i*.95,.835,z+.05,.36,.02,.22,'#2a2e38')}
}
const row=(from,n)=>Array.from({length:n},(_,i)=>from+i*.62)
// --- Pistas ---------------------------------------------------------------
function futsal(g,{crest,ads}){
 const X=21.5,Z=10.9
 surface(g,painted(43,21.8,72,c=>{
  c.fillStyle=RED;c.fillRect(-22,-12,44,24)
  c.fillStyle='#8fb6e2';c.fillRect(-20.35,-10.3,40.7,20.6)
  c.strokeStyle='#f7fafc';c.fillStyle='#f7fafc';c.lineWidth=.08
  c.strokeRect(-20,-10,40,20);line(c,0,-10,0,10);arc(c,0,0,3)
  for(const k of [-1,1]){
   c.save();c.scale(k,1)
   c.beginPath();c.moveTo(20,-7.58);c.arc(20,-1.58,6,-TAU/4,-TAU/2,true);c.lineTo(14,1.58);c.arc(20,1.58,6,TAU/2,TAU/4,true);c.stroke()
   dot(c,14,0,.1);dot(c,10,0,.1)
   for(const x of [5,10])line(c,x,-10.4,x,-9.6)
   c.restore()
  }
  c.fillStyle='#e8c64a';dot(c,0,0,1.75);c.fillStyle='#8fb6e2';dot(c,0,0,1.6);badge(c,crest,1.25)
 }),43,21.8,'vinilo')
 const led=batch(g,ads,'led'),b=batch(g),steel=batch(g),net=batch(g,netMap())
 // Huecos de los banquillos y de la mesa, en la banda de Lateral.
 fence(led,b,loop(X,Z,.02),.9,{open:(x,z)=>z<-Z+.1&&Math.abs(x)>3&&Math.abs(x)<10.4})
 benches(b,-11.45,row(4.1,9));table(b,-11.5)
 for(const j of [-1,1])goal(steel,net,{x:j*20,dir:j,w:3,h:2,d:.85,D:1.05,thick:.08,color:'#f4f6fa'})
 return [led.finish(),b.finish(),steel.finish(),net.finish()]
}
function patines(g,{crest,ads}){
 surface(g,painted(40,20,76,c=>{
  c.beginPath();c.roundRect(-20,-10,40,20,3);c.fillStyle='#93e6da';c.fill()
  c.lineWidth=.08;c.strokeStyle='#f2fffc';line(c,0,-10,0,10);arc(c,0,0,3)
  for(const k of [-1,1]){
   c.save();c.scale(k,1);c.strokeStyle='#f2fffc'
   c.strokeRect(11.6,-4.5,5.4,9);line(c,17,-.95,17,.95)
   c.strokeStyle='#e9d84a';arc(c,17,0,1.5,TAU/4,TAU*.75)
   c.fillStyle='#f2fffc';dot(c,11.6,0,.13);dot(c,9.6,0,.13)
   c.restore()
  }
  c.fillStyle='#93e6da';dot(c,0,0,1.5);badge(c,crest,1.35)
 }),40,20,'vinilo')
 const led=batch(g,ads,'led'),b=batch(g),steel=batch(g),net=batch(g,netMap())
 fence(led,b,loop(20,10,3),1)
 benches(b,-10.75,row(4.1,9));table(b,-10.7)
 for(const j of [-1,1])goal(steel,net,{x:j*17,dir:j,w:1.7,h:1.05,d:.45,D:.92,thick:.07,color:'#e0262e'})
 return [led.finish(),b.finish(),steel.finish(),net.finish()]
}
function hielo(g,{crest,ads}){
 const red='#d0333f',blue='#2f57c4',X=30,Z=13,R=8.5
 surface(g,painted(60,26,58,c=>{
  c.beginPath();c.roundRect(-X,-Z,60,26,R);c.fillStyle='#eef4f8';c.fill();c.clip()
  c.lineWidth=.3;c.strokeStyle=blue;for(const x of [-7.14,7.14])line(c,x,-Z,x,Z)
  c.strokeStyle=red;line(c,0,-Z,0,Z);c.strokeStyle='#fff';c.lineWidth=.12;c.setLineDash([.3,.3]);line(c,0,-Z,0,Z);c.setLineDash([])
  c.lineWidth=.06;c.strokeStyle=blue;arc(c,0,0,4.5)
  c.strokeStyle=red;c.fillStyle=red
  for(const j of [-1,1]){
   line(c,j*26,-Z,j*26,Z)
   c.save();c.scale(j,1);c.fillStyle='#a9cdf0';c.beginPath();c.arc(26,0,1.8,TAU/4,TAU*.75);c.fill();c.stroke();c.restore();c.fillStyle=red
   for(const k of [-1,1]){
    arc(c,j*20,k*7,4.5);dot(c,j*20,k*7,.3);dot(c,j*5.6,k*7,.3)
    for(const p of [-1,1]){for(const q of [-1,1])line(c,j*20+p*1.8,k*7+q*.25,j*20+p*.6,k*7+q*.25,j*20+p*.6,k*7+q*1.15);for(const q of [-.85,.85])line(c,j*20+q,k*7+p*4.5,j*20+q,k*7+p*5.1)}
   }
  }
  c.fillStyle='#eef4f8';dot(c,0,0,1.9);badge(c,crest,1.7)
  // Rótulos junto a las líneas azules, legibles desde cada banda.
  c.font='900 1px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#b98a2d'
  for(const k of [0,1]){c.save();c.rotate(k*Math.PI);c.fillText('PALAU',-11.4,10.6);c.fillText('BARÇA',11.4,10.6);c.restore()}
 }),60,26,'hielo')
 const led=batch(g,ads,'led'),b=batch(g),steel=batch(g),net=batch(g,netMap()),glass=batch(g),ring=loop(X,Z,R)
 fence(led,b,ring,1.12,{strip:'#e6c92c',thick:.16})
 // Cristal sobre la valla, más alto en los fondos.
 for(let i=0;i<ring.length-1;i++){
  const [x,z]=ring[i],[u,w]=ring[i+1],top=v=>Math.abs(v)>21?2.9:2.1
  glass.quad([x,1.12,z],[u,1.12,w],[u,top((x+u)/2),w],[x,top((x+u)/2),z],'#d9e8ff');b.beam([x,top((x+u)/2),z],[u,top((x+u)/2),w],.035,'#aeb6c6')
 }
 for(const j of [-1,1])goal(steel,net,{x:j*26,dir:j,w:1.83,h:1.22,d:.56,D:1.1,thick:.07,color:'#dc2a33'})
 const pane=glass.finish();veil(pane);pane.material.opacity=.055
 return [led.finish(),b.finish(),steel.finish(),net.finish()]
}
// --- Concierto ------------------------------------------------------------
// El telón cuelga sobre el pasillo que separa los sectores de la banda.
export const cloth=5.85
const SCREEN=[13,13*3.8/6.6],FRONT=15.6,DECK=1.4
export const artScreen=(crest,on)=>artwork(1320,760,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,w,h)
 for(const [t,v] of on?[[0,'#071a6e'],[.35,'#0b5cff'],[.62,'#27b4ff'],[.8,'#4a35e0'],[1,'#a01cc0']]:[[0,'#0b0c12'],[1,'#14151d']])g.addColorStop(t,v)
 c.fillStyle=g;c.fillRect(0,0,w,h)
 if(!on)return
 // Ondas, como el sonido, a los lados del rótulo.
 c.globalCompositeOperation='lighter'
 for(let k=0;k<26;k++){
  c.strokeStyle='rgba('+[90+k*5,150,255].join()+','+(.10+.012*k)+')';c.lineWidth=3;c.beginPath()
  for(let x=0;x<=w;x+=8){const e=Math.pow(Math.abs(x/w-.5)*2,1.4);c.lineTo(x,h/2+Math.sin(x*.012+k*.21)*e*(40+k*11)*Math.cos(x*.0043+k*.06))}
  c.stroke()
 }
 c.globalCompositeOperation='source-over'
 if(crest)c.drawImage(crest,w/2-75,150,150,153)
 c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 150px Arial';c.fillText('EN CONCERT',w/2,430,1000)
 c.fillStyle='#cfe4ff';c.font='700 50px Arial';c.fillText('PALAU BLAUGRANA',w/2,550)
})
function concierto(g,{crest,time}){
 const b=batch(g),steel=batch(g),glow=batch(g,null,'glow'),tall=new T.Group();g.add(tall)
 const drape=batch(tall),wings=batch(tall),rig=batch(tall),C='#0c0e16',edge=new T.Color(.12,.5,2.4)
 // Tarima con el frontal iluminado, y la escalera de un lado.
 b.quad([6.3,DECK,-7],[FRONT,DECK,-7],[FRONT,DECK,7],[6.3,DECK,7],'#30364e')
 for(const [p,q] of [[[FRONT,-7],[FRONT,7]],[[6.3,-7],[FRONT,-7]],[[6.3,7],[FRONT,7]]])b.quad([p[0],0,p[1]],[q[0],0,q[1]],[q[0],DECK,q[1]],[p[0],DECK,p[1]],C)
 glow.quad([FRONT+.01,DECK-.12,-7],[FRONT+.01,DECK-.12,7],[FRONT+.01,DECK-.04,7],[FRONT+.01,DECK-.04,-7],edge)
 for(const s of [-1,1])glow.quad([6.3,DECK-.12,s*7.01],[FRONT,DECK-.12,s*7.01],[FRONT,DECK-.04,s*7.01],[6.3,DECK-.04,s*7.01],edge)
 for(let i=0;i<5;i++)b.box(7.4,DECK*(i+.5)/5-.02,7.2+(4.5-i)*.28,1.2,DECK/5,.3,'#262a38')
 // Batería sobre una tarima, amplificadores, monitores y micrófonos.
 b.box(9,DECK+.25,0,2.6,.5,3,'#20243a')
 for(const [x,y,z,w,h] of [[9.3,.62,0,.5,.62],[9.6,.8,.62,.4,.3],[9.6,.8,-.62,.4,.3],[8.8,.62,.95,.5,.5],[8.7,.8,-.85,.38,.34]])b.box(x,DECK+.5+y/2,z,w,h,w,'#8f1d33')
 for(const [x,z] of [[9.7,1.15],[9.7,-1.15],[8.7,1.4]]){steel.beam([x,DECK+.5,z],[x,DECK+1.6,z],.03,'#b9bcc6');steel.box(x,DECK+1.6,z,.5,.02,.5,'#d3a94a')}
 for(const z of [-5.2,-4.2,4.2,5.2])b.box(8.6,DECK+.6,z,.6,1.2,.9,'#15171f')
 for(const z of [-4,-1.2,1.2,4])b.box(14.8,DECK+.17,z,.5,.34,.75,'#11131a')
 for(const [x,z] of [[13.6,0],[13,-3.4],[13,3.4]]){steel.beam([x+.35,DECK,z],[x+.35,DECK+1.5,z],.03,'#b9bcc6');steel.box(x+.28,DECK+1.52,z,.16,.05,.05,'#e8e9ee')}
 // Valla del foso.
 for(let i=0;i<20;i++){const z=-9.5+i;steel.box(17.2,.55,z+.5,.06,1.1,.96,'#6d7280')}
 // Telón plisado, de lado a lado de la sala.
 const top=26,n=202
 for(let i=0;i<n;i++){
  const p=j=>[cloth+(j%2?.14:-.14),-45.4+90.8*j/n],[x,z]=p(i),[u,w]=p(i+1),c=['#2b2d38','#17181f']
  for(let k=0;k<6;k++){const y=top*k/6,h=top*(k+1)/6;(Math.abs(z)>42.2?wings:drape).quad([x,y,z],[u,y,w],[u,h,w],[x,h,z],[c[i%2],c[(i+1)%2],c[(i+1)%2],c[i%2]])}
 }
 // Pantalla de ledes y su marco de celosía.
 const [W,H]=SCREEN,y0=2.6,face=new T.Mesh(new T.PlaneGeometry(W,H));face.geometry.setAttribute('color',new T.Float32BufferAttribute(new Array(12).fill(1),3));face.rotation.y=Math.PI/2;face.position.set(6.95,y0+H/2,0);tall.add(face)
 rig.box(6.8,y0+H/2,0,.2,H+.3,W+.3,'#0a0b10')
 const truss=(p,q)=>{
  const d=[0,1,2].map(i=>q[i]-p[i]),L=Math.hypot(...d),m=Math.round(L/.8),at=(t,o)=>[p[0]+d[0]*t+o[0],p[1]+d[1]*t+o[1],p[2]+d[2]*t+o[2]],O=Math.abs(d[1])>1?[[-.2,0,-.2],[.2,0,-.2],[.2,0,.2],[-.2,0,.2]]:[[-.2,-.2,0],[.2,-.2,0],[.2,.2,0],[-.2,.2,0]]
  for(let k=0;k<4;k++){rig.beam(at(0,O[k]),at(1,O[k]),.06,'#7f8492');for(let i=0;i<m;i++)rig.beam(at(i/m,O[k]),at((i+1)/m,O[(k+1)%4]),.03,'#666b78')}
 }
 const Y=13.6
 for(const z of [-10.4,10.4])truss([10,0,z],[10,Y,z])
 truss([10,Y,-10.4],[10,Y,10.4]);truss([14.6,Y,-10.4],[14.6,Y,10.4])
 for(const x of [10,14.6])for(const z of [-9,0,9])rig.beam([x,Y,z],[x,27,z],.04,'#8b8d94')
 // Altavoces colgados a los lados, en curva.
 for(const s of [-1,1]){
  for(let i=0;i<10;i++){const t=i/9;rig.box(12.2-.9*t*t,11.9-i*.42,s*9,.75,.38,1.25,'#1c1f29')}
  rig.beam([12.2,12.2,s*9],[12.2,27,s*9],.05,'#8b8d94')
  for(let i=0;i<2;i++)b.box(13.5,.55+i*1.05,s*8.6,1.1,1,1.3,'#15171f')
 }
 // Focos móviles: la carcasa y un haz que barre la sala.
 const lamps=[]
 for(const x of [10.1,14.7])for(let i=0;i<7;i++){const z=-8.7+i*2.9;rig.box(x,Y-.42,z,.36,.44,.36,'#101218');lamps.push(x,Y-.6,z)}
 const cone=new T.CylinderGeometry(.12,1.25,24,20,1,true).translate(0,-12,0),beams=new T.InstancedBufferGeometry()
 beams.setIndex(cone.index);beams.setAttribute('position',cone.attributes.position);beams.setAttribute('normal',cone.attributes.normal)
 beams.setAttribute('lugar',new T.InstancedBufferAttribute(new Float32Array(lamps),3));beams.instanceCount=lamps.length/3
 const light=new T.Mesh(beams,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{uTime:time},
  vertexShader:`attribute vec3 lugar;uniform float uTime;varying float vLargo,vCanto;varying vec3 vColor;
  void main(){
   float k=lugar.z*.7+lugar.x,a=.55+.38*sin(uTime*.42+k),b=lugar.z*.055+.42*sin(uTime*.31+k*1.7);
   mat3 r=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.);
   mat3 q=mat3(1.,0.,0.,0.,cos(b),-sin(b),0.,sin(b),cos(b));
   vec4 p=viewMatrix*vec4(lugar+q*(r*position),1.);
   vec3 n=normalize(mat3(viewMatrix)*(q*(r*normal)));
   vLargo=-position.y/24.;vCanto=pow(abs(dot(n,normalize(p.xyz))),1.6);
   vColor=mod(floor(lugar.z/2.9+20.),3.)<.5?vec3(.75,.18,1.):mod(floor(lugar.z/2.9+20.),3.)<1.5?vec3(.15,.45,1.):vec3(.12,.62,1.);
   gl_Position=projectionMatrix*p;
  }`,
  // En el borde del cono vLargo puede pasar de 1 por milésimas: sin el tope, pow()
  // da un valor no válido y el resplandor lo extiende en cuadros negros.
  fragmentShader:`varying float vLargo,vCanto;varying vec3 vColor;
  void main(){gl_FragColor=vec4(vColor*max(vCanto,0.)*.17*pow(max(1.-vLargo,0.),1.7)*smoothstep(0.,.02,vLargo),1.);}`}))
 light.material.userData.skip=true;light.frustumCulled=false;light.renderOrder=5;tall.add(light)
 b.finish();steel.finish();glow.finish();drape.finish();rig.finish()
 // La maqueta acaba antes que la sala: los extremos del telón solo se ven desde dentro.
 return {tall,face,wings:wings.finish()}
}
// Público de pie entre el escenario y la grada, y los músicos.
export function floorCrowd(){
 const out=[];let seed=991
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const add=(x,z,y=0,to=[10,0])=>{const l=Math.hypot(x-to[0],z-to[1])||1;out.push({x,y,z,nx:(x-to[0])/l,nz:(z-to[1])/l})}
 for(let x=17.9;x<21.6;x+=.62)for(let z=-12.6;z<12.7;z+=.6)if(rnd()<.93)add(x+(rnd()-.5)*.26,z+(rnd()-.5)*.26)
 for(const s of [-1,1])for(let x=10.5;x<17.8;x+=.66)for(let z=10.6;z<13;z+=.62)if(rnd()<.8)add(x+(rnd()-.5)*.26,s*(z+(rnd()-.5)*.24))
 return out
}
const band=[[13.3,0],[12.7,-3.4],[12.7,3.4],[8.5,0,.5]].map(([x,z,h=0])=>({x,y:DECK+h,z,nx:-1,nz:0}))
// --- Montaje ----------------------------------------------------------------
const sets={futsal:{make:futsal,fence:[21.5,10.9,.9,0],floor:'suelo-libre'},patines:{make:patines,fence:[20,10,1,0],floor:'suelo-libre'},hielo:{make:hielo,fence:[30,13,1.12,0],floor:'suelo-hielo'},concierto:{make:concierto,fence:[0,0,0,0],floor:'suelo-libre'}}
export class Scenes{
 constructor(view,bowl,solid,crest){
  Object.assign(this,{view,bowl,solid,crest,made:{}})
  this.cube={mesh:view.boards.mesh,maps:view.boards.maps}
  this.fans=view.crowd.uniforms.uHinchas.value
  this.basket=[];bowl.traverse(o=>{if(o.userData.basket)this.basket.push(o)})
  // El hormigón sin la grada retráctil: los mismos vértices, menos triángulos.
  const [wall]=solid,all=wall.geometry.index,cut=wall.userData.folding
  const ix=all.array.filter((_,i)=>!cut.some(([a,b])=>i>=a&&i<b))
  this.index=[all,new T.BufferAttribute(ix,1)]
 }
 show(event,layout){
  const {view}=this,{id}=event,set=sets[id],{chairs,crowd,amount}=view
  for(const k in this.made)this.made[k].group.visible=k===id
  if(set&&!this.made[id]){
   const group=new T.Group()
   const got=set.make(group,{crest:this.crest,ads:amount.ads,time:amount.time})
   lit(group,id==='concierto'?[0,0,0]:[1.02,.97,.95])
   if(id==='concierto'){got.maps=[artScreen(this.crest,false),artScreen(this.crest,true)];crowd.stand([...floorCrowd(),...band]);amount.dress(crowd.up.all)}
   got.face?.removeFromParent();amount.dress(group);if(got.face)got.tall.add(got.face)
   this.bowl.add(group);this.made[id]={group,...got}
  }
  for(const o of this.basket)o.visible=!set
  this.solid[0].geometry.setIndex(this.index[+!!event.folded])
  view.blocked=occlusion(set?this.solid.filter(o=>!o.userData.basket):this.solid)
  // Butacas y público que no están en este montaje.
  for(const {mesh,l,s} of chairs.groups.values()){const b=layout[l][s];mesh.userData.gone=b.absent;mesh.visible=!b.absent}
  crowd.only((l,s)=>!layout[l][s].closed);crowd.standing(id==='concierto')
  // Luz del suelo, reflejos de las vallas y modo concierto.
  amount.floor(set?.floor??'suelo');amount.fence.value.set(...set?.fence??[valla.x,valla.z,valla.y,valla.gap]);amount.show.value=+!!event.show;amount.room.value=event.show?.07:1
  // La imagen pasa del marcador a la pantalla del escenario.
  const {boards}=view,to=this.made[id]?.face?{mesh:this.made[id].face,maps:this.made[id].maps}:this.cube
  if(boards.mesh!==to.mesh){boards.mesh=to.mesh;boards.maps=to.maps;this.cube.mesh.visible=to===this.cube;amount.face.value=to.maps[1];boards.enable(boards.enabled)}
  this.tall=set?this.made[id].tall:null
  // A un concierto no se va con la camiseta del club.
  crowd.uniforms.uHinchas.value=event.show?.03:this.fans
 }
 // En el plano de un sector el telón quedaría entre la cámara y la grada.
 frame(camera,mode,grid){
  if(!this.tall)return
  this.tall.visible=mode==='map'||!grid&&camera.position.x>cloth+1
  this.made.concierto.wings.visible=mode!=='map'
 }
}
