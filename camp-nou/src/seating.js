import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {levels,layout,place,portal,occupied,N,numberHeight} from './layout.js'
import {artwork,spotify} from './materials.js'
const obj=new T.Object3D(),gold=new T.Color('#ffb505'),blue=new T.Color('#2262df'),red=new T.Color('#d80538')
const orig=new T.Color()
const blocked=new T.Color('#3f465d'),lit=new T.Color('#fff092'),glowing=new T.Color(3.2,1.9,.05)
const monogram=[
 ['1111111','1111111','1100000','1100000','1111110','1111110','1100000','1100000','1100000'],
 ['0111110','1111111','1100011','1100000','1100000','1100000','1100011','1111111','0111110'],
 ['1111110','1111111','1100011','1100011','1111110','1100011','1100011','1111111','1111110']
]
function mosaic(crest){
 const c=document.createElement('canvas');c.width=640;c.height=288
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(crest,0,0,288,288)
 spotify(ctx,450,144,141,'#ffce23','#211952')
 const badges=ctx.getImageData(0,0,640,288).data
 ctx.clearRect(0,0,640,288)
 ctx.fillStyle='#ffcf21';ctx.font='900 134px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillText('M É S   Q U E',320,79,634)
 ctx.fillText('U N   C L U B',320,219,634)
 const slogan=ctx.getImageData(0,0,640,288).data
 return function(p){
  let x,y,buffer=badges
  if(p.z>0&&Math.abs(p.x)<36&&(p.l!==0||p.r>=20)){
   // 71 m de ancho. Las tres iniciales se componen con butacas enteras.
   // Cada letra ocupa un sector y los dos pasillos quedan entre letras.
   x=.5-p.x/71.6
   if(p.l===1&&p.r>=21){
    if(Math.abs(p.x)>32.8)return null
    if(Math.abs(p.x)>31.65)return orig.set('#17132f')
    const letters=monogram[p.s-23],row=30-p.r
    if(letters&&row>=0&&row<9&&letters[row][6-Math.floor((p.c-4)/2)]==='1')return orig.set('#0d0e25')
    return orig.set('#ffca18')
   }
   y=p.l===2?.37*(25-p.r)/24:p.l===4?.374+(3-p.r)*.006:p.l===3?.391+(3-p.r)*.007:p.l===1?.545+.321*(20-p.r)/19:.876+.124*(26-p.r)/6
   x*=288
  }else if(p.l===1&&Math.abs(p.x)>60&&Math.abs(p.z)<17){
   x=450+p.z*Math.sign(p.x)*288/31
   if(x<306||x>594)return null
   y=(32-p.r)/31
  }else if(p.l===1&&p.z<0&&Math.abs(p.x)<44){
   x=(.5+p.x/86)*640
   y=(32-p.r)/31
   buffer=slogan
  }else return null
  let a=Math.floor(x),b=Math.round(y*287)
  if(a<0||a>=640||b<0||b>=288)return null
  let i=(b*640+a)*4
  if(buffer[i+3]<102)return null
  const rr=buffer[i],gg=buffer[i+1],bb=buffer[i+2]
  if(rr>175&&gg>135&&bb<116)return orig.set('#ffcc27')
  if(rr<64&&gg>42&&bb>85)return orig.set('#1452af')
  return orig.setRGB(rr/255,gg/255,bb/255,T.SRGBColorSpace)
 }
}
function lowChair(){
 const xyz=[],rgb=[],idx=[]
 function face(a,b,c,d,lo,hi){
  let n=xyz.length/3
  xyz.push(...a,...b,...c,...d)
  rgb.push(lo,lo,lo,lo,lo,lo,hi,hi,hi,hi,hi,hi)
  idx.push(n,n+1,n+2,n,n+2,n+3)
 }
 const v=(x,h,d)=>[x*.456,h,d]
 face(v(-.5,.4,-.23),v(.5,.4,-.23),v(.47,.43,.144),v(-.47,.43,.144),1.2,.46)
 face(v(-.49,.304,-.218),v(.49,.304,-.218),v(.5,.40,-.23),v(-.5,.40,-.23),.19,.82)
 face(v(-.47,.4,.144),v(.47,.4,.144),v(.5,.83,.227),v(-.5,.83,.227),.52,1.12)
 face(v(-.47,.32,.196),v(.47,.32,.196),v(.5,.83,.264),v(-.5,.83,.264),.23,.7)
 face(v(-.5,.83,.227),v(.5,.83,.227),v(.5,.83,.264),v(-.5,.83,.264),1.42,1.67)
 for(let k of [-.49,.49])face(v(k,.32,.196),v(k,.4,.144),v(k,.83,.227),v(k,.83,.264),.23,.51)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);return g
}
function matrix(p){
 obj.rotation.set(0,Math.atan2(p.nx,p.nz),0)
 obj.position.set(p.x,p.y,p.z)
 obj.scale.set(p.spacing/.515,1,1)
 obj.updateMatrix()
 return obj.matrix
}
function detailChair(){
 const seat=[],foot=[]
 // Butaca monobloque de polipropileno. La curvatura se calcula sobre la malla.
 function shell(back){
  let g=new T.BoxGeometry(back?.458:.452,back?.498:.061,back?.049:.431,10,back?7:2,back?2:9)
  const pos=g.attributes.position,arr=[]
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=x/.229
   if(back){
    const t=y/.249
    x*=.94+.06*Math.cos(t*1.65)
    const roll=.033*a**4,lip=.012*Math.abs(t)**6
    y+=.63-roll*t**3
    z=z*(1-.38*Math.abs(a)**8)+.188+.046*t+.024*t*t-(.067+.014*t)*a*a-lip
   }else{
    const t=z/.215
    x*=1-.09*t**4
    y+=.389+.031*a*a-.013*t-.013*t**4-.007*(1-a*a)
    z-=.028-.028*a**4*(-t)
   }
   // Oclusión del encuentro entre respaldo y asiento y de los cantos.
   const k=(back?.23+.81*(y-.38)/.5:.77-1.58*z)*(1-.32*a**6)
   arr.push(k,k,k)
   pos.setXYZ(i,x,y,z)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals()
  seat.push(g.toNonIndexed())
 }
 shell(true);shell(false)
 function part(arr,w,h,d,x,y,z,angle=0,col=1,r=.014){
  const g=new RoundedBoxGeometry(w,h,d,1,r),colors=[]
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
   let k=col*(.91+.2*pos.getY(i)/h)
   colors.push(k,k,k)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.rotateX(angle);g.translate(x,y,z);arr.push(g)
 }
 part(foot,.243,.027,.29,0,.014,.078,0,.049)
 for(const x of [-.087,.087])part(foot,.021,.013,.022,x,.031,-.032,0,.24,.005)
 part(foot,.068,.324,.084,0,.18,.089,.036,.043)
 part(foot,.392,.052,.075,0,.307,.106,0,.106)
 for(let k of [-1,1]){
  part(foot,.027,.193,.068,k*.199,.386,.092,.09,.055)
  part(foot,.049,.043,.05,k*.201,.372,.099,0,.29)
  part(foot,.022,.016,.321,k*.135,.343,-.032,0,.046)
 }
 return [mergeGeometries(seat),mergeGeometries(foot)]
}
// Placas numeradas por las dos caras con un único atlas para todas las filas.
function plaques(){
 const map=artwork(1024,512,(c,w,h)=>{
  c.textAlign='center';c.textBaseline='middle'
  for(let i=0;i<64;i++){
   c.save();c.translate(i%8*128,Math.floor(i/8)*64)
   const g=c.createLinearGradient(0,0,9,64)
   g.addColorStop(0,'#e1e4eb');g.addColorStop(.51,'#bfc4ce');g.addColorStop(1,'#858b96')
   c.fillStyle=g;c.beginPath();c.roundRect(2,2,124,60,11);c.fill()
   c.strokeStyle='#4b4d58';c.lineWidth=2;c.stroke()
   c.fillStyle='#18202a';c.font='bold 47px Arial';c.fillText(String(i+1),64,35)
   for(let x of [13,115]){
    c.fillStyle='#737683';c.beginPath();c.arc(x,32,4.2,0,Math.PI*2);c.fill()
    c.fillStyle='#eeeeef';c.fillRect(x-2,30,4,1.3)
   }
   c.restore()
  }
 })
 const g=new T.BufferGeometry(),pos=[],uv=[],idx=[]
 // x local crece hacia la izquierda cuando se mira el asiento de frente.
 for(const side of [-1,1]){
  const n=pos.length/3
  for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
   const z=side===1?.252:.193
   pos.push(.043*side*x,.778+.044*y,z+.0127*y)
   uv.push((x+1)*.5,y)
  }
  idx.push(n,n+1,n+2,n,n+2,n+3)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(2*1100),2))
 g.setIndex(idx)
 const m=new T.MeshBasicMaterial({map,alphaTest:.5,color:'#bebfc5',transparent:true,depthWrite:false,side:T.DoubleSide})
 m.forceSinglePass=true
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 cell;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=(vMapUv+cell)*.125;')
 }
 const mesh=new T.InstancedMesh(g,m,1100)
 mesh.frustumCulled=false
 return mesh
}
// Numeración sobre la superficie de los respaldos. Comparte las matrices
// de las butacas y el búfer de profundidad, también durante el vuelo.
function seatNumbers(){
 const map=artwork(1024,512,(c,w,h)=>{
  c.textAlign='center';c.textBaseline='middle'
  c.font='900 91px Arial';c.lineJoin='round'
  for(let i=0;i<32;i++){
   const x=(i%8+.5)*128,y=(Math.floor(i/8)+.5)*128
   const label=i===30?'×':i===31?'–':String(i+1)
   c.strokeStyle='#061331d5';c.lineWidth=11;c.strokeText(label,x,y+4,116)
   c.fillStyle=i>=30?'#bbc2d3':'white';c.fillText(label,x,y+4,116)
  }
 })
 const g=new T.PlaneGeometry(.292,.219,8,4)
 const pos=g.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=numberHeight+pos.getY(i),t=(y-.63)/.249
  const a=x/(.229*(.94+.06*Math.cos(t*1.65)))
  const z=.188+.046*t+.024*t*t-(.067+.014*t)*a*a-.012*t**6-.031
  pos.setXYZ(i,-x,y,z)
 }
 g.setAttribute('digit',new T.InstancedBufferAttribute(new Float32Array(2*1100),2))
 const mat=new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false,opacity:0})
 mat.forceSinglePass=true
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 px=fwidth(vMapUv)*vec2(8.,4.);
   diffuseColor.a*=1.-smoothstep(.15,.295,max(px.x,px.y));
  `)
  shader.vertexShader='attribute vec2 digit;\n'+shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(vMapUv+digit)*vec2(.125,.25);')
 }
 const result=new T.InstancedMesh(g,mat,1100)
 result.frustumCulled=false;result.renderOrder=3
 return result
}
const sunSeat=new T.Color('#ce560f'),shadeSeat=new T.Color('#3266d5')
const noGroup=new T.Color('#344369'),sold=new T.Color('#252735')
export class Seating{
 constructor(scene,crest){
  this.scene=scene
  this.groups=new Map()
  const mark=mosaic(crest)
  const count=layout.reduce((t,arr,i)=>t+arr.reduce((k,p)=>k+p.cols,0)*levels[i].rows,0)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  mat.userData.context=true
  const m=this.mesh=new T.InstancedMesh(lowChair(),mat,count)
  this.ids=new Uint16Array(count)
  let index=0,seed=423
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const gains=[1,.94,.87,1.25,1.21]
  for(let l of [0,1,2,3,4]){
   const rows=levels[l].rows
   for(let s=0;s<N;s++){
    const block=layout[l][s],key=l*N+s,start=index
    for(let r=1;r<=rows;r++){
     let odds=[.025,.095+.49*Math.pow(r/rows,2),.9+.08*r/rows,0,0][l]
     for(let c=1;c<=block.cols;c++){
      if(portal(l,s,r,c))continue
      const p=place(l,s,r,c)
      const val=rnd()
      let f=gains[l]*(.81+.35*rnd())*(l>=3?1:r>=rows-5?.67:.97)
      if(l===2)f*=1.24
      f*=.91+.14*Math.cos(.51*p.u)
      let col=mark(p)
      if(!col)col=orig.set(l>=3?(l===3?'#911343':'#223699'):val<odds?(rnd()<.7?'#153db2':'#242477'):(rnd()<.6?'#eb113b':'#c70a35'))
      else f*=1.59
      this.ids[index]=r*256+c
      m.setMatrixAt(index,matrix(p));m.setColorAt(index,col.multiplyScalar(f));index++
     }
    }
    this.groups.set(key,{start,end:index,l,s,factor:1})
   }
  }
  // Compartimos los buffers originales, pero cada sector tiene su propio
  // volumen de recorte. Cerca de la fila la GPU omite las demás gradas.
  m.count=index
  for(const block of this.groups.values()){
   const {start,end}=block
   const part=block.mesh=new T.InstancedMesh(m.geometry,mat,end-start)
   part.instanceMatrix=new T.InstancedBufferAttribute(m.instanceMatrix.array.subarray(start*16,end*16),16)
   part.instanceColor=new T.InstancedBufferAttribute(m.instanceColor.array.subarray(start*3,end*3),3)
   part.computeBoundingSphere()
   scene.add(part)
  }
  this.colors=m.instanceColor.array.slice()

  const [ch,fo]=detailChair()
  this.detail=new T.Group();scene.add(this.detail)
  this.seats=new T.InstancedMesh(ch,new T.MeshStandardMaterial({vertexColors:true,metalness:.065,roughness:.39}),1100)
  this.seats.material.userData.chair=true
  this.steel=new T.InstancedMesh(fo,new T.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x343546}),1100)
  this.seats.setColorAt(0,orig)
  this.plates=plaques()
  this.numbers=seatNumbers()
  this.previewColors=new Float32Array(1100*3)
  this.realColors=new Float32Array(1100*3)
  this.blend=0
  this.detail.add(this.seats,this.steel,this.plates,this.numbers)
  const ao=artwork(96,144,c=>{
   const g=c.createRadialGradient(48,73,4,48,73,48)
   g.addColorStop(0,'#00000af0');g.addColorStop(.58,'#00000ab4');g.addColorStop(1,'#00000a00')
   c.fillStyle=g;c.fillRect(0,0,96,144)
  })
  const geometry=new T.PlaneGeometry(.732,.775);geometry.rotateX(-Math.PI/2);geometry.translate(0,.018,0)
  this.contact=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({map:ao,transparent:true,opacity:.78,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),1100)
  this.contact.frustumCulled=false;this.detail.add(this.contact)
  this.seats.frustumCulled=this.steel.frustumCulled=false
  this.detail.visible=false
  const sun=this.sun=new T.DirectionalLight('#fff8ec',2.03)
  sun.position.set(-32,50,12)
  const key=new T.DirectionalLight('#fff1d2',1.64);scene.add(key,key.target);this.key=key
  const edge=new T.DirectionalLight('#bed7ff',1.55)
  edge.position.set(45,34,-52)
  scene.add(sun,edge,new T.HemisphereLight('#fff9ff','#a6afd9',1.58))
  this.detailKey=-1
  this.pickables=[]
 }
 // Usa las butacas reales tanto en la grada de detalle como al otro
 // lado del estadio. Una esfera por sector descarta la mayor parte del aforo.
 pick(ray,sectorOnly=false){
  let best=Infinity,seat=null
  const limit=ray.far
  if(this.detail.visible){
   const hit=ray.intersectObject(this.seats,false)[0]
   if(hit){best=hit.distance;seat=this.pickables[hit.instanceId]}
  }
  if(!sectorOnly)for(const {mesh,l,s,start} of this.groups.values()){
   const sphere=mesh.boundingSphere
   if(!mesh.visible||ray.ray.origin.distanceTo(sphere.center)-sphere.radius>=best||!ray.ray.intersectsSphere(sphere))continue
   ray.far=best
   const hit=ray.intersectObject(mesh,false)[0]
   if(!hit||hit.distance>=best)continue
   best=hit.distance
   const id=this.ids[start+hit.instanceId],r=id>>8,c=id&255
   seat={l,s,r,c,busy:occupied(l,s,r,c)}
  }
  ray.far=limit
  if(!seat)return null
  return {...seat,distance:best}
 }
 clearMark(){
  if(!this.marked)return
  const {mesh,index,old}=this.marked
  mesh.setColorAt(index,old)
  mesh.instanceColor.needsUpdate=true
  this.marked=null
 }
 mark(l,s,r,c,ready){
  this.clearMark()
  const {mesh,start,end}=this.groups.get(l*N+s)
  const index=this.ids.indexOf(r*256+c,start)
  if(index<0||index>=end||!mesh.visible)return
  const old=new T.Color()
  mesh.getColorAt(index,old)
  mesh.setColorAt(index,ready?glowing:blocked)
  mesh.instanceColor.needsUpdate=true
  this.marked={mesh,index,old}
 }
 filter(allow,hot){
  const m=this.mesh,arr=m.instanceColor.array
  for(let group of this.groups.values()){
   const {l,s,start,end}=group
   const f=!allow(l,s)?.125:hot(l,s)?-1:1
   if(f===group.factor)continue
   group.factor=f;group.mesh.instanceColor.needsUpdate=true
   for(let i=start*3;i<end*3;i++)arr[i]=f===-1?this.colors[i]*.32+[.91,.54,.026][i%3]:this.colors[i]*f
  }
 }
 setDetail(l=-1,s=0){
  const id=l<0?-1:l*N+s
  if(this.detailKey===id)return
  if(this.detailKey>=0)this.groups.get(this.detailKey).mesh.visible=true
  this.detailKey=id
  this.detail.visible=id>=0
  if(l<0)return
  const {start,mesh}=this.groups.get(id)
  mesh.visible=false
  const focus=place(l,s,1,1)
  this.key.position.set(-focus.nx*20,13,-focus.nz*20)
  this.pickables.length=0
  let k=0
  for(let r=1;r<=levels[l].rows;r++)for(let c=1;c<=layout[l][s].cols;c++){
   if(portal(l,s,r,c))continue
   let p=place(l,s,r,c)
   p.busy=occupied(l,s,r,c)
   p.original=new T.Color().fromArray(this.colors,(start+k)*3)
   this.pickables.push(p)
   const mat=matrix(p)
   this.seats.setMatrixAt(k,mat);this.steel.setMatrixAt(k,mat);this.contact.setMatrixAt(k,mat);this.plates.setMatrixAt(k,mat)
   this.numbers.setMatrixAt(k,mat)
   p.original.toArray(this.previewColors,k*3)
   p.original.toArray(this.realColors,k*3)
   this.plates.geometry.attributes.cell.setXY(k,(c-1)%8,7-Math.floor((c-1)/8))
   k++
  }
  this.plates.geometry.attributes.cell.needsUpdate=true
  for(const a of [this.seats,this.steel,this.contact,this.plates,this.numbers]){
   a.count=k;a.instanceMatrix.needsUpdate=true;a.boundingSphere=null
  }
 }
 distanceMode(far){
  if(this.detailKey<0||far!==this.detail.visible)return
  this.groups.get(this.detailKey).mesh.visible=far
  this.detail.visible=!far
 }
 // Se pintan los estados comerciales en las mismas mallas del estadio.
 // Al sentarse se recupera progresivamente el color del mosaico.
 availability(can,sunny,tint){
  const digit=this.numbers.geometry.attributes.digit
  this.pickables.forEach((p,i)=>{
   p.free=can.has(p.r*256+p.c)
   p.color=p.busy?sold:!p.free?noGroup:!tint?p.original:sunny(p)?sunSeat:shadeSeat
   const id=p.busy?30:!p.free?31:p.c-1
   digit.setXY(i,id%8,3-Math.floor(id/8))
  })
  digit.needsUpdate=true
 }
 mixSelection(f,force=false){
  if(this.blend===f&&!force)return
  this.blend=f
  this.numbers.material.opacity=f
  this.plates.material.opacity=1-f
  const rgb=this.seats.instanceColor.array
  const real=this.realColors,avail=this.previewColors
  for(let i=0;i<this.pickables.length*3;i++)rgb[i]=real[i]+(avail[i]-real[i])*f
  this.seats.instanceColor.needsUpdate=true
 }
 paint(row,selected,hover=[],pov=false,over=null){
  this.pickables.forEach((p,i)=>{
   const c=p.l===2||p.l===4?blue:red
   const active=p.r===row
   let preview=active&&selected.includes(p.c)?gold:p.color??p.original
   let v=pov?p.original:p.busy?blocked:active&&hover.includes(p.c)?lit:active&&selected.includes(p.c)?gold:c
   if(over&&p.r===over.r&&p.s===over.s&&p.l===over.l){
    if(p.c===over.c)v=preview=over.ready?glowing:blocked
    else if(hover.includes(p.c))v=preview=lit
   }
   orig.copy(v).multiplyScalar(pov||active||p.busy||v===glowing||v===lit?1:.64).toArray(this.realColors,i*3)
   preview.toArray(this.previewColors,i*3)
  })
  this.mixSelection(this.blend,true)
 }
}
