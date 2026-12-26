import {Color} from 'three'
import {levels,layout,cuts,reach,point,trim,S,N,half,around,pit,gate,plan} from './layout.js'
import {P,batch} from './materials.js'
import {pitch} from './pitch.js'
import {barriers,inset,open,tunnels,pits,deck,fan,rim} from './barriers.js'
import {ribbonTexture,signTexture} from './letreros.js'
const hue=(c,f=1)=>new Color(...c).multiplyScalar(f)
const warm=[2.3,1.5,.72],white=[2.3,2.2,2.05]
const LIGHT='#b4aea5',STEP='#c2bcb2',RISER='#8f8a83',WALL='#8b8781',DARK='#26272c',COPING='#c6c1b8'
// Límites de cada parte del anillo superior.
const arc=(a,b)=>[a,b<a?b+N:b]
const west=arc(S('SOv2'),S('NOv2')),south=arc(S('Sborde'),S('SOv2')),north=arc(S('NOv2'),S('Nborde')),east=arc(S('Nborde'),S('Sborde'))
const L1=levels[1],L2=levels[2],L4=levels[4],L5=levels[5]
export function structure(scene,crest){
 const wall=batch(scene,null,'concrete'),map=ribbonTexture(crest),ribbon=batch(scene,map,'led'),sign=batch(scene,signTexture(crest),'cartel'),glow=batch(scene,null,'glow')
 const boards=pitch(scene,crest)
 // Tiras entre dos distancias. Se parten en los quiebros y cada pocos metros,
 // para que la luz por vértice tenga detalle.
 const mesh=(to,a,b,d,y,e,z,col,size=2.2)=>{
  if(b-a<1e-5)return
  const k=cuts(a,b,Math.max(d,e))
  for(let i=0;i<k.length-1;i++){
   const n=Math.max(1,Math.round(reach(k[i]+1e-7,k[i+1]-1e-7,Math.max(d,e))/size))
   for(let j=0;j<n;j++){
    const u=k[i]+(k[i+1]-k[i])*j/n+1e-7,v=k[i]+(k[i+1]-k[i])*(j+1)/n-1e-7
    to.quad(P(u,d,y),P(v,d,y),P(v,e,z),P(u,e,z),col)
   }
  }
 }
 const strip=(a,b,d,y,e,z,col,size)=>mesh(wall,a,b,d,y,e,z,col,size)
 // Como `strip`, con los extremos distintos en cada borde.
 const flat=([a,b],[a2,b2],d,y,e,z,col)=>{
  const k=[[a,a2],...cuts(a,b,d).slice(1,-1).filter(u=>u>a2&&u<b2).map(u=>[u,u]),[b,b2]]
  for(let i=0;i<k.length-1;i++){
   const [[u,w],[v,x]]=[k[i],k[i+1]],n=Math.max(1,Math.round(reach(u+1e-7,v-1e-7,d)/2.2)),m=(p,q,t)=>p+(q-p)*t
   for(let j=0;j<n;j++)wall.quad(P(m(u,v,j/n)+1e-7,d,y),P(m(u,v,(j+1)/n)-1e-7,d,y),P(m(w,x,(j+1)/n)-1e-7,e,z),P(m(w,x,j/n)+1e-7,e,z),col)
  }
 }
 const stairs=w=>w>=1||Math.abs(w-.7)<.01
 // Muro en el plano radial de una línea, de abajo a arriba.
 const side=(u,d,e,y0,y1,y2,col)=>wall.quad(P(u,d,y0),P(u,e,y0),P(u,e,y2),P(u,d,y1),col)
 // Suelo bajo cada grada, para cerrar costados y frentes.
 const under=(l,d)=>l===1||l===5?0:l===4?deck:d<20?10.9:10.4
 // Tramos de la grada retráctil, para poder recogerla.
 const folding=[]
 for(const l of [1,5,2,4]){
  const mark=wall.size
  const {base,h,rise,depth,rows}=levels[l]
  const at=i=>layout[l].filter(p=>i>=p.first&&i<p.first+p.rows).map(p=>({p,q:p.rowsData[i-p.first]}))
  for(let i=0;i<rows;i++){
   const d=base+i*depth,e=d+depth,y=h+i*rise,hole=l===2&&i>=gate.from&&i<gate.to,below=at(i-1)
   for(const {p,q} of at(i)){
    const ga=hole&&q.ha===around,gb=hole&&q.hb===around
    // La huella acaba donde empieza la escalera: dos caras juntas parpadean de lejos.
    const wa=stairs(q.ha)?q.ha-.05:ga?pit:0,wb=stairs(q.hb)?q.hb-.05:gb?pit:0
    const cut=(v,x,z)=>[x?inset(q.a,q.b,v,x):q.a+1e-7,z?inset(q.a,q.b,v,-z):q.b-1e-7]
    flat(cut(d+1e-6,wa,wb),cut(e-1e-6,wa,wb),d,y,e,y,LIGHT)
    if(ga||gb){const r=cut(d+1e-6,ga?pit:0,gb?pit:0);flat(r,r,d,y-rise,d,y,RISER)}
    // Contrahuella, o muro entero donde no hay fila delante.
    if(!(ga||gb)){
     const marks=[q.a,q.b]
     for(const {q:t} of below)for(const o of [-N,0,N])for(const v of [t.a+o,t.b+o])if(v>q.a+1e-6&&v<q.b-1e-6)marks.push(v)
     marks.sort((x,y)=>x-y)
     for(let k=0;k<marks.length-1;k++){
      const m=(marks[k]+marks[k+1])/2,has=below.some(({q:t})=>[-N,0,N].some(o=>m>t.a+o&&m<t.b+o))
      if(has)strip(marks[k],marks[k+1],d,y-rise,d,y,RISER)
      else if(!(l===1&&tunnels.some(t=>t.row===i&&[-N,0,N].some(o=>m>t.a+o&&m<t.b+o)))&&!(l===4&&i===4)){
       const front=l===1&&i===0||l===5
       if(l===1||l===5)strip(marks[k],marks[k+1],d,under(l,d),d,y,front?'#1b1c21':WALL)
       if(l!==2)strip(marks[k],marks[k+1],d-.06,y+.03,d+.06,y+.03,COPING)
      }
     }
    }
    // Paredes del vomitorio.
    for(const [on,m] of [[ga,pit],[gb,-pit]])if(on){
     const floor=h+gate.from*rise,u=inset(q.a,q.b,d+1e-6,m),v=inset(q.a,q.b,e,m),line=m>0?q.a+1e-7:q.b-1e-7
     const x=inset(q.a,q.b,d+1e-6,m+m*.16),z=inset(q.a,q.b,e,m+m*.16),t=y+.62
     wall.quad(P(u,d,floor),P(v,e,floor),P(v,e,t+rise),P(u,d,t),WALL);wall.quad(P(x,d,y-rise),P(z,e,y),P(z,e,t+rise),P(x,d,t),WALL)
     wall.quad(P(u,d,t),P(v,e,t+rise),P(z,e,t+rise),P(x,d,t),COPING)
     if(i===gate.from)wall.quad(P(u,d,floor),P(x,d,floor),P(x,d,t),P(u,d,t),WALL)
     wall.quad(P(line,d,floor),P(u,d,floor),P(v,e,floor),P(line,e,floor),STEP)
     if(i===gate.to-1){
      const top=h+gate.to*rise,w=inset(q.a,q.b,e,Math.sign(m)*.5)
      wall.quad(P(w,e,floor),P(v,e,floor),P(v,e,top-rise),P(w,e,top-rise),WALL);wall.quad(P(line,e,floor+2.1),P(w,e,floor+2.1),P(w,e,top-rise),P(line,e,top-rise),WALL)
      wall.quad(P(line,e,top),P(z,e,top),P(z,e,top+.62),P(line,e,top+.62),WALL)
      const r=inset(q.a,q.b,e+.12,m+m*.16),l2=line;wall.quad(P(l2,e,top+.62),P(z,e,top+.62),P(r,e+.12,top+.62),P(l2,e+.12,top+.62),COPING);wall.quad(P(l2,e+.12,top),P(r,e+.12,top),P(r,e+.12,top+.62),P(l2,e+.12,top+.62),WALL)
      glow.quad(P(line,e+.4,floor),P(w,e+.4,floor),P(w,e+.4,floor+2.1),P(line,e+.4,floor+2.1),[hue(warm,.03),hue(warm,.03),hue(white,.12),hue(white,.12)])
      side(w,e,e+.4,floor,floor+2.1,floor+2.1,WALL)
     }
    }
    // Escaleras: media a cada lado, con un peldaño intermedio.
    for(const [w0,sg,u0] of [[q.ha,1,q.a],[q.hb,-1,q.b]]){
     if(!stairs(w0))continue
     const from=(sg>0?ga:gb)?pit:0,k=d+depth*.5,Y=y,E=v=>from?inset(q.a,q.b,v,sg*from):u0+sg*1e-7,Q=v=>inset(q.a,q.b,v,sg*(w0-.05))
     const tread=(d1,d2,y,c)=>wall.quad(P(E(d1),d1,y),P(Q(d1),d1,y),P(Q(d2),d2,y),P(E(d2),d2,y),c)
     tread(d+.05,i<rows-1?k:e,Y,STEP)
     if(i<rows-1){
      wall.quad(P(E(k),k,Y),P(Q(k),k,Y),P(Q(k),k,Y+rise/2),P(E(k),k,Y+rise/2),RISER);tread(k+.05,e,Y+rise/2,STEP)
      wall.quad(P(Q(k),k,Y),P(Q(e),e,Y),P(Q(e),e,Y+rise/2),P(Q(k),k,Y+rise/2),RISER)
     }
     // Canto claro de cada peldaño.
     for(const [v,t] of [[d+1e-6,Y],[k,Y+rise/2]])if(v!==k||i<rows-1)tread(v,v===k?k+.05:d+.05,t,'#e2ddd4')
    }
   }
  }
  // Costados abiertos: muro hasta abajo y remate claro.
  for(const {u,sign,from,to} of open(l)){
   // El costado del abanico queda dentro del muro del anfiteatro.
   const v=u+sign*(l===4?.04/reach(u-.2,u+.2,28)*.4:1e-6)
   if(l===4&&Math.abs(point(u,base+(from+.5)*depth)[1])>plan.wall-.2)continue
   for(let i=from;i<=to;i++){
    const d=base+i*depth,e=d+depth,y=h+i*rise,extra=l===2?.95:.03
    if(l===4&&pits.some(p=>Math.abs(p.a-u)<1e-5||Math.abs(p.b-u)<1e-5))continue
    side(v,d,e,under(l,d),y+extra,y+extra,l===5||l===1?['#4a4845','#4a4845',WALL,WALL]:WALL)
    if(l===2)wall.quad(P(v,d,y+.95),P(v,e,y+.95),P(v+sign*.004,e,y+.95),P(v+sign*.004,d,y+.95),COPING)
   }
  }
  for(const r of barriers(l))wall.beam(r.a,r.b,r.width,r.color)
  if(l===5)folding.push([mark,wall.size])
 }
 const mark=wall.size
 // Pasillo entre la grada retráctil y la fija.
 for(const p of layout[5])strip(p.a,p.b,L5.base+12*L5.depth,L5.h+11*L5.rise,L1.base+8*L1.depth,L5.h+11*L5.rise,STEP)
 folding.push([mark,wall.size])
 // Túneles de la pista.
 for(const {a,b,d,y} of tunnels){
  const top=2.95,g=.3,deep=6,A=inset(a,b,d,g),B=inset(a,b,d,-g),C=inset(a,b,d+deep,g+.4),D=inset(a,b,d+deep,-g-.4)
  strip(a,A,d,0,d,y,WALL);strip(B,b,d,0,d,y,WALL);strip(A,B,d,top,d,y,WALL);strip(a,b,d-.06,y+.03,d+.08,y+.03,COPING)
  wall.quad(P(A,d,0),P(C,d+deep,0),P(C,d+deep,top),P(A,d,top),'#55534f');wall.quad(P(B,d,0),P(D,d+deep,0),P(D,d+deep,top),P(B,d,top),'#55534f')
  wall.quad(P(A,d,top),P(B,d,top),P(D,d+deep,top),P(C,d+deep,top),DARK);wall.quad(P(C,d+deep,0),P(D,d+deep,0),P(D,d+deep,top),P(C,d+deep,top),'#17181c')
  glow.quad(P(inset(a,b,d+2,.9),d+2,top-.05),P(inset(a,b,d+2,-.9),d+2,top-.05),P(inset(a,b,d+2.2,-.9),d+2.2,top-.05),P(inset(a,b,d+2.2,.9),d+2.2,top-.05),hue(white,.7))
 }
 const back=L1.base+L1.rows*L1.depth
 // --- Gol Sud: corredor, antepecho quebrado y accesos al abanico ------------
 const [e0,e1]=east
 strip(e0,e1,back,deck,20.9,deck,LIGHT);strip(e0,e1,back,deck-L1.rise,back,deck,RISER)
 strip(e0,e1,21.05,deck,fan.front,deck,LIGHT);strip(e0,e1,20.9,deck,21.05,deck,LIGHT)
 const solid=(a,b)=>{
  strip(a,b,fan.front,deck,fan.front,fan.top,WALL,1.4);strip(a,b,fan.front-.03,fan.top,fan.back+.03,fan.top,COPING);strip(a,b,fan.back,L4.h,fan.back,fan.top,WALL)
 }
 for(const p of layout[4]){
  const q=p.rowsData[0]
  if(!pits.includes(p)){solid(p.a,q.b);strip(p.a,q.b,fan.back,L4.h,L4.base,L4.h,LIGHT);continue}
  const {a,b}=q,d4=L4.base+4*L4.depth,y4=L4.h+4*L4.rise,cap=y4+.78
  // El acceso queda abierto entre los dos pasillos que lo flanquean.
  const A=inset(a,b,fan.front,half),B=inset(a,b,fan.front,-half)
  solid(a,A);solid(B,b)
  for(const u of [A,B])wall.quad(P(u,fan.front,deck),P(u,fan.back,deck),P(u,fan.back,fan.top),P(u,fan.front,fan.top),WALL)
  strip(a,b,fan.front,deck,L4.base,deck,STEP)
  // Fondo con la puerta iluminada y el rótulo.
  const w=1.15,door=2.25,X=inset(a,b,d4,half),Y=inset(a,b,d4,-half),len=reach(a,b,d4),I=inset(a,b,d4,len/2-w),J=inset(a,b,d4,w-len/2)
  strip(X,I,d4,deck,d4,cap,WALL,1.2);strip(J,Y,d4,deck,d4,cap,WALL,1.2);strip(I,J,d4,deck+door,d4,cap,WALL,1.2)
  strip(X,Y,d4-.12,cap,d4+.14,cap,COPING);strip(X,Y,d4+.14,y4,d4+.14,cap,WALL)
  glow.quad(P(I,d4+.9,deck),P(J,d4+.9,deck),P(J,d4+.9,deck+door),P(I,d4+.9,deck+door),[hue(warm,.04),hue(warm,.04),hue(white,.16),hue(white,.16)])
  for(const u of [I,J])side(u,d4,d4+.9,deck,deck+door,deck+door,WALL)
  strip(I,J,d4,deck+door,d4+.9,deck+door,DARK);strip(I,J,d4,deck,d4+.9,deck,STEP)
  sign.quad(P(X,d4-.12,cap-.78),P(Y,d4-.12,cap-.78),P(Y,d4-.12,cap-.1),P(X,d4-.12,cap-.1),'#ffffff')
  strip(X,Y,d4-.12,cap-.1,d4-.12,cap,DARK)
  glow.quad(P(X,d4-.13,cap-.86),P(Y,d4-.13,cap-.86),P(Y,d4-.13,cap-.81),P(X,d4-.13,cap-.81),hue(white,.7))
  for(const [s,o] of [[1,a],[-1,b]])for(let i=0;i<4;i++){
   // Medio pasillo de este lado, el muro que lo sostiene y el suelo del acceso.
   const d=L4.base+i*L4.depth,e=d+L4.depth,k=d+L4.depth/2,y=L4.h+i*L4.rise,R=v=>inset(a,b,v,s*half),O=o+s*1e-7
   for(const [v,t,g] of [[d,k,0],[k,e,L4.rise/2]]){
    wall.quad(P(O,v,y+g+.012),P(R(v),v,y+g+.012),P(R(t),t,y+g+.012),P(O,t,y+g+.012),STEP)
    wall.quad(P(O,v,y+g+.012-L4.rise/2),P(R(v),v,y+g+.012-L4.rise/2),P(R(v),v,y+g+.012),P(O,v,y+g+.012),RISER)
   }
   if(i>1)wall.quad(P(R(d),d,deck),P(R(e),e,deck),P(R(e),e,y+L4.rise/2),P(R(d),d,y),WALL)
   strip(...(s>0?[R(d),inset(a,b,d,reach(a,b,d)/2)]:[inset(a,b,d,reach(a,b,d)/2),R(d)]),d,deck,e,deck,STEP)
   if(i===0){
    // Peldaños de lado, del acceso al pie del pasillo.
    const n=6,f=(L4.h-deck)/n
    for(let j=0;j<n;j++){
     const T=v=>inset(a,b,v,s*(half+j*.27)),U=v=>inset(a,b,v,s*(half+(j+1)*.27)),z=L4.h-j*f-f,g=L4.base+1.6
     if(j<n-1)wall.quad(P(T(d),d,z),P(U(d),d,z),P(U(g),g,z),P(T(g),g,z),STEP)
     wall.quad(P(T(d),d,z),P(T(g),g,z),P(T(g),g,z+f),P(T(d),d,z+f),RISER)
     if(j<n-1)wall.quad(P(T(g),g,deck),P(U(g),g,deck),P(U(g),g,z),P(T(g),g,z),WALL)
     if(j<n-1)wall.quad(P(T(d),d,deck),P(U(d),d,deck),P(U(d),d,z),P(T(d),d,z),WALL)
    }
   }
  }
 }
 // Remate del abanico: muro de atrás y los dos cortes rectos.
 const last=L4.base+L4.rows*L4.depth,[r0,r1]=ends(last)
 strip(r0,r1,last,L4.h+22*L4.rise,last,rim.alta,WALL);strip(r0,r1,last,rim.alta,last+.3,rim.alta,COPING)
 for(const s of [0,1])for(let d=30.8;d<last-.05;d+=1.075){
  const f=Math.min(last,d+1.075),y=v=>L4.h+(v-L4.base)/L4.depth*L4.rise+.9,[u,v]=[P(ends(d)[s],d,y(d)),P(ends(f)[s],f,y(f))],o=(p,k,m)=>[p[0],k,p[2]+(s?m:-m)]
  wall.quad(o(u,y(d)-1.6,0),o(v,y(f)-1.6,0),o(v,y(f),0),o(u,y(d),0),WALL);wall.quad(o(u,y(d),0),o(v,y(f),0),o(v,y(f),.3),o(u,y(d),.3),COPING)
 }
 // --- Gol Nord: corredor bajo el anfiteatro ---------------------------------
 {
  const [a,b]=west,f=15.62,top=12.25
  strip(a,b,back,deck,23.6,deck,'#75716c');strip(a,b,back,deck-L1.rise,back,deck,RISER)
  strip(a,b,23.6,deck,23.6,12.4,'#3a393b');strip(a,b,f+.1,10.45,19.4,12.4,'#55534f');strip(a,b,19.4,12.4,23.6,12.4,'#2b2b2f')
  strip(a,b,f-.12,10.45,f-.12,top,WALL,1.4);strip(a,b,f-.12,10.45,f+.1,10.45,DARK);strip(a,b,f-.15,top,f+.13,top,COPING);strip(a,b,f+.1,L2.h,f+.1,top,WALL);strip(a,b,f+.1,L2.h,L2.base,L2.h,LIGHT)
  for(const n of ['SOc2','SOc3','O+7','O-7','NOc3','NOc2']){
   const u=S(n),o=v=>u+v/reach(u,u+.4,23.55)*.4
   glow.quad(P(o(-1),23.55,deck),P(o(1),23.55,deck),P(o(1),23.55,deck+2.3),P(o(-1),23.55,deck+2.3),[hue(warm,.07),hue(warm,.07),hue(warm,.32),hue(warm,.32)])
  }
 }
 // --- Bandas: cinta de ledes, palcos y antepecho del anfiteatro -------------
 for(const [a,b] of [south,north]){
  const f=19.38,floor=levels[3].h,ceil=13.85,over=20.62,end=24.6
  strip(a,b,back,deck,f+.05,deck,'#6a6764');strip(a,b,back,deck-L1.rise,back,deck,RISER);strip(a,b,f,deck,f,10.05,'#1c1d21')
  let run=0
  const k=cuts(a,b,f)
  for(let i=0;i<k.length-1;i++){
   const n=Math.max(1,Math.round(reach(k[i],k[i+1],f)/3))
   for(let j=0;j<n;j++){
    const u=k[i]+(k[i+1]-k[i])*j/n+1e-7,v=k[i]+(k[i+1]-k[i])*(j+1)/n-1e-7,m=reach(u,v,f)
    ribbon.quad(P(u,f-.06,10.05),P(v,f-.06,10.05),P(v,f-.06,11.2),P(u,f-.06,11.2),'#ffffff',run/40,0,(run+m)/40,1);run+=m
   }
  }
  strip(a,b,f-.06,11.2,f-.06,11.5,DARK);strip(a,b,f-.09,11.5,f+.1,11.5,COPING);strip(a,b,f+.1,floor,f+.1,11.5,'#6a5a49');strip(a,b,f-.06,10.05,f+.1,10.05,DARK)
  for(let i=0;i<2;i++)strip(a,b,levels[3].base+i*.85-(i?0:.05),floor+i*.3,levels[3].base+(i+1)*.85,floor+i*.3,'#b3a48e')
  strip(a,b,levels[3].base+.85,floor,levels[3].base+.85,floor+.3,'#5f5143');strip(a,b,levels[3].base+1.7,floor+.3,end,floor+.3,'#bdae97')
  strip(a,b,end,floor+.3,end,ceil,'#b07d40',.9);strip(a,b,over,ceil,end,ceil,'#ddd8cf')
  strip(a,b,over,ceil,over,15.5,LIGHT,1.4);strip(a,b,over-.03,15.5,over+.2,15.5,COPING);strip(a,b,over+.17,14.93,over+.17,15.5,WALL);strip(a,b,over+.17,14.93,L2.base+6*L2.depth,14.93,LIGHT)
  // Tabiques entre palcos y luces del techo.
  const box=layout[3].filter(p=>p.a>=a-1e-6&&p.b<=b+1e-6||p.a+N>=a-1e-6&&p.b+N<=b+1e-6||p.a-N>=a-1e-6&&p.b-N<=b+1e-6)
  for(const p of box){
   for(const u of box.length&&Math.abs((p.a-a+N*1.5)%N-N/2)>1e-5?[p.a]:[])side(u,levels[3].base+.9,end,floor,ceil-.6,ceil,['#c8a77c','#c8a77c','#d8d3ca','#d8d3ca'])
   const mid=(p.a+p.b)/2,q=.16/reach(p.a,p.b,22)*(p.b-p.a)
   for(const g of [-.25,.25]){const u=mid+g*(p.b-p.a);glow.quad(P(u-q,22.6,ceil-.03),P(u+q,22.6,ceil-.03),P(u+q,22.9,ceil-.03),P(u-q,22.9,ceil-.03),hue(warm,2))}
  }
  for(const [u,s] of [[a,1],[b,-1]]){
   const v=u+s*.04/reach(u-.2,u+.2,21)*.4
   side(v,f-.06,end,deck,11.5,11.5,WALL);side(v,f-.06,over,11.5,13,15.5,LIGHT);side(v,over,end,11.5,ceil+1.1,ceil+1.1,WALL)
  }
 }
 // Remate alto del anfiteatro.
 {
  const a=S('Sborde'),b=S('Nborde')+N,l=L2.base+L2.rows*L2.depth,y=L2.h+13*L2.rise
  strip(a,b,l,y,l,rim.anf,WALL);strip(a,b,l,rim.anf,l+.25,rim.anf,COPING)
 }
 const light=glow.finish();light.name='glow'
 const concrete=wall.finish();concrete.userData.folding=folding
 return [concrete,ribbon.finish(),boards,sign.finish()]
}
// Extremos del abanico a la distancia d: el muro lateral o, más cerca, el borde.
export function ends(d){
 const a=S('Nborde'),b=S('Sborde'),m=S('E-7')/2+S('E+7')/2,p=trim(a,m,0,0,d),q=trim(m,b,0,0,d)
 return [p[0],q[1]]
}
