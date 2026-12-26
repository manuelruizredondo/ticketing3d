import test from 'node:test'
import assert from 'node:assert/strict'
import venue from '../src/recinto.js'
import {blocks,layout} from '../src/layout.js'
import {events,configure} from '../src/eventos.js'
const base=blocks.map(b=>b.price),shot=JSON.stringify(venue.view)
test('cada sector a la venta tiene precio y silla puesta',()=>{
 for(const {id} of events){
  configure(id)
  const open=blocks.filter(b=>!b.closed)
  assert.ok(open.length>20,id)
  for(const b of open){assert.ok(b.price>0,id+' '+b.code);assert.ok(!b.absent,id+' '+b.code)}
 }
})
test('el hielo cierra la pista y el fondo; el concierto, lo que queda tras el telón',()=>{
 configure('hielo');assert.ok(blocks.filter(b=>b.l===0||b.l===5).every(b=>b.closed))
 configure('concierto');assert.ok(blocks.filter(b=>b.zone===3).every(b=>b.closed))
 const {l,s}=venue.start;assert.ok(!layout[l][s].closed)
})
test('volver al baloncesto lo deja todo como estaba',()=>{
 configure('concierto');configure('basket')
 assert.deepEqual(blocks.map(b=>b.price),base)
 assert.ok(blocks.every(b=>!b.closed&&!b.absent))
 assert.equal(JSON.stringify(venue.view),shot);assert.equal(venue.from,undefined)
})
