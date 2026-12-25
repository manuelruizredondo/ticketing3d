import test from 'node:test'
import assert from 'node:assert/strict'
import {N,layout,levels,sectors,code,point,portal,occupied,options,nearest,place,best,zone,cost,proposal} from '../src/layout.js'
test('Los sectores tienen numeración única, precio y zona',()=>{
 const ids=new Set()
 for(const p of layout.flat()){
  ids.add(code(p.l,p.s))
  assert.equal(p.price,cost(p.l,p.s))
  assert.ok(p.price>0)
  assert.ok(zone(p.s)>=0 && zone(p.s)<=4)
 }
 assert.equal(ids.size,N*levels.length)
})
test('Toda combinación de sector y tamaño de grupo tiene propuesta contigua',()=>{
 for(const level of levels) for(const s of sectors)for(let n=1;n<=6;n++){
  const result=best(level.id,s,n)
  assert.ok(result)
  assert.equal(result.seats.length,n)
  assert.equal(result.seats.at(-1)-result.seats[0]+1,n)
  for(const c of result.seats)assert.equal(occupied(level.id,s,result.row,c),false)
 }
})
test('Ningún grupo atraviesa un pasillo o incluye una butaca ocupada',()=>{
 for(const {l,s,cols} of layout.flat())for(let r=1;r<=levels[l].rows;r++) {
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
 for(const {l,s,cols} of layout.flat()){
  let last=-1
  for(let r=1;r<=levels[l].rows;r++){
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
 for(const {l,s,cols} of layout.flat()){
  const r=Math.ceil(levels[l].rows*.52)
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
