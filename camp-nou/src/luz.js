// Sombreado común a todos los recintos: luz horneada, hormigón y butacas.
import * as T from 'three'
import {asset} from './assets.js'
import {scale} from './noche.js'
// De noche manda la luz horneada en Blender: por vértice en la estructura y
// por butaca en las gradas. Los focos y las líneas de color ya la incluyen.
export const nightHead=`
uniform sampler2D uConcrete,uGrass,uAround;
varying vec3 campNight;
vec3 around(vec3 dir,float lod){
 vec2 uv=vec2(atan(dir.x,-dir.z)*.15915494+.5,asin(clamp(dir.y,-1.,1.))*.31830989+.5);
 vec3 c=textureLod(uAround,uv,lod).rgb;
 return c*c*${scale.toFixed(1)};
}
`
export const flat3=`
 vec3 dpx=dFdx(campWorld),dpy=dFdy(campWorld);
 vec3 face=normalize(cross(dpx,dpy));
 if(dot(face,cameraPosition-campWorld)<0.)face=-face;
`
// Hormigón: la textura se proyecta según hacia dónde mira cada cara.
export const concrete=flat3+`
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
// Butaca de detalle: difusa con la luz de los tres lados y reflejos del
// estadio entero sobre el plástico.
export const chairNight=`
 {
  vec3 nW=normalize((vec4(normal,0.)*viewMatrix).xyz);
  vec3 toEye=normalize(cameraPosition-campWorld);
  vec3 w=nW*nW;
  float f=dot(nW,campBack);f=f*f*sign(f);
  vec3 side=(campFront+campBehind)*.5;
  vec3 light=(nW.y>0.?campUp:side*.45)*w.y+(f<0.?campFront*-f:campBehind*f)+side*max(0.,1.-w.y-abs(f))+vec3(.045,.040,.052);
  // Los ojos corrigen el tinte de la luz: el gris del metal sigue siendo gris.
  light=mix(light,vec3(dot(light,vec3(.3,.45,.25))),.18+metalnessFactor*.9);
  float fres=.045+.955*pow(1.-clamp(dot(nW,toEye),0.,1.),5.);
  vec3 bounce=reflect(-toEye,nW);
  float rough=roughnessFactor;
  vec3 mirror=around(bounce,1.6+5.*rough)*min(1.,(light.r+light.g+light.b)*1.3+.15);
  night=diffuseColor.rgb*light*campAO*5.6+mirror*mix(fres,.55,metalnessFactor)*(1.-.35*rough)*campAO*1.5;
 }
`
// En planos cortos el plástico rojo y el amarillo del mosaico se
// saturan bajo el sol. Se comprimen las altas luces conservando el tono.
export const chairHighlights=`
 float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
 outgoingLight/=1.+.95*max(0.,peak-.54);
`
export const vertex=(source,head)=>head+'varying vec3 campWorld,campNight;\n#ifdef CAMP_NIGHT\nattribute vec4 noche;\n#endif\n#ifdef CAMP_SEAT\nattribute vec3 luzArriba,luzFrente,luzDetras;varying vec3 campUp,campFront,campBehind,campBack;\n#endif\n'+source.replace('#include <project_vertex>',`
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
const loader=new T.TextureLoader()
// Se vuelve a dibujar cuando llega cada textura.
let redraw
export const ready=draw=>{redraw=draw}
export function texture(name,repeat=true){
 const t=loader.load(asset(name+'.webp'),()=>redraw?.())
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 else t.wrapS=T.RepeatWrapping
 t.anisotropy=8
 return t
}
export const chairMap=()=>texture('butaca',false)
