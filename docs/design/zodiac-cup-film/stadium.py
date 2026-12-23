import bpy, gzip, sys, math, json, time, os, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *
from mathutils import Vector
A = sys.argv; opt = {a.split('=')[0]: a.split('=')[1] for a in A if '=' in a}
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
masks = json.load(gzip.open(os.path.dirname(os.path.abspath(__file__)) + '/glyph-masks.json.gz'))
lin = lambda h: [((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]
def mat(name, base=(.02, .02, .03), rough=.6, emit=None, es=0, attr=None, metal=0, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']; b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = es
    if attr:
        a = n.new('ShaderNodeVertexColor'); a.layer_name = attr; m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color']); m.node_tree.links.new(a.outputs['Color'], b.inputs['Emission Color']); m.node_tree.links.new(a.outputs['Alpha'], b.inputs['Emission Strength'])
    return m
def mesh(name, V, F, m, C=None, smooth=False):
    V = np.asarray(V, dtype=np.float32); F = np.asarray(F, dtype=np.int32); me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); k = F.shape[1]; me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32)); me.update(calc_edges=True)
    if C is not None: at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.asarray(C, dtype=np.float32).ravel())
    me.validate(); o = bpy.data.objects.new(name, me); me.materials.append(m); S.collection.objects.link(o); return o
P = lambda a, r, z: (math.sin(a) * r, math.cos(a) * r, z)
# the cards
def inglyph(slug, gx, gy):
    k = masks[slug]; x0, y0, x1, y1 = k['box']; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; h = max(x1 - x0, y1 - y0) / 2; i = int(cx + gx * h); j = int(cy - gy * h)
    return 0 <= i < 256 and 0 <= j < 256 and x0 <= i <= x1 and y0 <= j <= y1 and k['bits'][j * 256 + i] == '1'
FIRST = [q['slug'] for q in signs].index(opt.get('lead', 'pisces')); ns = len(SEATS); rg = np.random.default_rng(4); K = {k: [] for k in 'a r z on dark col s'.split()}
for s in range(12):
    sg = signs[(FIRST - s) % 12]; n = data[sg['slug']]['holders']
    for q, (_, k, u) in enumerate(SEATS): r, z = row(k); K['a'].append(s * math.pi / 6 + u * HALF); K['r'].append(r); K['z'].append(z); K['on'].append(q < n); K['dark'].append(k < LOW and inglyph(sg['slug'], u * r * HALF / 2.5, (k - 17) / 14.2)); K['s'].append(s); K['col'].append(lin(sg['hue']))
K = {k: np.array(v) for k, v in K.items()}; NC = len(K['a']); J = rg.random(NC) - .5; FF = .84 + rg.random(NC) * .3; JT = rg.random(NC); on = K['on']
away = np.abs((K['a'] + math.pi) % (2 * math.pi) - math.pi) # how far round from the leader
NEAR = ((1 - np.cos(K['a'])) / 2) ** 2.2 # stands on the camera's side show their unlit backs from above, so they glow a little more
COR = np.array([(x, y, d) for d in (-1, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], dtype=float)
def pose(T):
    """T in seconds. The leader's stand turns its cards first, then the turn runs round both ways and meets at the far side. A wave follows."""
    if T is None: f = np.ones(NC); wv = np.zeros(NC); fl = np.zeros(NC)
    else:
        start = np.where(K['s'] == 0, .25 + (K['r'] - 10.4) / 12 * .35 + JT * .35, 1.25 + (away - .26) / (math.pi - .26) * 2.6 + JT * .3); f = np.clip((T - start) / .34, 0, 1); f = f * f * (3 - 2 * f)
        wv = np.exp(-((away - (T - 3.7) * 1.75) ** 2) / .012) * (T > 3.5); fl = np.zeros(NC); g = np.random.default_rng(int(T * 24)); pick = g.integers(0, NC, 26 if T > 1.2 else 4); fl[pick] = 1; fl *= on
    f = np.where(on, f, 0); w = np.where(on, .03 + .007 * f, .03); h = np.where(on, .035 + .031 * f, .035); t = np.where(on, .012 - .006 * f, .012); tilt = np.where(on, math.radians(12) + f * (math.radians(15) + J * .16), math.radians(12)); zz = K['z'] + .06 + f * .09 + wv * f * .1
    A = K['a'][:, None]; st, ct = np.sin(tilt)[:, None], np.cos(tilt)[:, None]; x = COR[:, 0] * w[:, None]; y = COR[:, 1] * h[:, None]; d = COR[:, 2] * t[:, None]; o = y * st + d * ct + x * (J * .1)[:, None]; ca, sa = np.cos(A), np.sin(A); R0 = K['r'][:, None]
    V = np.stack([sa * R0 + ca * x + sa * o, ca * R0 - sa * x + ca * o, zz[:, None] + y * ct - d * st], -1).reshape(-1, 3)
    seat = np.concatenate([K['col'] * .2 + .006, (.22 + .34 * NEAR)[:, None]], 1); lit = np.concatenate([K['col'] * FF[:, None], ((.42 + float(opt.get('near', .8)) * NEAR) * FF)[:, None]], 1); lit[K['dark']] = (.012, .013, .02, 0); C = seat + (lit - seat) * f[:, None]; up = (wv * f * ~K['dark'])[:, None]; C = C + (np.array([1, 1, 1, .8]) - C) * up * .55
    return V, np.repeat(C, 8, 0), np.flatnonzero(fl > 0)
box = np.array([(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]); V, C, FL = pose(None); CM = mat('card', rough=.55, attr='Col'); SL = [np.flatnonzero(K['s'] == q) for q in range(12)]; st8 = [(SL[q][0] * 8, (SL[q][-1] + 1) * 8) for q in range(12)]; assert all(len(x) == x[-1] - x[0] + 1 for x in SL)
FAC = lambda n: (np.arange(n)[:, None, None] * 8 + box).reshape(-1, 4)
stand = [mesh('cards%d' % q, V[i:j], FAC((j - i) // 8), CM, C[i:j]) for q, (i, j) in enumerate(st8)]; last = [(V[i:j].copy(), C[i:j].copy()) for i, j in st8]
NF = 26; flash = mesh('flash', np.zeros((NF * 8, 3)), FAC(NF), mat('flash', (1, 1, 1), .5, (1, 1, 1), 22))
def set_cards(T):
    V, C, FL = pose(T); sent = 0
    for q, (i, j) in enumerate(st8):
        me = stand[q].data; ch = 0
        if np.abs(V[i:j] - last[q][0]).max() > 2e-4: me.vertices.foreach_set('co', V[i:j].astype(np.float32).ravel()); ch = 1
        if ch or np.abs(C[i:j] - last[q][1]).max() > 2e-3: me.color_attributes['Col'].data.foreach_set('color', C[i:j].astype(np.float32).ravel()); ch = 1
        if ch: me.update(); last[q] = (V[i:j].copy(), C[i:j].copy()); sent += 1
    F = np.zeros((NF * 8, 3), np.float32); F[:] = (0, 0, -50)
    for n, k in enumerate(FL[:NF]): c = V[k * 8:k * 8 + 8]; m = c.mean(0); F[n * 8:n * 8 + 8] = m + (c - m) * 1.06
    flash.data.vertices.foreach_set('co', F.ravel()); flash.data.update(); return sent
# stepped stands
V, F = [], []; N = 10
for s in range(12):
    prof = []
    for k in range(ROWS):
        r, z = row(k); prof += [(r - .075, z), (r + .08, z)]
        if k == LOW - 1: prof += [(r + .3, z), (r + .3, z + .55)]
    prof = [(prof[0][0], 0)] + prof + [(prof[-1][0] + .25, prof[-1][1]), (prof[-1][0] + .25, 0)]; b = len(V); m = len(prof)
    for e in range(N + 1):
        a = s * math.pi / 6 + (e / N * 2 - 1) * (HALF + .008); V += [P(a, r, z) for r, z in prof]
    for e in range(N):
        for y in range(m - 1): F.append((b + e * m + y, b + (e + 1) * m + y, b + (e + 1) * m + y + 1, b + e * m + y + 1))
    for e, fl in ((0, 0), (N, 1)):
        for y in range(1, m - 1): t = (b + e * m, b + e * m + y, b + e * m + y + 1, b + e * m + y + 1); F.append(t if fl else t[::-1])
F = [f for f in F if len(set(f)) == 4]; mesh('stands', V, F, mat('concrete', (.028, .03, .042), .75))
def ring(name, r0, r1, z, m, seg=360, h=0, a0=0, a1=2 * math.pi):
    V = []; F = []; 
    for e in range(seg + 1):
        a = a0 + (a1 - a0) * e / seg; V += [P(a, r0, z), P(a, r1, z), P(a, r1, z - h), P(a, r0, z - h)]
    for e in range(seg):
        b = e * 4; c = b + 4; F += [(b, b + 1, c + 1, c)]; 
        if h: F += [(b + 1, b + 2, c + 2, c + 1), (b + 2, b + 3, c + 3, c + 2), (b + 3, b, c, c + 3)]
    return mesh(name, V, F, m)
# floor: dark, polished, with the zodiac wheel let into it
ring('floor', .001, 10.2, 0, mat('floor', (.008, .009, .014), .16, coat=.4), 180); ring('ground', 10.2, 900, -.02, mat('ground', (.004, .004, .007), .9), 120)
ln = mat('line', (.8, .82, .9), .4, (.86, .89, 1), 1.5); soft = mat('soft', (.5, .52, .6), .4, (.86, .89, 1), .5)
ring('r1', 9.72, 9.77, .006, ln); ring('r2', 6.3, 6.33, .006, soft); ring('r3', 9.05, 9.07, .006, soft)
for k in range(360):
    if k % 30 == 15: L, W, m = (6.33, 9.72), .02, ln
    elif k % 10 == 5: L, W, m = (9.05, 9.72), .012, ln
    elif k % 5 == 0: L, W, m = (9.32, 9.72), .009, soft
    else: L, W, m = (9.5, 9.72), .006, soft
    a = math.radians(k); r, t = Vector(P(a, 1, 0)), Vector((math.cos(a), -math.sin(a), 0)); z = Vector((0, 0, .008)); mesh('t%d' % k, [r * L[0] - t * W + z, r * L[0] + t * W + z, r * L[1] + t * W + z, r * L[1] - t * W + z], [(0, 1, 2, 3)], m)
# each sign's symbol let into the floor in its own colour
def glyph_floor(sg, mid, rad, size):
    k = masks[sg['slug']]; x0, y0, x1, y1 = k['box']; h = max(x1 - x0, y1 - y0) / 2; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; V, F = [], []; r, t = Vector(P(mid, 1, 0)), Vector((math.cos(mid), -math.sin(mid), 0)); q = size / h
    for j in range(y0, y1 + 1):
        i = x0
        while i <= x1:
            if k['bits'][j * 256 + i] == '1':
                e = i
                while e <= x1 and k['bits'][j * 256 + e] == '1': e += 1
                b = len(V); c = r * rad + Vector((0, 0, .009)); V += [c + t * ((i - cx) * q) + r * ((cy - j - .5) * q), c + t * ((e - cx) * q) + r * ((cy - j - .5) * q), c + t * ((e - cx) * q) + r * ((cy - j + .5) * q), c + t * ((i - cx) * q) + r * ((cy - j + .5) * q)]; F.append((b, b + 1, b + 2, b + 3)); i = e
            else: i += 1
    mesh('g_' + sg['slug'], V, F, mat('gm_' + sg['slug'], lin(sg['hue']), .4, lin(sg['hue']), 1.1))
for s in range(12): sg = signs[(FIRST - s) % 12]; glyph_floor(sg, s * math.pi / 6, 7.7, .62)
# roof ring, lamps, light
rT, zT = row(ROWS - 1); steel = mat('steel', (.05, .055, .075), .35, metal=.8); ring('roof', rT - 1.7, rT + 1.4, zT + 3.1, steel, 240, .16); ring('roofedge', rT - 1.74, rT - 1.69, zT + 3.06, mat('edge', (1, 1, 1), .4, (.8, .86, 1), 3), 360, .05)
for k in range(48): a = math.radians(k * 7.5 + 3.75); b = Vector(P(a, rT + .5, 0)); t = Vector((math.cos(a), -math.sin(a), 0)) * .05; r = Vector(P(a, .05, 0)); q = [b - t - r, b + t - r, b + t + r, b - t + r]; mesh('p%d' % k, [(*v[:2], 0) for v in q] + [(*v[:2], zT + 3) for v in q], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], steel)
lampm = mat('lamp', (1, 1, 1), .5, (.93, .95, 1), 26)
for s in range(12):
    a = math.radians(s * 30 + 15); c = Vector(P(a, rT - 1.72, zT + 2.95)); t = Vector((math.cos(a), -math.sin(a), 0)); d = (Vector((0, 0, 0)) - c).normalized(); up = t.cross(d).normalized()
    V, F = [], []
    for i in range(7):
        for j in range(2):
            o = c + t * ((i - 3) * .2) + up * ((j - .5) * .2) + d * .1; b = len(V); V += [o - t * .07 - up * .07, o + t * .07 - up * .07, o + t * .07 + up * .07, o - t * .07 + up * .07]; F.append((b, b + 1, b + 2, b + 3))
    mesh('lamp%d' % s, V, F, lampm)
    L = bpy.data.lights.new('spot%d' % s, 'SPOT'); L.energy = 5200; L.spot_size = math.radians(62); L.spot_blend = .8; L.shadow_soft_size = .5; L.color = (.93, .95, 1); o = bpy.data.objects.new('spot%d' % s, L); o.visible_glossy = False; o.visible_transmission = False; S.collection.objects.link(o); o.location = c + d * .4; tgt = Vector(P(a + math.pi, 15, 4)); o.rotation_euler = (tgt - o.location).to_track_quat('-Z', 'Y').to_euler()
L = bpy.data.lights.new('fill', 'AREA'); L.shape = 'DISK'; L.size = 26; L.energy = 9000; L.color = (.8, .86, 1); o = bpy.data.objects.new('fill', L); S.collection.objects.link(o); o.location = (0, 0, 40); o.visible_glossy = False; o.visible_camera = False
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.012, .015, .03, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .6
# cameras
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
VIEW = {'aerial': ((0, -40, 57), (0, .2, 0), 34), 'bowl': ((0, -13.5, 9.2), (0, 6, 2.9), 21), 'stand': ((1.5, -4.5, 1.1), (0, 12, 4.3), 26), 'top': ((0, -3, 60), (0, 0, 0), 40)}
def look(p, t, f): cam.location = p; cam.data.lens = f; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
R = S.render; R.engine = 'CYCLES'; cy = S.cycles; cy.device = 'CPU'; cy.samples = int(opt.get('spp', 24)); cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 3; cy.sample_clamp_indirect = 4; cy.use_light_tree = True
R.resolution_x = int(opt.get('w', 960)); R.resolution_y = int(opt.get('h', 600)); R.resolution_percentage = 100; R.image_settings.file_format = 'PNG'; R.use_persistent_data = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = float(opt.get('ev', .35))
from trophy_centre import trophy
if 'bare' not in opt: trophy(opt.get('holder', 'aquarius'), [w for w in opt.get('won', 'aries.gemini.gemini.gemini.aquarius').split('.') if w != '-'], (0, 0, 0), 1.25)
KEY = [(0, (.9, 3.0, .75), (-.1, 13, 3.75), 25), (1.3, (1.3, 1.6, .85), (-.1, 13, 3.7), 25), (2.9, (2.7, -6.2, 2.5), (-.1, 6, 3.1), 27), (4.6, (.9, -24, 21), (0, .6, 1.2), 30), (6.0, (0, -40, 57), (0, -.6, 0), 31)]
def path(T):
    ts = [k[0] for k in KEY]; P = np.array([[*k[1], *k[2], k[3]] for k in KEY], dtype=float); n = len(ts); m = np.zeros_like(P)
    for i in range(1, n - 1): d0, d1 = (P[i] - P[i-1]) / (ts[i] - ts[i-1]), (P[i+1] - P[i]) / (ts[i+1] - ts[i]); m[i] = np.where(d0 * d1 > 0, 2 * d0 * d1 / np.where(d0 + d1 == 0, 1, d0 + d1), 0)
    i = min(max(np.searchsorted(ts, T, 'right') - 1, 0), n - 2); h = ts[i+1] - ts[i]; u = min(max((T - ts[i]) / h, 0), 1); q = (2*u**3 - 3*u*u + 1) * P[i] + (u**3 - 2*u*u + u) * h * m[i] + (3*u*u - 2*u**3) * P[i+1] + (u**3 - u*u) * h * m[i+1]; return tuple(q[:3]), tuple(q[3:6]), q[6]
if 'quick' in opt:
    cy.use_light_tree = False; cy.caustics_reflective = cy.caustics_refractive = False
    for x in bpy.data.materials: x.cycles.emission_sampling = 'NONE'
if 'crop' in opt: R.use_border = R.use_crop_to_border = True; R.border_min_x, R.border_max_x, top, low = map(float, opt['crop'].split(':')); R.border_max_y, R.border_min_y = 1 - top, 1 - low  # left:right:top:bottom, as parts of the picture
if __name__ == '__main__' and 'frames' in opt:
    a, b, st = map(int, opt['frames'].split(':')); tall = 'tall' in opt
    for fr in range(a, b, st):
        fn = os.path.abspath('out/%s/%04d.png' % (opt['dir'], fr))
        if os.path.exists(fn): continue
        T = fr / 24; t = time.time(); sent = set_cards(T); p, q, f = path(T); look(p, q, f); e = min(max((T - 3.4) / 2.6, 0), 1); cam.data.shift_x = 0 if tall else .197 * e * e * (3 - 2 * e); cam.data.lens = f * (1 + (.22 * e * e * (3 - 2 * e) if tall else 0)); cam.data.sensor_fit = 'VERTICAL' if tall else 'HORIZONTAL'; cam.data.sensor_width = 36; cam.data.sensor_height = 36; R.filepath = fn[:-4] + '-part.png'; bpy.ops.render.render(write_still=True); os.replace(R.filepath, fn); print(fr, round(time.time() - t, 1), 's', sent, flush=True)
elif __name__ == '__main__' and 'stands' in opt:
    cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36
    for s in range(12):
        slug = signs[(FIRST - s) % 12]['slug']
        if opt['stands'] not in ('all', slug): continue
        fn = os.path.abspath('out/stands%s/%s.png' % (opt.get('tag', ''), slug)); a = s * math.pi / 6; t = time.time()
        if os.path.exists(fn): continue
        look(P(a, -1.6, 1.0), P(a, 13, 3.0), 31); R.filepath = fn; bpy.ops.render.render(write_still=True); print(slug, round(time.time() - t, 1), 's', flush=True)
elif __name__ == '__main__':
    print('built')
    for v in opt.get('view', 'aerial,bowl,stand').split(','):
        t = time.time(); look(*VIEW[v]); R.filepath = os.path.abspath('out/%s%s.png' % (v, opt.get('tag', ''))); bpy.ops.render.render(write_still=True); print(v, round(time.time() - t, 1), 's')
