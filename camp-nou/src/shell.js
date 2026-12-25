import {N,levels,layout,soffit} from './layout.js'
import {P,tint,batch,ledTexture} from './materials.js'
import {pitch} from './pitch.js'
import {opening,barriers} from './barriers.js'
export function structure(scene,crest){
 const wall=batch(scene),ads=ledTexture(crest),ribbon=batch(scene,ads),mono=ledTexture(crest,true)
 pitch(scene,ads)
 const desk=batch(scene,mono)
 const ring=(d,y,d2,y2,c,op)=>wall.band(d,y,d2,y2,c,op)
 ring(-.04,-.3,1,.65,'#09162e')
 for(let l=0;l<levels.length;l++){
  const {base:base,h,rise,rows,depth}=levels[l]
  let d1=base+rows*depth,y1=h+rise*(rows-1)
  for(let i=0;i<rows;i++){
   let d=base+i*depth,y=h+rise*i
   const walk= i===Math.round(rows*.43)&&l<3
   const shade=l>=3?.78:i>rows-5?.7:.97
   const edge=walk?'#616579':'#434960',back=walk?'#555f72':'#202436'
   ring(d,y,d+depth,y,[tint(edge,shade),tint(edge,shade),tint(back,shade),tint(back,shade)],{n:N*4})
   if(i>0)ring(d,y-rise,d,y,'#2c3044',{n:N*4})
  }
  for(let s=0;s<N;s++){
   const j=s+.5
   for(let i=0;i<rows;i++){
    const d=base+i*depth,y=h+rise*i
    const a=layout[l][s].aisle,b=layout[l][(s+1)%N].aisle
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
   if(s%2===0&&l<3){
    const {a,b,d,y}=opening(l,s)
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
  for(const rail of barriers(l))wall.beam(rail.a,rail.b,rail.width,rail.color)
  if(l>0){
   const {bottom,lip,edge,end}=soffit(l)
   ring(base-.28,h-.88,d1+1,y1-1.6,'#101427')
   ring(base-.31,h-.9,base-.31,h+.04,'#051228')
   ring(base-.4,h+.055,base+.1,h+.055,'#b3c5e1')
   ring(base-.27,h-1,base-.27,h-.87,'#a6bfe1')
   ring(edge,lip,end,lip,['#252840','#252840','#151725','#151725'])
   ring(end,lip,base+6,bottom-.6,'#10182b')
   ring(end-.35,lip-.016,end-.22,lip-.016,'#b7bace')
   if(l<3)ribbon.band(base-.34,h-.8,base-.34,h+.012,'#ffffff',{repeat:l===1?22:34})
   else desk.band(base-.34,h-.8,base-.34,h+.012,'white',{repeat:24})
   if(l>=2){
    let u=base+2.25
    ring(u,bottom-.05,u,h-.74,(a,b,i)=>['#13243a','#23344b','#1d273b','#202434','#443943','#11233e','#293142'][i%7],{n:N*14})
    ring(u-.2,h-1.42,u-.2,h-1.35,'#ffd392')
    ring(u-.15,h-1.25,u-.15,h-1.14,'#5790c8')
    ring(u-.05,h-1.12,u-.05,h-.7,'#0d162a')
   }
   for(let s=0;s<N*3;s++){
    let k=s/3
    if(l===1)wall.beam(P(k,base+3.1,8.52),P(k,base+3.1,12.2),.48,'#32384c')
    else wall.beam(P(k,base+2,bottom),P(k,base+2,h-.8),.166,'#161521')
   }
  }
 }
 ring(69.95,49,70.5,53.42,'#1c2948')
 ring(70.03,49.05,70.03,49.7,'#152041')
 desk.band(70.02,49.95,70.08,50.98,'white',{repeat:26})
 ring(70.25,52.07,70.26,52.3,'#839ac0')
 ring(70.3,52.85,70.32,53.1,'#e0ebff')
 return [wall.finish(),desk.finish(),ribbon.finish()]
}
