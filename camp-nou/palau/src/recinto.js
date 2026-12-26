// Palau Blaugrana: nombre, textos, encuadres y extras.
export default {
 name:'Palau Blaugrana',route:'palau',file:'Palau-Blaugrana',inside:'Interior del Palau',
 noun:'Palau',model:'Palau 3D interactivo',ground:'parqué',turf:'PISTA',look:'Pista',
 sun:false,outside:true,video:'',videoName:'',
 photos:[['pista','La pista desde la grada inferior'],['lateral','Los palcos y el anfiteatro'],['alto','Desde lo alto del abanico de Gol Sud'],['parque','A pie de pista']],
 cover:['lateral','Interior del Palau Blaugrana'],main:'pista',
 zones:['Junto a la mesa de anotadores','Detrás de la canasta sur','Frente a los banquillos','Detrás de la canasta norte','Vista diagonal de la pista'],
 screens:'El vídeo se reproduce en las cuatro caras del marcador en bucle y sin sonido.',screenHelp:'las cuatro caras del marcador',
 notice:'Demostración independiente, inspirada en las imágenes del proyecto del nuevo Palau Blaugrana. La distribución, la numeración, las vistas, la disponibilidad y los precios son simulados. No se emiten entradas ni se realizan cobros.',
 start:{l:1,s:13},
 tour:{exterior:false,yaw:-2.75,pitch:.62,zoom:1.05,turn:1.5,rise:.1,out:.12,label:'El abanico de Gol Sud y el anfiteatro',sector:'114',row:10,screens:'Marcador central'},
 pins:{center:8,d:12,y:7,tribune:[12,7],edge:[29,20],edges:{1:[43,22]}},
 view:{
  // Vértices del contorno: abanico al sur, bandas y anfiteatro al norte.
  rim:[[52.5,22,45.9],[61.4,22,36.4],[68.9,22,18.5],[25,16,45.9],[-27,20,43.2],[-39,20,38],[-49,20,28],[-54.4,20,15.5]].flatMap(([x,y,z])=>[[x,y,z],[x,y,-z],[x,0,z],[x,0,-z]]),
  // `head`: alto que ocupa el selector de evento sobre la maqueta.
  aim:8,far:290,head:46,yaw:-2.52,flat:720,
  screens:[[0,13.8,4.3],[4.3,13.8,0],[0,13.8,-4.3],[-4.3,13.8,0]],roof:29,screenZoom:2.3,central:true,
  preview:{from:[0,9.5,24],to:[0,13.4,0],size:[.14,.19,.07]},
  board:{ratio:6.6/3.8,strip:0},
  ceiling:24,
  // Vista exterior: distancias, altura a la que se mira y encuadres [giro, inclinación, zoom].
  outer:{near:128,far:205,low:21,high:19,back:1.75,x:4,start:[2.42,.30,1],front:[1.86,.055,1.12],top:[2.42,.92,.95]},
  air:{zone:[36,22,26],puffs:26,size:12,smoke:[[.040,.042,.056],[0,0,0]],dust:[[1.7,1.65,1.6],[0,0,0]],motes:800,reach:18},
  bloom:[.34,.5,1.02]
 }
}
