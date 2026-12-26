import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,layout,place,probe,portal,find,locate,plan} from '../src/layout.js'
import {barriers} from '../src/barriers.js'
import venue from '../src/recinto.js'
const each=f=>{for(const list of layout)for(const b of list)for(let r=1;r<=b.rows;r++)for(let c=1;c<=b.cols;c++)if(!portal(b.l,b.s,r,c))f(b,r,c,place(b.l,b.s,r,c))}
test('cuenta las butacas de cada grada',()=>{
 const n=levels.map(()=>0);each(b=>n[b.l]++)
 assert.deepEqual(n,[736,6858,2913,340,3448,724])
 assert.equal(n.reduce((a,b)=>a+b),15019)
})
test('cada butaca es finita, cabe en la sala y mira hacia la pista',()=>{
 each((b,r,c,p)=>{
  assert.ok([p.x,p.y,p.z].every(Number.isFinite),b.code+' '+r+' '+c)
  assert.ok(p.x>-54.5&&p.x<69&&Math.abs(p.z)<plan.wall)
  // el respaldo queda del lado contrario a la pista
  assert.ok(p.x*p.nx+p.z*p.nz>0,b.code+' '+r+' '+c)
 })
})
test('ninguna butaca pisa a otra',()=>{
 const grid=new Map()
 each((b,r,c,p)=>{
  const k=[p.x,p.y,p.z].map(v=>Math.floor(v/.6)),id=b.l+'/'+b.s+'/'+r+'/'+c
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let h=-1;h<2;h++)for(const q of grid.get([k[0]+i,k[1]+j,k[2]+h].join())??[])
   assert.ok(Math.hypot(q.p.x-p.x,q.p.y-p.y,q.p.z-p.z)>.4,id+' y '+q.id)
  const key=k.join();grid.set(key,[...grid.get(key)??[],{p,id}])
 })
})
test('los códigos de sector son únicos y se encuentran',()=>{
 const codes=layout.flat().map(b=>b.code);assert.equal(new Set(codes).size,codes.length)
 for(const b of layout.flat()){const f=find(b.code);assert.equal(f.l,b.l);assert.equal(f.s,b.s)}
 assert.ok(find(venue.tour.sector));assert.ok(layout[venue.start.l].some(b=>b.s===venue.start.s))
})
test('al señalar una butaca en el plano se elige su sector',()=>{
 let bad=0,all=0
 for(const list of layout)for(const b of list){
  if(b.l===0)continue
  const r=Math.ceil(b.rows/2),c=Math.ceil(b.cols/2),q=b.rowsData[r-1],hit=locate(b.l,b.first+r,(q.a+q.b)/2)
  all++;if((hit?.s??hit)!==b.s)bad++
 }
 assert.equal(bad,0,bad+' de '+all)
})
test('las sondas de luz y las barandillas tienen medidas válidas',()=>{
 for(const [l,g] of levels.entries()){
  for(let r=1;r<=g.rows;r++)for(let i=0;i<192;i++){const p=probe(l,r,i/4);assert.ok([p.u,p.d,p.y].every(Number.isFinite))}
  for(const r of barriers(l))assert.ok([...r.a,...r.b].every(Number.isFinite)&&Math.hypot(...r.a.map((v,i)=>v-r.b[i]))>.01)
 }
})
