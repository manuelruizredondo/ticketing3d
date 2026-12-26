import test from 'node:test'
import assert from 'node:assert/strict'
import {layout,options} from '../src/layout.js'
import {encode,decode} from '../../src/enlace.js'
test('un enlace devuelve la misma selección en cualquier sector',()=>{
 for(const p of layout.flat()){
  let seats
  for(let row=1;row<=p.rows&&!seats;row++){const o=options(p.l,p.s,row,2)[0];if(o)seats={row,o}}
  assert.ok(seats,p.code)
  const pick={l:p.l,s:p.s,row:seats.row,seats:seats.o,minutes:1025}
  assert.deepEqual(decode(encode(pick)),pick)
 }
})
test('un enlace estropeado no abre nada',()=>{
 for(const t of ['','asiento=','asiento=115','asiento=999-1-1','asiento=115-0-1','asiento=115-999-1','asiento=115-5-900','asiento=115-5-3.9','asiento=115-5-a','asiento=__proto__-1-1'])assert.equal(decode(t),null,t)
 const p=layout[1][4]
 let busy;for(let c=1;c<=p.cols&&!busy;c++)if(!options(p.l,p.s,5,1).flat().includes(c))busy=c
 assert.equal(decode('asiento='+p.code+'-5-'+busy),null)
})
