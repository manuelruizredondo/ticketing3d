import test from 'node:test'
import assert from 'node:assert/strict'
import {fitScale,Boards} from '../src/screens.js'
import {Mesh,MeshBasicMaterial,Texture,BoxGeometry,Ray,Vector3} from 'three'
import {occlusion} from '../src/picking.js'
test('La pantalla ajusta o recorta sin deformar el vídeo',()=>{
 for(const aspect of [9/16,1,4/3,16/9,2.46,3.2]){
  for(const fill of [true,false]){
   const [x,y]=fitScale(aspect,fill)
   assert.ok(Math.abs(x/y-2.46/aspect)<1e-9)
   assert.equal(fill?Math.max(x,y):Math.min(x,y),1)
  }
 }
})
test('Al encender y apagar se alternan el escudo y el fondo oscuro',()=>{
 const mesh=new Mesh(undefined,new MeshBasicMaterial())
 const maps=[new Texture(),new Texture()]
 const board=new Boards(mesh,maps)
 board.enable(true)
 assert.equal(mesh.material.map,maps[1])
 board.enable(false)
 assert.equal(mesh.material.map,maps[0])
 board.remove()
 board.enable(true)
 assert.equal(mesh.material.map,maps[1])
})
test('Un muro impide seleccionar las butacas ocultas pero permite las que quedan delante',()=>{
 const box=new Mesh(new BoxGeometry(3,3,2))
 const blocks=occlusion([box])
 const origin=new Vector3(0,0,4)
 const ray=new Ray(origin,new Vector3(0,0,-1))
 assert.equal(blocks(ray,2),false)
 assert.equal(blocks(ray,3.1),true)
 ray.origin.x=1.6
 assert.equal(blocks(ray,9),false)
})
