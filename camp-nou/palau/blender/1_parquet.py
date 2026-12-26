"""Parqué repetible de 2 x 2 m: R = tono, G = brillo, B = relieve.
   blender -b --factory-startup --python-exit-code 1 -P 1_parquet.py -- <trabajo>"""
import bpy, sys
import numpy as np
OUT = sys.argv[sys.argv.index('--')+1]; S = 1024; R = np.random.default_rng(29)
def noise(ny, nx, oct=4):
    """Ruido que encaja por los bordes: se suma en el dominio de la frecuencia."""
    fy, fx = np.fft.fftfreq(S)[:, None]*S/ny, np.fft.fftfreq(S)[None]*S/nx
    v = np.fft.ifft2(np.fft.fft2(R.normal(size=(S, S)))*np.exp(-(fy**2+fx**2)/2)/(1+np.hypot(fy, fx))).real
    return (v-v.mean())/v.std()
rows = 34; y = (np.arange(S)*rows//S)[:, None]; fy = (np.arange(S)*rows/S % 1)[:, None]; x = np.arange(S)[None]/S
tone = np.zeros((S, S)); joint = np.zeros((S, S)); bow = np.zeros((S, S))
for r in range(rows):
    # Tablillas de unos 60 mm de ancho y longitudes distintas, con las juntas al tresbolillo.
    cuts = np.sort((np.cumsum(R.uniform(.22, .42, 3)) + R.random()) % 1); m = (y == r)[:, 0]; k = np.searchsorted(cuts, x[0]) % 3
    tone[m] = R.normal(0, 1, 3)[k]; bow[m] = R.normal(0, 1, 3)[k]
    d = np.abs((x[0][:, None]-cuts+.5) % 1-.5).min(1)*S; joint[m] = np.maximum(joint[m], np.exp(-(d/1.0)**2))
joint = np.maximum(joint, np.exp(-(np.minimum(fy, 1-fy)*S/rows/.9)**2))
grain = noise(150, 5); vein = noise(60, 2); cloud = noise(4, 3)
img = np.ones((S, S, 4), 'f4')
img[..., 0] = np.clip(.52+.055*tone+.045*grain+.03*vein-.30*joint, 0, 1)
img[..., 1] = np.clip(.56+.05*cloud+.05*tone-.35*joint-.03*grain, 0, 1)
img[..., 2] = np.clip(.5+.10*bow+.05*vein-.2*joint, 0, 1)
i = bpy.data.images.new('p', S, S); i.colorspace_settings.name = 'Non-Color'; i.pixels = img.ravel().tolist(); i.filepath_raw = OUT+'/parquet.png'; i.file_format = 'PNG'; i.save()
