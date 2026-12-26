import * as T from 'three'
import {N,levels,wrap} from './layout.js'

// La noche se calcula una vez en Blender (camp-nou/blender) y viaja en una
// imagen: un píxel por vértice de la estructura y, a continuación, la luz
// que llega a las butacas, medida cada cuarto de sector en todas las filas.
export const perSector=4,scale=6
const across=N*perSector
export const probes=function*(){
 for(const {id:l,rows} of levels)for(let r=1;r<=rows;r++)for(let i=0;i<across;i++)yield {l,r,u:i/perSector}
}
const first=levels.map((a,i)=>levels.slice(0,i).reduce((t,b)=>t+b.rows,0))
const rowsTotal=levels.reduce((t,a)=>t+a.rows,0)
const probeCount=rowsTotal*across*3
export async function readNight(url){
 const res=await fetch(url)
 if(!res.ok)throw Error('No se ha podido leer '+url)
 // Son datos, no una foto: sin conversión de color.
 const img=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
 const c=document.createElement('canvas');c.width=img.width;c.height=img.height
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,c.width,c.height).data
}
export class Night{
 constructor(data){
  this.data=data;this.at=0
 }
 // Cada malla toma sus vértices en el mismo orden en que se exportaron.
 take(root){
  root.traverse(o=>{
   if(!o.isMesh||o.userData.night)return
   const n=o.geometry.attributes.position.count,arr=new Uint8Array(n*4)
   arr.set(this.data.subarray(this.at*4,(this.at+n)*4));this.at+=n
   o.geometry.setAttribute('noche',new T.BufferAttribute(arr,4,true))
   o.userData.night=true
  })
 }
 // Luz de una butaca: tres colores, interpolados a lo largo de la fila.
 seat(l,r,u,out,k){
  const x=wrap(u)*perSector,i=Math.floor(x),f=x-i,row=(first[l]+r-1)*across
  const base=this.at
  for(let j=0;j<3;j++){
   const a=(base+(row+i%across)*3+j)*4,b=(base+(row+(i+1)%across)*3+j)*4
   for(let c=0;c<3;c++)out[j][k*3+c]=this.data[a+c]*(1-f)+this.data[b+c]*f
  }
 }
 get complete(){return this.data.length/4>=this.at+probeCount}
}
