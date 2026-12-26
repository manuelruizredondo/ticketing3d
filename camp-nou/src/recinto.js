// Lo que cambia de un recinto a otro: nombre, textos, encuadres y extras.
export default {
 name:'Spotify Camp Nou',route:'estadio',file:'Camp-Nou',inside:'Interior del estadio',
 noun:'estadio',model:'Estadio 3D interactivo',ground:'césped',turf:'CAMPO',look:'Campo',
 // Simulador de sol, vista exterior y vídeo que se pone solo en las pantallas.
 sun:true,outside:true,video:'intro.mp4',videoName:'Vídeo del FC Barcelona',
 photos:[
  ['campo','Interior del estadio'],['fachada','Fachada principal'],['grada','Primera grada'],['aerea','Vista aérea'],['seccion','Sección de las gradas'],['gol','Exterior del gol'],['acceso','Acceso al estadio']
 ],
 cover:['fachada','Fachada del Spotify Camp Nou'],main:'campo',
 zones:['Junto a la línea de banda','Detrás de la portería sur','En la banda de los banquillos','Detrás de la portería norte','Vista diagonal del campo'],
 screens:'El vídeo se reproduce en las tres pantallas en bucle y sin sonido.',screenHelp:'los tres videomarcadores',
 notice:'Demostración independiente del futuro estadio. La numeración de las dos primeras gradas es la del plano oficial. Las vistas, la disponibilidad y los precios son simulados. No se emiten entradas ni se realizan cobros.',
 start:{l:1,s:5},
 // Recorrido de presentación
 tour:{exterior:true,yaw:-.19,pitch:-.045,zoom:1.12,turn:.4,rise:.985,out:-.06,label:'Cubierta panorámica',sector:'335',row:4,screens:'Videomarcadores'},
 // Etiquetas de zona: de dónde sale la línea y dónde se coloca la tarjeta.
 pins:{center:31,d:46,y:27.7,tribune:[48,31.5],edge:[74,52]},
 view:{
  // Contorno que debe caber en la maqueta, punto al que mira y distancia.
  outline:[[75.3,52.4],[68,1.3]],aim:28,far:465,yaw:Math.PI-.235,flat:1150,
  // Pantallas a las que apunta «Ver pantalla» y altura a la que mira «Cubierta».
  screens:[0,1,2].map(i=>[51*Math.sin(i*2*Math.PI/3),61.3,-45*Math.cos(i*2*Math.PI/3)]),roof:59,screenZoom:2,
  // Plano corto de la pantalla mientras se elige el vídeo.
  preview:{from:[0,22,12],to:[0,61,-44],size:[.237,.319,.119]},
  // Proporción de la imagen y parte de la pantalla que ocupa el rótulo fijo.
  board:{ratio:2.46,strip:55/592},
  ceiling:52,
  air:{zone:[62,44,46],puffs:48,size:24,smoke:[[.105,.075,.165],[.075,.070,.060]],dust:[[2.6,2.1,2.9],[2.2,1.8,1.1]]},
  bloom:[.42,.55,1.02]
 }
}
