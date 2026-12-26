import {boards,area} from './pitch.js'
export {area}
// Parqué y suelo: la luz viene de una imagen horneada en Blender, que recoge
// también la sombra de cada silla. Los reflejos de las vallas de ledes y del
// marcador se calculan con el rayo reflejado, y el resto sale del entorno.
const f=v=>v.toFixed(3)
export const floorHead=`
uniform sampler2D uFloor,uParquet,uBoards,uFace;
uniform vec2 uShift;
uniform vec4 uValla;
vec3 floorLight(vec2 p){vec3 c=texture2D(uFloor,p/vec2(${f(area[0])},${f(-area[1])})+.5).rgb;return c*c*6.;}
// Lo que se ve al mirar desde p en la dirección r, con el desenfoque del barniz.
vec3 mirrored(vec3 p,vec3 r,float rough){
 vec2 lim=uValla.xy;
 vec3 room=vec3(60.,28.,45.),t3=(sign(r)*room-p)/r;
 float far=min(min(t3.x,t3.z),r.y>0.?t3.y:1e3);
 vec3 c=around(normalize(p+r*far-vec3(0.,5.,0.)),2.2+4.*rough);
 if(uShow>.5){
  // En un concierto solo se refleja la pantalla del escenario.
  float s=(6.95-p.x)/r.x;vec3 q=p+r*s;
  vec2 w=vec2(.5-q.z/13.,(q.y-2.6)/7.48);
  if(s>0.&&r.x<0.){vec2 b=smoothstep(vec2(-.06),vec2(.06),w)*smoothstep(vec2(1.06),vec2(.94),w);c+=textureLod(uFace,clamp(w,0.,1.),4.+3.*rough).rgb*b.x*b.y*2.;}
  return c;
 }
 // Marcador: una caja sobre el centro.
 vec3 lo=(vec3(-4.3,10.6,-4.3)-p)/r,hi=(vec3(4.3,15.7,4.3)-p)/r,a=min(lo,hi),b=max(lo,hi);
 float t0=max(a.x,max(a.y,a.z)),t1=min(b.x,min(b.y,b.z));
 if(t0<t1&&t0>0.){
  vec3 q=p+r*t0;bool side=a.x>max(a.y,a.z);
  float u=side?-sign(q.x)*q.z:sign(q.z)*q.x;
  vec3 face=textureLod(uFace,vec2(clamp(u/6.6+.5,0.,1.),clamp((q.y-11.9)/3.8,0.,1.)),4.+3.*rough).rgb;
  c=a.y>max(a.x,a.z)?vec3(.05,.05,.12):face*1.1;
 }
 // Vallas: cuatro planos alrededor de la pista.
 vec2 d1=(-lim-p.xz)/r.xz,d2=(lim-p.xz)/r.xz,near=min(d1,d2),past=max(d1,d2);
 bool inner=all(lessThan(abs(p.xz),lim)),ends=inner?past.x<past.y:near.x>near.y;
 float t=inner?min(past.x,past.y):max(near.x,near.y);
 if(!inner&&(t<0.||t>min(past.x,past.y)))return c;
 vec3 q=p+r*t;float soft=.02+t*(.02+.10*rough);
 float k=smoothstep(uValla.z+soft,uValla.z-soft,q.y);
 if(ends&&abs(q.z)<uValla.w)k=0.;
 if(k>0.){
  float u=ends?sign(r.x)*q.z/${f(2*boards.x)}+.5:.5-sign(r.z)*q.x/${f(2*boards.x)};
  c=mix(c,textureLod(uBoards,vec2(u,clamp(q.y/uValla.z*.8,0.,1.))+uShift,1.+log2(1.+t*(2.+10.*rough))).rgb*1.35,k);
 }
 return c;
}
`
const gloss=(rough,wood,plain)=>`
 {
  vec3 toEye=normalize(cameraPosition-campWorld);
  float away=length(cameraPosition-campWorld),close=1.-smoothstep(10.,46.,away);
  vec3 n=vec3(0.,1.,0.);float shine=1.,tone=1.;
  ${wood?`
  vec3 w=texture2D(uParquet,campWorld.xz*.5).rgb;
  tone=mix(1.,.62+.76*w.r,.35+.65*close);shine=mix(1.,.55+.9*w.g,close);
  n=normalize(vec3((w.b-.5)*.012*close,1.,(w.g-.5)*.008*close));`:plain?`
  vec3 w=texture2D(uConcrete,campWorld.xz*.13).rgb;
  tone=mix(1.,.95+.1*w.b,close);shine=${plain}*(.8+.4*w.r);`:`
  vec3 w=texture2D(uConcrete,campWorld.xz*.21).rgb,w2=texture2D(uConcrete,campWorld.zx*.037+.2).rgb;
  tone=mix(1.,.74+.5*w.r,.8*close)*(1.10-.2*w2.b);shine=.5+w2.r;`}
  float fres=.035+.965*pow(1.-clamp(dot(n,toEye),0.,1.),5.);
  vec3 light=concierto(floorLight(campWorld.xz),.62);
  outgoingLight=outgoingLight*tone*light+mirrored(campWorld,reflect(-toEye,n),${rough})*fres*shine*mix(.35,1.,uDay);
  outgoingLight*=mix(1.5,1.,uDay);
 }
`
// El vinilo es casi mate y el hielo, blanco y brillante.
export const parquet=gloss('.22',true),floor=gloss('.7',false),vinilo=gloss('.45',false,'.75'),hielo=gloss('.3',false,'1.5')
