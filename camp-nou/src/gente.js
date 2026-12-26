import * as T from 'three'
import data from './persona.js'
// Público de las gradas. Una única persona, modelada en Blender en cinco posturas
// (blender/6_gente.py): cerca de la butaca se dibuja en 3D y el resto son láminas que
// siempre miran a la cámara, con la imagen de esa persona vista desde ocho lados.
//
// Ropa, pelo, piel y postura salen de la posición de la butaca, así que cada
// persona es la misma en 3D y en lámina. La luz es la de su butaca.
// Partes: 0 camiseta, 1 piel, 2 pelo, 3 pantalón, 4 melena, 5 bufanda, 6 manga, 7 calzado.
const views=8,cell=[96,192],wide=1.05,tall=2.1
const bytes=(text,Type)=>{const s=atob(text),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return new Type(b.buffer)}
// La persona mira hacia -Z, como la butaca. Medidas en metros desde el suelo.
export function person(pose){
 const d=data[pose],g=new T.BufferGeometry(),pos=Float32Array.from(bytes(d.p,Int16Array),v=>v/15000)
 const c=bytes(d.c,Uint8Array),n=pos.length/3,part=new Float32Array(n),shade=new Float32Array(n)
 for(let i=0;i<n;i++){part[i]=c[i*2];shade[i]=c[i*2+1]/255}
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('normal',new T.BufferAttribute(bytes(d.n,Int8Array),3,true))
 g.setAttribute('parte',new T.BufferAttribute(part,1))
 g.setAttribute('sombra',new T.BufferAttribute(shade,1))
 g.setIndex(new T.BufferAttribute(bytes(d.i,Uint16Array),1))
 return g
}
// Imagen con las posturas en filas y los giros en columnas. Guarda qué parte es
// cada píxel, no su color: rojo la camiseta, verde la piel, los dos la manga y azul
// lo demás. Las cinco filas de arriba repiten las posturas con melena.
function portraits(renderer,shapes){
 const target=new T.WebGLRenderTarget(cell[0]*views,cell[1]*shapes.length*2,{samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:4})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-wide/2,wide/2,tall,0,.1,10)
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{melena:{value:0}},
  vertexShader:'attribute float parte,sombra;uniform float melena;varying float vP,vS;varying vec3 vN;void main(){vP=parte;vS=sombra;vN=normal;bool sobra=parte>4.5&&parte<5.5||parte>3.5&&parte<4.5&&melena<.5;gl_Position=sobra?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float vP,vS;varying vec3 vN;void main(){float k=vS*(.8+.2*normalize(vN).y);gl_FragColor=vec4(vP<.5?vec3(k,0.,0.):vP<1.5?vec3(0.,k,0.):vP>5.5&&vP<6.5?vec3(k,k,0.):vec3(0.,0.,k),1.);}'})
 const mesh=new T.Mesh(shapes[0],mat);scene.add(mesh)
 const old=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear
 renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.autoClear=false
 ;[...shapes,...shapes].forEach((g,j)=>{
  mesh.geometry=g;mat.uniforms.melena.value=+(j>=shapes.length)
  for(let i=0;i<views;i++){
   const a=i*2*Math.PI/views
   cam.position.set(Math.sin(a)*4,0,-Math.cos(a)*4);cam.lookAt(0,0,0);cam.updateMatrixWorld()
   target.viewport.set(i*cell[0],j*cell[1],...cell);target.scissor.copy(target.viewport);target.scissorTest=true
   renderer.setRenderTarget(target);renderer.render(scene,cam)
  }
 })
 target.scissorTest=false;target.viewport.set(0,0,target.width,target.height)
 renderer.setRenderTarget(old);renderer.setClearColor(color,alpha);renderer.autoClear=auto
 mat.dispose()
 return target.texture
}
// Quién se sienta en cada sitio. `azar` da cuatro números entre 0 y 1.
const who=`
uniform float uLleno,uHinchas,uReloj;uniform vec4 uOjo;
varying vec3 vRopa,vRopa2,vPiel,vPelo,vPierna;varying float vManga;
vec4 azar(vec3 p){
 vec4 q=fract(vec4(p.xzyx)*vec4(.1031,.1030,.0973,.1099)*7.3);
 q+=dot(q,q.wzxy+33.33);
 return fract((q.xxyz+q.yzzw)*q.zywx);
}
void vestir(vec4 h,vec4 g){
 float t=h.y;
 if(t<uHinchas){vRopa=vec3(.022,.055,.33);vRopa2=vec3(.34,.010,.055);}
 else{
  t=(t-uHinchas)/(1.-uHinchas);
  vRopa=t<.24?vec3(.016,.022,.062):t<.46?vec3(.014,.014,.017):t<.58?vec3(.62,.61,.58):t<.70?vec3(.17,.175,.19):t<.79?vec3(.36,.016,.03):t<.86?vec3(.62,.36,.028):t<.95?vec3(.055,.11,.25):vec3(.05,.13,.075);
  vRopa*=.7+.6*g.x;vRopa2=vRopa;
 }
 vPiel=mix(vec3(.60,.34,.22),vec3(.17,.080,.045),g.y*g.y);
 vPelo=g.z<.62?vec3(.016,.011,.009):g.z<.82?vec3(.085,.040,.018):g.z<.92?vec3(.34,.20,.075):vec3(.36,.35,.34);
 vManga=fract(g.x*17.+h.w*5.)<.62?1.:0.;
 vPierna=g.w<.5?vec3(.030,.050,.105):vec3(.022,.022,.026);
}
bool melena(vec4 g){return fract(g.y*31.+g.z*13.)<.44;}
bool falta(vec4 h){return h.x>uLleno*.955;}
// La postura cambia cada pocos segundos; la mayoría está sentada sin más.
float postura(vec4 h,vec4 g){
 float turno=fract(g.x+floor(uReloj*.22+h.z*9.)*.618034);
 #ifdef DE_PIE
  return turno<.55?3.:4.;
 #else
  return turno<.80?0.:turno<.955?1.:2.;
 #endif
}
float mecerse(vec4 h,float pose){return (pose==4.||pose==2.?.035:.006)*sin(uReloj*(pose==4.||pose==2.?7.:1.3)+h.w*40.);}
`
const cloth=`
varying vec3 vRopa,vRopa2,vPiel,vPelo,vPierna;varying float vManga;
vec3 tela(float x){return mix(vRopa,vRopa2,smoothstep(-.35,.35,sin(x*44.)));}
`
export class Crowd{
 constructor(scene,chairs,renderer,lit,{fans=.42}={}){
  this.chairs=chairs;this.scene=scene;this.lit=lit
  this.group=new T.Group();this.group.visible=false;scene.add(this.group)
  this.uniforms={uLleno:{value:0},uHinchas:{value:fans},uReloj:{value:0},uOjo:{value:new T.Vector4(0,-99,0,0)}}
  this.shapes=[0,1,2,3,4].map(person)
  this.map=portraits(renderer,this.shapes)
  const card=new T.BufferGeometry()
  card.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
  card.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));card.setIndex([0,1,2,0,2,3])
  this.card=card
  const mat=this.sheet('gente')
  this.far=[]
  for(const b of chairs.groups.values()){
   // Comparte con la butaca su sitio y su luz.
   const g=new T.BufferGeometry();g.setIndex(card.index);Object.assign(g.attributes,card.attributes)
   for(const n of ['luzArriba','luzFrente','luzDetras'])g.setAttribute(n,b.far.attributes[n])
   const m=new T.InstancedMesh(g,mat,b.end-b.start)
   m.instanceMatrix=b.mesh.instanceMatrix;m.boundingSphere=b.mesh.boundingSphere.clone();m.boundingSphere.radius+=1
   m.userData.lit=lit;m.userData.l=b.l;m.userData.s=b.s
   this.far.push(m);this.group.add(m)
  }
  // Personas en 3D, en las tres posturas sentadas. Cada postura descarta a quien no le toca.
  this.most=230;this.radius=5
  this.nearLight=[0,1,2].map(()=>new Uint8Array(this.most*3))
  this.near=[0,1,2].map(i=>{
   const g=this.shapes[i].clone()
   ;['luzArriba','luzFrente','luzDetras'].forEach((n,k)=>g.setAttribute(n,new T.InstancedBufferAttribute(this.nearLight[k],3,true)))
   const m=new T.InstancedMesh(g,this.solid('gente3d'+i,i),this.most)
   m.count=0;m.frustumCulled=false;m.userData.lit=lit
   this.group.add(m)
   return m
  })
  this.up=null
 }
 // Público de pie, fuera de las butacas. Cada sitio: {x,y,z,nx,nz}, de espaldas a (nx,nz).
 stand(list){
  const at=new Float32Array(list.length*16),dark=()=>[0,1,2].map(()=>new Uint8Array(list.length*3)),o=new T.Object3D(),all=new T.Group()
  list.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.rotation.set(0,Math.atan2(p.nx,p.nz),0);o.updateMatrix();o.matrix.toArray(at,i*16)})
  const light=(g,arrays)=>{['luzArriba','luzFrente','luzDetras'].forEach((n,k)=>g.setAttribute(n,new T.InstancedBufferAttribute(arrays[k],3,true)));return g}
  const mesh=(g,mat,n)=>{const m=new T.InstancedMesh(g,mat,n);m.frustumCulled=false;m.userData.lit=this.lit;all.add(m);return m}
  mesh(light(this.card.clone(),dark()),this.sheet('gente-pie',true),list.length).instanceMatrix.array.set(at)
  const near=[3,4].map(i=>{const m=mesh(light(this.shapes[i].clone(),dark()),this.solid('gente3d'+i,i,true),list.length);m.count=0;return m})
  this.group.add(all);this.up={at,near,all}
 }
 standing(on){if(this.up)this.up.all.visible=on}
 // Lámina que gira hacia la cámara.
 sheet(kind,standing=false){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide});mat.alphaToCoverage=true;mat.userData.kind=kind
  const rows=this.shapes.length
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,this.uniforms,{uGente:{value:this.map}})
   shader.vertexShader=(standing?'#define DE_PIE\n':'')+who+'varying vec2 vLamina;varying float vAncho;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 sitio=instanceMatrix[3].xyz,ladoX=instanceMatrix[0].xyz,ladoZ=instanceMatrix[2].xyz;
    vec4 h=azar(sitio),g=azar(sitio.zyx+3.7);
    vestir(h,g);
    vec3 hacia=cameraPosition-sitio;hacia.y=0.;hacia=normalize(hacia+vec3(1e-4,0.,0.));
    float giro=atan(dot(hacia,normalize(ladoX)),-dot(hacia,normalize(ladoZ)));
    float col=mod(floor(giro*${(views/(2*Math.PI)).toFixed(6)}+.5),${views}.);
    float pose=postura(h,g);
    vLamina=vec2((position.x+.5+col)/${views}.,(position.y+pose+(melena(g)?${rows}.:0.))/${rows*2}.);
    vAncho=position.x*${wide.toFixed(2)};
    vec3 lugar=vec3(hacia.z,0.,-hacia.x)*position.x*${wide.toFixed(2)}+vec3(0.,position.y*${tall.toFixed(2)}*(.95+.09*h.w)+mecerse(h,pose),0.);
    if(falta(h)||distance(sitio+vec3(0.,1.24,0.),uOjo.xyz)<uOjo.w)lugar=vec3(0.);
    vec3 transformed=vec3(dot(lugar,ladoX)/dot(ladoX,ladoX),lugar.y,dot(lugar,ladoZ)/dot(ladoZ,ladoZ));
   `).replace('#include <fog_vertex>',`#include <fog_vertex>
    #ifdef CAMP_SEAT
     campNight=(campUp*.42+mix(campFront,campBehind,smoothstep(-.4,.4,dot(hacia,campBack)))*.62)*1.45;
    #endif`)
   shader.fragmentShader='uniform sampler2D uGente;varying vec2 vLamina;varying float vAncho;'+cloth+shader.fragmentShader.replace('#include <map_fragment>',`
    vec4 foto=texture2D(uGente,vLamina);
    float borde=clamp((foto.a-.42)/max(fwidth(foto.a),.02)+.5,0.,1.);
    if(borde<.04)discard;
    float manga=min(foto.r,foto.g);
    vec3 tono=((foto.r-manga)*tela(vAncho)+(foto.g-manga)*vPiel+manga*mix(vPiel,tela(vAncho),vManga)+foto.b*(fract(vLamina.y*${rows*2}.)>${(1.0/tall).toFixed(3)}?vPelo:vPierna))/max(foto.a,.05);
    diffuseColor=vec4(tono,borde);
   `)
  }
  return mat
 }
 // Persona en 3D. Solo se ven las que tienen la postura `pose`.
 solid(kind,pose,standing=false){
  const mat=new T.MeshBasicMaterial();mat.userData.kind=kind
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,this.uniforms)
   shader.vertexShader=(standing?'#define DE_PIE\n':'')+who+'attribute float parte,sombra;varying float vParte,vSombra;varying vec3 vCuerpo;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 sitio=instanceMatrix[3].xyz;
    vec4 h=azar(sitio),g=azar(sitio.zyx+3.7);
    vestir(h,g);
    vParte=parte;vCuerpo=position;vSombra=sombra;
    vec3 transformed=position;
    transformed.y*=.95+.09*h.w;transformed.y+=mecerse(h,${pose}.)*smoothstep(.3,.9,position.y);
    // Cada cual mira un poco hacia su lado.
    float t=(g.x-.5)*.5*smoothstep(.95,1.12,position.y);
    transformed.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*transformed.xz;
    // La melena es de algunos y la bufanda, de parte de la afición.
    bool quitar=parte>3.5&&parte<4.5&&!melena(g)||parte>4.5&&parte<5.5&&!(h.y<uHinchas&&g.x<.5);
    if(quitar||falta(h)||postura(h,g)!=${pose}.)transformed=vec3(0.);
   `)
   shader.fragmentShader='varying float vParte,vSombra;varying vec3 vCuerpo;'+cloth+shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 punto=vec3(.34,.010,.055);
    vec3 tono=vParte<.5?tela(vCuerpo.x):vParte<1.5?vPiel:vParte<2.5?vPelo:vParte<3.5?vPierna:vParte<4.5?vPelo:vParte<5.5?(sin(vCuerpo.y*62.)>0.?punto:vec3(.022,.055,.33)):vParte<6.5?mix(vPiel,vRopa,vManga):vec3(.10);
    diffuseColor=vec4(tono*(.25+.85*vSombra)*mix(.6,1.,smoothstep(.2,.95,vCuerpo.y)),1.);
   `)
  }
  return mat
 }
 // Coloca a la gente de alrededor de unos ojos. `free` son las butacas del grupo.
 around(eye,free=()=>false){
  const m=this.chairs.mesh.instanceMatrix.array,R=this.radius,light=this.chairs.light
  let k=0
  for(const {start,end,l,s,mesh} of this.chairs.groups.values()){
   if(mesh.boundingSphere.center.distanceTo(eye)>mesh.boundingSphere.radius+R||mesh.userData.gone)continue
   for(let i=start;i<end&&k<this.most;i++){
    const x=m[i*16+12]-eye.x,y=m[i*16+13]+1.24-eye.y,z=m[i*16+14]-eye.z,d=x*x+y*y+z*z
    if(d>R*R||d<.09||free(l,s,this.chairs.ids[i]>>8,this.chairs.ids[i]&255))continue
    for(const n of this.near)n.instanceMatrix.array.set(m.subarray(i*16,i*16+16),k*16)
    for(let j=0;j<3;j++)this.nearLight[j].set(light[j].subarray(i*3,i*3+3),k*3)
    k++
   }
  }
  for(const n of this.near){
   n.count=k;n.instanceMatrix.needsUpdate=true
   for(const a of ['luzArriba','luzFrente','luzDetras'])n.geometry.attributes[a].needsUpdate=true
  }
  this.uniforms.uOjo.value.set(eye.x,eye.y,eye.z,R)
  if(!this.up?.all.visible)return
  const {at,near}=this.up;let n=0
  for(let i=0;i<at.length;i+=16){
   if(Math.hypot(at[i+12]-eye.x,at[i+13]+1.24-eye.y,at[i+14]-eye.z)>R)continue
   for(const g of near)g.instanceMatrix.array.set(at.subarray(i,i+16),n*16)
   n++
  }
  for(const g of near){g.count=n;g.instanceMatrix.needsUpdate=true}
 }
 // Sectores sin público, por ejemplo los que quedan detrás de un escenario.
 only(open){for(const m of this.far)m.visible=open(m.userData.l,m.userData.s)}
 // La grada se llena poco a poco. Devuelve si queda movimiento.
 step(goal,dt,time,instant){
  const u=this.uniforms.uLleno
  this.uniforms.uReloj.value=time
  const next=instant?goal:goal>u.value?Math.min(goal,u.value+dt/1100):Math.max(goal,u.value-dt/260)
  const moving=next!==u.value
  u.value=next;this.group.visible=next>.001
  return moving
 }
}
