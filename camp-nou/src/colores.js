import * as T from 'three'
import {spotify} from './materials.js'
import {levels} from './layout.js'
// Color de cada butaca: el mosaico del club y, fuera de él, rojo y azul mezclados.
const orig=new T.Color()
const monogram=[
 ['1111111','1111111','1100000','1100000','1111110','1111110','1100000','1100000','1100000'],
 ['0111110','1111111','1100011','1100000','1100000','1100000','1100011','1111111','0111110'],
 ['1111110','1111111','1100011','1100011','1111110','1100011','1100011','1111111','1111110']
]
function mosaic(crest){
 const c=document.createElement('canvas');c.width=640;c.height=288
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(crest,0,0,288,288)
 spotify(ctx,450,144,141,'#ffce23','#211952')
 const badges=ctx.getImageData(0,0,640,288).data
 ctx.clearRect(0,0,640,288)
 ctx.fillStyle='#ffcf21';ctx.font='900 134px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillText('M É S   Q U E',320,79,634)
 ctx.fillText('U N   C L U B',320,219,634)
 const slogan=ctx.getImageData(0,0,640,288).data
 return function(p,part){
  // Fila contada desde el borde de la grada.
  const row=p.r+part.first
  let x,y,buffer=badges
  if(p.z>0&&Math.abs(p.x)<36&&(p.l!==0||row>=20)){
   // 71 m de ancho. Las tres iniciales se componen con butacas enteras.
   // Cada letra ocupa un sector y los dos pasillos quedan entre letras.
   x=.5-p.x/71.6
   if(p.l===1&&row>=21){
    if(Math.abs(p.x)>32.8)return null
    if(Math.abs(p.x)>31.65)return orig.set('#17132f')
    const letters=monogram[Number(part.code)-305],line=30-row,first=(part.cols-14)>>1
    if(letters&&line>=0&&line<9&&letters[line][6-Math.floor((p.c-1-first)/2)]==='1')return orig.set('#0d0e25')
    return orig.set('#ffca18')
   }
   y=p.l===2?.37*(25-row)/24:p.l===4?.374+(3-row)*.006:p.l===3?.391+(3-row)*.007:p.l===1?.545+.321*(20-row)/19:.876+.124*(26-row)/6
   x*=288
  }else if(p.l===1&&Math.abs(p.x)>60&&Math.abs(p.z)<17){
   x=450+p.z*Math.sign(p.x)*288/31
   if(x<306||x>594)return null
   y=(32-row)/31
  }else if(p.l===1&&p.z<0&&Math.abs(p.x)<44){
   x=(.5+p.x/86)*640
   y=(32-row)/31
   buffer=slogan
  }else return null
  let a=Math.floor(x),b=Math.round(y*287)
  if(a<0||a>=640||b<0||b>=288)return null
  let i=(b*640+a)*4
  if(buffer[i+3]<102)return null
  const rr=buffer[i],gg=buffer[i+1],bb=buffer[i+2]
  if(rr>175&&gg>135&&bb<116)return orig.set('#ffcc27')
  if(rr<64&&gg>42&&bb>85)return orig.set('#1452af')
  return orig.setRGB(rr/255,gg/255,bb/255,T.SRGBColorSpace)
 }
}
const gains=[1,.94,.87,1.25,1.21]
export function painter(crest){
 const mark=mosaic(crest)
 return (p,block,row,rnd)=>{
  const {l}=p,{rows}=levels[l],val=rnd()
  const odds=[.025,.095+.49*Math.pow(row/rows,2),.9+.08*row/rows,0,0][l]
  let f=gains[l]*(.81+.35*rnd())*(l>=3?1:row>=rows-5?.67:.97)
  if(l===2)f*=1.24
  f*=.91+.14*Math.cos(.51*p.u)
  let col=mark(p,block)
  if(!col)col=orig.set(block.vip?(l!==4?'#911343':'#223699'):val<odds?(rnd()<.7?'#153db2':'#242477'):(rnd()<.6?'#eb113b':'#c70a35'))
  else f*=1.59
  return col.multiplyScalar(f)
 }
}
