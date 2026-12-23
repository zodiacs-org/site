import bpy, sys, math, json, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
from mathutils import Vector
signs = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/signs.json')); SG = {s['slug']: s for s in signs}
lin = lambda h: [((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]
def symbol(slug, size, depth, bevel, name):
    """the sign's official symbol as a solid, centred, standing up in x,z"""
    pen = RecordingPen(); parse_path(SG[slug]['glyph'], pen); cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; subs = []; cur = None
    for op, a in pen.value:
        if op == 'moveTo': cur = [[a[0], None, None]]; subs.append(cur)
        elif op == 'lineTo': cur[-1][2] = cur[-1][2] or cur[-1][0]; cur.append([a[0], cur[-1][0], None])
        elif op == 'curveTo': cur[-1][2] = a[0]; cur.append([a[2], a[1], None])
        elif op == 'qCurveTo': p = cur[-1][0]; q, e = a[0], a[-1]; cur[-1][2] = tuple(p[i] + 2/3 * (q[i] - p[i]) for i in (0, 1)); cur.append([e, tuple(e[i] + 2/3 * (q[i] - e[i]) for i in (0, 1)), None])
    pts = [p[0] for s in subs for p in s]; x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts); y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts); k = size / max(x1 - x0, y1 - y0); f = lambda p: ((p[0] - (x0 + x1) / 2) * k, -(p[1] - (y0 + y1) / 2) * k, 0)
    for s in subs:
        if len(s) > 2 and math.dist(s[0][0], s[-1][0]) < 1e-3: s[0][1] = s[-1][1]; s.pop()
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(s) - 1); sp.use_cyclic_u = True; sp.resolution_u = 6
        for b, (p, l, r) in zip(sp.bezier_points, s): b.handle_left_type = b.handle_right_type = 'FREE'; b.co = f(p); b.handle_left = f(l or p); b.handle_right = f(r or p)
    cu.extrude = depth / 2 - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 4; cu.offset = -bevel; o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); return o
def M(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = (*v, 1) if isinstance(v, (list, tuple)) and len(v) == 3 else v
    return m
def trophy(slug, winners=(), at=(0, 0, 0), s=1.0, turn=0):
    """black twelve-sided base (one side for each month of the year), glass symbol, silver ring"""
    c = lin(SG[slug]['hue']) if slug in SG else (.9, .93, 1); root = bpy.data.objects.new('trophy', None); bpy.context.scene.collection.objects.link(root); add = lambda o: setattr(o, 'parent', root) or o
    glass = M('glass', Base_Color=[x ** .7 for x in c], Roughness=.07, Transmission_Weight=.82, IOR=1.45, Emission_Color=c, Emission_Strength=.16, Coat_Weight=.5); silver = M('silver', Base_Color=(.86, .88, .93), Metallic=1.0, Roughness=.14); stone = M('stone', Base_Color=(.012, .013, .02), Roughness=.17, Coat_Weight=.6)
    def drum(r0, r1, z0, z1, m, n=12, bev=.02):
        bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r0, radius2=r1, depth=z1 - z0, location=(0, 0, (z0 + z1) / 2), rotation=(0, 0, math.pi / n)); o = bpy.context.object; o.data.materials.append(m); b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; return add(o)
    drum(.98, .94, 0, .1, silver, 96, .02); drum(.93, .84, .1, .74, stone); drum(.8, .76, .74, .8, silver, 96, .015); drum(.34, .17, .8, 1.03, silver, 96, .02)
    zc = 2.06
    if slug in SG: g = add(symbol(slug, 1.3, .36, .05, 'sym')); g.data.materials.append(glass); g.location.z = zc
    clear = M('clear', Base_Color=(.97, .98, 1), Roughness=.06, Transmission_Weight=1.0, IOR=1.3, Coat_Weight=.3); bpy.ops.mesh.primitive_cylinder_add(vertices=180, radius=1.075, depth=.13, location=(0, 0, zc), rotation=(math.pi / 2, 0, 0)); d = bpy.context.object; b = d.modifiers.new('b', 'BEVEL'); b.width = .03; b.segments = 4; d.data.materials.append(clear); bpy.ops.object.shade_smooth_by_angle(angle=.6); add(d)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.3, minor_radius=.026, major_segments=200, minor_segments=20, location=(0, 0, zc), rotation=(math.radians(74), math.radians(-23), 0)); r = bpy.context.object; r.data.materials.append(silver); bpy.ops.object.shade_smooth(); add(r)
    for k in range(12): # twelve small marks on the ring, one per sign
        a = k * math.pi / 6; bpy.ops.mesh.primitive_uv_sphere_add(radius=.044, segments=24, ring_count=12); d = bpy.context.object; d.location = r.matrix_basis @ Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 0)); d.data.materials.append(M('dot%d' % k, Base_Color=lin(signs[k]['hue']), Emission_Color=lin(signs[k]['hue']), Emission_Strength=.9, Roughness=.3)); bpy.ops.object.shade_smooth(); add(d)
    for k, w in enumerate(winners): # months run round the base from the front
        if not w: continue
        a = (k - (len(winners) - 1) + turn) * math.pi / 6; o = add(symbol(w, .28, .02, .004, 'w%d' % k)); o.data.materials.append(M('wm%d' % k, Base_Color=lin(SG[w]['hue']), Emission_Color=lin(SG[w]['hue']), Emission_Strength=1.3)); ap = .885 * math.cos(math.pi / 12); lean = math.atan2(.09, .64); o.rotation_euler = (math.pi / 2 - lean, 0, a); o.location = (math.sin(a) * (ap + .004), -math.cos(a) * (ap + .004), .42)
    root.location = at; root.scale = (s, s, s); return root
if __name__ == '__main__':
    opt = {a.split('=')[0]: a.split('=')[1] for a in sys.argv if '=' in a}; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    for slug in opt.get('sign', 'aquarius').split(','):
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        trophy(slug, [w if w != '-' else None for w in opt.get('won', '').split('.')] if opt.get('won') else (), turn=int(opt.get('turn', 0)))
        bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(M('fl', Base_Color=(.007, .008, .012), Roughness=.13))
        def area(p, t, e, sx, sy, col=(1, 1, 1)): L = bpy.data.lights.new('a', 'AREA'); L.shape = 'RECTANGLE'; L.size = sx; L.size_y = sy; L.energy = e; L.color = col; o = bpy.data.objects.new('a', L); o.visible_transmission = False; S.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
        h = lin(SG[slug]['hue']); area((-4, -2.4, 4), (0, 0, 1.4), 210, .7, 4); area((4.2, -.6, 3), (0, 0, 1.4), 170, .6, 4); area((0, 4, 3.6), (0, 0, 1.6), 260, 4.5, 1.6, [x ** .6 for x in h]); area((0, -5, 6), (0, 0, .4), 60, 3, 1)
        W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.006, .007, .013, 1)
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, -7.7, 2.1); cam.data.lens = 58; cam.rotation_euler = (Vector((0, 0, 1.55)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        R = S.render; R.engine = 'CYCLES'; c = S.cycles; c.samples = int(opt.get('spp', 48)); c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.adaptive_threshold = .03; c.max_bounces = 9; c.transmission_bounces = 7; c.sample_clamp_indirect = 5; R.resolution_x = int(opt.get('w', 640)); R.resolution_y = int(opt.get('h', 800)); S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .35
        
        if opt.get('part'): x0, x1, y0, y1 = map(float, opt['part'].split(':')); R.use_border = True; R.use_crop_to_border = False; R.border_min_x, R.border_max_x, R.border_min_y, R.border_max_y = x0, x1, y0, y1
        R.filepath = os.path.abspath('out/trophy-%s%s.png' % (slug, opt.get('tag', ''))); t = time.time(); bpy.ops.render.render(write_still=True); print(slug, round(time.time() - t, 1), 's')
