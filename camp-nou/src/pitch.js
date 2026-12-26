import {artwork,batch,billboard,boardTexture} from './materials.js'
import {TAU,clamp} from './layout.js'
import * as T from 'three'

function grass(){
 return artwork(3072,2048,(c,w,h)=>{
  const s=w/120
  c.fillStyle='#38743a';c.fillRect(0,0,w,h)
  c.save();c.translate(w/2,h/2);c.scale(s,s)
  for(let i=-1;i<=18;i++){
   c.fillStyle=i%2?'#438535':'#50983c';c.fillRect(-52.5+i*105/18,-40,105/18+.03,80)
  }
  for(let i=0;i<16;i++){
   c.fillStyle=i%2?'#d8ffac04':'#03290504';c.fillRect(-60,i*5-40,120,5)
  }
  c.restore()
  const data=c.getImageData(0,0,w,h),v=data.data
  let seed=3814
  for(let y=0,k=0;y<h;y++){
   let dy=(y/h-.5)*2
   for(let x=0;x<w;x++,k+=4){
    let dx=(x/w-.5)*2
    seed=Math.imul(seed,1664525)+1013904223|0
    const light=1.15-.12*dx*dx-.10*dy*dy-.38*(clamp((Math.abs(dx)-.87)*8,0,1)+clamp((Math.abs(dy)-.865)*7,0,1))+.025*Math.cos(x*.013)*Math.sin(y*.018)
    let noise=seed/136000000+1.5*Math.sin(x*1.35)
    v[k]=v[k]*light+noise*.9;v[k+1]=v[k+1]*light+noise;v[k+2]=v[k+2]*light+noise*.7
   }
  }
  c.putImageData(data,0,0)
  c.translate(w/2,h/2);c.scale(s,s);c.lineWidth=.2;c.strokeStyle='#fcfff4';c.fillStyle='#fcfff4'
  c.strokeRect(-52.5,-34,105,68)
  const line=(x,y,u,z)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,z);c.stroke()}
  const arc=(x,y,r,a=0,b=TAU,dot=false)=>{c.beginPath();c.arc(x,y,r,a,b);dot?c.fill():c.stroke()}
  line(0,-34,0,34);arc(0,0,9.15);arc(0,0,.26,0,TAU,true)
  for(let i=0;i<2;i++){
   c.rotate(Math.PI)
   c.save()
   c.translate(-52.5,0)
   const dx=i===0?1.24:-1.24, dz=i===0?-.6:.6
   c.strokeStyle='#0d161c6e';c.lineWidth=.11
   line(dx,-3.66+dz,dx,3.66+dz)
   for(let j of [-3.66,3.66]){
    line(0,j,dx,j+dz);line(-1.94,j,dx-1.94,j+dz)
    line(-1.94,j,0,j)
   }
   c.strokeStyle='#10132142';c.lineWidth=.019
   for(let k=0;k<51;k++)line(dx-1.94,k*7.32/50-3.66+dz,dx,k*7.32/50-3.66+dz)
   for(let k=1;k<=14;k++)line(dx-k*1.94/14,-3.66+dz,dx-k*1.94/14,3.66+dz)
   c.restore()
   c.strokeRect(-52.5,-20.16,16.5,40.32);c.strokeRect(-52.5,-9.16,5.5,18.32)
   arc(-41.5,0,.245,0,TAU,true);arc(-41.5,0,9.15,-.926,.926)
   arc(-52.5,-34,1,0,TAU/4);arc(-52.5,34,1,-TAU/4,0)
  }
 })
}
export function pitch(parent,crest){
 const field=billboard(parent,grass(),0,.012,0,120,80)
 // Con cuadrícula, para que recoja la luz horneada de la noche.
 field.geometry=new T.PlaneGeometry(120,80,60,40)
 field.material.userData.kind='grass'
 field.rotation.x=-Math.PI/2
 field.material.polygonOffset=true;field.material.polygonOffsetUnits=-1;field.material.polygonOffsetFactor=-.25
 const b=batch(parent),lights=batch(parent,boardTexture(crest),'led')
 b.box(0,-.77,0,129,.42,89,'#152237')
 b.box(0,-.53,0,121,.09,81,'#193d2d')
 for(let j of [-1,1]){
  const X=j*52.5
  for(let k of [-1,1]){
   b.box(X,1.22,k*3.66,.125,2.44,.125,'#ffffff')
   b.box(X+j*1.94,1.23,k*3.66,.065,2.46,.065,'#e1e4eb')
   b.box(X+j*.98,.045,k*3.66,1.98,.09,.09,'#fefefe')
   b.box(X,.786,k*34,.058,1.56,.058,'#fffada')
   b.quad([X,1.55,k*34],[X-.48,1.56,k*34-.1],[X-.48,1.24,k*34-.1],[X,1.22,k*34],'#ffce17')
   for(let i=1;i<14;i++)b.box(X+j*i*1.94/14,1.20,k*3.66,.012,2.4,.01,'#f4f6fb')
  }
  b.box(X,2.44,0,.12,.12,7.44,'#ffffff')
  for(let i=0;i<=18;i++){
   b.box(X+j*1.94,i*2.44/18,0,.012,.014,7.34,'#e0e5f2')
   for(let k of [-1,1])b.box(X+j*.97,i*2.44/18,k*3.66,1.94,.014,.012,'#e3eeff')
  }
  for(let i=0;i<=50;i++){
   b.box(X+j*1.94,1.22,i*7.32/50-3.66,.012,2.4,.014,'#eef5fe')
   b.box(X+j*.97,2.44,i*7.32/50-3.66,1.94,.014,.014,'#eef5fe')
  }
  for(let i=0;i<=12;i++)b.box(X+j*i*1.94/12,2.44,0,.013,.012,7.34,'#dbe7f8')
  b.box(j*60.1,.48,0,.18,.96,68,'#131d32')
  b.box(0,.48,j*39.46,107,.96,.16,'#111827')
  lights.quad([53.45*j,.05,39.34*j],[-53.45*j,.05,39.34*j],[-53.45*j,.96,39.34*j],[53.45*j,.96,39.34*j],'white',0,0,4,1)
  lights.quad([59.97*j,.05,-34*j],[59.97*j,.05,34*j],[59.97*j,.96,34*j],[59.97*j,.96,-34*j],'white',0,0,3,1)
  // Banquillos de la banda de Tribuna
  b.box(j*13,.16,41.5,15,.3,2.45,'#0e162a')
  b.box(j*13,.87,42.57,15,1.5,.1,'#0c1a49')
  b.box(j*13,1.67,41.98,15,.16,1.58,'#27346c')
  for(let i=-10;i<=10;i++){
   b.box(j*13+i*.67,.92,41.8,.56,.82,.22,'#ac163a')
   b.box(j*13+i*.67,.63,41.52,.56,.19,.53,'#e52d44')
  }
  for(let k of [-1,1]){
   let a=[j*53.5,.04,k*39.34],d=[j*60,.04,k*34]
   if(j===k)[a,d]=[d,a]
   lights.quad(a,d,[d[0],.96,d[2]],[a[0],.96,a[2]],'white',.125,0,.32,1)
  }
 }
 b.finish();lights.finish()
}
