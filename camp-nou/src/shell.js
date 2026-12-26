import {N,levels,layout,aisles,soffit} from './layout.js'
import {P,tint,batch,ledTexture} from './materials.js'
import {Color} from 'three'
import {pitch} from './pitch.js'
import {opening,barriers} from './barriers.js'
// Luces de la noche. Los valores superan 1 porque son focos de luz: iluminan
// la grada en el horneado de Blender y crean el resplandor en pantalla.
const red=[2.6,.10,.07],blue=[.24,.20,3.3],warm=[1.9,1.16,.42],white=[2.1,1.95,2.3]
const hue=(c,f=1)=>tint(new Color(...c),f)
// Galería abierta bajo la segunda grada: costillas de hormigón rematadas con una
// línea de luz, roja o azul, y el vestíbulo iluminado al fondo.
export const gallery={floor:levels[0].h+levels[0].rise*(levels[0].rows-1),from:levels[0].base+levels[0].rows*levels[0].depth,back:27.1,ribs:N*2}
const under=d=>11.55+(d-19.37)*.4738
const wave=t=>11.36+1.95*t*t*(3-2*t)+.16*Math.sin(t*Math.PI*2)
function concourse(wall,glow,ring){
 const {floor,from,back,ribs}=gallery
 ring(from,floor,back,floor,['#5c6072','#5c6072','#7d766f','#7d766f'],{n:N*4})
 ring(back,floor,back,floor+.32,'#4a4650',{n:N*4})
 ring(back,11.62,back,under(back),'#b9a78c',{n:N*4})
 for(let i=0;i<ribs;i++){
  const u=i*N/ribs,next=(i+1)*N/ribs,w=.055
  // Fondo: pilastra de color, puerta iluminada y paño claro.
  for(let k=0;k<4;k++){
   const a=u+w+(next-u-w)*k/4,b=u+w+(next-u-w)*(k+1)/4
   if(k===1||k===2)glow.quad(P(a,back,floor+.32),P(b,back,floor+.32),P(b,back,11.62),P(a,back,11.62),[hue(warm,.34),hue(warm,.34),hue(warm,.9),hue(warm,.9)])
   else wall.quad(P(a,back,floor+.32),P(b,back,floor+.32),P(b,back,11.62),P(a,back,11.62),'#e2cf9f')
  }
  glow.band(back-.5,11.72,back-.38,11.72,hue(warm,1.7),{n:1,start:u+w*2,end:next-w})
  const pillar=i%2?red:blue
  glow.quad(P(u-w*.5,back-.28,floor),P(u+w*.5,back-.28,floor),P(u+w*.5,back-.28,11.6),P(u-w*.5,back-.28,11.6),hue(pillar,.42))
  for(const k of [-1,1])wall.quad(P(u+k*w*.5,back-.28,floor),P(u+k*w*.5,back,floor),P(u+k*w*.5,back,11.6),P(u+k*w*.5,back-.28,11.6),'#5b5560')
  // Costilla en ménsula y su línea de luz.
  const steps=12,d=t=>19.62+(back-19.62)*t
  for(let j=0;j<steps;j++){
   const t=j/steps,v=(j+1)/steps,da=d(t),db=d(v),ya=wave(t),yb=wave(v)
   if(da>=21.6)for(const k of [-1,1])wall.quad(P(u+k*.034,da,ya),P(u+k*.034,db,yb),P(u+k*.034,db,under(db)),P(u+k*.034,da,under(da)),['#8b8490','#8b8490','#4b4754','#4b4754'])
   if(da>=21.6)wall.quad(P(u-.034,da,ya),P(u+.034,da,ya),P(u+.034,db,yb),P(u-.034,db,yb),'#77717f')
   if(j<steps-1)glow.beam(P(u,da,ya-.07),P(u,db,yb-.07),.062,hue(i%2?red:blue))
  }
 }
}
export function structure(scene,crest){
 const wall=batch(scene,null,'concrete'),ads=ledTexture(crest),ribbon=batch(scene,ads,'led'),halo=batch(scene,ads,'ring'),mono=ledTexture(crest,true)
 const glow=batch(scene,null,'glow')
 pitch(scene,crest)
 const desk=batch(scene,mono,'led')
 const ring=(d,y,d2,y2,c,op)=>wall.band(d,y,d2,y2,c,op)
 ring(-.04,-.3,1,.65,'#09162e')
 for(let l=0;l<levels.length;l++){
  const {base:base,h,rise,rows,depth}=levels[l]
  let d1=base+rows*depth,y1=h+rise*(rows-1)
  for(let i=0;i<rows;i++){
   let d=base+i*depth,y=h+rise*i
   const walk=l<3&&(i===levels[l].gate||l===1&&i===16)
   const shade=l>=3?.78:i>rows-5?.7:.97
   const edge=walk?'#616579':'#434960',back=walk?'#555f72':'#202436'
   ring(d,y,d+depth,y,[tint(edge,shade),tint(edge,shade),tint(back,shade),tint(back,shade)],{n:N*4})
   if(i>0)ring(d,y-rise,d,y,'#2c3044',{n:N*4})
  }
  for(const aisle of aisles[l]){
   const {u:j,lo:a,hi:b}=aisle
   for(let i=aisle.from;i<=aisle.to;i++){
    const d=base+i*depth,y=h+rise*i
    const v=j-a+.003,u=j+b-.003
    const p=(s,d,y)=>P(s,d,y+.012)
    const col=i>rows-6?'#323956':l===2?'#54628a':'#454e69'
    wall.quad(p(v,d,y),p(u,d,y),p(u,d+depth,y),p(v,d+depth,y),col)
    if(i<rows-1){
     let k=d+depth*.51,y2=y+rise*.5
     wall.quad(p(v,k,y),p(u,k,y),p(u,k,y2),p(v,k,y2),'#495268')
     wall.quad(p(v,k,y2),p(u,k,y2),p(u,d+depth,y2),p(v,d+depth,y2),col)
    }
   }
   if(aisle.gate){
    const {a,b,d,y}=opening(l,aisle)
    for(let i=0;i<4;i++){
     let x=d+i*depth,z=y+i*rise+.037
     wall.quad(P(a,x,z),P(b,x,z),P(b,x+depth,z),P(a,x+depth,z),['#202438','#202438','#0b0d1e','#0b0d1e'])
     wall.quad(P(a,x+depth-.008,z),P(b,x+depth-.008,z),P(b,x+depth-.008,z+rise),P(a,x+depth-.008,z+rise),'#0a0c15')
    }
    const back=d+depth*3.79,u=y+rise*3.68
    wall.quad(P(a,back,u-.36),P(b,back,u-.36),P(b,back,u+.18),P(a,back,u+.18),'#0e1630')
    wall.quad(P(j-.04,back-.08,u-.05),P(j+.04,back-.08,u-.05),P(j+.04,back-.08,u+.13),P(j-.04,back-.08,u+.13),'#69cfa9')
   }
  }
  // Pasillo ante los sectores que empiezan más arriba.
  for(const p of layout[l])if(p.first)wall.band(p.base-depth,p.h-rise+.008,p.base,p.h-rise+.008,['#6d7286','#6d7286','#565b70','#565b70'],{n:Math.ceil((p.b-p.a)*8),start:p.a,end:p.b})
  for(const rail of barriers(l))wall.beam(rail.a,rail.b,rail.width,rail.color)
  if(l>0){
   const {bottom,lip,edge,end}=soffit(l)
   ring(base-.28,h-.88,d1+1,y1-1.6,'#101427')
   ring(base-.31,h-.9,base-.31,h+.04,'#051228')
   ring(base-.4,h+.055,base+.1,h+.055,'#b3c5e1')
   ring(base-.27,h-1,base-.27,h-.87,'#a6bfe1')
   ring(edge,lip,end,lip,['#252840','#252840','#151725','#151725'])
   if(l===1)concourse(wall,glow,ring)
   else ring(end,lip,base+6,bottom-.6,'#10182b')
   glow.band(end-.35,lip-.016,end-.22,lip-.016,hue(l===1?white:warm,l===1?.7:.8))
   if(l===1){
    // Anillo blanco de ledes: la luz que domina el estadio de noche.
    halo.band(base-.34,h-.8,base-.34,h+.012,'#ffffff',{repeat:22})
    for(let i=0;i<20;i++)glow.box(...P(i*2.4+.6,base-.62,h-1.22),.34,.2,.34,hue([5.2,4.5,3.4]),0)
   }else if(l<3)ribbon.band(base-.34,h-.8,base-.34,h+.012,'#ffffff',{repeat:34})
   else desk.band(base-.34,h-.8,base-.34,h+.012,'white',{repeat:24})
   if(l>=2){
    let u=base+2.25
    // Palcos con las luces encendidas: cada ventana tiene la suya.
    glow.band(u,bottom-.05,u,h-.74,(a,b,i)=>hue([[1.5,.92,.42],[1.2,.86,.52],[.28,.22,.24],[1.6,1.05,.55],[.75,.5,.36],[.2,.24,.42],[1.3,.8,.34]][(i*5+(i>>3))%7],.42),{n:N*14})
    glow.band(u-.2,h-1.42,u-.2,h-1.35,hue(warm,1.1))
    ring(u-.15,h-1.25,u-.15,h-1.14,'#5790c8')
    ring(u-.05,h-1.12,u-.05,h-.7,'#0d162a')
   }
   for(let s=0;s<N*3;s++){
    let k=s/3
    if(l!==1)wall.beam(P(k,base+2,bottom),P(k,base+2,h-.8),.166,'#161521')
   }
  }
 }
 ring(69.95,49,70.5,53.42,'#1c2948')
 ring(70.03,49.05,70.03,49.7,'#152041')
 desk.band(70.02,49.95,70.08,50.98,'white',{repeat:26})
 glow.band(70.25,52.07,70.26,52.3,hue(warm,1.2))
 ring(70.3,52.85,70.32,53.1,'#e0ebff')
 const light=glow.finish()
 light.name='glow'
 return [wall.finish(),desk.finish(),ribbon.finish(),halo.finish()]
}
