import * as T from 'three'
import {nightHead,concrete,chairNight,chairHighlights,vertex,texture,ready} from './luz.js'
import {floorHead,parquet,floor,vinilo,hielo} from './luzpista.js'
import {boards as valla} from './pitch.js'
export {chairMap} from './luz.js'
// En el Palau toda la luz es artificial y está horneada en Blender. En un concierto
// se apaga casi del todo y alumbran la pantalla azul del escenario y unos focos violeta.
const show=`
uniform float uShow,uAire;
vec3 concierto(vec3 luz,float k){
 if(uShow<.5)return luz;
 vec3 p=campWorld,d=p-vec3(6.9,6.4,0.),q=p-vec3(12.,17.,0.),e=(p-vec3(12.,3.,0.))/vec3(6.,3.,8.);
 float r=dot(d,d),front=smoothstep(4.5,7.,p.x);
 vec3 led=vec3(.16,.50,1.75)*max(d.x,0.)/sqrt(r)/(1.+r/150.);
 vec3 wash=vec3(.50,.20,.82)*.62/(1.+dot(q,q)/520.);
 vec3 stage=vec3(2.1,1.8,2.2)*smoothstep(1.2,.5,length(e));
 return luz*vec3(.055,.06,.095)*mix(.3,1.,front)+(led+wash+stage)*front*k;
}
`
const lights=[['noche.rgb*noche.rgb','.62'],['luzArriba*luzArriba','.55'],['luzFrente*luzFrente','1.05'],['luzDetras*luzDetras','.16']]
const vertexes=(source,head)=>lights.reduce((s,[a,k])=>s.replace(a+'*6.0','concierto('+a+'*6.0,'+k+')'),vertex(source,head+'varying vec3 campWorld;'+show).replace(show+'varying vec3 campWorld,campNight;',show+'varying vec3 campNight;'))
const fragments=nightHead.replace('return c*c*6.0;','return c*c*6.0*uAire;')
const shading=`
 float away2=length(campWorld-cameraPosition);
 #if defined(CAMP_FLOOR)
  outgoingLight=min(outgoingLight,vec3(1.));
 #elif defined(CAMP_GLOW)
  outgoingLight=night;
 #elif defined(CAMP_CHAIR)
  outgoingLight=night;
 #elif defined(CAMP_NIGHT)||defined(CAMP_SEAT)
  outgoingLight*=(campNight+mix(vec3(.10,.10,.13),vec3(.012,.012,.017),uDay))*mix(2.2,1.,uDay);
 #endif
 outgoingLight+=vec3(.0055,.006,.010)*smoothstep(12.,80.,away2)*uDay;
`
const glow={ring:'vec3 night=vec3(1.7);',led:'vec3 night=outgoingLight*mix(1.25,.22,uShow);',glow:'vec3 night=outgoingLight*(uShow>.5?(campWorld.y>20.?0.:.7):1.15);',cartel:'vec3 night=outgoingLight*mix(1.,.3,uShow);'}
const floors={parquet,suelo:floor,vinilo,hielo}
export function daylight(roots,draw){
 ready(draw)
 const found={}
 for(const root of roots)root.traverse(o=>{if(o.userData.shared)found[o.userData.shared]=o.material.map})
 const maps={uConcrete:{value:texture('hormigon')},uGrass:{value:null},uAround:{value:texture('entorno',false)},
  uFloor:{value:texture('suelo',false)},uParquet:{value:texture('parquet')},uBoards:{value:found.boards},uFace:{value:found.face},uShift:{value:found.boards.offset}}
 maps.uGrass.value=maps.uConcrete.value
 const amount={value:0,time:{value:0},context:{value:1},params:{value:new T.Vector4(0,0,0,0)},
  // Lo que cambia con cada evento: valla que se refleja, modo concierto y luz del suelo.
  fence:{value:new T.Vector4(valla.x,valla.z,valla.y,valla.gap)},show:{value:0},room:{value:1},ads:found.boards}
 const grounds={suelo:maps.uFloor.value}
 amount.face=maps.uFace
 amount.floor=name=>{maps.uFloor.value=grounds[name]??=texture(name,false)}
 Object.assign(maps,{uValla:amount.fence,uShow:amount.show,uAire:amount.room})
 const seen=new Set()
 amount.dress=root=>root.traverse(o=>{
  const mat=o.material
  if(!mat||seen.has(mat)||mat.userData.skip)return
  seen.add(mat)
  const {kind='',chair,context}=mat.userData,ground=!!floors[kind]
  const defines=[]
  if(o.userData.night)defines.push('CAMP_NIGHT')
  if(glow[kind])defines.push('CAMP_GLOW')
  if(ground)defines.push('CAMP_FLOOR')
  if(chair)defines.push('CAMP_CHAIR')
  if(o.userData.lit)defines.push('CAMP_SEAT')
  const head=defines.map(d=>'#define '+d+'\n').join('')
  mat.customProgramCacheKey=()=>['palau',kind,chair,!!context,!!o.userData.night,!!o.userData.lit].join()
  const extra=mat.onBeforeCompile
  mat.onBeforeCompile=(shader,r)=>{
   extra?.call(mat,shader,r)
   shader.uniforms.uDay=amount
   shader.uniforms.uContext=amount.context
   Object.assign(shader.uniforms,maps)
   shader.vertexShader=vertexes(shader.vertexShader,head)
   const night=glow[kind]??(chair?'vec3 night=vec3(0.);'+chairNight:'')
   shader.fragmentShader=head+'uniform float uDay,uContext;\nvarying vec3 campWorld;\n#ifdef CAMP_SEAT\nvarying vec3 campUp,campFront,campBehind,campBack;\n#endif\n'+show+fragments+(ground?floorHead:'')+shader.fragmentShader.replace('#include <opaque_fragment>',
    (kind==='concrete'?concrete:floors[kind]??'')+night+shading+(context?'\noutgoingLight*=uContext;':chair?chairHighlights:'')+
    '\noutgoingLight=clamp(outgoingLight,vec3(0.),vec3('+(glow[kind]?'6.':'1.')+'));\n#include <opaque_fragment>')
  }
 })
 roots.forEach(amount.dress)
 return amount
}
export function sky(scene){
 const none=new T.Group();none.material={map:null};scene.add(none)
 return none
}
export function lightRig(view){
 return ()=>{
  view.facadeTint=new T.Color()
  view.haze.color.set('#0b0c12')
  view.draw()
 }
}
