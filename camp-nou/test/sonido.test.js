import test from 'node:test'
import assert from 'node:assert/strict'
// Sustitutos mínimos del navegador para probar el relevo entre los dos reproductores
const param=()=>({value:0,setTargetAtTime(v){this.value=v},setValueAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(v){this.value=v}})
class Node{constructor(){this.gain=param();this.frequency=param()}connect(n){return n}}
class FakeAudio{currentTime=0;paused=true;addEventListener(){}play(){this.paused=false;return Promise.resolve()}pause(){this.paused=true}}
const listeners={}
Object.assign(globalThis,{
 AudioContext:class{currentTime=0;destination={};resume(){}suspend(){}createMediaElementSource(){return new Node()}},
 BiquadFilterNode:Node,GainNode:Node,Audio:FakeAudio,
 addEventListener:(t,f)=>{listeners[t]=f},removeEventListener:t=>{delete listeners[t]},
 document:{hidden:false,addEventListener(){}},
})
const {Ambience,LOOP}=await import('../src/sonido.js')
test('El ambiente espera al primer gesto y releva los reproductores sin perder el compás',async t=>{
 t.mock.timers.enable({apis:['setInterval','setTimeout']})
 const s=new Ambience('x.m4a')
 assert.equal(s.context,undefined)
 listeners.keydown({type:'keydown',key:'Tab'})
 assert.equal(s.context,undefined)
 listeners.click({type:'click'})
 const [a,b]=s.decks
 assert.equal(a.audio.paused,false)
 a.audio.currentTime=LOOP-1;t.mock.timers.tick(400)
 assert.equal(b.audio.paused,true)
 a.audio.currentTime=LOOP+.3;t.mock.timers.tick(400)
 assert.equal(b.audio.paused,false)
 assert.ok(Math.abs(b.audio.currentTime-.3)<1e-6)
 assert.deepEqual([a.gain.gain.value,b.gain.gain.value],[0,1])
 t.mock.timers.tick(3000)
 assert.equal(a.audio.paused,true)
 s.at('eye');assert.equal(s.master.gain.value,1)
 s.toggle();t.mock.timers.tick(500)
 assert.equal(s.on,false);assert.equal(b.audio.paused,true)
})
