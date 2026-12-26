import {S,N,levels,cuts,point} from './layout.js'
import {rim} from './barriers.js'
import {ends} from './shell.js'
// Contorno de la grada visto desde arriba, con la altura del remate.
export function outline(){
 const out=[],push=(u,d,y)=>{const [x,z]=point(u,d);out.push([x,z,y])}
 const d2=levels[2].base+levels[2].rows*levels[2].depth+.25,d4=levels[4].base+levels[4].rows*levels[4].depth+.3
 for(const u of cuts(S('Sborde'),S('Nborde')+N,d2))push(u,d2,rim.anf)
 const slope=d=>Math.min(rim.alta,levels[4].h+(d-levels[4].base)/levels[4].depth*levels[4].rise+.9)
 out.push([25.2,-45.5,15.6])
 for(let d=30.8;d<d4;d+=2.2)push(ends(d)[0],d,slope(d))
 const [a,b]=ends(d4)
 for(const u of cuts(a,b,d4))push(u,d4,rim.alta)
 for(let d=30.8+2.2*Math.floor((d4-30.8)/2.2);d>30.7;d-=2.2)push(ends(d)[1],d,slope(d))
 out.push([25.2,45.5,15.6])
 return out.filter(([x,z],i)=>!i||Math.hypot(x-out[i-1][0],z-out[i-1][1])>.05)
}
