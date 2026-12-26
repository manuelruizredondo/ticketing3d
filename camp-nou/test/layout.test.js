import test from 'node:test'
import assert from 'node:assert/strict'
import {N,layout,levels,blocks,aisles,find,locate,seatAngle,point,portal,occupied,options,nearest,place,best,cost,proposal} from '../src/layout.js'
test('Los sectores tienen numeración única, precio y zona',()=>{
 const ids=new Set()
 for(const p of blocks){
  ids.add(p.code)
  assert.equal(p,layout[p.l][p.s])
  assert.equal(p.price,cost(p.l,p.s))
  assert.ok(p.price>0)
  assert.ok(p.zone>=0 && p.zone<=4)
 }
 assert.equal(ids.size,blocks.length)
})
test('Los sectores y las zonas son los del plano oficial',()=>{
 const zones=codes=>new Set(codes.map(c=>find(String(c)).side))
 const run=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i)
 for(const [side,...list] of [
  ['Tribuna',[101,106],[201,211],[301,311]],['Lateral',[113,118],[229,238],[331,340]],
  ['Gol Nord',[109,110],[217,221],[318,322]],['Gol Sud',[122,123],[246,250],[349,353],[21,23]],
  ['Córner Nord',[107,108],[111,112],[212,216],[222,228],[312,317],[323,330]],
  ['Córner Sud',[119,121],[124,125],[239,245],[251,254],[341,348],[354,358],[100,100],[200,200],[300,300]]
 ])for(const [a,b] of list)assert.deepEqual([...zones(run(a,b))],[side])
 assert.equal(layout[0].length,26+5+5)
 assert.equal(layout[1].length,55+59+1)
 // 103 y 104 se tocan en el centro de Tribuna; 115 y 116, en el de Lateral.
 assert.ok(Math.abs(find('103').b-24)<1e-9&&Math.abs(find('115').b-48)<1e-9)
 assert.ok(place(0,find('101').s,10,5).x>0&&place(0,find('106').s,10,5).x<0)
})
test('Los precios guardan la proporción de los abonos',()=>{
 const pass=[[843,547,1318,547,702],[917,622,1443,622,749]]
 pass.forEach((row,l)=>row.forEach((v,z)=>assert.ok(Math.abs(levels[l].price[z]*8/v-1)<.03)))
})
test('Dos sectores nunca comparten sitio y cada punto lleva a su butaca',()=>{
 for(const {l,s,rows,cols,first} of blocks)for(const r of [1,Math.ceil(rows/2),rows])for(let c=1;c<=cols;c++){
  if(portal(l,s,r,c))continue
  const q=locate(l,first+r,seatAngle(l,s,r,c))
  assert.deepEqual([q.s,q.r],[s,r])
  assert.ok(Math.abs(q.c-c)<=2)
 }
})
test('Todos los sectores tienen escalera a los dos lados',()=>{
 for(const {l,s,a,b,first,rows,cols,notch} of blocks)for(const u of [a,b]){
  const covered=new Set()
  for(const e of aisles[l])if(Math.abs(e.u-u)%N<1e-6||Math.abs(Math.abs(e.u-u)-N)<1e-6)for(let i=e.from;i<=e.to;i++)covered.add(i)
  // Donde manda otro sector, la escalera está en el borde de ese otro.
  const lost=notch&&(u===b?notch.from===1:notch.to===cols)?notch.rows:0
  for(let i=first+lost;i<first+rows;i++)assert.ok(covered.has(i),'Sin escalera '+[l,s,i])
 }
})
test('Toda combinación de sector y tamaño de grupo tiene propuesta contigua',()=>{
 for(const {l,s} of blocks)for(let n=1;n<=6;n++){
  const result=best(l,s,n)
  assert.ok(result)
  assert.equal(result.seats.length,n)
  assert.equal(result.seats.at(-1)-result.seats[0]+1,n)
  for(const c of result.seats)assert.equal(occupied(l,s,result.row,c),false)
 }
})
test('Ningún grupo atraviesa un pasillo o incluye una butaca ocupada',()=>{
 for(const {l,s,cols,rows} of blocks)for(let r=1;r<=rows;r++) {
  for(let n=1;n<=6;n++){
   const choices=options(l,s,r,n)
   for(const seats of choices){
    assert.ok(seats[0]>=1&&seats.at(-1)<=cols)
    for(const c of seats)assert.equal(occupied(l,s,r,c)||portal(l,s,r,c),false)
   }
   if(!choices.length)continue
   const c=choices[0].at(-1)
   assert.ok(nearest(l,s,r,n,c,true).includes(c))
  }
 }
})
test('La orientación de la cámara sigue el anillo y la altura aumenta con la fila',()=>{
 for(const {l,s,cols,rows} of blocks){
  let last=-1
  for(let r=1;r<=rows;r++){
   const q=place(l,s,r,Math.ceil(cols/2))
   assert.ok(q.y>last)
   last=q.y
   assert.ok(Math.abs(q.nx*q.nx+q.nz*q.nz-1)<1e-8)
   assert.ok(q.x*q.nx+q.z*q.nz>0)
  }
  assert.deepEqual(point(N,levels[l].base),point(0,levels[l].base))
 }
})
test('La propuesta respeta el número apuntado y el grupo siempre que están disponibles',()=>{
 for(const {l,s,cols,rows} of blocks){
  const r=Math.ceil(rows*.52)
  for(let c=1;c<=cols;c++)for(const n of [1,2,4,6]){
   const possible=nearest(l,s,r,n,c,true)
   const p=proposal(l,s,n,r,c)
   assert.ok(p.seats.includes(p.focus))
   if(possible.length){
    assert.equal(p.focus,c)
    assert.equal(p.row,r)
    assert.deepEqual(p.seats,possible)
   }
  }
 }
})
