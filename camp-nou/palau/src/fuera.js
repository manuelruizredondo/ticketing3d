// El Palau por fuera, de día y al anochecer. La geometría está en fachada.js y la luz
// viene horneada de Blender: dos colores por vértice y dos imágenes del suelo por hora.
// Se construye la primera vez que alguien pulsa «Exterior».
import * as T from 'three'
import {building,plaza,city,trees,foliage,people,cars,lamps,street,near,far} from './fachada.js'
import {artwork,tint} from './materials.js'
import {readNight} from './noche.js'
import {asset} from './assets.js'
const f=x=>Number(x).toFixed(3),box=a=>'vec4('+a.map(f)+')'
const common=`
uniform float uNoche;
uniform sampler2D uCercaDia,uCercaNoche,uLejosDia,uLejosNoche;
const vec3 SOL=vec3(.727,.601,-.330);
vec3 luz(vec3 c){return c*c*6.;}
// Luz que recibe el suelo en un punto; lod: cuánto se promedia alrededor.
vec3 suelo(vec2 p,float lod){
 vec4 a=${box(near)},b=${box(far)};
 vec2 u=(p-a.xy)/a.zw,v=(p-b.xy)/b.zw,e=min(u,1.-u);
 float k=smoothstep(0.,.03,min(e.x,e.y));
 vec3 d=mix(luz(textureLod(uLejosDia,v,lod*.4).rgb),luz(textureLod(uCercaDia,u,lod).rgb),k);
 vec3 n=mix(luz(textureLod(uLejosNoche,v,lod*.4).rgb),luz(textureLod(uCercaNoche,u,lod).rgb),k);
 return mix(d,n,uNoche);
}
`
const vertex=common+`
varying vec3 vC,vL,vP;varying vec2 vUv;
#ifdef SUELTO
 varying vec3 vN;
#else
 attribute vec4 dia,noche;
#endif
#ifndef USE_COLOR
 attribute vec3 color;
#endif
void main(){
 vUv=vec2(0.);
 #ifdef TEXTURA
  vUv=uv;
 #endif
 #ifdef SUELTO
  vec4 p=instanceMatrix*vec4(position,1.);vec3 at=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  vN=normalize(mat3(instanceMatrix)*normal);vC=color;
  #ifdef USE_INSTANCING_COLOR
   if(color.r<0.)vC=instanceColor;
  #endif
  vL=suelo(at.xz,4.5);
 #else
  vec4 p=vec4(position,1.);vC=color;vL=mix(luz(dia.rgb),luz(noche.rgb),uNoche);
 #endif
 vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
}`
const sky=`
float azar(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 cielo(vec3 d){
 float h=clamp(d.y,0.,1.);
 vec3 dia=mix(vec3(.72,.82,.93),vec3(.17,.36,.72),1.-exp(-h*2.6))+vec3(1.,.82,.55)*.35*pow(max(dot(d,SOL),0.),8.);
 vec3 noche=mix(vec3(.150,.215,.40),vec3(.018,.035,.115),1.-exp(-h*3.4));
 return mix(dia,noche,uNoche);
}
`
const kinds={
 mate:'c=vC*vL;',
 metal:`
  float gris=dot(vC,vec3(.4,.4,.2));
  // Al anochecer la piel refleja granate hacia Gol Sud y azul hacia el anexo.
  float t=smoothstep(-70.,85.,vP.x);
  vec3 tono=mix(mix(vec3(.50,.62,1.55),vec3(1.12,.98,1.12),smoothstep(0.,.55,t)),vec3(1.55,.52,.66),smoothstep(.55,1.,t));
  c=mix(vC*vL,gris*1.15*tono*vL,uNoche*.86);
  c+=cielo(r)*(.05+.45*pow(1.-nv,4.))*mix(.8,.55,uNoche)*smoothstep(0.,.5,vL.g);`,
 cubierta:`
  c=vC*vL*mix(1.,.42,uNoche);
  float t=smoothstep(66.,-14.,vP.x);
  vec3 luces=mix(vec3(.42,.085,.40),vec3(.56,.50,.86),t);
  c+=luces*uNoche*(.95+.20*smoothstep(-.2,1.,n.y))*(.9+.1*azar(floor(vP.xz/vec2(6.,2.5))));`,
 letra:'c=mix(vC*vL,vec3(.86,.60,.78)*(n.y>.6?.95:.32),uNoche);',
 vidrio:`
  float s=vP.x*.8+vP.z,planta=fract((vP.y-8.6)/4.2);
  float celda=azar(vec2(floor(s/3.4),floor((vP.y-8.6)/4.2)));
  vec3 dentro=mix(vec3(1.,.66,.34),vec3(1.,.86,.66),celda)*(.42+.62*celda)*(planta<.08?.15:mix(.55,1.15,planta));
  c=mix(vC*.5,dentro*.85,uNoche)+cielo(r)*(.10+.75*pow(1.-nv,4.))*mix(1.,.35,uNoche);`,
 led:'c=vC*mix(.92,1.,uNoche);brillo=mix(1.,2.1,uNoche);',
 linea:'c=mix(vC*.30,vec3(1.,.82,1.),uNoche);brillo=mix(1.,1.25,uNoche);',
 panel:'c=vC*vL+cielo(r)*.10*(1.-uNoche)+vec3(.10,.19,.46)*uNoche*mix(1.15,.45,smoothstep(8.6,26.,vP.y));',
 cartel:'vec4 foto=texture2D(uFoto,vUv);if(foto.a<.35)discard;c=foto.rgb/max(foto.a,.01)*mix(.92,1.05,uNoche);',
 suelo:`
  // Losas largas, con el tono de cada hilada algo distinto.
  vec2 q=vP.xz/vec2(12.,1.6);q.x+=.5*mod(floor(q.y),2.);
  vec2 w=fwidth(q)*1.2+.012,g=smoothstep(vec2(0.),w,min(fract(q),1.-fract(q)));
  float cerca=1.-smoothstep(.12,.7,max(w.x,w.y));
  c=vC*suelo(vP.xz,0.)*(1.+(azar(floor(q))-.5)*.07*cerca)*mix(1.,mix(.88,1.,min(g.x,g.y)),cerca);`,
 calle:'c=vC*suelo(vP.xz,0.)*(.94+.12*azar(floor(vP.xz*.5)));',
 marca:'c=vC*suelo(vP.xz,1.);',
 ciudad:`
  float u=abs(n.x)>.5?vP.z:vP.x;vec2 q=vec2(u/3.1,(vP.y-1.4)/3.05),w=fwidth(q),k=fract(q),cel=floor(q);
  vec2 m=smoothstep(vec2(.22,.24)-w,vec2(.22,.24)+w,k)*(1.-smoothstep(vec2(.78,.80)-w,vec2(.78,.80)+w,k));
  float hueco=mix(m.x*m.y,mix(.20,.28,uNoche),smoothstep(.35,.9,max(w.x,w.y)));
  float casa=azar(cel+floor(vP.xz/41.)*7.),enc=step(.76,casa);
  vec3 vidrio=mix(vec3(.12,.14,.17)*(vL+.25)+cielo(r)*.20,vec3(.016,.022,.045),uNoche);
  vec3 lampara=mix(vec3(1.,.58,.24),vec3(1.,.84,.62),fract(casa*7.))*(.35+.65*fract(casa*13.));
  c=vC*vL*mix(1.,.86,step(.9,k.y));
  c=mix(c,vidrio+lampara*enc*uNoche*.85,hueco);`,
 suelto:`
  float sol=max(dot(vN,SOL),0.),alto=.5+.5*vN.y;
  c=vC*vL*mix(.42+.85*sol+.18*alto,.55+.45*alto,uNoche);
  if(vC.r>1.){c=min(vC,vec3(1.));brillo=mix(1.,1.7,uNoche);}`
}
const fragment=kind=>common+sky+`
varying vec3 vC,vL,vP;varying vec2 vUv;
#ifdef SUELTO
 varying vec3 vN;
#endif
uniform sampler2D uFoto;
void main(){
 vec3 v=normalize(cameraPosition-vP),n=normalize(cross(dFdx(vP),dFdy(vP)));
 if(dot(n,v)<0.)n=-n;
 vec3 r=reflect(-v,n);float nv=clamp(dot(n,v),0.,1.),brillo=1.;
 vec3 c=vec3(0.);
 ${kinds[kind]}
 c=c/(1.+max(c-.70,0.)*.75)*brillo;
 float d=distance(cameraPosition,vP)*mix(.00082,.00160,uNoche);
 vec3 lejos=cielo(normalize(vec3(-v.x,max(-v.y,0.),-v.z)));
 // El terreno acaba a 720 m: antes de llegar ya es del color del horizonte.
 c=mix(lejos,c,exp(-d*d)*(1.-smoothstep(400.,690.,max(abs(vP.x),abs(vP.z)))));
 gl_FragColor=vec4(clamp(c,vec3(0.),vec3(4.)),1.);
 #include <colorspace_fragment>
}`
const load=name=>new T.TextureLoader().loadAsync(asset(name+'.webp')).then(t=>{t.colorSpace=T.NoColorSpace;t.anisotropy=8;return t})
const word=(crest,w,h,text)=>artwork(w,h,(c)=>{
 const k=h*.70,size=h*.50
 c.font='900 '+size+'px Arial';c.textBaseline='middle'
 const n=c.measureText(text).width,x=(w-n-k*1.2)/2
 if(crest)c.drawImage(crest,x,(h-k)/2,k*.98,k);c.fillStyle='#171a45';c.fillText(text,x+k*1.2,h*.53)
})
const signs=crest=>({
 crest:artwork(512,512,c=>{if(crest)c.drawImage(crest,8,2,496,508)}),
 name:word(crest,1536,375,'NOU PALAU'),
 club:artwork(1024,578,c=>{if(crest)c.drawImage(crest,392,40,240,246);c.fillStyle='#171a45';c.font='900 112px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('FC BARCELONA',512,400)})
})
// Une piezas de color liso en una sola malla. Un color negativo toma el de cada ejemplar.
const merge=list=>{
 const p=[],n=[],k=[]
 for(let [g,c] of list){g=g.index?g.toNonIndexed():g;p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)k.push(...c)}
 const g=new T.BufferGeometry()
 for(const [name,a] of [['position',p],['normal',n],['color',k]])g.setAttribute(name,new T.Float32BufferAttribute(a,3))
 return g
}
const cube=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z),OWN=[-1,-1,-1]
class Outside{
 constructor(view,crest){this.view=view;this.crest=crest;this.night=true;this.uniforms={uNoche:{value:1}}}
 ready(){return this.wait??=this.build().catch(e=>{this.wait=null;throw e})}
 material(kind,map){
  return new T.ShaderMaterial({uniforms:{...this.uniforms,uFoto:{value:map??null}},vertexShader:vertex,fragmentShader:fragment(kind),side:T.DoubleSide,defines:{...map&&{TEXTURA:1},...kind==='suelto'&&{SUELTO:1}}})
 }
 async build(){
  const [day,night,...maps]=await Promise.all([readNight(asset('fuera-dia.webp')),readNight(asset('fuera-noche.webp')),...['cerca-dia','cerca-noche','lejos-dia','lejos-noche'].map(load)])
  ;['uCercaDia','uCercaNoche','uLejosDia','uLejosNoche'].forEach((k,i)=>this.uniforms[k]={value:maps[i]})
  const group=this.group=new T.Group(),s=signs(this.crest)
  building(group,s);plaza(group,s);city(group)
  let at=0
  group.traverse(o=>{
   if(!o.isMesh)return
   const n=o.geometry.attributes.position.count,{userData:{kind},map}=o.material
   for(const [name,data] of [['dia',day],['noche',night]])o.geometry.setAttribute(name,new T.BufferAttribute(new Uint8Array(data.buffer,data.byteOffset+at*4,n*4),4,true))
   at+=n;o.material.dispose();o.material=this.material(kind,map)
  })
  if(day.length/4<at)console.warn('La luz del exterior no corresponde a esta geometría. Ejecuta blender/exterior.sh')
  this.props(group)
  const dome=new T.Mesh(new T.SphereGeometry(1500,32,24),new T.ShaderMaterial({uniforms:this.uniforms,side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
   fragmentShader:common+sky+`varying vec3 vD;
   float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(azar(i),azar(i+vec2(1.,0.)),f.x),mix(azar(i+vec2(0.,1.)),azar(i+vec2(1.,1.)),f.x),f.y);}
   void main(){
    vec3 d=normalize(vD);vec3 c=cielo(d);
    vec2 p=d.xz/(max(d.y,.02)+.12)*1.6;float n=ruido(p)*.5+ruido(p*2.1+3.)*.27+ruido(p*4.3+9.)*.15+ruido(p*9.+1.)*.08;
    c=mix(c,mix(vec3(.95,.96,.98),vec3(.12,.15,.29),uNoche),smoothstep(.52,.82,n)*smoothstep(.01,.22,d.y)*mix(.55,.35,uNoche));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`}))
  dome.frustumCulled=false;dome.renderOrder=-10;group.add(dome)
  group.visible=false
  this.view.scene.add(group)
 }
 props(group){
  const o=new T.Object3D(),suelto=this.material('suelto')
  const many=(geometry,list,put)=>{
   const m=new T.InstancedMesh(geometry,suelto,list.length)
   list.forEach((e,i)=>{o.rotation.set(0,0,0);o.scale.setScalar(1);const c=put(e);o.updateMatrix();m.setMatrixAt(i,o.matrix);if(c)m.setColorAt(i,c)})
   group.add(m)
  }
  const tone=[['#2f4a1c','#3c5a24','#4a672c','#587234'],['#a8661a','#b97c22'],['#8a1d1a','#9c2a22']]
  many(merge([[new T.IcosahedronGeometry(1,1),OWN]]),foliage(),([x,y,z,w,h,a,t,k])=>{o.position.set(x,y,z);o.scale.set(w,h,w);o.rotation.set(a,a*1.7,0);return tint(tone[t][Math.floor(a*7)%tone[t].length],k*.95)})
  many(merge([[new T.CylinderGeometry(.13,.2,1,5,1,true).translate(0,.5,0),[.12,.09,.06]]]),trees(),([x,y,z,h])=>{o.position.set(x,y,z);o.scale.set(1,h*.6,1)})
  many(merge([[cube(.32,.84,.2,0,.42,0),[.035,.04,.06]],[cube(.44,.62,.24,0,1.14,0),OWN],[new T.IcosahedronGeometry(.13,1).translate(0,1.6,0),[.48,.30,.21]]]),people(),([x,y,z,a,k,c])=>{o.position.set(x,y,z);o.rotation.y=a;o.scale.setScalar(k);return tint(c)})
  many(merge([[cube(4.4,.62,1.8,0,.62,0),OWN],[cube(2.3,.5,1.55,-.2,1.16,0),[.03,.035,.045]],...[-1.35,1.35].flatMap(x=>[-.86,.86].map(z=>[cube(.62,.6,.2,x,.32,z),[.015,.015,.018]])),...[-.6,.6].map(z=>[cube(.08,.16,.4,2.2,.66,z),[2,1.9,1.6]]),...[-.6,.6].map(z=>[cube(.08,.14,.4,-2.2,.7,z),[1.4,.04,.03]])]),cars(),([x,z,a,c])=>{o.position.set(x,street,z);o.rotation.y=a;return tint(c)})
  many(merge([[cube(.12,1,.12,0,.5,0),[.09,.095,.11]],[cube(.9,.02,.45,0,1,0),[1.6,1.25,.8]]]),lamps(),([x,y,z,h])=>{o.position.set(x,y,z);o.scale.set(1,h,1)})
 }
 show(on){if(this.group)this.group.visible=on}
 // Pasa del día a la noche en medio segundo.
 toggle(){
  this.night=!this.night
  const u=this.uniforms.uNoche,from=u.value,to=this.night?1:0,t0=performance.now(),id=this.turn=(this.turn??0)+1
  const go=()=>{if(id!==this.turn)return;const k=Math.min(1,(performance.now()-t0)/600);u.value=from+(to-from)*k*k*(3-2*k);this.view.draw();if(k<1)requestAnimationFrame(go)}
  go()
 }
}
export const outdoors=(view,crest)=>new Outside(view,crest)
