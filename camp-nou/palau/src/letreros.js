import {artwork} from './materials.js'
// Gráfica de los ledes: azul del club con franjas granates y rosas en diagonal.
const slants=(c,x,w,h,list)=>{
 c.save();c.beginPath();c.rect(x,0,w,h);c.clip()
 for(const [at,wide,color] of list){
  c.fillStyle=color;c.beginPath();c.moveTo(x+at*w,h);c.lineTo(x+at*w+wide*w,h);c.lineTo(x+at*w+wide*w+h*.8,0);c.lineTo(x+at*w+h*.8,0);c.fill()
 }
 c.restore()
}
const stripes=[[-.06,.035,'#0d2a7d'],[.0,.05,'#8c1246'],[.06,.03,'#d3246a'],[.86,.03,'#d3246a'],[.9,.05,'#8c1246'],[.96,.03,'#3a1f78']]
const words=(c,crest,x,w,h,text='FC BARCELONA',size=.62,color='#fff')=>{
 c.font='900 '+h*size+'px Arial';c.textBaseline='middle';c.textAlign='left'
 const n=c.measureText(text).width,k=h*.84,a=x+(w-n-k*1.25)/2
 if(crest)c.drawImage(crest,a,h*.08,k*.98,k);c.fillStyle=color;c.fillText(text,a+k*1.25,h*.54)
}
// Vallas de la pista y cinta de los palcos.
export function boardTexture(crest){
 return artwork(4096,104,(c,w,h)=>{
  for(let i=0;i<4;i++){
   const x=i*1024
   c.fillStyle=i%2?'#101f5c':'#123a9c';c.fillRect(x,0,1024,h)
   slants(c,x,1024,h,stripes)
   words(c,crest,x,1024,h,i%2?'PALAU BLAUGRANA':'FC BARCELONA',i%2?.5:.62,i%2?'#ffd23c':'#fff')
  }
 })
}
export function ribbonTexture(crest){
 return artwork(4096,128,(c,w,h)=>{
  c.fillStyle='#10267a';c.fillRect(0,0,w,h)
  for(let i=0;i<16;i++)slants(c,i*256,256,h,[[.05,.22,i%3?'#d3246a':'#8c1246'],[.42,.14,i%2?'#1c49bd':'#0b1a56'],[.7,.2,i%4?'#5b1b63':'#b3204f']])
  for(let i=0;i<2;i++){c.fillStyle='#0d1d63';c.fillRect(i*2048+560,0,930,h);words(c,crest,i*2048+560,930,h)}
 })
}
// Rótulo de los accesos.
export const signTexture=crest=>artwork(768,128,(c,w,h)=>{
 c.fillStyle='#0c1430';c.fillRect(0,0,w,h);words(c,crest,0,w,h,'FC BARCELONA',.5)
})
// Lonas de la cubierta: dos motivos, uno junto a otro.
export const bannerTexture=crest=>artwork(2048,512,(c,w,h)=>{
 const paint=(x,a,b)=>{const g=c.createLinearGradient(x,0,x+1024,h);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(x,0,1024,h)}
 paint(0,'#8f0f2e','#b3173a');paint(1024,'#161c56','#232a72')
 if(crest)c.drawImage(crest,512-190,58,388,396)
 c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 118px Arial';c.fillText('FC BARCELONA',1536,262,930)
})
const back=(c,w,h,on)=>{
 const g=c.createLinearGradient(0,0,w,h)
 for(const [t,v] of on?[[0,'#0b1a56'],[.45,'#1a3fa8'],[.72,'#7a1050'],[1,'#c1123f']]:[[0,'#15161c'],[1,'#1f2028']])g.addColorStop(t,v)
 c.fillStyle=g;c.fillRect(0,0,w,h)
}
// Marcador: cara principal, apagada o encendida.
export const faceTexture=(crest,on)=>artwork(1320,760,(c,w,h)=>{
 back(c,w,h,on)
 if(!on)return
 c.save();c.globalAlpha=.5;slants(c,0,w,h,[[-.25,.06,'#d3246a'],[-.12,.03,'#ffd23c'],[.83,.08,'#0b1a56'],[.95,.04,'#d3246a']]);c.restore()
 if(crest)c.drawImage(crest,w/2-170,56,340,347)
 c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle'
 c.font='900 118px Arial';c.fillText('FORÇA BARÇA!',w/2,508,1100)
 c.fillStyle='#ffd23c';c.font='700 54px Arial';c.fillText('PALAU BLAUGRANA',w/2,628)
 c.fillStyle='#00000026';for(let i=0;i<h;i+=4)c.fillRect(0,i,w,1.2)
})
// Paneles de las esquinas del marcador.
export const cornerTexture=crest=>artwork(256,704,(c,w,h)=>{
 c.fillStyle='#070b1c';c.fillRect(0,0,w,h)
 if(crest)c.drawImage(crest,58,40,140,143)
 c.textAlign='center';c.textBaseline='middle'
 c.fillStyle='#fff';c.font='700 40px Arial';c.fillText('BARÇA',128,232);c.fillText('VISITANT',128,452)
 c.fillStyle='#ffcf33';c.font='900 120px Arial';c.fillText('00',128,330);c.fillText('00',128,550)
 c.fillStyle='#ff4d5e';c.font='700 58px Arial';c.fillText('10:00',128,652)
})
