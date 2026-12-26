"""Convierte lo horneado en imágenes para la web. python 4_empaquetar.py <trabajo> <assets>  (numpy, pillow)"""
import json, sys
import numpy as np
from PIL import Image, ImageFilter
D, A = sys.argv[1:3]; parts = json.load(open(D+'/palau.json')); SCALE = 6.
code = lambda v: np.round(np.sqrt(np.clip(v/SCALE, 0, 1))*255).astype('u1')
rows = []
for i, q in enumerate(parts):
    if q['root'] == 'butacas': continue
    try: v = np.load(f'{D}/luz{i}.npy')
    except FileNotFoundError: v = np.full((q['n'], 3), .5)
    if q['root'] == 'sondas':
        v = v.reshape(-1, 3, 3).mean(1).reshape(-1, 192, 3, 3)
        v = sum(np.roll(v, k, 1)*w for k, w in ((-1, .25), (0, .5), (1, .25))).reshape(-1, 3)
    rows.append(v)
v = np.concatenate(rows); print('luz', v.shape, v.mean(0).round(3), np.percentile(v, 99.5).round(2))
c = code(v); W = 1024; H = -(-len(v)//W); img = np.zeros((H*W, 3), 'u1'); img[:len(v)] = c
Image.fromarray(img.reshape(H, W, 3)).save(A+'/noche.webp', lossless=True, quality=100, method=6)
for n in ('suelo', 'suelo-libre', 'suelo-hielo'):
    s = np.load(f'{D}/{n}.npy')[::-1]                                   # la primera fila del horneado es la de abajo
    Image.fromarray(code(s)).filter(ImageFilter.GaussianBlur(.8)).save(f'{A}/{n}.webp', quality=88, method=6)
Image.open(D+'/entorno.png').convert('RGB').save(A+'/entorno.webp', quality=92, method=6)
Image.open(D+'/parquet.png').convert('RGB').save(A+'/parquet.webp', quality=84, method=6)
