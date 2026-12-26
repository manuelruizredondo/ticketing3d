"""Texturas repetibles del estadio: hormigón y césped, hechas con nodos de Blender.
   blender -b --factory-startup --python-exit-code 1 -P 2_texturas.py -- <trabajo>
El ruido se evalúa sobre un toro en cuatro dimensiones, y así los bordes encajan."""
import bpy, sys, math, os, random
import numpy as np
OUT = sys.argv[sys.argv.index('--')+1]; os.makedirs(OUT, exist_ok=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1
sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'

# --- hormigón: R = tono, G = altura, B = manchas grandes ---
S = 1024
bpy.ops.mesh.primitive_plane_add(size=1); plane = bpy.context.object
mat = bpy.data.materials.new('h'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); plane.data.materials.append(mat)
N = lambda t, **k: [setattr(n, a, b) for n in [nt.nodes.new(t)] for a, b in k.items()] and nt.nodes[-1] or nt.nodes[-1]
link = nt.links.new
uv = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); link(uv.outputs['UV'], sep.inputs[0])
def math_(op, a, b=None, c=None):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: link(v, n.inputs[i])
    return n.outputs[0]
R = 1/(2*math.pi); T = {}
for k in 'XY':
    ang = math_('MULTIPLY', sep.outputs[k], 2*math.pi)
    T[k] = (math_('MULTIPLY', math_('COSINE', ang), R), math_('MULTIPLY', math_('SINE', ang), R))
vec = nt.nodes.new('ShaderNodeCombineXYZ'); link(T['X'][0], vec.inputs[0]); link(T['X'][1], vec.inputs[1]); link(T['Y'][0], vec.inputs[2])
def noise(scale, detail, rough=.55):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; link(vec.outputs[0], n.inputs['Vector']); link(T['Y'][1], n.inputs['W'])
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; return n.outputs['Fac']
def cells(scale, feature='F1'):
    n = nt.nodes.new('ShaderNodeTexVoronoi'); n.voronoi_dimensions = '4D'; n.feature = feature; link(vec.outputs[0], n.inputs['Vector']); link(T['Y'][1], n.inputs['W']); n.inputs['Scale'].default_value = scale; return n.outputs['Distance']
def ramp(v, a, b):
    n = nt.nodes.new('ShaderNodeMapRange'); n.clamp = True; link(v, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]
fine, mid, big = noise(190, 4, .7), noise(34, 8, .62), noise(5.5, 6, .6)
pores = math_('MULTIPLY', ramp(cells(95), .17, .05), ramp(noise(16, 3), .52, .66))       # burbujas del encofrado
crack = math_('MULTIPLY', ramp(cells(6, 'DISTANCE_TO_EDGE'), .010, .0), ramp(noise(9, 4), .53, .62))
tone = math_('ADD', math_('ADD', math_('MULTIPLY', mid, .55), math_('MULTIPLY', fine, .30)), .12)
tone = math_('SUBTRACT', math_('SUBTRACT', tone, math_('MULTIPLY', pores, .22)), math_('MULTIPLY', crack, .25))
height = math_('SUBTRACT', math_('SUBTRACT', math_('ADD', math_('MULTIPLY', mid, .5), math_('MULTIPLY', fine, .5)), math_('MULTIPLY', pores, .5)), math_('MULTIPLY', crack, .5))
stain = math_('MULTIPLY', ramp(big, .32, .68), 1)
col = nt.nodes.new('ShaderNodeCombineColor'); link(tone, col.inputs[0]); link(height, col.inputs[1]); link(stain, col.inputs[2])
em = nt.nodes.new('ShaderNodeEmission'); link(col.outputs[0], em.inputs[0]); out = nt.nodes.new('ShaderNodeOutputMaterial'); link(em.outputs[0], out.inputs[0])
bpy.ops.object.camera_add(location=(0, 0, 2)); cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1; sc.camera = cam
sc.render.resolution_x = sc.render.resolution_y = S; sc.view_settings.view_transform = 'Raw'
sc.render.filepath = OUT+'/hormigon.png'; bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(plane)

# --- césped: 60 000 briznas de verdad, fotografiadas desde arriba ---
random.seed(7); size = 1.2; V, F, M = [], [], []
def blade(x, y):
    h = random.uniform(.022, .034); a = random.uniform(0, 2*math.pi); w = random.uniform(.0011, .0019); bend = random.uniform(.25, .95)*h
    dx, dy = math.cos(a), math.sin(a); m = random.randrange(4)
    for ox in (-size, 0, size):
        for oy in (-size, 0, size):                   # copias al otro lado: la baldosa se repite
            if abs(x+ox) > size/2+.05 or abs(y+oy) > size/2+.05: continue
            b = len(V); X, Y = x+ox, y+oy
            V.extend([(X-dy*w, Y+dx*w, 0), (X+dy*w, Y-dx*w, 0), (X+dx*bend*.35-dy*w*.8, Y+dy*bend*.35+dx*w*.8, h*.62), (X+dx*bend*.35+dy*w*.8, Y+dy*bend*.35-dx*w*.8, h*.62), (X+dx*bend, Y+dy*bend, h)])
            F.extend([(b, b+1, b+3, b+2), (b+2, b+3, b+4)]); M.extend([m, m])
for i in range(60000): blade(random.uniform(-size/2, size/2), random.uniform(-size/2, size/2))
me = bpy.data.meshes.new('g'); me.from_pydata(V, [], F); g = bpy.data.objects.new('g', me); sc.collection.objects.link(g)
for c in ((.10, .24, .045), (.13, .30, .055), (.17, .34, .075), (.08, .20, .04)):
    m = bpy.data.materials.new('g'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = .45; me.materials.append(m)
me.polygons.foreach_set('material_index', M)
bpy.ops.mesh.primitive_plane_add(size=2); soil = bpy.context.object; m = bpy.data.materials.new('s'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.025, .04, .012, 1); soil.data.materials.append(m)
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.4
bpy.ops.object.light_add(type='SUN', rotation=(.5, .35, 0)); bpy.context.object.data.energy = 2.2; bpy.context.object.data.angle = .3
cam.data.ortho_scale = size; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Standard'
sc.render.filepath = OUT+'/cesped.png'; bpy.ops.render.render(write_still=True)
