# Modelo del A380

`public/a380` se genera con el código de [A380 Atlas](https://github.com/Christian-Schoenlein/a380-atlas),
de Christian Schönlein, bajo licencia MIT (copia en `public/a380/LICENSE.txt`).

La licencia MIT cubre **solo el código**. Su `NOTICE.md` excluye las texturas, la librea, los
logotipos y la geometría ya generada, así que aquí no se usa nada de eso:

- la piel del fuselaje se vuelve a calcular con su `scripts/form.py`;
- los contornos de marca se anulan antes de generar;
- las caras con rótulos o placas se descartan, y del resto solo se exporta geometría y color.

## Regenerar

Hace falta Blender 4.4 o posterior, Python 3.11 (con `numpy scipy shapely triangle`) y Node 22.

```bash
git clone --depth 1 https://github.com/Christian-Schoenlein/a380-atlas.git /tmp/atlas
cd /tmp/atlas && mkdir -p qa && rm assets/formed/fair.npy assets/formed/shell*.npz
python scripts/form.py
```

Desde `tools/a380` (`npm install` la primera vez):

```bash
blender -b --factory-startup --python-exit-code 1 -P 1_exportar.py -- /tmp/atlas /tmp/a380
python 1b_capas.py /tmp/a380
node 2_detalle.mjs /tmp/a380
blender -b --factory-startup --python-exit-code 1 -P 2b_cojines.py -- /tmp/atlas /tmp/a380
for k in 0 1 2; do blender -b --factory-startup --python-exit-code 1 -P 3_ocluir.py -- /tmp/a380 $k/3 & done; wait
node 4_ligero.mjs /tmp/a380
node 5_texturas.mjs ../../public/a380
node 6_empaquetar.mjs /tmp/a380 ../../public/a380
rm ../../public/a380/arte.json
```

1. **Exportar**: la geometría completa, agrupada por conjunto. Asientos, ruedas y motores se guardan una vez.
   Después, `1b_capas.py` separa 1,5 mm las superficies que coinciden, que si no parpadean al mover la cámara, también las curvas e inclinadas (hasta tres vueltas; tarda unos 6 minutos). Además lleva el remate bajo las ventanillas al grupo de la pared, para que no quede flotando al abrir la cabina. Con `ver` al final, solo las enumera. Ejecútalo una vez por exportación.
2. **Detalle**: quita vértices repetidos sin perder forma: 17,86 millones de triángulos.
   `2b_cojines.py` guarda aparte las almohadas de Economy y Premium; la web las reparte en algunas butacas.
3. **Ocluir**: oclusión ambiental por vértice. No lances otro horneado de Blender a la vez: la memoria de la GPU no da.
4. **Ligero**: la versión que se ve de lejos y mientras llega el detalle.
5. **Texturas**: tapicerías, maderas, moqueta, pantallas y cabeceros, dibujados desde cero por código.
6. **Empaquetar**: retoca los colores de los asientos (`RETOQUE`), cambia el panel de servicios del techo por el de `servicios.mjs` y coloca los rótulos luminosos. Salen tres GLB ligeros y 74 archivos de detalle, que la web pide solo cuando te acercas.

La web pide cada archivo con la huella de su contenido (`__A380__`, en `vite.config.js`), así que al regenerar el modelo no hay que cambiar ninguna versión.
