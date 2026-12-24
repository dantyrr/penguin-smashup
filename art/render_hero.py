"""Title artwork.  python render_hero.py OUT tall|wide|logo [scale]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *; from characters import *; from props import *
import mathutils as mu
import props

out, what = sys.argv[1], sys.argv[2]
q = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
FONT = os.environ.get('LOGO_FONT', '')


def persp(loc, look, lens, fstop=None, focus=None):
    cd = bpy.data.cameras.new('c'); cd.lens = lens; cd.sensor_fit = 'VERTICAL' if what == 'tall' else 'HORIZONTAL'
    o = bpy.data.objects.new('c', cd); o.location = loc
    o.rotation_euler = (mu.Vector(look) - mu.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if fstop:
        cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.focus_distance = focus
    bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o


def sky():
    """Sunset gradient seen by the camera; the usual soft blue still lights the scene."""
    nt = bpy.context.scene.world.node_tree
    N = nt.nodes.new
    tc, sep, ramp = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, srgb('#ffc9ae')
    e[1].position, e[1].color = .42, srgb('#7fb0e6')
    for p, c in ((.045, '#fbb3ae'), (.10, '#e6adcb'), (.19, '#bdb2e8')):
        k = e.new(p); k.color = srgb(c)
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); o = next(n for n in nt.nodes if n.type == 'OUTPUT_WORLD')
    b2, mix, lp = N('ShaderNodeBackground'), N('ShaderNodeMixShader'), N('ShaderNodeLightPath')
    nt.links.new(ramp.outputs[0], b2.inputs[0]); b2.inputs[1].default_value = 1.0
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); nt.links.new(bg.outputs[0], mix.inputs[1]); nt.links.new(b2.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], o.inputs[0])


def sea():
    n = 500
    a = np.linspace(-90, 90, n)
    x, y = np.meshgrid(a, a, indexing='ij')
    r = np.hypot(x, y)
    z = (noise2(x * .8, y * 1.2, 4) * .10 + noise2(x * 1.9, y * 2.3, 9) * .045) * np.exp(-r / 60)
    v, f = grid(np.stack([x, y, SEA + z], -1))
    m = mat('sea', '#2f9fbe', rough=.16, coat=.4)
    make('sea', (v, f), m)


if what == 'logo':
    reset(int(64 * q), (int(1400 * q), int(870 * q))); lights(world=.7, key=3.0)
    ortho_cam(10.6, (0, 0, 0), math.radians(4))
    font = bpy.data.fonts.load(FONT)
    RNG2 = np.random.default_rng(3)

    def word(text, size, z, cols, side, arc, gap):
        objs, x = [], 0
        for i, ch in enumerate(text):
            if ch == ' ':
                x += size * .3; continue
            cu = bpy.data.curves.new('t', 'FONT'); cu.body = ch; cu.font = font; cu.size = size
            cu.extrude = .20; cu.bevel_depth = .038; cu.bevel_resolution = 5; cu.resolution_u = 10
            o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o)
            bpy.context.view_layer.update()
            bb = [mu.Vector(c) for c in o.bound_box]; lo, hi = min(b.x for b in bb), max(b.x for b in bb)
            objs.append((o, x - lo, hi - lo, i)); x += hi - lo + gap
        W = x - gap
        for o, px, w, i in objs:
            cx = px - W / 2; mid = cx + (px * 0 + w / 2)
            k = (mid + (0)) / (W / 2)
            o.data.materials.append(mat('l', cols[i % len(cols)], rough=.28, coat=.6, emit=.22))
            tilt = -k * arc * 13 + RNG2.uniform(-4.5, 4.5)
            o.rotation_euler = (math.pi / 2, math.radians(-tilt), 0)
            o.location = (cx, 0, z - arc * .55 * k * k + RNG2.uniform(-.04, .04))
            # a chunky dark backing, like a sticker edge
            b = o.copy(); b.data = o.data.copy(); b.data.materials.clear(); b.data.materials.append(mat('e', side, rough=.5))
            b.data.offset = .10; b.data.extrude = .16; b.data.bevel_depth = .08; b.location.y += .32
            bpy.context.scene.collection.objects.link(b)
            snowcap(o)

    def snowcap(o):
        """Soft snow piled along the top of each letter."""
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); M = o.matrix_world
        co = np.array([(M @ v.co)[:] for v in me.vertices]); no = np.array([(M.to_3x3() @ v.normal)[:] for v in me.vertices])
        top = co[:, 2].max(); bins = {}
        for c, nn in zip(co, no):
            if nn[2] > .55 and c[2] > top - .30:
                kx = round(c[0] / .085); bins[kx] = max(bins.get(kx, -9), c[2])
        parts = []
        ks = sorted(bins)
        for j, kx in enumerate(ks):
            e = min(j, len(ks) - 1 - j); s = .07 + .055 * min(1, e / 3) + RNG2.uniform(-.008, .015)
            parts.append(sphere((kx * .085, -.05, bins[kx] + .015), (.105, .24, s), 16, 20))
        if len(parts) > 2:
            fuse(parts, 'snow', mat('snow', '#ffffff', rough=.6, sss=.25, sss_r=(.5, .75, 1)), .028, 5)

    word('Penguin', 2.1, .50, ['#ffffff'], '#2a569f', .85, .19)
    word('Smash-Up', 1.9, -1.42, ['#ffc83d'], '#b3403a', .55, .165)
    render(f'{out}/logo.png')
    sys.exit()

res = (1080, 2240) if what == 'tall' else (1920, 1200)
reset(40 if q > .5 else 28, tuple(int(r * q) for r in res), transparent=False)
lights(world=.62, key=3.3, rim=2.4); sky(); sea()
ice = iceberg(1)


def put(o, x, y, z=0, a=0, s=1, tilt=(0, 0)):
    o.location = (x, y, z); o.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(a)); o.scale = (s,) * 3
    return o


# the smash: blue sails in on its belly, red goes tumbling
put(penguin('blue', 'slide'), -1.05, -2.55, 0, 52)
put(penguin('red', 'oof'), 1.45, -2.0, .55, -18, 1, (-10, 20))
put(penguin('red', 'stand'), -2.55, .55, 0, 22); put(hat('beanie', 'stand'), -2.55, .55, 0, 22)
put(penguin('blue', 'cheer'), 2.85, 1.0, .12, -20)
put(penguin('red', 'cheer'), .85, 1.5, .05, 4); put(hat('party', 'cheer'), .85, 1.5, .05, 4)
put(walrus(0), -1.0, 3.5, 0, 14, 1.05)
g = np.random.default_rng(4)
snow = mat('puff', '#ffffff', rough=.8, sss=.2)
for i in range(70):                                         # spray of snow from the crash
    a, d = g.uniform(0, 6.28), g.uniform(.1, 1.5)
    make('s', sphere((.35 + math.cos(a) * d, -2.5 + math.sin(a) * d * .5, .12 + g.uniform(0, 1.5) * d * .8), g.uniform(.02, .10), 10, 12), snow)
for x, y, z in ((.18, -2.9, 1.62), (.62, -2.8, 1.98), (-.02, -2.8, 2.10)):
    ring = np.arange(10) * math.pi / 5
    rad = np.where(np.arange(10) % 2 == 0, .16, .076)
    v = np.vstack([np.stack([rad * np.sin(ring), 0 * ring, rad * np.cos(ring)], 1), [[0, -.06, 0]], [[0, .06, 0]]]) @ rot('y', x * 60).T + [x, y, z]
    o = make('star', (v, np.array([(10, (i + 1) % 10, i, i) for i in range(10)] + [(11, i, (i + 1) % 10, i) for i in range(10)])), mat('st', '#ffd24a', rough=.3, emit=.5)); o.data.shade_flat()

def isle(x, y, s, a, kids):
    r = empty('isle')
    n0 = set(bpy.context.scene.objects)
    kids()
    for o in list(bpy.context.scene.objects):
        if o not in n0 and o.parent is None and o is not r: o.parent = r
    r.location = (x, y, SEA); r.rotation_euler[2] = math.radians(a); r.scale = (s,) * 3
def home():
    floe(12, 2.6, .5); put(igloo(), -.3, .2, .45, 12); put(pine(2.3, 4), 1.55, .7, .45); put(pine(1.6, 5), -1.75, .9, .45); put(lantern(), 1.25, -.95, .45, 0, .9)
def wood():
    floe(5, 2.2, .45, .5); put(pine(2.4, 1), -.5, .1, .8); put(pine(1.7, 2), .75, -.2, .6); put(pine(1.3, 6), -1.35, -.45, .45)
isle(5.6, 12.5, 1.2, -16, home); isle(-6.4, 12.5, 1.2, 10, wood)
isle(-12, 34, 3.2, 0, lambda: floe(21, 2.2, .5, 1.9)); isle(13, 40, 3.8, 0, lambda: floe(33, 2.4, .5, 2.4)); isle(1, 48, 3.0, 0, lambda: floe(41, 2.6, .5, 1.5))
if what == 'wide':
    isle(-13, 9, 1.2, 0, lambda: floe(8, 1.7, .5, .5)); isle(14, 7, 1.1, 0, lambda: (floe(3, 1.8, .5), put(pine(1.9, 8), .1, .1, .45)))
if what == 'tall':
    persp((.3, -19.5, 8.2), (.12, 1.2, 1.0), 31, 1.6, 17.4)
else:
    persp((.2, -15.5, 6.0), (0, 1.5, 1.4), 30, 1.8, 13.4)
render(f'{out}/hero-{what}.png')
