"""Convierte la luz del exterior en imágenes para la web. python 7_empaquetar_exterior.py <trabajo> <assets>  (numpy, pillow)"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
D, A = sys.argv[1:3]; parts = json.load(open(D+'/exterior.json'))['parts']
code = lambda v: np.round(np.sqrt(np.clip(v/6., 0, 1))*255).astype('u1')
total = sum(q['n'] for q in parts if q['root'] != 'sueltos'); json.dump({'vertices': total}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'exterior.json'), 'w'))
for h in ('dia', 'noche'):
    rows = []
    for i, q in enumerate(parts):
        if q['root'] == 'sueltos': continue
        p = f'{D}/ext-{h}-{i}.npy'; v = np.load(p) if os.path.exists(p) else np.full((q['n'], 3), .5); assert len(v) == q['n'], p; rows.append(v)
    v = np.concatenate(rows); W = 1024; H = -(-len(v)//W); img = np.zeros((H*W, 3), 'u1'); img[:len(v)] = code(v)
    Image.fromarray(img.reshape(H, W, 3)).save(f'{A}/fuera-{h}.webp', lossless=True, quality=100, method=6)
    # De noche las farolas son pequeñas y Blender deja grano: medio metro de desenfoque lo quita.
    for n in ('cerca', 'lejos'): Image.fromarray(code(np.load(f'{D}/ext-{h}-{n}.npy')[::-1])).filter(ImageFilter.GaussianBlur(2.4 if h == 'noche' and n == 'cerca' else .4)).save(f'{A}/{n}-{h}.webp', quality=86, method=6)
    print(h, len(v), [round(os.path.getsize(f'{A}/{n}-{h}.webp')/1024) for n in ('fuera', 'cerca', 'lejos')], 'KB')
