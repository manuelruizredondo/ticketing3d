import {nodeResolve} from '@rollup/plugin-node-resolve'
import terser from '@rollup/plugin-terser'
export default {input:'src/app.js',output:{file:'../public/camp-nou/selector.js',format:'iife'},plugins:[nodeResolve(),!process.env.PREVIEW && terser({maxWorkers:1})].filter(Boolean)}
