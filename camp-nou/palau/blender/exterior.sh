#!/bin/bash
# Regenera la luz del exterior del Palau. Uso: palau/blender/exterior.sh [carpeta de trabajo]
set -e
cd "$(dirname "$0")/.."; O=${1:-/tmp/palau}; mkdir -p "$O"
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender} -b --factory-startup --python-exit-code 1 -P"
node --import ./registro.mjs blender/5_exterior.mjs "$O" > "$O/5.log"
for h in dia noche; do $B blender/6_exterior.py -- "$O" hornea $h > "$O/6-$h.log"; done
${PYTHON:-python3} blender/7_empaquetar_exterior.py "$O" ../../public/palau/assets
