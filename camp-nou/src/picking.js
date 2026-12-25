import {Box3,Vector3} from 'three'

// Los muros se dibujan en una única llamada por material. Para comprobar
// la visibilidad de una butaca dividimos sus triángulos en tramos pequeños.
// Todos los vértices de estructura están ya en coordenadas del estadio.
export function occlusion(meshes){
 const bounds=[],a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3()
 for(const mesh of meshes){
  const pos=mesh.geometry.attributes.position
  const indices=mesh.geometry.index.array
  const block=48*3
  for(let i=0;i<indices.length;i+=block){
   const box=new Box3()
   const ids=indices.subarray(i,i+block)
   for(let j=0;j<ids.length;j++)box.expandByPoint(a.fromBufferAttribute(pos,ids[j]))
   bounds.push({box,pos,ids})
  }
 }
 return (ray,limit)=>{
  const limitSq=limit*limit
  for(const {box,pos,ids} of bounds){
   if(!ray.intersectBox(box,hit))continue
   if(hit.distanceToSquared(ray.origin)>limitSq&&!box.containsPoint(ray.origin))continue
   for(let i=0;i<ids.length;i+=3){
    a.fromBufferAttribute(pos,ids[i])
    b.fromBufferAttribute(pos,ids[i+1])
    c.fromBufferAttribute(pos,ids[i+2])
    if(ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceToSquared(ray.origin)<limitSq)return true
   }
  }
  return false
 }
}
