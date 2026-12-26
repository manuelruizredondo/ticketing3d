import {createHash} from 'node:crypto'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {nodeResolve} from '@rollup/plugin-node-resolve'
import terser from '@rollup/plugin-terser'
import {plugin as capas} from './palau/capas.mjs'
// Huella del contenido de cada recurso, para que el navegador no use una copia antigua (src/assets.js).
const files=dir=>existsSync(dir)?readdirSync(dir).filter(f=>/\.(webp|mp4|m4a)$/.test(f)).map(f=>[f,createHash('sha1').update(readFileSync(dir+f)).digest('hex').slice(0,8)]):[]
const camp='../public/camp-nou/assets/',palau='../public/palau/assets/'
// El Palau toma del Camp Nou lo que no tiene en su carpeta.
const versions=own=>Object.fromEntries(own?[...files(camp).map(([f,h])=>[f,['../camp-nou/',h]]),...files(palau).map(([f,h])=>[f,['',h]])]:files(camp))
const huellas={name:'huellas',transform:(code,id)=>id.endsWith('src/assets.js')?{code:'const VERSIONES='+JSON.stringify(versions(id.includes('/palau/')))+'\n'+code,map:null}:null}
const app=(out,...extra)=>({input:'src/app.js',output:{file:'../public/'+out+'/selector.js',format:'iife'},onwarn:(w,next)=>w.code==='CIRCULAR_DEPENDENCY'||next(w),plugins:[...extra,huellas,nodeResolve(),!process.env.PREVIEW && terser({maxWorkers:1})].filter(Boolean)})
const all={'camp-nou':app('camp-nou'),palau:app('palau',capas)}
export default process.env.ONLY?all[process.env.ONLY]:Object.values(all)
