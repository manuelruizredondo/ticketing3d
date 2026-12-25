import {Vector3,Matrix4,Quaternion} from 'three'
import {levels,layout,axes,point,place,clamp} from './layout.js'

const V=(x,y,z)=>new Vector3(x,y,z),up=V(0,1,0)
const edges=new Map()
function bounds(l,s){
 const key=l*100+s
 if(edges.has(key))return edges.get(key)
 const {cols}=layout[l][s],{rows}=levels[l],v=[]
 // Puntos extremos de los respaldos y de los asientos, incluidos los
 // laterales de cada fila en los sectores de esquina.
 for(let r=1;r<=rows;r++){
  for(const c of [0,(cols+1)/2,cols+1]){
   const p=place(l,s,r,c)
   v.push(V(p.x-.24*p.nx,p.y+.27,p.z-.24*p.nz),
    V(p.x+.26*p.nx,p.y+.94,p.z+.26*p.nz))
  }
 }
 edges.set(key,v)
 return v
}
export function newSection(){
 return {zoom:1,x:0,y:0,yaw:0,tilt:0,row:0}
}
// En los córners el recorrido de los pasillos se desvía hasta 18° de
// la normal de una butaca. La cámara debe quedar en la prolongación del
// eje entre las filas extremas para que ambas queden centradas.
function sectionAxis(s,base,depth,rows,row){
 if(row)return axes(s,base+(row-.5)*depth)
 const [x0,z0]=point(s,base+.5*depth)
 const [x1,z1]=point(s,base+(rows-.5)*depth)
 const length=Math.hypot(x1-x0,z1-z0)
 const nx=(x1-x0)/length,nz=(z1-z0)/length
 return {x:(x0+x1)/2,z:(z0+z1)/2,nx,nz,tx:-nz,tz:nx}
}
export function frameSection(l,s,w,h,box,look){
 const {rows,h:base,rise,depth,base:d}=levels[l]
 const {cols}=layout[l][s],vip=l>=3
 const row=look.row
 const index=row?row-1:(rows-1)*.5
 const {x,z,nx,nz,tx,tz}=sectionAxis(s,d,depth,rows,row)
 const target=V(x,base+.55+index*rise,z)
 const aw=Math.max(100,w-(row?52:16)),ah=Math.max(90,box.bottom-box.top-20)
 const ratio=aw/ah,land=clamp((ratio-.64)/1.42,0,1)
 // Ningún ángulo de la maqueta se arrastra al abrir el bloque.
 const angle=look.yaw
 const slope=(row?.205:vip?.27:.24-(l===0?.31:l===1?.365:.38)*land)+look.tilt+.27*Math.max(0,Math.abs(angle)-.26)
 const span=vip?cols*.645:rows*depth
 const dist=row?cols*layout[l][s].rowsData[row-1].spacing*.98:vip?span*.78:span*(1.17+.28*(1-land))
 const side=dist*Math.sin(angle),front=dist*Math.cos(angle)
 // Cámara siempre dentro de la envolvente del estadio, delante del bloque.
 const p=V(x-nx*front+tx*side,clamp(target.y+dist*slope,base+1.65,52),z-nz*front+tz*side)
 const q=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(p,target,up))
 const inverse=q.clone().invert(),v=V()
 let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
 const all=bounds(l,s)
 const focus=row?all.slice(6*(row-1),6*row):all
 for(const a of focus){
  v.copy(a).sub(p).applyQuaternion(inverse)
  const u=v.x/-v.z,b=v.y/-v.z
  left=Math.min(left,u);right=Math.max(right,u)
  top=Math.max(top,b);bottom=Math.min(bottom,b)
 }
 const scale=Math.min(aw/(right-left),ah/(top-bottom))
 const height=(top-bottom)*scale,width=(right-left)*scale
 const center=(box.top+box.bottom-h)/2
 const factor=scale*look.zoom
 const dx=-(left+right)*factor*.5+look.x*width
 const dy=(top+bottom)*factor*.5+center+look.y*height
 return {p,q,fov:360/Math.PI*Math.atan(.5*h/factor),dx,dy,target,sector:true,side,width,height,center}
}
export function limitView(look){
 const limit=Math.max(0,look.zoom-1)*.52
 look.x=clamp(look.x,-limit,limit)
 look.y=clamp(look.y,-limit,limit)
}
export function zoomSection(look,pose,factor,x=0,y=0){
 const zoom=factor===0?1:clamp(look.zoom*factor,1,6)
 const ratio=zoom/look.zoom
 look.x=look.x*ratio+x*(1-ratio)/pose.width
 look.y=look.y*ratio+y*(1-ratio)/pose.height
 look.zoom=zoom
 limitView(look)
}
