# Palau Blaugrana · Selector de entradas en 3D

Recreación independiente del futuro pabellón, con la misma aplicación que el [Camp Nou](../README.md). Aquí solo está lo que cambia. Dentro de Ticketing3D se abre en `#/palau`.

## Cómo comparte código

Cada `./modulo.js` se busca primero en `palau/src` y, si no está, en `../src` (`capas.mjs`). `npm run campnou:build` compila los dos recintos y `npm run campnou:test` pasa las pruebas de ambos. Para compilar solo este, `ONLY=palau npx rollup -c` desde `camp-nou`.

## La planta

No hay un plano oficial. La planta sale de las imágenes del proyecto: se calcularon las dos cámaras aéreas a partir de las medidas de la pista (28 × 15 m) y con ellas se midieron filas, pasillos, accesos y remates. Al proyectar el modelo sobre las dos imágenes, las butacas caen sobre los asientos dibujados, con pequeños desfases en los palcos y en las puntas del abanico.

No es un anillo: en Gol Sud hay un abanico de 23 filas que no existe en el resto, y en las bandas hay palcos bajo un anfiteatro volado.

| Grada | Butacas |
| --- | --- |
| Pista | 736 |
| Fondo de pista (retráctil) | 724 |
| Grada inferior | 6.858 |
| Palcos | 340 |
| Anfiteatro | 2.913 |
| Grada alta (Gol Sud) | 3.448 |
| **Total** | **15.019** |

`test/planta.test.js` cuenta las butacas y comprueba que ninguna pisa a otra. Las 72 del abanico pegadas al muro de los palcos no se venden: el muro les tapa la pista (`blind` en `src/layout.js`). Sectores, precios y ocupación son simulados.

## La luz

Toda es artificial y está horneada en Blender: `blender/generar.sh <carpeta>`. Se guarda por vértice y en orden, así que hay que repetirlo si cambian `layout.js`, `shell.js`, `canopy.js`, `pitch.js` o `barriers.js`. Con `3_luz.py -- <carpeta> foto` salen vistas de comprobación, incluidas las dos aéreas con la misma cámara que las imágenes del proyecto.

El exterior (`src/fachada.js`, la geometría; `src/fuera.js`, los materiales) lleva dos luces horneadas, de día y al anochecer. Si cambia la geometría hay que ejecutar `blender/exterior.sh <carpeta>`; una prueba avisa si no coincide. Se carga al pulsar «Exterior» por primera vez.

En la vista 3D el edificio rodea la grada con la cubierta abierta (`house()` y `apron()` en `src/fuera.js`). Usa la misma geometría y la misma luz, pero la fachada mide un 70 % de su alto para no tapar las primeras filas. La ciudad solo se construye al pulsar «Exterior».
