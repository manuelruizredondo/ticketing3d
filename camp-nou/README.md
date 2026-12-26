# Spotify Camp Nou · Selector de entradas en 3D

Prototipo independiente del estadio una vez reformado, en español, para escritorio y móvil. Las gradas, los precios, la ocupación y las vistas son aproximaciones para la demostración. No hay un plano oficial de butacas conectado, bloqueo de inventario, pagos ni emisión de localidades.

El Palau Blaugrana usa esta misma aplicación con su propio recinto: [palau/README.md](palau/README.md).

## Abrir el proyecto

Para usar la copia autónoma, abre `Camp-Nou.html` en un navegador con WebGL 2. Toda la demostración está integrada. Si el navegador no ofrece aceleración 3D, siguen disponibles el plano de butacas, el simulador de sol y el resumen.

El directorio `../public/camp-nou` incluye la versión web lista para servir. Dentro de Ticketing3D se abre en `#/estadio`. Para probarla suelta, ejecuta desde esta carpeta `python3 -m http.server 8437 --directory ../public/camp-nou --bind 127.0.0.1` y abre [el selector](http://127.0.0.1:8437/).

## Usar el selector

1. **Sector.** Elige de una a seis entradas. Arrastra para girar y amplía la maqueta con la rueda o con dos dedos. Al pasar por una grada se ilumina el sector, con el precio y la proporción estimada de localidades al sol. Pulsa sobre el sector, una etiqueta o **Ver zonas**. Las etiquetas abren el sector de la zona al precio «Desde». **Filtros** permite limitar la grada y el precio máximo.
2. **Butaca.** La cámara se sitúa de frente al sector y encuadra todas sus butacas en 3D, sin asignarte ninguna. La fila 1 es la más próxima al campo. Pulsa **Filas** para acercarte a una fila, o amplía con **+**, la rueda o dos dedos. Arrastra para variar el ángulo o, si has ampliado, para desplazarte. **Ver todo el sector** recupera el encuadre frontal. Las cruces indican asientos ocupados y los guiones, plazas donde no cabe el grupo completo. Al señalar una butaca se iluminan sus acompañantes. Al pulsarla, la cámara viaja desde el encuadre actual hasta la altura de los ojos y gira suavemente hacia el césped. También puedes usar las flechas y pulsar Intro con el foco en el estadio.
3. **Vista.** Arrastra para mirar alrededor. Puedes cambiar de sitio pulsando sobre otra butaca visible y libre. El selector mantiene el tamaño del grupo y recalcula el precio. Si no cabéis juntos, conserva la selección. El desplegable superior alterna entre tus propias butacas. **Cambiar asientos** vuelve a mostrar el sector de frente con la selección marcada. **Sectores** regresa a la maqueta.
4. **Resumen.** Comprueba las butacas, la fecha, la hora, la exposición y el importe. Puedes guardar estos datos en un archivo de texto. La demostración no realiza reservas ni pagos.

## Simular el sol y la sombra

Pulsa la hora en la maqueta o en la vista desde el asiento. El sector se abre con los colores originales del estadio. Activa **Sol y sombra** en la barra inferior para ver la exposición de cada butaca. Elegir un día, escribir una hora o arrastrar el reloj también activa los colores de exposición. Desactiva el interruptor para recuperar los colores originales sin cambiar la hora. **Ahora** usa la fecha y hora locales de Barcelona. Las butacas naranjas reciben sol directo y las azules quedan a la sombra. De noche se encienden el anillo blanco, la galería y las líneas de color. El botón del sol o la luna cambia entre las 17:00 y las 22:30.

La demostración empieza el próximo 21 de junio a las 22:30, con el estadio iluminado. Para comparar sol y sombra pasa al día, pulsa **Lateral** y **Ver sol en 233** o elige la **2.ª grada**. Compara el mediodía con las cinco de la tarde en la fila 10. Cuando todas las localidades disponibles tienen la misma iluminación, se sugiere un sector con otra exposición si hay un grupo libre que cumple los filtros. La propuesta permite revisar el precio y cambiar de sector sin elegir ninguna butaca.

Desde el asiento, abre el reloj para consultar el intervalo estimado de sol directo de esa localidad durante el día. El trazo amarillo sobre la escala horaria marca el intervalo. El simulador mantiene el día y la hora al cambiar de vista.

El cálculo usa la posición del sol en Barcelona, el horario de verano de Europa/Madrid y la orientación estimada del campo. Se proyecta un rayo desde la altura de los ojos hacia los dos anillos de la abertura y los bordes de los voladizos. La iluminación del estadio usa las mismas medidas. Los intervalos se buscan cada cinco minutos y se refinan al minuto. Los intervalos muy breves pueden pasar inadvertidos.

Es una estimación con cielo despejado y la cubierta terminada. La fase real de las obras, las nubes, los cables, las barandillas, los edificios próximos y otros obstáculos pequeños pueden cambiar el resultado. La hora de salida y puesta del sol se calcula sobre el horizonte geométrico.

## Explorar el estadio

- **Cubierta** orienta la vista hacia la abertura y **Ver pantalla** apunta al videomarcador. Para ver el escudo grande de frente, selecciona **Lateral** y mira hacia el campo.
- Usa **Exterior** para girar alrededor de las terrazas y elige **Fachada** o **Cubierta**. Para volver al estadio abierto pulsa **Elegir zona**.
- **Recorrido 3D** reproduce una demostración de 24 segundos con una butaca de ejemplo. Sal con **Salir** o Esc. Al elegir tus entradas manualmente, tú decides en qué butaca sentarte.
- El icono de imagen abre las siete vistas del proyecto facilitadas como referencia.

## Sectores, zonas y precios

Las dos primeras gradas siguen el plano oficial de localidades. Los números crecen en sentido horario desde el extremo sur de Tribuna:

- **1.ª grada:** del 101 al 125 y el 100. A pie de campo, los sectores 20 a 24 en Gol Sud y los palcos 02 a 06 en Tribuna.
- **2.ª grada:** anillo bajo del 201 al 254 y el 200, con el 000 en el centro de Tribuna; anillo alto del 301 al 358 y el 300. Los separa un pasillo que ocupa la fila 17 de la grada.
- **3.ª grada y anillos VIP:** el plano los marca en obras y sin numerar. Aquí llevan numeración propia: 4xx, 5xx y 6xx.

En el plano, los sectores de los extremos de Lateral y Tribuna (101, 106, 113, 118 y los de encima) se reparten entre dos categorías. Aquí cuentan enteros como Lateral o Tribuna. El número de butacas por fila es una estimación.

Los precios son simulados. Entre zonas, y entre la primera grada y la segunda, guardan la proporción de los abonos de la temporada 26/27.

## Vídeo en las pantallas

Las pantallas reproducen `../public/camp-nou/assets/intro.mp4` (3 minutos, unos 5 MB), que se empieza a descargar al ver las pantallas por primera vez. Para cambiarlo, recorta el vídeo a la proporción de la pantalla, 2,46:1, y quita el audio. Por ejemplo, desde uno de 1920 × 1080:

```sh
ffmpeg -i original.mp4 -an -vf "crop=1920:780:0:232,scale=640:260,format=yuv420p" -c:v libx264 -preset slow -crf 31 -maxrate 240k -bufsize 900k -movflags +faststart ../public/camp-nou/assets/intro.mp4
```

Si el dispositivo pide reducir el movimiento o ahorrar datos, se muestra el escudo fijo.

## Rótulos y estrellas

Desde la butaca, los rótulos luminosos de las gradas se desplazan despacio y de noche se ven estrellas por la abertura. La velocidad está en `animate`, en `src/view.js`; la cantidad y el brillo de las estrellas, en `starfield`, en `src/daylight.js`. En la maqueta los rótulos no se mueven, y con el movimiento reducido tampoco.

Abre **Pantallas** en la barra superior o pulsa el icono del monitor en el móvil. Elige **Elegir vídeo** y selecciona un archivo local compatible con tu navegador. Se recomienda MP4 con H.264. La vista previa se dibuja sobre el videomarcador del estadio. **Ajustar al marco** conserva toda la imagen y **Rellenar pantalla** recorta los bordes sin deformarla.

Las tres pantallas curvas comparten un vídeo sincronizado, en bucle y sin audio. Puedes pausar, avanzar, cambiar el clip, apagar las pantallas o volver al vídeo del club. Pulsa **Listo** para volver al selector. Desde una butaca, **Campo** recupera la vista del césped. También puedes iniciar **Recorrido 3D** con tu vídeo.

El archivo se usa en la pestaña actual. Se pausa al ocultar el estadio o volver al plano abierto. Se libera al quitarlo, sustituirlo o recargar la página. No se envía al servidor ni se incorpora al HTML compartido.

## Sonido ambiente

`../public/camp-nou/assets/ambiente.m4a` (6,2 MB) suena en bucle desde el primer clic, porque el navegador no permite antes. El botón del altavoz lo silencia y la elección se recuerda. Se oye bajo y apagado desde el exterior, y entero en la butaca. Se detiene al cambiar de pestaña. No arranca solo si el dispositivo pide ahorrar datos, y la copia autónoma no lo lleva.

La grabación original se repite cada 499,9657 segundos. El archivo contiene una vuelta (8 min 20 s) y 4 segundos más, que `src/sonido.js` funde con el principio. Si cambias el audio, ajusta `LOOP`.

## Modificar

Usa Node.js 22 y npm. Desde la carpeta del proyecto ejecuta en orden los siguientes comandos.

```sh
npm ci
npm test
npm run build
node portable.mjs
```

El último paso crea el archivo autónomo `Camp-Nou.html`. Los cambios de estilo y estructura HTML se hacen directamente en `../public/camp-nou/style.css` y `../public/camp-nou/index.html`. El paquete JavaScript se genera a partir de `src`.

| Archivo | Contenido |
| --- | --- |
| `src/layout.js` | Geometría, precios, gradas, sectores, filas y grupos contiguos. El inventario simulado es determinista. |
| `src/view.js`, `src/flight.js` | Transiciones de la misma cámara 3D, descenso por el óculo en el recorrido y traslados entre asientos. |
| `src/section-camera.js` | Eje frontal de cada sector, encuadre de filas, giro, ampliación y desplazamiento. |
| `src/shell.js`, `src/barriers.js`, `src/pitch.js`, `src/materials.js` | Gradas, pasillos, barandillas, campo y materiales. |
| `src/canopy.js`, `src/exterior.js` | Cubierta tensada, videomarcadores, terrazas, accesos y entorno esquemático. |
| `src/screens.js` | Reproducción local, textura de vídeo compartida y encuadre. |
| `src/sonido.js` | Ambiente en bucle, volumen según el lugar y relevo sin cortes. |
| `src/picking.js` | Comprobación de obstáculos entre la cámara y la butaca. |
| `src/sector.js` | Controles de la vista 3D, marcadores de fila, disponibilidad, grupos, teclado y alternativa para navegadores sin WebGL 2. |
| `src/sun.js`, `src/sundial.js` | Reloj en hora local de Barcelona, trayectoria solar, sombras, intervalos y sugerencia de sector. |
| `src/daylight.js` | Cielo, proyección de la luz solar e integración de la dispersión en el volumen iluminado. |
| `src/aire.js` | Humo leve sobre el césped y motas de polvo, solo desde la butaca. Cantidad y color se ajustan en `src/view.js`. |
| `src/recinto.js` | Textos, encuadres y extras del recinto. |
| `src/grupos.js` | Ocupación simulada y grupos contiguos. |
| `src/noche.js`, `src/butaca.js` | Luz nocturna horneada y malla de la butaca. Se generan con Blender. |
| `src/seating.js` | Butacas instanciadas, mosaicos, selección y nivel de detalle. |
| `src/app.js` | Interacción, filtros, galería, recorrido y resumen. |

### Lo que sale de Blender

`blender/generar.sh` (Blender 4.4, Node y Python con `numpy` y `pillow`) regenera la butaca, las texturas y la luz de la noche.

| Paso | Qué hace |
| --- | --- |
| `1_butaca.py` | Modela la butaca abatible y hornea su relieve y su oclusión en `butaca.webp`. Con `--foto` guarda las vistas de frente, lado y arriba. |
| `2_texturas.py` | Hormigón y césped repetibles. |
| `3_exportar.mjs` | Saca la geometría del estadio tal y como la construye `src`. |
| `4_noche.py` | Ilumina el estadio con Cycles y guarda la luz de cada vértice y de cada zona de butacas. |
| `5_empaquetar.py` | Lo convierte en `noche.webp`, `entorno.webp` y las demás imágenes. |

La luz se guarda por vértice y en orden: si cambias la geometría de `shell.js`, `canopy.js`, `pitch.js` o `barriers.js`, ejecuta `blender/generar.sh <carpeta> luz`. Si no, la consola avisa de que no corresponde.

Las pruebas comprueban la disponibilidad simulada de grupos, la separación entre las barandillas y las butacas, la altura libre bajo los voladizos, la selección de asientos visibles y las proporciones de vídeo. También comprueban los cambios de hora estacionales, la proyección sobre los voladizos, los intervalos de luz y el encuadre frontal de los 240 sectores y de cada fila en escritorio y en móvil vertical y horizontal. Verifican que la cámara sale del encuadre actual y se acerca sin retrocesos ni desplazamientos laterales a la butaca elegida, incluso después de ampliar la vista. Los controles de cámara respetan la preferencia del dispositivo de reducir el movimiento al cambiar de vista. El recorrido de presentación se inicia manualmente.

Para usar un inventario real habría que importar la geometría y los identificadores oficiales, cargar precios y disponibilidad del partido y validar en el servidor las reservas antes del pago.

## Referencias

- [Ecuaciones de posición solar de NOAA](https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF#page=1) para la declinación y la ecuación del tiempo.
- Centro del campo y orientación estimados a partir de [la geometría del terreno de juego](https://www.openstreetmap.org/way/35815805). © [Colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL. [Plano de referencia del FC Barcelona](https://media3.fcbarcelona.com/media/asset_publics/resources/000/095/575/original/CAS_002_cataleg_HOSPITALITY_2014.v1397636668.pdf#page=21) para la disposición de los fondos y las tribunas.

- [Vídeo de referencia de Ascenta Studio](https://www.instagram.com/p/Df_5s4VR-gV/) para el recorrido. La animación se calcula en tiempo real.
- [Descripción del proyecto del FC Barcelona](https://www.fcbarcelona.es/es/noticias/3537406/i-proceso-de-licitacion-reforma-nuevo-spotify-camp-nou/amp) y [videomarcadores](https://www.fcbarcelona.es/es/club/noticias/3658771/el-futuro-spotify-camp-nou-recibe-el-premio-internacional-de-arquitectura-iaa-2023).
- [Escudo del FC Barcelona](https://en.wikipedia.org/wiki/File:FC_Barcelona_(crest).svg), usado para identificar el estadio. Las marcas y los renders pertenecen a sus respectivos titulares.
- [Recreación 3D de Eduardo Barea](https://www.youtube.com/watch?v=OSKZYQCWcEw) y renders proporcionados como guía visual. Las dimensiones del estadio y la anchura del escudo son estimaciones visuales.
- [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) de Poly Haven, bajo CC0. El cielo está integrado en la copia autónoma.
- Three.js y DM Sans con sus licencias en `../public/camp-nou/assets`.

## Recursos y caché

El servidor guarda `public/camp-nou/assets` una semana en el navegador. `npm run campnou:build` añade a cada
ruta la huella de su contenido (`src/assets.js`), así que después de cambiar un recurso hay que volver a compilar.
Sin la huella, el estadio nuevo se pintaba con la luz de noche antigua y la cubierta salía a manchas.
