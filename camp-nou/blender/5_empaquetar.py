"""Convierte lo horneado en imágenes para la web. python 5_empaquetar.py <trabajo> <assets>  (numpy, pillow)"""
import json, sys
import numpy as np
from PIL import Image
D, A = sys.argv[1:3]; parts = json.load(open(D+'/estadio.json')); SCALE = 6.
rows = []
for i, q in enumerate(parts):
    if q['root'] == 'butacas': continue
    try: v = np.load(f'{D}/luz{i}.npy')
    except FileNotFoundError: v = np.zeros((q['n'], 3))              # lo que emite luz no necesita recibirla
    if q['root'] == 'sondas':                                        # tres vértices por punto: se promedian y se alisan a lo largo de la fila
        v = v.reshape(-1, 3, 3).mean(1).reshape(-1, 192, 3, 3)
        v = sum(np.roll(v, k, 1)*w for k, w in ((-1, .25), (0, .5), (1, .25))).reshape(-1, 3)
    rows.append(v)
v = np.concatenate(rows); print('luz', v.shape, v.mean(0).round(3), np.percentile(v, 99.5).round(2))
v = np.round(np.sqrt(np.clip(v/SCALE, 0, 1))*255).astype('u1'); W = 1024; H = -(-len(v)//W)
img = np.zeros((H*W, 3), 'u1'); img[:len(v)] = v
Image.fromarray(img.reshape(H, W, 3)).save(A+'/noche.webp', lossless=True, quality=100, method=6)
Image.open(D+'/butaca.png').convert('RGB').save(A+'/butaca.webp', quality=92, method=6)
Image.open(D+'/hormigon.png').convert('RGB').save(A+'/hormigon.webp', quality=88, method=6)
Image.open(D+'/cesped.png').convert('RGB').resize((768, 768), Image.LANCZOS).save(A+'/cesped.webp', quality=80, method=6)
Image.open(D+'/entorno.png').convert('RGB').save(A+'/entorno.webp', quality=92, method=6)
