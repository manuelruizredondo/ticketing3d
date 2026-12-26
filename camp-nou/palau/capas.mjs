// El Palau comparte el motor del Camp Nou. Cada './modulo.js' se busca primero en
// palau/src y, si no está, en camp-nou/src. Vale para rollup y para Node.
import {existsSync} from 'node:fs'
import {dirname,basename,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {registerHooks} from 'node:module'
const own=join(dirname(fileURLToPath(import.meta.url)),'src'),shared=join(own,'../../src')
export function capa(id,from){
 if(!from||!id.startsWith('./')||![own,shared].includes(dirname(from)))return null
 return [own,shared].map(d=>join(d,basename(id))).find(existsSync)??null
}
export const plugin={name:'capas',resolveId:(id,from)=>capa(id,from)}
export function enNode(){
 registerHooks({resolve(id,ctx,next){
  const hit=ctx.parentURL?.startsWith('file:')?capa(id,fileURLToPath(ctx.parentURL)):null
  return hit?{url:pathToFileURL(hit).href,shortCircuit:true}:next(id,ctx)
 }})
}
