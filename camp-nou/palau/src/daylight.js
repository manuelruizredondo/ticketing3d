import * as T from 'three'
import {nightHead,concrete,chairNight,chairHighlights,vertex,texture,ready} from './luz.js'
import {floorHead,parquet,floor} from './luzpista.js'
export {chairMap} from './luz.js'
// En el Palau toda la luz es artificial y está horneada en Blender.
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
const glow={ring:'vec3 night=vec3(1.7);',led:'vec3 night=outgoingLight*1.25;',glow:'vec3 night=outgoingLight*1.15;',cartel:'vec3 night=outgoingLight;'}
export function daylight(roots,draw){
 ready(draw)
 const found={}
 for(const root of roots)root.traverse(o=>{if(o.userData.shared)found[o.userData.shared]=o.material.map})
 const maps={uConcrete:{value:texture('hormigon')},uGrass:{value:null},uAround:{value:texture('entorno',false)},
  uFloor:{value:texture('suelo',false)},uParquet:{value:texture('parquet')},uBoards:{value:found.boards},uFace:{value:found.face},uShift:{value:found.boards.offset}}
 maps.uGrass.value=maps.uConcrete.value
 const amount={value:0,time:{value:0},context:{value:1},params:{value:new T.Vector4(0,0,0,0)}}
 const seen=new Set()
 for(const root of roots)root.traverse(o=>{
  const mat=o.material
  if(!mat||seen.has(mat)||mat.userData.skip)return
  seen.add(mat)
  const {kind='',chair,context}=mat.userData,ground=kind==='parquet'||kind==='suelo'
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
   shader.vertexShader=vertex(shader.vertexShader,head)
   const night=glow[kind]??(chair?'vec3 night=vec3(0.);'+chairNight:'')
   shader.fragmentShader=head+'uniform float uDay,uContext;\nvarying vec3 campWorld;\n#ifdef CAMP_SEAT\nvarying vec3 campUp,campFront,campBehind,campBack;\n#endif\n'+nightHead+(ground?floorHead:'')+shader.fragmentShader.replace('#include <opaque_fragment>',
    (kind==='concrete'?concrete:kind==='parquet'?parquet:kind==='suelo'?floor:'')+night+shading+(context?'\noutgoingLight*=uContext;':chair?chairHighlights:'')+
    '\noutgoingLight=clamp(outgoingLight,vec3(0.),vec3('+(glow[kind]?'6.':'1.')+'));\n#include <opaque_fragment>')
  }
 })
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
