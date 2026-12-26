import * as T from 'three'
import {rings,lips} from './sun.js'
import {scale} from './noche.js'
import {dusk} from './exterior.js'

const [upper,lower]=rings.map(row=>row.map(v=>v.toFixed(2)))


// Integral analítica del tramo de aire iluminado. El rayo de cámara se
// recorta contra el volumen que proyecta el óculo en la dirección del sol.
const rimTests=lips.map(row=>'  if(p.y<'+row[0].toFixed(3)+') light*=throughTier(p,vec4('+row.map(v=>v.toFixed(7)).join(',')+'));').join('\n')
const volume=`
uniform float uDay;
uniform vec4 uSolar;
uniform float uSunUp;
uniform vec3 uRoof;
varying vec3 campWorld;
vec2 onRoof(vec3 p) {
 return (p.xz+uSolar.xy*(${upper[0]}-p.y))/vec2(${upper[1]},${upper[2]});
}
float throughTier(vec3 p,vec4 lip){
 vec2 uv=(p.xz+uSolar.xy*(lip.x-p.y))/lip.yz;
 float k=lip.w;
 float m=(dot(uv,uv)-1.)/(4.*k+k*k), f=1.+k+k*k*m;
 float signedGap=uv.x*uv.x*uv.y*uv.y-m*f*f;
 return smoothstep(-.006,.006,signedGap);
}
float sunlight(vec3 p) {
 vec2 uv=onRoof(p);
 vec2 bottom=(p.xz+uSolar.xy*(${lower[0]}-p.y))/vec2(${lower[1]},${lower[2]});
 float light=uSunUp*(1.-smoothstep(.977,1.023,max(length(uv),length(bottom))));
 if(light>0.){
${rimTests}
 }
 return light;
}
float scatter(vec3 a,vec3 b){
 vec2 p=onRoof(a), d=onRoof(b)-p;
 float m=dot(d,d)+.000001, t=-dot(p,d)/m;
 float r=1.-dot(p+d*t,p+d*t);
 float h=sqrt(max(r,0.)/m);
 float lo=max(0.,t-h), hi=min(1.,t+h);
 float dy=b.y-a.y;
 if(abs(dy)>.0001){
  float y=(71.-a.y)/dy;
  if(dy>0.)hi=min(hi,y);else lo=max(lo,y);
 }else if(a.y>71.)return 0.;
 float air=max(0.,hi-lo)*length(a-b);
 vec2 mid=p+d*((lo+hi)*.5);
 float falloff=smoothstep(.0,.28,r);
 // Atenuación por la estructura radial y variación de densidad.
 float band=dot(mid,vec2(.73,.65));
 float shafts=1.+.135*cos(16.*band)+.038*cos(68.*band)+.084*sin(35.*band);
 return min(air,112.)*falloff*shafts;
}
`
// De noche manda la luz horneada en Blender: por vértice en la estructura y
// por butaca en las gradas. Los focos y las líneas de color ya la incluyen.
const nightHead=`
uniform sampler2D uConcrete,uGrass,uAround;
varying vec3 campNight;
vec3 around(vec3 dir,float lod){
 vec2 uv=vec2(atan(dir.x,-dir.z)*.15915494+.5,asin(clamp(dir.y,-1.,1.))*.31830989+.5);
 vec3 c=textureLod(uAround,uv,lod).rgb;
 return c*c*${scale.toFixed(1)};
}
`
const flat3=`
 vec3 dpx=dFdx(campWorld),dpy=dFdy(campWorld);
 vec3 face=normalize(cross(dpx,dpy));
 if(dot(face,cameraPosition-campWorld)<0.)face=-face;
`
// Hormigón: la textura se proyecta según hacia dónde mira cada cara.
const concrete=flat3+`
 float away=length(campWorld-cameraPosition);
 float close=1.-smoothstep(18.,95.,away);
 if(close>0.){
  vec3 q=campWorld;
  vec2 uvC=abs(face.y)>.6?q.xz:vec2(dot(q.xz,vec2(face.z,-face.x)),q.y);
  vec3 c1=texture2D(uConcrete,uvC*.42).rgb,c2=texture2D(uConcrete,uvC.yx*.071+.37).rgb;
  float grain=mix(1.,(.42+1.12*c1.r)*(1.12-.42*c2.b),close);
  vec2 slope=vec2(dFdx(c1.g),dFdy(c1.g));
  float relief=clamp(1.+(slope.x-slope.y)*2.4*(1.-smoothstep(3.,16.,away)),.6,1.45);
  outgoingLight*=grain*relief;
 }
`
const grass=`
 {
  float away=length(campWorld-cameraPosition),near1=1.-smoothstep(6.,60.,away),mid1=1.-smoothstep(50.,240.,away);
  vec3 g1=texture2D(uGrass,campWorld.xz*.83).rgb,g2=texture2D(uGrass,campWorld.zx*.117+.31).rgb;
  outgoingLight*=mix(vec3(1.),g1*vec3(4.6,2.55,6.2),near1*.8)*mix(1.,.55+1.35*g2.g,mid1*.7);
 }
`
// Butaca de detalle: difusa con la luz de los tres lados y reflejos del
// estadio entero sobre el plástico.
const chairNight=`
 {
  vec3 nW=normalize((vec4(normal,0.)*viewMatrix).xyz);
  vec3 toEye=normalize(cameraPosition-campWorld);
  vec3 w=nW*nW;
  float f=dot(nW,campBack);f=f*f*sign(f);
  vec3 side=(campFront+campBehind)*.5;
  vec3 light=(nW.y>0.?campUp:side*.45)*w.y+(f<0.?campFront*-f:campBehind*f)+side*max(0.,1.-w.y-abs(f))+vec3(.045,.040,.052);
  // Los ojos corrigen el tinte de la luz: el gris del metal sigue siendo gris.
  light=mix(light,vec3(dot(light,vec3(.3,.45,.25))),.18+metalnessFactor*.9);
  float fres=.045+.955*pow(1.-max(dot(nW,toEye),0.),5.);
  vec3 bounce=reflect(-toEye,nW);
  float rough=roughnessFactor;
  vec3 mirror=around(bounce,1.6+5.*rough)*min(1.,(light.r+light.g+light.b)*1.3+.15);
  night=diffuseColor.rgb*light*campAO*5.6+mirror*mix(fres,.55,metalnessFactor)*(1.-.35*rough)*campAO*1.5;
 }
`
const shading=`
 vec3 p=campWorld;
 float sun=sunlight(p);
 float farHaze=smoothstep(9.,211.,length(p-cameraPosition));
 float rim=smoothstep(37.,52.,p.y);
 float day=uSolar.z;
 float sunset=uSolar.w;
 vec3 ambient=vec3(.69,.745,.88)*(1.-.24*rim);
 vec3 warmth=mix(vec3(1.95,1.45,.69),vec3(2.46,.86,.27),sunset)*sun;
 vec3 flood=vec3(.37,.45,.69)*(1.-.53*rim);
 float grass=1.-smoothstep(.3,2.,p.y);
 flood+=grass*vec3(.62,.85,.58)*(1.-.27*length(p.xz/vec2(65.,51.)));
 vec3 lit=mix(vec3(.86,.89,1.)+.82*warmth,ambient+warmth,uDay);
 #if defined(CAMP_GLOW)
  outgoingLight=night*mix(1.,.5,day);
 #elif defined(CAMP_CHAIR)
  outgoingLight=mix(night,outgoingLight*lit,day);
 #else
  #if defined(CAMP_NIGHT)||defined(CAMP_SEAT)
   flood=(campNight+vec3(.034,.026,.060))*mix(2.1,1.,uDay);
  #endif
  outgoingLight*=mix(flood,lit,day);
 #endif
 float litAir=scatter(cameraPosition,p)*.00077*uSunUp;
 outgoingLight+=mix(.17,1.,uDay)*(mix(vec3(1.,.882,.641),vec3(1.4,.615,.29),sunset)*litAir+mix(vec3(.030,.020,.056),vec3(.028,.039,.079),day)*farHaze*(.45+.55*day));
`
const roofShading=`
 outgoingLight*=mix(campNight*vec3(1.15),uRoof,uSolar.z);
`
// En planos cortos el plástico rojo y el amarillo del mosaico se
// saturan bajo el sol. Se comprimen las altas luces conservando el tono.
const chairHighlights=`
 float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
 outgoingLight/=1.+.95*max(0.,peak-.54);
`
const loader=new T.TextureLoader()
function asset(name,repeat=true){
 const t=loader.load(window.CAMP_ASSETS?.[name]||'assets/'+name+'.webp',()=>asset.ready?.())
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 else t.wrapS=T.RepeatWrapping
 t.anisotropy=8
 return t
}
export const chairMap=()=>asset('butaca',false)
export function daylight(roots,draw){
 asset.ready=draw
 const maps={uConcrete:{value:asset('hormigon')},uGrass:{value:asset('cesped')},uAround:{value:asset('entorno',false)}}
 const amount={value:0,time:{value:0},context:{value:1},params:{value:new T.Vector4(0,0,1,0)},up:{value:1},roof:{value:new T.Color(1,1,1)},axis:{value:new T.Vector3(0,1,0)}}
 const seen=new Set()
 for(const root of roots)root.traverse(o=>{
  const mat=o.material
  if(!mat||seen.has(mat)||o.isSprite||mat.transparent&&!o.userData.night)return
  const {kind='',chair,context,skip}=mat.userData
  if(skip)return
  seen.add(mat)
  const defines=[]
  if(o.userData.night)defines.push('CAMP_NIGHT')
  if(kind==='glow'||kind==='ring'||kind==='led')defines.push('CAMP_GLOW')
  if(chair)defines.push('CAMP_CHAIR')
  if(o.userData.lit)defines.push('CAMP_SEAT')
  const head=defines.map(d=>'#define '+d+'\n').join('')
  const roof=o.userData.roof
  mat.customProgramCacheKey=()=>['camp',kind,chair,!!context,!!o.userData.night,!!o.userData.lit,!!roof].join()
  const extra=mat.onBeforeCompile
  mat.onBeforeCompile=(shader,r)=>{
   extra?.call(mat,shader,r)
   shader.uniforms.uDay=amount
   shader.uniforms.uContext=amount.context
   shader.uniforms.uSolar=amount.params
   shader.uniforms.uSunUp=amount.up
   Object.assign(shader.uniforms,maps)
   shader.uniforms.uRoof=amount.roof
   shader.vertexShader=head+'varying vec3 campWorld,campNight;\n#ifdef CAMP_NIGHT\nattribute vec4 noche;\n#endif\n#ifdef CAMP_SEAT\nattribute vec3 luzArriba,luzFrente,luzDetras;varying vec3 campUp,campFront,campBehind,campBack;\n#endif\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 campPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     campPosition=instanceMatrix*campPosition;
    #endif
    campWorld=(modelMatrix*campPosition).xyz;
    campNight=vec3(0.);
    #ifdef CAMP_NIGHT
     campNight=noche.rgb*noche.rgb*${scale.toFixed(1)};
    #endif
    #ifdef CAMP_SEAT
     campUp=luzArriba*luzArriba*${scale.toFixed(1)};campFront=luzFrente*luzFrente*${scale.toFixed(1)};campBehind=luzDetras*luzDetras*${scale.toFixed(1)};
     campBack=normalize(instanceMatrix[2].xyz);
     #ifndef CAMP_CHAIR
      vec3 nS=normalize(mat3(instanceMatrix)*normal);
      float fS=dot(nS,campBack);fS=fS*fS*sign(fS);
      vec3 sideS=(campFront+campBehind)*.5;
      campNight=(nS.y>0.?campUp:sideS*.45)*nS.y*nS.y+(fS<0.?campFront*-fS:campBehind*fS)+sideS*max(0.,1.-nS.y*nS.y-abs(fS));
      campNight*=1.35;
     #endif
    #endif
   `)
   const night=kind==='ring'?'vec3 night=vec3(1.75,1.62,1.95);':kind==='led'?'vec3 night=outgoingLight*1.05;':kind==='glow'?'vec3 night=outgoingLight*1.15;':chair?'vec3 night=vec3(0.);'+chairNight:''
   // De día, el anillo muestra los rótulos; de noche se funde a blanco.
   const ring=kind==='ring'?'night=mix(night,outgoingLight*2.,uSolar.z);':''
   shader.fragmentShader=head+'uniform float uContext;\n#ifdef CAMP_SEAT\nvarying vec3 campUp,campFront,campBehind,campBack;\n#endif\n'+volume+nightHead+shader.fragmentShader.replace('#include <opaque_fragment>',
    (kind==='concrete'?concrete:kind==='grass'?grass:'')+night+ring+(roof?roofShading:shading)+(context?'\noutgoingLight*=uContext;':chair?chairHighlights:'')+
    // En triángulos menores que un píxel la interpolación se sale de rango. Solo los focos pasan de 1.
    '\noutgoingLight=clamp(outgoingLight,vec3(0.),vec3('+(defines.includes('CAMP_GLOW')?'6.':'1.')+'));\n#include <opaque_fragment>')
  }
 })
 return amount
}
// Cada celda del cielo guarda como mucho una estrella. Su tamaño se mide en píxeles,
// para que sea un punto nítido con cualquier zoom, y las bajas se pierden en la luz de la ciudad.
const starfield=`
uniform float uTime;
vec3 hash3(vec3 p){
 p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
vec3 starLayer(vec3 dir,float cells,float share,float px,float seed){
 vec3 a=abs(dir);float face;vec2 uv;
 if(a.y>=a.x&&a.y>=a.z){face=dir.y>0.?1.:2.;uv=dir.xz/a.y;}
 else if(a.x>=a.z){face=dir.x>0.?3.:4.;uv=dir.yz/a.x;}
 else{face=dir.z>0.?5.:6.;uv=dir.xy/a.z;}
 vec2 cell=floor(uv*cells);
 vec3 h=hash3(vec3(cell+cells,face*17.+seed)),k=hash3(vec3(cell.yx+cells*3.,face*29.+seed));
 if(k.x>share)return vec3(0.);
 vec2 at=(cell+.15+.7*h.xy)/cells;
 vec3 pos=face<2.5?vec3(at.x,sign(dir.y),at.y):face<4.5?vec3(sign(dir.x),at):vec3(at,sign(dir.z));
 float power=.045+.16*h.z*h.z+2.2*pow(h.z,22.),r=distance(dir,normalize(pos))/px;
 float twinkle=1.+.22*sin(uTime*(.7+2.2*k.y)+k.z*40.);
 return mix(vec3(.70,.82,1.),vec3(1.,.84,.66),k.y*k.y)*power*twinkle*exp(-r*r/(.45+.9*pow(h.z,12.)));
}
`
export function sky(scene,light,ready){
 const texture=new T.TextureLoader().load(window.CAMP_ASSETS?.cielo||'assets/cielo.webp',ready)
 texture.colorSpace=T.SRGBColorSpace
 const sphere=new T.Mesh(new T.SphereGeometry(1100,80,48),new T.MeshBasicMaterial({map:texture,side:T.BackSide,depthWrite:false,fog:false}))
 sphere.material.onBeforeCompile=shader=>{
  shader.uniforms.uSolar=light.params
  shader.uniforms.sunAxis=light.axis
  shader.uniforms.uTime=light.time
  shader.vertexShader='varying vec3 skyDir;\n'+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nskyDir=mat3(modelMatrix)*position;')
  shader.fragmentShader='varying vec3 skyDir;\nuniform vec4 uSolar;\nuniform vec3 sunAxis;\n'+starfield+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float horizon=1.-smoothstep(.48,.608,vMapUv.y);
   vec3 dir=normalize(skyDir);
   float cosine=max(dot(dir,sunAxis),0.);
   vec3 blue=mix(diffuseColor.rgb*1.1+vec3(.028,.045,.089),vec3(.57,.76,.98),.75*horizon);
   vec3 dusk=vec3(.12,.17,.34)+vec3(1.35,.395,.08)*exp(-4.*abs(dir.y))*(.36+.64*cosine);
   vec3 night=vec3(.007,.016,.044)+vec3(.050,.076,.112)*(1.-smoothstep(-.05,.72,dir.y));
   float px=max(length(dFdx(dir)),length(dFdy(dir)));
   if(uSolar.z<.6)night+=(starLayer(dir,23.,.34,px,1.)+.5*starLayer(dir,47.,.24,px,7.))*smoothstep(.04,.5,dir.y);
   vec3 star=vec3(1.,.93,.74)*(smoothstep(.99993,.999985,cosine)*3.+.16*pow(cosine,55.)+.9*pow(cosine,810.));
   diffuseColor.rgb=mix(night,mix(blue,dusk,uSolar.w)+star,uSolar.z);
  `)
 }
 sphere.renderOrder=-5
 sphere.scale.x=-1;sphere.rotation.y=1.6
 scene.add(sphere)
 return sphere
}

// Usamos los mismos parámetros para el césped, las butacas y el cielo.
// Los focos se encienden al anochecer. Los videomarcadores son emisivos.
export function lightRig(view){
 const {roof,amount,boards,facade,cap}=view
 const lamps=[]
 roof.traverse(o=>{if(o.isSprite)lamps.push(o)})
 return sun=>{
  const {day,warm,x,y,z,dx,dz}=sun
  amount.params.value.set(dx,dz,day,warm)
  amount.up.value=Math.min(1,Math.max(0,y*9))
  amount.axis.value.set(x,y,z)
  amount.roof.value.setRGB(1,1-.21*warm,1-.37*warm)
  for(const lamp of lamps)lamp.material.opacity=.28+(1-day)*.72
  view.haze.color.setRGB(.024+.61*day,.036+.704*day,.082+.78*day)
  dusk.value=day
  view.facadeTint=new T.Color().setRGB(.62+.38*day,.52+.48*day-.12*warm*day,.84+.16*day-.22*warm*day)
  facade.material.color.copy(view.facadeTint).multiplyScalar(cap.visible?.62:1)
  view.chairs.sun.position.set(75*x,Math.max(7,75*y),75*z)
  view.chairs.sun.intensity=.7+1.33*day
  view.draw()
 }
}
