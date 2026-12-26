import * as T from 'three'
// Franjas de color por filas, contadas en las imágenes del proyecto: rojo junto a
// la pista, vino, morado y azul. En el cambio de franja se mezclan algunas butacas.
const C=c=>new T.Color(c),out=new T.Color()
const red=C('#d5142f'),wine=C('#8c1c40'),plum=C('#4b3a74'),blue=C('#2c549f'),navy=C('#1b2a55')
const bands={1:[[8,red],[14,wine],[20,plum],[23,blue]],2:[[6,red],[14,blue]],4:[[7,red],[13,wine],[19,plum],[23,blue]],5:[[12,red]],banda:[[14,blue]]}
export function painter(){
 return ({l},block,row,rnd)=>{
  const f=.88+.2*rnd(),r=row+(rnd()-.5)*1.1,list=l===2&&block.first>=6?bands.banda:bands[l]
  const col=list?(list.find(([to])=>r<=to+.5)??list.at(-1))[1]:navy
  return out.copy(col).multiplyScalar(f)
 }
}
