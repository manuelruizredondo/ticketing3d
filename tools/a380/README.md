# Modelo del «A380 por dentro»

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
node 2_reducir.mjs /tmp/a380
for k in 0 1 2; do blender -b --factory-startup -P 3_ocluir.py -- /tmp/a380 $k/3 & done; wait
node 4_empaquetar.mjs /tmp/a380 ../../public/a380
```

1. **Exportar**: 19,4 millones de triángulos, agrupados por conjunto. Asientos, ruedas y motores se guardan una vez.
2. **Reducir**: 2,6 millones, con el error máximo por tipo de pieza en `RULES`.
3. **Ocluir**: oclusión ambiental por vértice.
4. **Empaquetar**: tres GLB comprimidos. La V de la textura guarda la oclusión y la U, el color en la paleta.
