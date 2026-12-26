import {N,step,axes} from './layout.js'
import {P,tint,artwork,batch,sprite,spotify} from './materials.js'
import * as T from 'three'

function gateMap(crest){
 return artwork(2048,1024,(c,w,h)=>{
  for(let i=0;i<16;i++){
   c.save();c.translate(i%4*512,Math.floor(i/4)*256)
   c.fillStyle='#b8b2ae';c.fillRect(0,0,512,256)
   for(let j=1;j<255;j+=6){c.fillStyle='#9e9895';c.fillRect(0,j,512,1)}
   c.fillStyle='#e3ded8';c.fillRect(8,126,496,126)
   c.fillStyle='#23222b';c.fillRect(14,142,484,114)
   for(let j=18;j<490;j+=22){
    c.fillStyle='#4b4a57';c.fillRect(j,150,19,108);c.fillStyle='#353443';c.fillRect(j,166,19,92)
   }
   c.fillStyle='#c40831';c.font='900 106px Arial';c.textAlign='right'
   c.fillText(i+1,493,113)
   c.font='900 21px Arial';c.fillText('PORTA',350,44)
   const gr=c.createLinearGradient(22,0,232,0)
   gr.addColorStop(0,'#770938');gr.addColorStop(.4,'#102e85');gr.addColorStop(.68,'#092675');gr.addColorStop(1,'#76052c')
   c.fillStyle=gr;c.fillRect(15,9,242,108)
   c.drawImage(crest,111,21,50,51)
   c.fillStyle='white';c.font='700 14px Arial';c.textAlign='center';c.fillText('FC BARCELONA',136,95)
   c.restore()
  }
 })
}
export function exterior(group,lights,crest){
 const b=batch(group),open=batch(group,gateMap(crest))
 const grey='#ded8d2'
 const exposure=u=>.52+.65*Math.max(0,-Math.cos(u*step-.57))
 const band=(d,y,d1,y1,c)=>b.band(d,y,d1,y1,u=>tint(c,exposure(u)))
 band(53,-.42,53,8.7,'#292734')
 band(54,0,61,6.12,'#45404c')
 for(let j=0;j<3;j++){
  const h=7.1+j*17.24,top=17.88+j*17.24,o=74.1+j*1.48,d=[54.6,59.8,65.94][j]
  // Lamas radiales en tres vuelos de canto blanco con una galería libre sobre cada uno.
  const n=N*24
  b.band(d,h,o,top,(u,v,i)=>{
   const f=.74*Math.cos(4*u*step+.55*j)+.24*Math.cos(13*u*step-.58*j)+.46*Math.sin(i*12.764)
   const col=(j===0?f<-.94?'#692045':f>.54?'#ff3039':'#f51632':j===1?f<-.28?'#332062':f>.3?'#af1645':'#781741':f<-.55?'#9c173e':f>.51?'#1d2379':'#302975')
   const t=exposure(u)
   return [tint(col,t*.35),tint(col,t*.52),tint(col,t*1.27),tint(col,t*1.92)]
  },{n})
  for(let i=0;i<n;i++){
   const u=i*N/n,t=exposure(u)
   const f=.0051
   const x=P(u,d+.13,h-.17),y=P(u,o+.11,top-.12)
   b.quad(P(u,d-.01,h),x,y,P(u,o,top),['#201428','#463643','#382736','#362439'])
   b.quad(x,P(u+f,d+.13,h-.17),P(u+f,o+.11,top-.12),y,[tint('#8e8592',t),tint('#9c878f',t),tint('#e0d9d5',t),tint('#f6ede6',t)])
  }
  band(d-1.6,h,d,h,'#4c454f')
  band(o-.13,top-.18,o+.31,top-.06,'#797785')
  b.band(o+.31,top-.06,o+.31,top+.51,u=>tint('#fffaf1',.84+exposure(u)*.37))
  b.band(o+.31,top+.51,d+.16,top+.51,['#aeaaac','#aeaaac','#373340','#373340'])
  band(o+.32,top+.49,o+.32,top+.57,'#fffdfa')
  const recess=j===2?70.71:d+1.6
  if(j<2)b.band(recess,top+.5,recess,top+7.96,(u,v,i)=>{
   let col=tint(i%9<3?'#545664':i%9<7?'#252430':'#393744',exposure(u))
   return [col,col,tint(col,.17),tint(col,.17)]
  },{n:N*11})
  if(j===2){
   band(70.25,52.43,77.13,52.43,'#2c3754')
   band(70.28,52.35,70.28,53.42,'#293654')
   band(70.29,53.37,70.29,53.49,'#c7cde0')
   band(76.36,52.61,76.36,54.1,'#213859')
  }
  const front=o-.15
  for(const z of [.63,1.52])band(front,top+z,front,top+z+.052,'#ecdfda')
  for(let i=0;i<N*14;i++){
   const u=i/14
   b.beam(P(u,front,top+.52),P(u,front,top+1.52),.038,'#e5e3e3')
  }
  for(let i=0;i<N*2;i++){
   const u=i*.5+.25,t=exposure(u),x=axes(u,d+5),rot=Math.atan2(x.tz,x.tx)
   const start=j===0?-.3:h-5.97,end=h+(j===2?4.98:3.85)
   if(j===0){
    if(i%6!==0&&i%6!==5){
     const p=axes(u,62)
     b.box(p.x,5.48,p.z,1.24,11.59,3.8,tint('#bdb5af',t),rot)
     b.beam(P(u,55.8,.2),P(u,55.8,8.2),.5,tint('#5c5152',t))
    }
   }else if(i%3===0){
    const a=axes(u,d+2.25)
    b.box(a.x,h-2.47,a.z,5.66,8.05,3.14,tint('#8c8080',t),rot)
   }else{
    b.box(x.x,(end+start)*.5,x.z,.84,end-start,2.12,tint('#908886',t*.74),rot)
   }
   if(j<2){
    b.beam(P(u,front-.22,top+.48),P(u+.5,front-.22,top+.48),.064,'#f1e7de')
   }
  }
 }
 for(let i=0;i<16;i++){
  const u=i*3,door=axes(u,62.2),rot=Math.atan2(door.tz,door.tx)
  b.box(door.x,5.3,door.z,15.93,11.31,7.61,tint(grey,exposure(u)),rot)
  const k=(i+11)%16
  const p=(s,h)=>[door.x+door.tx*s+door.nx*3.86,h,door.z+door.tz*s+door.nz*3.86]
  open.quad(p(7.86,.02),p(-7.86,.02),p(-7.86,10.91),p(7.86,10.91),tint('#fffaf3',.66+exposure(u)*.45),(k%4)/4,.75-Math.floor(k/4)/4,(k%4+1)/4,1-Math.floor(k/4)/4)
  for(let a=-7;a<=7;a+=2){
   b.beam(p(a,0),p(a,1.18),.055,'#78787f')
   const f=p(a,1.18);b.beam(f,[f[0]+door.nx*3,1.18,f[2]+door.nz*3],.052,'#dcd6d5')
  }
 }
 const sign=artwork(2048,156,(c,w,h)=>{
  spotify(c,82,80,68,'#fffcf4','#1d1b3d')
  c.fillStyle='#fffcfb';c.font='900 139px Arial';c.textBaseline='middle'
  c.fillText('SPOTIFY  CAMP  NOU',195,91,1632)
  c.drawImage(crest,1812,6,141,144)
 })
 const letters=batch(group,sign)
 for(const i of [0,24]){
  letters.band(76.16,35.61,76.16,39.46,'#fffefa',{start:i+1.66,end:i-1.66,n:48})
  b.band(75.69,35.51,75.69,35.76,'#e1e9ed',{start:i+1.68,end:i-1.68,n:40})
 }
 let m=letters.finish().material
 m.alphaTest=.27
 open.finish()
 const facade=b.finish()
 facade.material.onBeforeCompile=shader=>{
  shader.vertexShader="varying vec3 locationCamp;\n"+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nlocationCamp=position;')
  shader.fragmentShader='varying vec3 locationCamp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
   vec3 world=locationCamp;
   float deck=mod(world.y-.9,17.24);
   float ao=1.-.41*smoothstep(1.7,5.9,deck)*(1.-smoothstep(6.7,11.5,deck));
   float ground=.48+.52*smoothstep(-.25,1.75,world.y);
   float edgeLight=1.+.091*cos(.16*world.x+world.z*.057);
   outgoingLight*=ao*ground*edgeLight;
   #include <opaque_fragment>
  `)
 }
 return facade
}

// De noche la plaza solo recibe el resplandor de la fachada y las farolas.
export const dusk={value:1}
// Plaza, alcorques y manzanas de fondo. Semilla fija para que el entorno no cambie al girar.
export function plaza(group){
 const b=batch(group)
 let seed=762
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const stone=artwork(512,512,(c,w,h)=>{
  for(let i=0;i<12;i++)for(let j=0;j<12;j++){
   let l=72+rnd()*5
   c.fillStyle='hsl(32 16% '+l+'%)';c.fillRect(i*43,j*43,44,44)
   c.fillStyle='#47414a49';c.fillRect(i*43,j*43,1,44);c.fillRect(i*43,j*43,44,1)
  }
 })
 const ground=batch(group,stone)
 for(let i=0;i<11;i++){
  let d=50+i*10
  ground.band(d,-.33,d+10,-.33,'#fffaf5',{repeat:104})
 }
 // Se proyecta el contorno del alero sobre la plaza con la misma dirección solar
 // que entra en el campo. La penumbra crece con la altura de cada voladizo.
 const pavement=ground.finish()
 pavement.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 plazaPoint;\n'+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nplazaPoint=position;')
  shader.uniforms.uDusk=dusk
  shader.fragmentShader='uniform float uDusk;\nvarying vec3 plazaPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 world=plazaPoint.xz;
   float away=length(world*vec2(.94,1.));
   vec3 lamp=vec3(1.,.72,.42)*pow(max(0.,1.-length(fract(world/26.)-.5)*1.7),3.)*.34;
   vec3 spill=vec3(1.,.20,.30)*exp(-max(0.,away-78.)*.034)*.55+vec3(.16,.20,.62)*exp(-max(0.,away-78.)*.012)*.42;
   outgoingLight*=mix(vec3(.045,.055,.11)+lamp+spill,vec3(1.),uDusk);
   vec2 sun=vec2(.51,-.249);
   vec2 q=abs((world-60.*sun)/vec2(140.5,121.3));
   vec2 v=abs((world-18.*sun)/vec2(137.65,118.4));
   float r=pow(pow(q.x,2.38)+pow(q.y,2.38),1./2.38);
   float t=pow(pow(v.x,2.42)+pow(v.y,2.42),1./2.42);
   float shade=min(smoothstep(.988,1.012,r),smoothstep(.995,1.005,t));
   float join=smoothstep(.93,1.04,length(world/vec2(130.,111.)));
   outgoingLight*=mix(vec3(.35,.38,.48),vec3(1.11,1.055,1.),shade)*(.48+.52*join);
   #include <opaque_fragment>
  `)
 }
 b.box(0,-1.34,0,1600,.6,1600,'#aaa79f')
 b.band(119,-.3,136,-.3,'#696870')
 for(const d of [119.75,125.5,130.3,135.4])b.band(d,-.28,d+.12,-.28,'#e3dacd')
 for(let i=0;i<192;i++){
  let u=i/4
  b.band(127.6,-.26,127.75,-.26,'#e1dbd6',{n:1,start:u,end:u+.122})
 }
 const shadows=artwork(128,128,c=>{
  const g=c.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'#252531cf');g.addColorStop(.63,'#30293688');g.addColorStop(1,'#20182600')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const shade=batch(group,shadows)
 // Contacto de los pilares, accesos y jardineras con el pavimento.
 for(let i=0;i<96;i++){
  const gate=i%6===0
  const u=gate?i/2:i/2+.25
  const d=gate?64:62.6
  const w=gate?.69:.184
  shade.quad(P(u-w,d-4.9,-.215),P(u+w,d-4.9,-.215),P(u+w,d+4.9,-.215),P(u-w,d+4.9,-.215),'white')
 }
 const leaves=new T.IcosahedronGeometry(1,1)
 const tree=new T.InstancedMesh(leaves,new T.MeshLambertMaterial({flatShading:true}),15400)
 let n=0
 const tr=new T.Object3D()
 function plant(x,z,size){
  b.box(x,size*.31,z,.29,size*.75,.29,'#4b4032')
  let s=size*.512,u=x+size*.288,v=z-size*.156
  shade.quad([u-s,-.19,v-s],[u+s,-.19,v-s],[u+s,-.19,v+s],[u-s,-.19,v+s],'white')
  for(let k=0;k<35;k++){
   let a=k*2.39,t=1-k/35,d=(.16+.17*rnd())*size*Math.sqrt(t)
   let dx=Math.cos(a)*d,dz=Math.sin(a)*d
   const y=size*(.91-.33*t+.113*rnd())
   if(k%6===0)b.beam([x,size*.36,z],[x+dx,y,z+dz],.113,'#544839')
   tr.position.set(x+dx,y,z+dz)
   tr.scale.setScalar(size*(.071+.092*rnd()));tr.scale.y*=.815+.49*rnd()
   tr.rotation.set(a,1.7*rnd(),rnd());tr.updateMatrix()
   tree.setColorAt(n,tint(['#364c24','#405c2d','#4c622e','#5b7136','#787c3f'][Math.floor(rnd()*5)],.28+rnd()*.46+(1-t)*.22))
   tree.setMatrixAt(n++,tr.matrix)
  }
 }
 for(let i=0;i<144;i++){
  const u=i/3
  if(i%9!==0&&i%9!==1&&i%9!==8){
   const {x,z,tx,tz}=axes(u,97+(i%2)*3)
   b.box(x,-.082,z,5.72,.69,4.16,'#a8a496',Math.atan2(tz,tx))
   shade.quad([x-4.5,-.177,z-4],[x+5,-.177,z-4],[x+5,-.177,z+4],[x-4.5,-.177,z+4],'white')
   b.box(x,.272,z,5.45,.09,3.95,'#627539',Math.atan2(tz,tx))
   plant(x,z,5.9+3.8*rnd())
  }
  const p=axes(u,146+rnd()*5);if(i%9!==0&&i%9!==8&&i%9!==1)plant(p.x,p.z,rnd()*3.8+5.9)
 }
 for(let j=0;j<220;j++){
  const angle=rnd()*Math.PI*2,d=208+rnd()*49
  const x=d*Math.sin(angle),z=d*.92*Math.cos(angle)
  if(Math.abs(Math.abs(x%36)-18)<4||Math.abs(Math.abs(z%36)-18)<4)continue
  plant(x,z,rnd()*7+7)
 }
 tree.count=n;group.add(tree)
 let shadow=shade.finish().material;shadow.transparent=true;shadow.depthWrite=false
 const facades=artwork(256,256,(c,w,h)=>{
  c.fillStyle='#ffeae0';c.fillRect(0,0,w,h)
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   c.fillStyle=rnd()>.32?'#736f72':'#918a87';c.fillRect(i*32+4,j*32+5,18,19)
   c.fillStyle='#cac4bf';c.fillRect(i*32+4,j*32+22,23,2)
  }
 })
 const blocks=batch(group,facades)
 function shadeCity(x,z,w,d,h){
  const u=x+w/2,v=z-d/2
  b.quad([u,-.979,v+d],[u,-.979,v],[u+h*.51,-.979,v-h*.25],[u+h*.51,-.979,v+d-h*.25],'#79767a')
  b.quad([u,-.979,v],[u-w,-.979,v],[u-w+h*.51,-.979,v-h*.25],[u+h*.51,-.979,v-h*.25],'#79767a')
 }
 for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
  const x=i*36+3*rnd(),z=j*36+3*rnd()
  if(Math.hypot(x*.94,z)<243||rnd()<.09)continue
  let d=19+rnd()*11,w=18+rnd()*12,h=9+rnd()*21+(rnd()>.97?30:0)
  shadeCity(x,z,w,d,h)
  const base=tint(['#d0bfae','#e7d4be','#dac0b4','#d6cebf','#e3ded5'][i*i%3+j*j%3],.68+rnd()*.4)
  blocks.box(x,h*.5-1,z,w,h,d,base)
  b.box(x,h-.63,z,w+.2,.72,d+.2,tint(base,1.06))
  b.box(x+3,h,z-1,6+rnd()*4,2.8,8,tint(base,.93))
 }
 for(let a=-576;a<=576;a+=36){
  b.box(a+18,-.8,0,5.45,.21,1160,'#76777a')
  b.box(0,-.8,a+18,1160,.21,5.45,'#76777a')
 }
 const night=(mat,windows)=>{
  mat.onBeforeCompile=shader=>{
   shader.uniforms.uDusk=dusk
   shader.vertexShader='varying vec3 cityPoint;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ncityPoint=position;\n#ifdef USE_INSTANCING\ncityPoint=(instanceMatrix*vec4(position,1.)).xyz;\n#endif')
   shader.fragmentShader='uniform float uDusk;\nvarying vec3 cityPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float near=exp(-max(0.,length(cityPoint.xz)-80.)*.026);
    vec3 nightLight=vec3(.05,.065,.13)+vec3(.62,.20,.30)*near;
    vec3 atNight=outgoingLight*nightLight;
    ${windows?`
    // Algunas ventanas encendidas: las celdas oscuras de la fachada.
    vec2 cell=floor(vMapUv*8.);
    float on=step(.62,fract(sin(dot(cell+floor(cityPoint.xz/36.),vec2(12.99,78.23)))*43758.5));
    float glass=1.-smoothstep(.16,.42,texture2D(map,vMapUv).g);
    atNight+=vec3(1.,.66,.30)*on*glass*.8;`:''}
    outgoingLight=mix(atNight,outgoingLight,uDusk);
    #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey=()=>'plaza'+!!windows
 }
 night(blocks.finish().material,true);night(b.finish().material);night(tree.material)
}

export const outdoors=()=>null
outdoors.fetch=()=>{}
export function cutaway(scene,lights){
 const group=new T.Group();scene.add(group)
 const edge=batch(group)
 edge.band(52.4,-.23,68.3,-.23,['#0d1325','#0d1325','#253655','#253655'])
 edge.band(68.3,-.26,68.3,-1.1,'#576883')
 edge.band(68.32,-1.1,68.32,-1.74,'#131d33')
 edge.band(70.25,53.35,77.51,53.28,(u)=>tint('#344e77',.58+.57*Math.sin(u*step)**2))
 edge.band(77.51,53.28,77.51,52.76,'#526283')
 edge.band(70.24,52.25,70.24,53.34,'#182742')
 edge.band(70.18,53.19,70.43,53.41,'#c7dffe')
 for(let i=0;i<96;i++){
  const u=i*.5
  edge.beam(P(u,70.29,53.36),P(u,77.51,53.30),.071,'#7185a6')
  edge.beam(P(u+.064,70.11,52.68),P(u+.443,70.11,52.68),.274,'#cfefff')
  if(i%2===0)sprite(group,lights,...P(u+.252,70.07,52.98),17,10,'#92caff',.41)
 }
 edge.finish()
 return group
}
