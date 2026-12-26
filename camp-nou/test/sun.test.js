import test from 'node:test'
import assert from 'node:assert/strict'
import {barcelonaNow,hhmm,solarDay,receivesSun,sunnyIntervals,dayShare,exposure,sectorPoints,lightAlternative,lips,insideTier} from '../src/sun.js'
import {place,layout,find,code,portal,options,eyeHeight,soffit,curve} from '../src/layout.js'

const june=solarDay('2027-06-21')
const december=solarDay('2027-12-21')
const afternoon=june.at(17*60)
// Centro de Lateral en cada grada.
const low=find('115').s,mid=find('233').s,high=find('335').s,top=find('429').s
test('La hora de Barcelona sigue el calendario local incluso desde otra zona horaria',()=>{
 assert.deepEqual(barcelonaNow(new Date('2027-06-21T22:35Z')),{date:'2027-06-22',minute:35})
 assert.deepEqual(barcelonaNow(new Date('2027-12-21T22:35Z')),{date:'2027-12-21',minute:23*60+35})
 assert.equal(hhmm(solarDay('2027-03-28').at(137).minute),'03:17')
 assert.equal(hhmm(solarDay('2027-10-31').at(137).minute),'02:17')
 assert.equal(hhmm(june.at(-5).minute),'00:00')
 assert.equal(hhmm(june.at(1440).minute),'23:59')
})
test('El sol sale por el este, alcanza su máxima altura hacia el sur y se pone al oeste',()=>{
 assert.ok(june.sunrise>6*60+10&&june.sunrise<6*60+35)
 assert.ok(june.sunset>21*60+10&&june.sunset<21*60+35)
 assert.ok(december.sunrise>8*60+10&&december.sunrise<8*60+35)
 assert.ok(december.sunset>17*60+10&&december.sunset<17*60+35)
 const high=june.at(13*60+53)
 assert.ok(high.height>71&&high.height<73&&Math.abs(high.azimuth-180)<1)
 assert.ok(june.at(9*60).z<0&&afternoon.z>0)
 for(const d of [june,december]){
  assert.ok(d.at(d.sunrise-1).night&&!d.at(d.sunrise).night)
  assert.ok(!d.at(d.sunset-1).night&&d.at(d.sunset).night)
  for(const s of d.samples)assert.ok(Math.abs(Math.hypot(s.x,s.y,s.z)-1)<1e-8)
 }
})
test('El límite de sombra bajo cada voladizo coincide con el borde de la geometría 3D',()=>{
 for(const [i,l] of [1,3,4,2].entries())for(let j=0;j<480;j++){
  const t=j*Math.PI/240,d=soffit(l).edge
  assert.ok(insideTier(...curve(t,d-.001),lips[i]))
  assert.ok(!insideTier(...curve(t,d+.001),lips[i]))
 }
 const p=place(0,low,26,8),light=june.at(15*60)
 assert.ok(p.y+eyeHeight<soffit(1).lip)
 assert.equal(receivesSun(p,light),false)
 assert.equal(receivesSun(place(0,low,20,8),light),true)
})
test('El sector 233 contiene sol y sombra en verano y la misma butaca cambia con la hora',()=>{
 const seat=place(1,mid,10,10)
 assert.equal(dayShare(1,mid,june.at(960)),'57 % al sol')
 assert.equal(dayShare(1,high,afternoon),'En sombra')
 assert.equal(dayShare(2,top,afternoon),'En sombra')
 assert.equal(exposure(seat,june.at(720)),'En sombra')
 assert.equal(exposure(seat,afternoon),'Al sol')
 assert.equal(exposure(seat,june.at(0)),'Noche')
 assert.equal(exposure(place(1,high,8,12),june.at(1080)),'En sombra')
 assert.equal(exposure(seat,december.at(1020)),'En sombra')
 const windows=sunnyIntervals(seat,june)
 assert.ok(windows.length)
 for(let m=0;m<1440;m++)assert.equal(windows.some(([a,b])=>m>=a&&m<b),receivesSun(seat,june.at(m)))
 assert.deepEqual(sunnyIntervals(place(2,top,10,10),june),[])
})
test('El plano de cada sector incluye todas sus localidades y excluye cada hueco de acceso',()=>{
 for(const {l,s,cols,rows} of layout.flat()){
  const all=sectorPoints(l,s)
  let i=0
  for(let r=1;r<=rows;r++)for(let c=1;c<=cols;c++){
   if(portal(l,s,r,c))continue
   const p=all[i++]
   assert.equal(p.r,r);assert.equal(p.c,c)
   assert.ok(Number.isFinite(p.x+p.y+p.z))
  }
  assert.equal(i,all.length)
 }
})
test('Buscar sol o sombra respeta filtros, pasillos y número de entradas',()=>{
 const gol=find('122').s
 const state={l:2,s:top,n:2,sun:afternoon}
 assert.ok(['233','234'].includes(code(...Object.values(lightAlternative(state,true,()=>true)))))
 assert.equal(lightAlternative(state,true,l=>l===2),null)
 assert.equal(lightAlternative({...state,sun:june.at(0)},true,()=>true),null)
 for(const lit of [true,false])for(const n of [1,2,6]){
  const other=lightAlternative({...state,n,l:0,s:gol},lit,(l,s)=>l<2&&s!==gol)
  assert.ok(other&&other.s!==gol&&other.l<2)
  const {l,s}=other
  assert.ok(layout[l][s].rowsData.some((_,i)=>options(l,s,i+1,n).some(group=>group.every(c=>receivesSun(place(l,s,i+1,c),afternoon)===lit))))
 }
})
