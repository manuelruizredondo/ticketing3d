import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {nodeResolve} from '@rollup/plugin-node-resolve'
import terser from '@rollup/plugin-terser'
// Huella del contenido de cada recurso, para que el navegador no use una copia antigua (src/assets.js).
const dir='../public/camp-nou/assets/'
const versions=()=>Object.fromEntries(readdirSync(dir).filter(f=>/\.(webp|mp4|m4a)$/.test(f)).map(f=>[f,createHash('sha1').update(readFileSync(dir+f)).digest('hex').slice(0,8)]))
const huellas={name:'huellas',transform:(code,id)=>id.endsWith('src/assets.js')?{code:'const VERSIONES='+JSON.stringify(versions())+'\n'+code,map:null}:null}
export default {input:'src/app.js',output:{file:'../public/camp-nou/selector.js',format:'iife'},plugins:[huellas,nodeResolve(),!process.env.PREVIEW && terser({maxWorkers:1})].filter(Boolean)}
