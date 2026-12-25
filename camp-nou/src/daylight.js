import * as T from 'three'
import {rings,lips} from './sun.js'

const [upper,lower]=rings.map(row=>row.map(v=>v.toFixed(2)))


// Integral analítica del tramo de aire iluminado. El rayo de cámara se
// recorta contra el volumen que proyecta el óculo en la dirección del sol.
const rimTests=lips.map(row=>'  if(p.y<'+row[0].toFixed(3)+') light*=throughTier(p,vec4('+row.map(v=>v.toFixed(7)).join(',')+'));').join('\n')
const volume=`
uniform float uDay;
uniform vec4 uSolar;
uniform float uSunUp;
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
 outgoingLight*=mix(flood,lit,day);
 float litAir=scatter(cameraPosition,p)*.00077*uSunUp;
 outgoingLight+=mix(.17,1.,uDay)*(mix(vec3(1.,.882,.641),vec3(1.4,.615,.29),sunset)*litAir+vec3(.028,.039,.079)*farHaze*(.45+.55*day));
`
// En planos cortos el plástico rojo y el amarillo del mosaico se
// saturan bajo el sol. Se comprimen las altas luces conservando el tono.
const chairHighlights=`
 float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
 outgoingLight/=1.+.95*max(0.,peak-.54);
`
export function daylight(root){
 const amount={value:0,context:{value:1},params:{value:new T.Vector4(0,0,1,0)},up:{value:1},axis:{value:new T.Vector3(0,1,0)}}
 root.traverse(o=>{
  const mat=o.material
  if(!mat||mat.transparent)return
  mat.customProgramCacheKey=()=>mat.userData.context?'sector-surroundings':mat.userData.chair?'seat-shell':'camp-geometry'
  mat.onBeforeCompile=shader=>{
   shader.uniforms.uDay=amount
   shader.uniforms.uContext=amount.context
   shader.uniforms.uSolar=amount.params
   shader.uniforms.uSunUp=amount.up
   shader.vertexShader='varying vec3 campWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 campPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     campPosition=instanceMatrix*campPosition;
    #endif
    campWorld=(modelMatrix*campPosition).xyz;
   `)
   shader.fragmentShader='uniform float uContext;\n'+volume+shader.fragmentShader.replace('#include <opaque_fragment>',shading+(mat.userData.context?'\noutgoingLight*=uContext;':mat.userData.chair?chairHighlights:'')+'\n#include <opaque_fragment>')
  }
 })
 return amount
}
export function sky(scene,light,ready){
 const texture=new T.TextureLoader().load(window.CAMP_ASSETS?.cielo||'assets/cielo.webp',ready)
 texture.colorSpace=T.SRGBColorSpace
 const sphere=new T.Mesh(new T.SphereGeometry(1100,80,48),new T.MeshBasicMaterial({map:texture,side:T.BackSide,depthWrite:false,fog:false}))
 sphere.material.onBeforeCompile=shader=>{
  shader.uniforms.uSolar=light.params
  shader.uniforms.sunAxis=light.axis
  shader.vertexShader='varying vec3 skyDir;\n'+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nskyDir=mat3(modelMatrix)*position;')
  shader.fragmentShader='varying vec3 skyDir;\nuniform vec4 uSolar;\nuniform vec3 sunAxis;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float horizon=1.-smoothstep(.48,.608,vMapUv.y);
   vec3 dir=normalize(skyDir);
   float cosine=max(dot(dir,sunAxis),0.);
   vec3 blue=mix(diffuseColor.rgb*1.1+vec3(.028,.045,.089),vec3(.57,.76,.98),.75*horizon);
   vec3 dusk=vec3(.12,.17,.34)+vec3(1.35,.395,.08)*exp(-4.*abs(dir.y))*(.36+.64*cosine);
   vec3 night=vec3(.003,.007,.033)+vec3(.017,.029,.06)*horizon;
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
 const shell=[],lamps=[]
 roof.traverse(o=>{
  if(o===boards.mesh)return
  if(o.isSprite)lamps.push(o)
  else if(o.material)shell.push(o.material)
 })
 return sun=>{
  const {day,warm,x,y,z,dx,dz}=sun
  amount.params.value.set(dx,dz,day,warm)
  amount.up.value=Math.min(1,Math.max(0,y*9))
  amount.axis.value.set(x,y,z)
  for(const mat of shell)mat.color.setRGB(.085+.915*day,.128+.872*day-.21*warm*day,.246+.754*day-.37*warm*day)
  for(const lamp of lamps)lamp.material.opacity=.28+(1-day)*.72
  view.haze.color.setRGB(.024+.61*day,.036+.704*day,.082+.78*day)
  view.facadeTint=new T.Color().setRGB(.28+.72*day,.37+.63*day-.12*warm,.59+.41*day-.22*warm)
  facade.material.color.copy(view.facadeTint).multiplyScalar(cap.visible?.62:1)
  view.chairs.sun.position.set(75*x,Math.max(7,75*y),75*z)
  view.chairs.sun.intensity=.7+1.33*day
  view.draw()
 }
}
