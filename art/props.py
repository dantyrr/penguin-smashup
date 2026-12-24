"""Walrus, bowling ball, banana peel, coins, gifts, shop icons, iceberg and scenery."""
import json, os
import math
import numpy as np
from lib import *
from characters import lin, penguin, hat, body_radius


def with_alpha(c):
    return np.hstack([c, np.ones((len(c), 1))])


def fuse(parts, name, material, voxel=.05, smooth_it=14, colour=None, parent=None):
    """Join overlapping shapes into one soft clay-like skin."""
    vs, fs, k = [], [], 0
    for v, f in parts:
        vs.append(v); fs.append(np.asarray(f) + k); k += len(v)
    o = make(name, (np.vstack(vs), np.vstack(fs)), material)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = smooth_it; s.factor = .5
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    F = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(o)
    out = make(name, (V, np.array([q if len(q) == 4 else (*q, q[-1]) for q in F])), material,
               colour(V) if colour else None, parent)
    return out


# ---------------------------------------------------------------- walrus: sleepwalking in his nightcap
def walrus(step=0):
    root = empty('walrus')
    inner = empty('lean'); inner.parent = root
    inner.rotation_euler = (0, math.radians((-6, 6)[step]), math.radians((5, -5)[step]))
    skin = mat('wskin', attr='col', rough=.6, sheen=.35, sss=.15)
    furm = mat('wfur', attr='col', rough=.75, sheen=.3, glow=.10)
    ivory = mat('ivory', '#fff3dc', rough=.28, sss=.4, coat=.5)
    dark = mat('wdark', '#2b1a1c', rough=.25, coat=.8)

    def colour(p):
        base = np.tile(lin('#b87d62'), (len(p), 1))
        belly = smooth(.15, -.35, p[:, 1] + (p[:, 2] - .9) * .55)[:, None] * smooth(.95, .5, np.abs(p[:, 0]))[:, None] * smooth(1.6, 1.2, p[:, 2])[:, None]
        base = base * (1 - .6 * belly) + lin('#efc6a6') * .6 * belly
        back = smooth(.2, 1.4, p[:, 1])[:, None]
        base = base * (1 - .35 * back) + lin('#8d5748') * .35 * back
        for s in (-1, 1):
            d = np.linalg.norm((p - [s * .60, -1.12, 1.88]) / [.20, .3, .14], axis=1)
            b = np.exp(-d ** 2)[:, None] * .75
            base = base * (1 - b) + lin('#ff8f86') * b
        return with_alpha(base)

    parts = [sphere((0, .20, .98), (1.10, 1.12, .98)), sphere((0, 1.05, .62), (.78, .85, .60)), sphere((0, 1.75, .34), (.42, .55, .32)),
             sphere((0, -.35, 1.45), (.90, .82, .90)), sphere((0, -.62, 2.02), (.80, .74, .74))]
    b = fuse(parts, 'wbody', skin, .055, 18, colour, inner)
    fur(b, 42000, .035, .0055, furm, (0, .6, -.6), .5, .25, inner)

    def flat(c, r, Rm, col='#9a6350', cn=None):
        q, f = sphere((0, 0, 0), (1, 1, 1), 32, 40)
        q = np.sign(q) * np.abs(q) ** .9 * r
        o = make('wf', (q @ Rm.T + c, f), skin, with_alpha(np.tile(lin(col), (len(q), 1))), inner)
        fur(o, 5000, .03, .0055, furm, (0, .3, -.6), .5, .25, inner)
    for s in (-1, 1):
        fwd = -.22 if (s > 0) == (step == 0) else .10
        flat(np.array([s * 1.12, -.42 + fwd, .20]), (.52, .30, .13), rot('z', s * 28 + 6) @ rot('y', s * 14))
        flat(np.array([s * .34, 2.28, .16]), (.24, .50, .10), rot('z', s * 26))

    # muzzle, nose, tusks, whiskers
    cream = lambda p: with_alpha(np.tile(lin('#ffe3c8'), (len(p), 1)))
    mz = fuse([sphere((s * .235, -1.30, 1.76), (.37, .29, .30)) for s in (-1, 1)], 'muzzle', skin, .03, 6, cream, inner)
    fur(mz, 9000, .028, .005, furm, (0, 0, -.6), .4, .25, inner)
    make('nose', sphere((0, -1.52, 1.985), (.165, .10, .105)), dark, parent=inner)
    make('nhl', sphere((-.05, -1.60, 2.03), (.045, .02, .025), 14, 16), mat('nh', '#ffffff', emit=.8), parent=inner)
    make('chin', sphere((0, -1.22, 1.50), (.20, .16, .13)), mat('chin', '#c4886c', rough=.6), parent=inner)
    for s in (-1, 1):
        t = np.linspace(0, 1, 30)
        path = np.stack([s * (.20 + .07 * t), -1.42 - .12 * np.sin(t * 2.4), 1.64 - .86 * t], 1)
        make('tusk', tube(path, .115 * (1 - t ** 2.6 * .75), 20), ivory, parent=inner)
        make('tip', sphere(tuple(path[-1]), (.030, .030, .036), 12, 14), ivory, parent=inner)
        for i in range(5):
            a = math.radians(-28 + i * 15)
            t = np.linspace(0, 1, 10)
            path = np.stack([s * (.42 + .42 * t * math.cos(a)), -1.44 - .06 * t, 1.76 + .42 * t * math.sin(a) - .10 * t ** 2], 1)
            make('wh', tube(path, .013 * (1 - .6 * t), 8), ivory, parent=inner)
        for i in range(6):                                   # freckles where the whiskers grow
            q = np.array([s * (.19 + .08 * (i % 3)), -1.565 + .02 * (i % 3), 1.82 - .09 * (i // 3)])
            make('dot', sphere(tuple(q), (.017, .014, .017), 8, 10), dark, parent=inner)
        # sleepy closed eyes + bushy brows
        a = np.linspace(-1, 1, 24)
        path = np.stack([s * .36 + a * .145, -1.275 - .035 * (1 - a ** 2) + .05 * np.abs(a * s + a * 0) * (np.sign(a) == s), 2.20 - .075 * (1 - a ** 2)], 1)
        make('lid', tube(path, .028 * (1 - .4 * np.abs(a) ** 3), 14), dark, parent=inner)
        q, f = sphere((s * .37, -1.17, 2.42), (.155, .07, .05))
        o = make('wbrow', (q, f), mat('br', attr='col'), with_alpha(np.tile(lin('#fff0dc'), (len(q), 1))), inner)
        fur(o, 1800, .07, .007, mat('brf', attr='col', rough=.8, glow=.2), (s * .8, 0, -.3), .6, .3, inner)

    # striped nightcap, flopped to one side
    wool = mat('cap', attr='col', rough=.9, sheen=.6)
    t = np.linspace(0, 1, 150)
    path = np.stack([1.02 * smooth(.25, 1.0, t) * t, -.50 + .30 * np.sin(t * 2), 2.36 + 1.05 * np.sin(np.clip(t * 1.25, 0, 1) * math.pi * .60) - 1.02 * smooth(.45, 1, t)], 1)
    v, f = tube(path, .66 * (1 - t) ** .75 + .05, 96)
    tt = np.r_[np.repeat(t, 96), [0, 1]]
    band = (np.floor(tt * 11) % 2 < 1)[:, None]
    make('cap', (v, f), wool, with_alpha(np.where(band, lin('#5a86dd'), lin('#fff6e6'))), inner)
    q = np.linspace(0, 2 * math.pi, 100, endpoint=False)
    v, f = tube(np.stack([.67 * np.sin(q), -.50 - .64 * np.cos(q), 2.46 + .02 * np.sin(q * 5) + .10 * np.cos(q)], 1), .125, 24, True)
    o = make('cuff', (v, f), wool, with_alpha(np.tile(lin('#fff6e6'), (len(v), 1))), inner)
    fur(o, 14000, .06, .006, mat('cf', attr='col', rough=.8, glow=.2), (0, 0, 0), 0, .4, inner)
    v, f = sphere(tuple(path[-1] + [.02, 0, -.10]), .17)
    o = make('pom', (v, f), wool, with_alpha(np.tile(lin('#ffd24a'), (len(v), 1))), inner)
    fur(o, 7000, .10, .007, mat('pf', attr='col', rough=.8, glow=.2), (0, 0, 0), 0, .4, inner)
    return root


# ---------------------------------------------------------------- small props (all sit on z = 0)
def bowling_ball(r=.80):
    root = empty('ball')
    v, f = sphere((0, 0, 0), r, 160, 200)
    n = v / r
    sw = np.sin(n[:, 0] * 5 + 2.2 * np.sin(n[:, 1] * 4 + n[:, 2] * 3) + 1.5 * np.sin(n[:, 2] * 6)) * .5 + .5
    c = lin('#5b2fb0') * (1 - sw[:, None]) + lin('#d64fb4') * sw[:, None]
    holes = [np.array(h) / np.linalg.norm(h) for h in ((-.16, -.86, .50), (.16, -.86, .50), (0, -.98, .18))]
    dmin = np.min([np.linalg.norm(n - h, axis=1) for h in holes], axis=0)
    w = smooth(.125, .105, dmin)[:, None]
    c = c * (1 - w) + lin('#160a24') * w
    v = v * (1 - .16 * w)
    st = np.array([0, .86, .5]); st /= np.linalg.norm(st)                    # a cream star on the back
    e1 = np.cross(st, [0, 0, 1.]); e1 /= np.linalg.norm(e1); e2 = np.cross(st, e1)
    x, y = n @ e1, n @ e2
    ang, rad = np.arctan2(y, x), np.hypot(x, y)
    edge = .34 * (.70 + .30 * np.cos(5 * ang)) 
    s = (smooth(1.04, .96, rad / edge) * (n @ st > 0))[:, None]
    c = c * (1 - s) + lin('#fff0c9') * s
    make('ball', (v, f), mat('ball', attr='col', rough=.10, coat=1.0), with_alpha(c), root)
    return root


def banana():
    root = empty('banana')
    ym = mat('peel', attr='col', rough=.45, sss=.2, coat=.25, sss_r=(1, .7, .1))
    for i, a0 in enumerate((8, 98, 186, 280)):
        L = (1.18, 1.0, 1.12, .96)[i]
        t = np.linspace(0, 1, 60)[:, None]
        w = np.linspace(0, 1, 40, endpoint=False)[None]
        b = w * 2 * math.pi
        W = .34 * np.sin(np.clip(t * .94 + .10, 0, 1) * math.pi) ** .6 + .03
        r = .06 + L * t ** 1.15
        z = .62 * (1 - smooth(0, .62, t)) + .06 + .20 * smooth(.72, 1, t) + .05 * np.sin(t * 9 + i)
        x = W * np.cos(b)
        y = r * np.ones_like(b)
        zz = z + .045 * np.sin(b) + .16 * (np.abs(np.cos(b)) ** 2) * W / .34 * (1 - .5 * t)
        P = np.stack([x, y, zz], -1)
        P = P @ rot('z', a0).T
        inner = smooth(-.2, .5, -np.sin(b)) * np.ones_like(t)
        up = (np.sin(b) > .1)
        c = np.where((up * np.ones_like(t))[..., None] > 0, lin('#ffd43a'), lin('#fff1b8'))
        c = c * (1 - .7 * smooth(.93, 1, t)[..., None]) + lin('#7a4a1c') * .7 * smooth(.93, 1, t)[..., None]
        v, f = grid(P, False, True)
        make('lobe', (v, f), ym, with_alpha(c.reshape(-1, 3)), root)
    t = np.linspace(0, 1, 30)
    p = np.stack([.10 * t ** 2, .02 * t, .52 + .50 * t], 1)
    v, f = tube(p, .125 * (1 - .45 * t), 20)
    tt = np.r_[np.repeat(t, 20), [0, 1]][:, None]
    k = smooth(.72, .9, tt)
    make('stem', (v, f), ym, with_alpha(lin('#ffd43a') * (1 - k) + lin('#6b4218') * k), root)
    return root


def coin():
    root = empty('coin')
    gold = mat('gold', '#ffbe2e', rough=.24, metal=.75, coat=.5)
    deep = mat('deep', '#f39a1b', rough=.35, metal=.6)
    a = np.linspace(0, 2 * math.pi, 96, endpoint=False)
    R = .56
    make('disc', sphere((0, 0, 0), (R, .085, R), 60, 90, power=.55), deep, parent=root)
    make('rim', tube(np.stack([R * np.sin(a), 0 * a, R * np.cos(a)], 1), .088, 20, True), gold, parent=root)
    for y, m in ((-.085, 1), (.085, -1)):                    # a little fish on both faces
        make('fish', sphere((-.05 * m, y, 0), (.27, .055, .17)), gold, parent=root)
        v = np.array([[.16, 0, 0], [.38, 0, .17], [.33, 0, 0], [.38, 0, -.17]], float) * [m, 1, 1]
        v = np.vstack([v + [0, y - .045, 0], v + [0, y + .045, 0]])
        f = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        make('ftail', (v, np.array(f)), gold, parent=root, shade=False)
        make('feye', sphere((-.20 * m, y * 1.55, .045), (.026, .02, .026), 10, 12), mat('fe', '#7a3c08', rough=.4), parent=root)
    return root


def gift():
    root = empty('gift')
    paper = mat('paper', attr='col', rough=.4, coat=.25)
    v, f = sphere((0, 0, .55), (.72, .72, .55), 90, 120, power=.28)
    d = ((np.floor(v[:, 0] * 5 + 50) + np.floor(v[:, 2] * 5 + 50) + np.floor(v[:, 1] * 5 + 50)) % 2)[:, None]
    make('box', (v, f), paper, with_alpha(lin('#ff6f91') * (1 - d) + lin('#ff8fa9') * d), root)
    v, f = sphere((0, 0, 1.12), (.80, .80, .13), 50, 100, power=.3)
    make('lid', (v, f), paper, with_alpha(np.tile(lin('#ff5a80'), (len(v), 1))), root)
    rib = mat('rib', '#fff0c2', rough=.35, sheen=.4, coat=.3)
    for r in ((.17, .83, .60), (.83, .17, .60)):
        make('rb', sphere((0, 0, .63), (r[0], r[1], .635), 50, 80, power=.3), rib, parent=root)
    for s in (-1, 1):
        t = np.linspace(0, 1, 60)
        th = t * 2 * math.pi
        p = np.stack([s * .34 * (1 - np.cos(th)), -.05 * np.sin(th), 1.27 + .24 * np.sin(th) * (1 - np.cos(th)) * .8 + .10 * (1 - np.cos(th))], 1)
        make('bow', tube(p, .075, 18), rib, parent=root)
    make('knot', sphere((0, -.02, 1.32), (.13, .13, .12)), rib, parent=root)
    return root


def boot():
    root = empty('boot')
    for s, y in ((-.46, .12), (.46, -.10)):
        g = empty('b'); g.parent = root; g.location = (s, y, 0); g.rotation_euler[2] = math.radians(24 * (1 if s > 0 else -.2))
        col = lambda p: with_alpha(np.tile(lin('#e8524a'), (len(p), 1)))
        fuse([sphere((0, .18, .55), (.34, .34, .62)), sphere((0, -.20, .30), (.34, .52, .27)), sphere((0, .16, .24), (.35, .36, .22))], 'bt',
             mat('leather', attr='col', rough=.42, coat=.35), .035, 10, col, g)
        make('sole', sphere((0, -.08, .10), (.39, .68, .115), 40, 60, power=.6), mat('sole', '#4a3440', rough=.7), parent=g)
        q = np.linspace(0, 2 * math.pi, 70, endpoint=False)
        v, f = tube(np.stack([.30 * np.sin(q), .18 - .30 * np.cos(q), np.full_like(q, 1.02)], 1), .13, 22, True)
        o = make('cuff', (v, f), mat('cu', attr='col'), with_alpha(np.tile(lin('#fff4e2'), (len(v), 1))), g)
        fur(o, 11000, .08, .007, mat('cuf', attr='col', rough=.8, glow=.2), (0, 0, 0), 0, .4, g)
        make('in', sphere((0, .18, .98), (.22, .22, .06)), mat('in', '#7a2530', rough=.9), parent=g)
        for i in range(3):
            p = np.array([[-.17, -.115 - .10 * i, .78 - .14 * i], [0, -.20 - .11 * i, .80 - .14 * i], [.17, -.115 - .10 * i, .78 - .14 * i]])
            make('lace', tube(p, .032, 12, n=14), mat('lace', '#fff0c2', rough=.7), parent=g)
        for x in (-.22, 0, .22):                      # ice spikes
            for yy in (-.5, -.1, .3):
                make('spk', tube([(x, yy, .05), (x, yy, -.07)], np.linspace(.06, .008, 6), 12, n=6), mat('st', '#dfe8f2', rough=.2, metal=.9), parent=g)
    return root


def lifebuoy():
    root = empty('buoy')
    q = np.linspace(0, 2 * math.pi, 220, endpoint=False)
    v, f = tube(np.stack([.72 * np.sin(q), 0 * q, .98 + .72 * np.cos(q)], 1), .27, 48, True)
    a = np.repeat(q, 48)
    k = smooth(-.10, .10, np.cos(4 * a))[:, None]
    make('ring', (v, f), mat('rg', attr='col', rough=.35, coat=.4), with_alpha(lin('#ff5a4d') * k + lin('#fff8ec') * (1 - k)), root)
    rope = mat('rope', '#ffd98a', rough=.8, sheen=.3)
    for i in range(4):
        t = np.linspace(0, 1, 40)
        a = (i + t) * math.pi / 2 + math.pi / 4
        r = 1.02 + .13 * np.sin(t * math.pi)
        make('rope', tube(np.stack([r * np.sin(a), 0 * a - .02, .98 + r * np.cos(a)], 1), .042, 14), rope, parent=root)
        a = i * math.pi / 2 + math.pi / 4
        c = np.array([math.sin(a), 0, math.cos(a)])
        ph = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        make('band', tube(c * .72 + [0, 0, .98] + .29 * (np.cos(ph)[:, None] * c + np.sin(ph)[:, None] * [0, 1, 0]), .045, 12, True), rope, parent=root)
    return root


def fish_pile():
    """'Big Belly': a tidy stack of fish on a plate."""
    root = empty('fish')
    make('plate', lathe([(0, .05), (.55, .05), (.92, .16), (1.0, .22), (.93, .24), (.5, .12), (0, .11)], 60, 96), mat('pl', '#fff6e8', rough=.2, coat=.8), parent=root)
    make('prim', tube(np.stack([.965 * np.sin(q := np.linspace(0, 2 * math.pi, 90, endpoint=False)), .965 * np.cos(q), np.full_like(q, .235)], 1), .028, 12, True), mat('pr', '#5a9be8', rough=.2, coat=.8), parent=root)
    cols = ['#5cc3e8', '#ff9a5c', '#5cc3e8', '#8fd36a']
    for (x, y, z, a), c in zip(((-.30, .06, .36, 14), (.32, .10, .36, -8), (0, -.24, .56, 4), (.02, .02, .88, -10)), cols):
        g = empty('f'); g.parent = root; g.location = (x * .6, y, z); g.rotation_euler = (0, math.radians(a), math.radians(a))
        v, f = sphere((0, 0, 0), (.62, .20, .25), 50, 60)
        v[:, 2] *= 1 - .35 * smooth(.1, .62, v[:, 0]); v[:, 1] *= 1 - .4 * smooth(.1, .62, v[:, 0])
        k = smooth(.05, -.14, v[:, 2])[:, None]
        cc = lin(c) * (1 - k) + lin('#fff3df') * k
        st = (smooth(.6, .9, np.sin(v[:, 0] * 22)) * smooth(-.02, .06, v[:, 2]) * smooth(-.25, -.15, v[:, 0]))[:, None] * .5
        make('fb', (v, f), mat('fm', attr='col', rough=.25, coat=.7), with_alpha(cc * (1 - st) + lin(c) * .55 * st), g)
        for s in (-1, 1):
            make('ft', sphere((0, 0, 0), (.20, .05, .11), 20, 24), mat('ftm', c, rough=.3, coat=.5), parent=g).matrix_local = __import__('mathutils').Matrix.Translation((.72, 0, s * .11)) @ __import__('mathutils').Matrix.Rotation(math.radians(-38 * s), 4, 'Y')
            make('fey', sphere((-.40, s * .125, .055), (.062, .05, .062), 16, 18), mat('w', '#ffffff', rough=.2), parent=g)
            make('fep', sphere((-.415, s * .165, .055), (.034, .025, .036), 12, 14), mat('k', '#1c1420', rough=.1, coat=1), parent=g)
        make('fin', sphere((-.02, 0, .24), (.18, .035, .10), 18, 20), mat('fnm', c, rough=.3, coat=.5), parent=g)
    return root


def rocket():
    """'Power Flippers': a toy rocket."""
    root = empty('rocket'); g = empty('g'); g.parent = root; g.rotation_euler = (math.radians(-6), math.radians(24), 0); g.location = (-.35, 0, .12)
    make('b', lathe([(0, .30), (.30, .32), (.44, .70), (.46, 1.10), (.36, 1.55), (.18, 1.88), (0, 2.02)], 90, 96), mat('rb', '#fff6e8', rough=.25, coat=.7), parent=g)
    v, f = lathe([(.352, 1.60), (.30, 1.74), (.19, 1.90), (.08, 2.02), (0, 2.07)], 40, 96); make('n', (v, f), mat('rn', '#ff5a4d', rough=.25, coat=.7), parent=g)
    make('nz', lathe([(0, .16), (.24, .16), (.29, .24), (.27, .34), (0, .36)], 40, 64), mat('rz', '#5b6478', rough=.35, metal=.6), parent=g)
    make('w', sphere((0, -.42, 1.20), (.20, .09, .20)), mat('rw', '#53c4f2', rough=.05, coat=1), parent=g)
    q = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    make('wr', tube(np.stack([.20 * np.sin(q), 0 * q - .435, 1.20 + .20 * np.cos(q)], 1), .045, 16, True), mat('rwr', '#ffc83d', rough=.25, metal=.5), parent=g)
    for a in (0, 120, 240):
        v, f = sphere((0, 0, 0), (.07, .34, .34), 30, 36)
        v[:, 2] -= .35 * np.clip(-v[:, 1], -.1, 1)
        make('fin', ((v + [0, -.50, .52]) @ rot('z', a + 60).T, f), mat('rf', '#ff5a4d', rough=.3, coat=.6), parent=g)
    for r, z, c, e in ((.23, -.10, '#ff8a1f', 1.0), (.15, -.02, '#ffe066', 1.8)):
        make('fl', lathe([(0, z - .42), (r * .45, z - .20), (r, z + .06), (r * .8, z + .26), (0, z + .30)], 40, 48), mat('fl', c, emit=e), parent=g)
    return root


# ---------------------------------------------------------------- iceberg
STAGES = [1.0, .87, .75, .64, .53, .43]
AX, AY = 5.2, 6.6
SEA = -1.75


_g = np.random.default_rng(5)
SKATES = [(_g.uniform(-7, 7), _g.uniform(-8, 8), _g.uniform(2.5, 9), _g.uniform(0, 6.28), _g.uniform(.12, .45)) for _ in range(46)]


def ice_radius(th, s):
    """Outline of iceberg stage s. js/ice.js holds the same formula: change both together."""
    k = STAGES[s]
    e = 1 / np.sqrt((np.cos(th) / AX) ** 2 + (np.sin(th) / AY) ** 2)
    return k * e * (1 + .040 * np.sin(3 * th + .6) + .026 * np.sin(5 * th + 2.1)
                    + .016 * np.sin(7 * th + 1.3 * s) + .009 * np.sin(11 * th + 2.3 * s))


def noise2(x, y, seed=0):
    r = np.random.default_rng(seed)
    o = np.zeros(np.broadcast(x, y).shape)
    for _ in range(9):
        a, f, p = r.uniform(0, 6.28), r.uniform(.5, 2.4), r.uniform(0, 6.28)
        o = o + np.sin((x * math.cos(a) + y * math.sin(a)) * f + p) / f
    return o / 5


def fade_mat(name, rough=.35, sss=.25, coat=.15):
    """Vertex-coloured ice; vertex alpha fades it into the sea."""
    m = mat(name, attr='col', rough=rough, sss=sss, coat=coat, sss_r=(.25, .6, 1), sss_scale=.35, bump=.10, bump_scale=3.0)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    at = next(n for n in nt.nodes if n.type == 'ATTRIBUTE')
    nt.links.new(at.outputs['Alpha'], b.inputs['Alpha'])
    return m


def iceberg(s, material=None):
    nu = 1100
    th = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
    R = ice_radius(th, s)
    rows, cols = [], []
    snow, rink, deep = lin('#ffffff'), lin('#cfeaf7'), lin('#a9d8ee')

    def add(r, z, c, a=1.0):
        x, y = r * np.cos(th[:, 0]), r * np.sin(th[:, 0])
        rows.append(np.stack([x, y, np.broadcast_to(z, x.shape)], 1))
        cols.append(np.hstack([np.broadcast_to(c, (nu, 3)), np.full((nu, 1), a)]))
    for t in np.linspace(0.001, .985, 420):                      # polished rink with a snowy border
        r = (R[:, 0] - .16) * t
        x, y = r * np.cos(th[:, 0]), r * np.sin(th[:, 0])
        edge = R[:, 0] - r
        w = smooth(1.25, .42, edge + .30 * noise2(x * 1.3, y * 1.3, 3 + s) + .06 * np.sin(th[:, 0] * 23))[:, None]
        swirl = (.5 + .5 * np.sin(noise2(x, y, 11) * 7))[:, None]
        c = rink * (1 - .5 * swirl) + deep * .5 * swirl
        c = c * (1 - .30 * smooth(.75, .0, t))+ lin('#8ecdea') * .30 * smooth(.75, .0, t)      # deeper blue heart
        for cx, cy, cr, a0, ln in SKATES:                                # faint skate marks
            d = np.abs(np.hypot(x - cx, y - cy) - cr)
            an = np.abs((np.arctan2(y - cy, x - cx) - a0 + math.pi) % (2 * math.pi) - math.pi)
            k = (smooth(.045, .012, d) * smooth(ln, ln * .4, an))[:, None] * .5
            c = c * (1 - k) + snow * k
        c = c * (1 - w) + snow * w
        add(r, .055 * w[:, 0] + .02 * w[:, 0] * noise2(x * 3, y * 3, 5), c)
    for a in np.linspace(0, math.pi / 2, 12):                       # soft snow lip
        lump = .05 * np.sin(th[:, 0] * 17 + s) + .04 * np.sin(th[:, 0] * 29 + 2)
        add(R[:, 0] - .16 + (.26 + lump) * math.sin(a), -.22 + .275 * math.cos(a) , snow)
    face = np.abs(np.sin(th[:, 0] * 13 + 1.7 * np.sin(th[:, 0] * 4 + s))) ** 1.4         # chiselled sides
    drip = .22 + .16 * np.sin(th[:, 0] * 21 + s) + .09 * np.sin(th[:, 0] * 47)
    for t in np.linspace(0, 1, 90):
        z = -.22 + (SEA + .22) * t
        k = smooth(0, .12, t - (.10 + drip * .5))[:, None] if t < .6 else np.ones((nu, 1))
        ice = lin('#b9e6f7') * (1 - t) ** 1.2 + lin('#58b7e2') * (1 - (1 - t) ** 1.2)
        band = .5 + .5 * np.sin(t * 20 + 1.5 * np.sin(th[:, 0] * 5))[:, None]
        c = snow * (1 - k) + (ice * (.90 + .14 * band)) * k
        foam = smooth(.90, .985, t)
        c = c * (1 - foam) + snow * foam
        add(R[:, 0] - .02 + .10 * (1 - k[:, 0]) - (.24 * face + .06 * np.sin(t * 9 + 5 * np.sin(th[:, 0] * 6))) * smooth(.05, .4, t) + .22 * t, z, c)
    for t in np.linspace(0, 1, 30):                                     # glow under water
        c = lin('#8fe3ee') * (1 - t) + lin('#46b9d3') * t
        add(R[:, 0] + .20 - .24 * face + .75 * t, SEA - .02 - .9 * t, c, .72 * (1 - t) ** 1.6)
    P = np.stack(rows, 1)
    C = np.stack(cols, 1)
    v, f = grid(P, True, False)
    return make('ice', (v, f), material or fade_mat('icem'), C.reshape(-1, 4))


def floe(seed, r=1.0, h=.55, tall=0.0):
    """Little drifting ice chunk. tall > 0 gives it a snowy peak."""
    g = np.random.default_rng(seed)
    nu = 260
    th = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    R = r * (1 + sum(g.uniform(.03, .10) * np.sin(k * th + g.uniform(0, 6.3)) for k in (2, 3, 4, 5)))
    rows, cols = [], []
    W, I = lin('#ffffff'), lin('#6cc3e8')

    def add(k, z, c, a=1.0):
        rows.append(np.stack([R * k * np.cos(th), R * k * np.sin(th), np.broadcast_to(z, th.shape)], 1))
        cols.append(np.hstack([np.broadcast_to(c, (nu, 3)), np.full((nu, 1), a)]))
    for t in np.linspace(.001, .92, 50):
        hump = tall * np.exp(-(t / .42) ** 2) * (1 + .12 * np.sin(3 * th + seed) * t)
        add(t, h + hump + .04 * np.sin(5 * th) * t, W)
    for a in np.linspace(0, math.pi / 2, 8):
        add(.92 + .09 * math.sin(a), h - .10 + .10 * math.cos(a), W)
    face = np.abs(np.sin(th * 7 + seed)) ** 1.5
    for t in np.linspace(.1, 1, 24):
        foam = smooth(.86, .98, t)
        add(1.0 - .07 * face, (h - .10) * (1 - t), (lin('#a5dcf3') * (1 - t) + I * t) * (1 - foam) + W * foam)
    for t in np.linspace(0, 1, 16):
        add(1.02 + .22 * t, -.02 - .5 * t, lin('#7fdbe8'), .65 * (1 - t) ** 1.5)
    v, f = grid(np.stack(rows, 1), True, False)
    return make('floe', (v, f), fade_mat('fm'), np.stack(cols, 1).reshape(-1, 4))


def pine(h=1.6, seed=0):
    root = empty('pine')
    g = np.random.default_rng(seed)
    make('tr', tube([(0, 0, 0), (0, 0, .4)], .10, 14, n=6), mat('trunk', '#8a5a3c', rough=.8), parent=root)
    nm = mat('needle', attr='col', rough=.8, sheen=.3)
    nf = mat('needlef', attr='col', rough=.8, glow=.10)
    for i in range(4):
        r, z0 = h * (.42 - .085 * i), h * (.14 + .21 * i)
        v, f = lathe([(0, z0), (r * .8, z0 - .02), (r, z0 + .05), (r * .55, z0 + h * .16), (.02, z0 + h * .30), (0, z0 + h * .31)], 60, 120)
        a = np.arctan2(v[:, 1], v[:, 0])
        v[:, :2] *= (1 + .07 * np.sin(a * 9 + i))[:, None]
        k = smooth(.30, .75, (v[:, 2] - z0) / (h * .31) + .16 * np.sin(a * 5 + i * 2))[:, None]
        o = make('pn', (v, f), nm, with_alpha(lin('#3f9a78') * (1 - k) + lin('#ffffff') * k), root)
        fur(o, 9000, .06, .006, nf, (0, 0, -1), .7, .3, root)
    return root


def igloo():
    root = empty('igloo')
    nu, nv = 420, 160
    a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
    t = np.linspace(0, 1, nv)[None]
    row = t * 6
    bl = a / (2 * math.pi) * 14 + (np.floor(row) % 2) * .5
    gap = np.minimum(np.abs((row % 1) - .5) * -2 + 1, np.abs((bl % 1) - .5) * -2 + 1)
    puff = smooth(0, .22, gap)
    r = 1.25 * np.cos(t * math.pi / 2) + .06 * puff * (1 - t ** 6)
    P = np.stack([r * np.sin(a), -r * np.cos(a), (1.12 + .05 * puff) * np.sin(t * math.pi / 2)], -1)
    C = lin('#bfe2f3') * (1 - puff[..., None]) + lin('#fbfdff') * puff[..., None]
    v, f = grid(P, True, False)
    make('ig', (v, f), mat('igm', attr='col', rough=.6, sss=.3, sss_r=(.4, .7, 1)), with_alpha(C.reshape(-1, 3)), root)
    q = np.linspace(0, math.pi, 60)
    for y, rr in ((-1.62, .60), (-1.36, .58), (-1.10, .57)):
        make('arch', tube(np.stack([rr * np.cos(q), np.full_like(q, y), .02 + rr * 1.05 * np.sin(q)], 1), .16, 22), mat('ar', '#f6fbff', rough=.6, sss=.2), parent=root)
    make('door', sphere((0, -1.30, .02), (.50, .30, .56)), mat('dr', '#ffb257', emit=2.2), parent=root)
    l = bpy.data.lights.new('warm', 'POINT'); l.energy = 60; l.color = srgb('#ffa04a')[:3]; l.shadow_soft_size = .3
    o = bpy.data.objects.new('warm', l); o.location = (0, -2.1, .45); o.parent = root
    bpy.context.scene.collection.objects.link(o)
    return root


def lantern():
    root = empty('lantern')
    wood = mat('wood', '#9a6742', rough=.75)
    make('post', tube([(0, 0, 0), (0, 0, 1.5)], .06, 14, n=8), wood, parent=root)
    make('arm', tube([(-.05, 0, 1.45), (.42, 0, 1.52)], .045, 12, n=8), wood, parent=root)
    make('lamp', sphere((.40, 0, 1.18), (.17, .17, .21), 40, 50, power=.7), mat('lm', '#ffc561', emit=3.2), parent=root)
    make('cap', lathe([(0, 1.36), (.21, 1.36), (.20, 1.40), (.08, 1.50), (0, 1.51)], 30, 40), mat('lc', '#5a4a5e', rough=.4), parent=root)
    root.children[-1].location = (.40, 0, 0)
    v, f = sphere((0, 0, 1.55), (.13, .13, .07)); make('sn', (v, f), mat('sn', '#ffffff'), parent=root)
    l = bpy.data.lights.new('lampl', 'POINT'); l.energy = 45; l.color = srgb('#ffae55')[:3]; l.shadow_soft_size = .2
    o = bpy.data.objects.new('lampl', l); o.location = (.40, -.3, 1.0); o.parent = root
    bpy.context.scene.collection.objects.link(o)
    return root
