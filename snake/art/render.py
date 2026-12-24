"""All the 3D pictures for Snakes & Acres, built in code and path-traced with Blender's Cycles.

    python render.py OUT job [job ...] [q=1.0]
    jobs: snake:ember ... power:chili ... scene:meadow-0 ... icon logo    (logo needs LOGO_FONT=TitanOne.ttf)

Shares the scene, light and mesh helpers with the penguin game in ../../art.
"""
import sys, os, colorsys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art'))
from lib import *
from props import fuse, noise2
import mathutils as mu

OUT = sys.argv[1]
Q = next((float(a[2:]) for a in sys.argv[2:] if a.startswith('q=')), 1.0)
SKINS = {  # keep in step with js/data.js
    'ember': ('#ff5a52', '#b8262e', '#ffd9a8', 'diamond'), 'bluebell': ('#2f9bff', '#1557b8', '#c9f0ff', 'spot'),
    'peony': ('#ff6db0', '#bf2d78', '#fff0c9', 'zigzag'), 'rainbow': ('#ff5f7a', '#7a3fd0', '#ffffff', 'rainbow'),
    'gold': ('#ffc62e', '#b87400', '#fff6cf', 'gold'), 'galaxy': ('#5a3fc0', '#2a1a70', '#ffe27a', 'star'),
}
L3 = lambda h: np.array(srgb(h)[:3])


def add(vf, m, col=None):
    return make('o', vf, m, col)


def mixc(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def pattern(kind, u, arc, a, b, c):
    """Colour for points `u` along a body and `arc` around it from the spine."""
    A, B, C = L3(a), L3(b), L3(c); n = len(u); col = np.tile(A, (n, 1))
    if kind == 'diamond':
        d = np.abs(((u / .62) % 1) - .5) * 2 * .31 + np.abs(arc) * .95
        col = mixc(col, B, smooth(.36, .33, d)); col = mixc(col, C, smooth(.26, .23, d))
    elif kind == 'spot':
        for s in (-1, 1):
            q = u / .5 + (.5 if s > 0 else 0); d = np.hypot((q % 1 - .5) * .5, arc - s * .2)
            col = mixc(col, C, smooth(.145, .125, d))
    elif kind == 'zigzag':
        z = arc - (np.abs((u / .52) % 1 - .5) * 2 - .5) * .52; col = mixc(col, C, smooth(.10, .075, np.abs(z)))
    elif kind == 'rainbow':
        h = (np.floor(u / .24) % 14) / 14
        col = np.array([[*map(lambda v: (v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4), colorsys.hsv_to_rgb(x, .72, 1.0))] for x in h])
    elif kind == 'gold':
        q = u / .26; row = np.floor(q); v = arc / .24 + (row % 2) * .5; d = np.hypot((q % 1) - .1, (v % 1) - .5)
        col = mixc(col, B, smooth(.42, .56, d) * .55)
    elif kind == 'star':
        col = mixc(col, L3('#d255e0'), smooth(-.1, .9, noise2(u * 2.2, arc * 3, 5)) * .7)
        q = u / .55; k = np.floor(q); x, y = (q % 1 - .5) * .55, arc - np.sin(k * 2.4) * .2; t = np.arctan2(y, x); r = np.hypot(x, y)
        col = mixc(col, C, smooth(.02, -.01, r - (.115 + .05 * np.cos(5 * t))))
    return col


def body(path, radius, look, dorsal, name='body', rough=.32, metal=0.0, n=900, nv=72):
    """A patterned snake body. `dorsal(t, at)` gives the way its back faces, t from 0 (tail) to 1 (head)."""
    a, b, c, kind = look; p = spline(path, n); v, f = tube(p, np.interp(np.linspace(0, 1, n), *radius), nv)
    t = np.repeat(np.linspace(0, 1, n), nv); ctr = np.repeat(p, nv, 0); N = v[:n * nv] - ctr; r = np.linalg.norm(N, axis=1) + 1e-9; N /= r[:, None]
    T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); T = np.repeat(T, nv, 0)
    D = dorsal(t, ctr); D = D - T * (D * T).sum(1, keepdims=True); D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9
    S = np.cross(T, D); ang = np.arctan2((N * S).sum(1), (N * D).sum(1)); L = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
    col = pattern(kind, t * L, ang * r, a, b, c)
    belly = smooth(1.95, 2.15, np.abs(ang)); ribs = .5 + .5 * np.cos(t * L * 2 * math.pi / .17)
    col = mixc(col, L3(c) * .96, belly); col = col * (1 - belly * .10 * ribs)[:, None]
    q = t * L / .13; row = np.floor(q); w = ang * r / .13 + (row % 2) * .5           # fine scales, just enough to catch the light
    bump = (np.hypot(q % 1 - .5, w % 1 - .5) < .42) * .006 * (1 - belly); v = v.copy(); v[:n * nv] += N * bump[:, None]
    col = np.vstack([col, col[:1], col[-1:]]); col = np.hstack([col, np.ones((len(col), 1))])
    return add((v, f), mat('skin', attr='col', rough=rough, coat=.5, metal=metal, glow=.03), col)


def star_shape(c, r, depth, ax='y', pts=5, inner=.48, turn=0.0):
    a = np.arange(pts * 2) * math.pi / pts + math.pi / 2 + turn; R = np.where(np.arange(pts * 2) % 2, r * inner, r); x, z = np.cos(a) * R, np.sin(a) * R; k = pts * 2
    ring = np.stack([x, np.zeros(k), z], 1) if ax == 'y' else np.stack([x, z, np.zeros(k)], 1); d = np.array([0, depth, 0]) if ax == 'y' else np.array([0, 0, depth])
    v = np.vstack([ring, [d], [-d]]) + np.asarray(c); return v, [(i, (i + 1) % k, k, k) for i in range(k)] + [((i + 1) % k, i, k + 1, k + 1) for i in range(k)]


def head(look, at, turn=0, nod=0, tongue=True, sleepy=False, metal=0.0):
    """Big round friendly head, facing the camera (-y)."""
    a, b, c, kind = look; root = empty('head')
    skin = mat('hskin', attr='col', rough=.30, coat=.5, metal=metal, glow=.03); white = mat('w', '#ffffff', rough=.08, coat=1); dark = mat('d', '#22122f', rough=.06, coat=1); lid = mat('lid', b, rough=.35, coat=.5)
    A, B, C = L3(a), L3(b), L3(c)

    def colour(V):
        n = len(V); col = np.tile(A, (n, 1))
        if kind == 'rainbow': col = pattern('rainbow', (V[:, 1] + .8) * 1.4, V[:, 0], a, b, c)
        if kind == 'star': col = pattern('star', V[:, 1] * 1.2 + 3, V[:, 0], a, b, c); col = mixc(np.tile(A, (n, 1)), col, .55 * np.ones(n))
        chin = smooth(-.10, -.24, V[:, 2] + .10 * np.abs(V[:, 0])) ; col = mixc(col, C * .97, chin)
        top = np.hypot(V[:, 0] / .26, (V[:, 1] - .15) / .34); col = mixc(col, C if kind != 'gold' else B, smooth(1.0, .86, top) * smooth(.2, .4, V[:, 2]))
        for s in (-1, 1): col = mixc(col, L3('#ff5f86'), smooth(1, .2, np.linalg.norm((V - [s * .66, -.62, -.06]) / [.24, .4, .17], axis=1)) * .62)
        return np.hstack([col, np.ones((n, 1))])
    skull = fuse([sphere((0, .06, .06), (.86, .84, .62), 40, 56), sphere((0, -.52, -.10), (.72, .58, .42), 40, 56)], 'skull', skin, .035, 16, colour, root)
    parts = []
    for s in (-1, 1):
        ex, ey, ez = s * .43, -.52, .44
        parts.append(add(sphere((ex, ey + .05, ez - .02), (.375, .33, .375)), lid))
        if sleepy: parts.append(add(tube(spline([(ex - .2, ey - .33, ez - .02), (ex, ey - .38, ez - .13), (ex + .2, ey - .33, ez - .02)], 24), .035, 12), dark)); continue
        parts += [add(sphere((ex, ey, ez), (.335, .33, .345)), white), add(sphere((ex - s * .045, ey - .185, ez - .005), (.215, .17, .235)), dark), add(sphere((ex + .05, ey - .335, ez + .10), (.07, .035, .08)), white), add(sphere((ex - .09, ey - .345, ez - .10), (.032, .02, .036)), white)]
    smile = spline([(-.44, -.90, -.10), (-.28, -1.045, -.235), (0, -1.10, -.285), (.28, -1.045, -.235), (.44, -.90, -.10)], 40); parts.append(add(tube(smile, .026, 10), mat('m', '#5a1430' if kind != 'star' else '#160a3c', rough=.5)))
    for s in (-1, 1): parts.append(add(sphere((s * .13, -1.085, .02), (.036, .03, .028)), lid))
    if tongue:
        t = mat('t', '#ff3d6e', rough=.25, coat=.6); mid = [(.0, -1.06, -.29), (.02, -1.30, -.36), (.04, -1.46, -.50)]
        parts += [add(tube(spline(mid, 20), .05, 12), t)] + [add(tube(spline([(.04, -1.45, -.49), (.04 + s * .10, -1.53, -.60), (.04 + s * .20, -1.50, -.70)], 14), np.linspace(.045, .014, 14), 10), t) for s in (-1, 1)]
    for o in parts: o.parent = root
    root.location = at; root.rotation_euler = (math.radians(nod), 0, math.radians(turn)); return root


def crown(at, r=.42, tilt=0):
    g = mat('crown', '#ffc62e', rough=.2, metal=.85, coat=.5); root = empty('crown'); n = 160; th = np.linspace(0, 2 * math.pi, n, endpoint=False); tip = .30 + .26 * np.abs(((th * 5 / (2 * math.pi)) % 1) - .5) * 2
    P = np.stack([np.stack([np.cos(th) * k, np.sin(th) * k, z], -1) for k, z in ((r, 0 * th), (r * 1.1, tip), (r * 1.0, tip), (r * .9, 0 * th))]); o = [add(grid(P, wrap_u=True, wrap_v=True), g)]
    for i in range(5): x = i * 2 * math.pi / 5; o.append(add(sphere((math.cos(x) * r * 1.07, math.sin(x) * r * 1.07, .60), .065), mat('gem', '#ff4d6a' if i % 2 else '#4fc4ff', rough=.05, coat=1)))
    for k in o: k.parent = root
    root.location = at; root.rotation_euler = (math.radians(-6), math.radians(tilt), 0); return root


def snake(skin):
    look = SKINS[skin]; metal = .22 if skin == 'gold' else 0.0
    th = np.linspace(-.5, 3.62, 26) * math.pi; k = np.linspace(0, 1, 26); R = 1.42 - .50 * smooth(.35, .8, k); z = .40 + .66 * smooth(.42, .74, k)
    coil = np.stack([np.cos(th) * R, np.sin(th) * R * .92, z], 1); coil[0] += [.55, -.10, .42]; coil[1] += [.22, -.04, .02]
    neck = np.array([(-.10, .78, 1.42), (.02, .74, 2.02), (.06, .42, 2.52), (.02, .12, 2.86)]); path = np.vstack([coil, neck])

    def back(t, at):                                   # turned a little outward, so the pattern shows from the front
        u = smooth(.76, .92, t)[:, None]; out = at * [1, 1, 0]; out = out / (np.linalg.norm(out, axis=1, keepdims=True) + 1e-6) + [0, 0, .75]; return out * (1 - u) + np.array([[0, 1.0, .1]]) * u
    body(path, ([0, .03, .22, .8, 1], [.03, .10, .41, .42, .36]), look, back, metal=metal, rough=.22 if metal else .32)
    head(look, (.02, -.16, 3.02), turn=9, nod=-3, metal=metal).scale = (1.22,) * 3
    if skin == 'gold': crown((.02, .10, 3.74), r=.46, tilt=7)


# ---------------------------------------------------------------- power-ups
def chili():
    root = [(-.95, 0, -.95), (-.55, -.05, -.62), (.0, -.05, -.15), (.36, 0, .42), (.42, 0, .86)]; n = 160
    add(tube(root, np.interp(np.linspace(0, 1, n), [0, .06, .35, .75, .95, 1], [.02, .09, .27, .40, .36, .22]), 48, n=n), mat('c', '#f12d20', rough=.16, coat=1, sss=.1))
    g = mat('g', '#3f9e35', rough=.4, coat=.4); cap = [(0, .20), (.24, .17), (.38, .04), (.41, -.10), (.36, -.10), (.2, -.02), (0, 0)]; o = add(lathe(cap, 60, 64), g); o.location = (.43, 0, .84); o.rotation_euler = (0, math.radians(4), 0)
    add(tube([(.43, 0, .98), (.48, 0, 1.22), (.66, 0, 1.40)], np.linspace(.085, .11, 30), 20, n=30), g)
    fl = mat('f', '#ffb01e', rough=.4, emit=.9); fl2 = mat('f2', '#ff6a1a', rough=.4, emit=.8)
    for x, z, s, m in ((-.92, .10, .34, fl2), (-1.02, .62, .22, fl), (-.52, .52, .26, fl)): add(lathe([(0, 1.5 * s), (.16 * s, 1.0 * s), (.62 * s, .2 * s), (.66 * s, -.25 * s), (.36 * s, -.62 * s), (0, -.70 * s)], 40, 40), m).location = (x, .15, z)


def shell():
    nu, nv = 150, 260; a = np.linspace(0, .5 * math.pi, nu)[:, None]; b = np.linspace(0, 2 * math.pi, nv, endpoint=False)[None]; x, y = np.sin(a) * np.cos(b), np.sin(a) * np.sin(b)
    pts = [(0, 0)] + [(math.cos(i * math.pi / 3 + .52) * .62, math.sin(i * math.pi / 3 + .52) * .62) for i in range(6)] + [(math.cos(i * math.pi / 6 + .26) * 1.10, math.sin(i * math.pi / 6 + .26) * 1.10) for i in range(12)]
    d = np.sort(np.stack([np.hypot(x - p, y - q) for p, q in pts], -1), -1); gap = d[..., 1] - d[..., 0]; plate = smooth(.02, .13, gap)
    r = 1 + .075 * plate; P = np.stack([x * r * 1.12, y * r * 1.12, np.cos(a) * r * .84 * np.ones_like(b)], -1); col = mixc(np.broadcast_to(L3('#1f6b3a'), P.shape), L3('#52c45c'), plate); col = mixc(col, L3('#b4ee7a'), smooth(.16, .5, gap) * .75)
    root = empty('s'); o = [make('dome', grid(P, wrap_v=True), mat('sh', attr='col', rough=.22, coat=.9, glow=.04), np.concatenate([col, np.ones((*col.shape[:2], 1))], -1).reshape(-1, 4)), make('rim', tube([(math.cos(t) * 1.17, math.sin(t) * 1.17, .0) for t in np.linspace(0, 2 * math.pi, 90, endpoint=False)], .17, 24, wrap=True), mat('rim', '#ffe08a', rough=.3, coat=.7))]
    for k in o: k.parent = root
    root.rotation_euler = (math.radians(38), 0, math.radians(8)); root.location = (0, 0, -.25)


def cold():
    ice = mat('ice', '#8fdcff', rough=.08, coat=1, sss=.35, sss_r=(.4, .8, 1), emit=.22); w = mat('iw', '#ffffff', rough=.15, coat=1, emit=.25)
    for i in range(6):
        t = i * math.pi / 3 + .26; u = np.array([math.cos(t), 0, math.sin(t)]); q = np.array([-math.sin(t), 0, math.cos(t)]); add(tube([tuple(u * .1), tuple(u * 1.22)], .125, 6, n=8), ice); add(sphere(tuple(u * 1.24), .15, 20, 24), w)
        for k, l in ((.55, .40), (.88, .30)):
            for s in (-1, 1): e = u * (k + l * .72) + q * s * l * .80; add(tube([tuple(u * k), tuple(e)], .088, 6, n=6), ice); add(sphere(tuple(e), .10, 16, 20), w)
    add(star_shape((0, -.02, 0), .42, .26, pts=6, inner=.78), w)


def egg():
    nu, nv = 120, 160; a = np.linspace(0, math.pi, nu)[:, None]; b = np.linspace(0, 2 * math.pi, nv, endpoint=False)[None]; k = 1 + .16 * np.cos(a) * -1
    P = np.stack([np.sin(a) * np.cos(b) * k * .92, np.sin(a) * np.sin(b) * k * .92, np.cos(a) * 1.18 * np.ones_like(b)], -1); V = P.reshape(-1, 3); col = np.tile(L3('#fff0cf'), (len(V), 1)); rng = np.random.default_rng(4)
    for c, h in zip(rng.normal(size=(34, 3)), ['#8ad14f', '#35b6d8', '#ff8a5c'] * 12): c = c / np.linalg.norm(c) * [.95, .95, 1.18]; col = mixc(col, L3(h), smooth(1, .86, np.linalg.norm(V - c, axis=1) / rng.uniform(.13, .27)))
    o = make('egg', grid(P, wrap_v=True), mat('e', attr='col', rough=.28, coat=.6, sss=.15), np.hstack([col, np.ones((len(col), 1))])); o.rotation_euler = (0, math.radians(12), 0)
    crack = [(-.30, 1.02), (-.12, .74), (.04, .92), (.16, .58), (.32, .72), (.40, .46)]; ln = []
    for (x0, z0), (x1, z1) in zip(crack, crack[1:]):
        for t in np.linspace(0, 1, 12, endpoint=False): x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t; ca = z / 1.18; r = .92 * (1 - .16 * ca) * math.sqrt(max(0, 1 - ca * ca)); ln.append((x, -math.sqrt(max(0, r * r - x * x)) - .004, z))
    add(tube(ln, .026, 8), mat('ck', '#7a4a2a', rough=.7)).rotation_euler = (0, math.radians(12), 0)


def spare():
    look = ('#e4d6ff', '#a48be0', '#ffffff', 'gold'); p = [(1.05, 0, -.98), (.42, .05, -1.08), (-.52, 0, -.94), (-.80, 0, -.48), (-.22, 0, -.16), (.55, 0, .02), (.66, 0, .42), (.18, -.05, .62)]
    body(p, ([0, .1, .4, 1], [.05, .17, .25, .25]), look, lambda t, at: np.tile([[0, -1.0, .35]], (len(t), 1)), n=420, nv=48, rough=.2); h = head(look, (-.12, -.15, .72), turn=-6, tongue=False, sleepy=True); h.scale = (.62,) * 3
    sp = mat('sp', '#fff3a0', rough=.3, emit=1.0)
    for x, z, s in ((1.02, .98, .24), (-1.0, .30, .18), (1.12, -.32, .15)): add(star_shape((x, -.4, z), s, .06, pts=4, inner=.34), sp)


# ---------------------------------------------------------------- things on the beach
def rock(seed, r=(1, 1, .8), cols=('#a9a2b4', '#7d748e'), glow=None, sharp=.0):
    rng = np.random.default_rng(seed); v, f = sphere((0, 0, 0), 1, 60, 80); n = noise2(v[:, 0] * 1.4 + seed, v[:, 1] * 1.4 + v[:, 2], seed) * .20 + noise2(v[:, 0] * 3 + v[:, 2] * 2, v[:, 1] * 3, seed + 3) * .07
    for d in rng.normal(size=(16, 3)): d /= np.linalg.norm(d); k = v @ d; lim = rng.uniform(.68, .86); v = v - np.clip(k - lim, 0, None)[:, None] * d * .92
    v = v * (1 + n[:, None] * .6) * r; col = mixc(np.tile(L3(cols[1]), (len(v), 1)), L3(cols[0]), smooth(-.3, .7, v[:, 2]))
    if glow: k = np.abs(noise2(v[:, 0] * 1.5 + 4, v[:, 2] * 1.5 + v[:, 1], seed + 9)); col = mixc(col, np.array([4.0, .75, .08]), smooth(.09, .02, k) * smooth(.85, .2, v[:, 2]))
    v[:, 2] = np.maximum(v[:, 2], -.12) + .1; return make('rock', (v, f), mat('rk', attr='col', rough=.75, glow=.35 if glow else .03), np.hstack([col, np.ones((len(col), 1))]))


def palm(lean=.5, leaf='#4fae3c', leaf2='#2f8a3a', nut='#8a5230'):
    top = np.array([lean, 0, 3.0]); bark = mat('b', '#b98552', rough=.8); n = 90; p = spline([(0, 0, 0), (.08, 0, 1.0), (lean * .5, 0, 2.1), tuple(top)], n); add(tube(p, np.interp(np.linspace(0, 1, n), [0, .1, 1], [.30, .21, .15]) * (1 + .10 * (np.linspace(0, 11, n) % 1)), 24), bark)
    for i in range(9):
        a = i * 2 * math.pi / 9 + .2; L = 1.75 + .2 * math.sin(i * 5); s = np.linspace(0, 1, 26); w = np.linspace(-1, 1, 9); S, W = np.meshgrid(s, w, indexing='ij'); ww = .40 * np.sin(math.pi * np.clip(S * .92 + .08, 0, 1)) ** .7 * (1 - .22 * (np.round(S * 25) % 2) * np.abs(W) ** 2)
        x = S * L; z = .55 * S - 1.55 * S ** 2 - np.abs(W) * ww * .55; y = W * ww; P = np.stack([top[0] + x * math.cos(a) - y * math.sin(a), top[1] + x * math.sin(a) + y * math.cos(a), top[2] + z], -1); o = add(grid(P), mat('l', leaf if i % 2 else leaf2, rough=.45, coat=.3, sss=.1)); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .03
    for i in range(3): a = i * 2.1; add(sphere(tuple(top + [math.cos(a) * .22, math.sin(a) * .22 - .05, -.18]), .17, 24, 32), mat('n', nut, rough=.5, coat=.3))


def bush():
    rng = np.random.default_rng(2); add(sphere((0, 0, .1), (.1, .1, .1)), mat('x', '#3d8a34')); parts = [sphere((math.cos(a) * r, math.sin(a) * r * .8, h), k, 24, 32) for a, r, h, k in [(0, 0, .75, .72), (.4, .75, .45, .55), (2.2, .72, .5, .58), (3.9, .78, .42, .52), (5.2, .7, .45, .56), (1.3, .5, .9, .45)]]
    fuse(parts, 'bush', mat('bu', attr='col', rough=.7, sheen=.3, glow=.04), .06, 4, lambda V: np.hstack([mixc(np.tile(L3('#2f8f3e'), (len(V), 1)), L3('#8fd94e'), smooth(.1, 1.5, V[:, 2] + .25 * noise2(V[:, 0] * 6, V[:, 1] * 6 + V[:, 2] * 5, 3))), np.ones((len(V), 1))]))
    for i in range(16):
        a, e = rng.uniform(math.pi * .95, math.pi * 2.05), rng.uniform(.25, 1.25); c = np.array([math.cos(a) * math.cos(e) * 1.12, math.sin(a) * math.cos(e) * .98, .42 + math.sin(e) * .98]); m = mat('fl', ['#ff7fb8', '#ffffff', '#ffd23c'][i % 3], rough=.5)
        for j in range(5): t = j * 2 * math.pi / 5; add(sphere(tuple(c + np.array([math.cos(t) * .09, -.04, math.sin(t) * .09])), .062, 12, 16), m)
        add(sphere(tuple(c + [0, -.09, 0]), .05, 12, 16), mat('fc', '#ff9f1c'))


def cactus():
    g = mat('ca', attr='col', rough=.5, coat=.25, sss=.1)

    def limb(path, r):
        n, nv = 130, 80; p = spline(path, n); t = np.linspace(0, 1, n); R = r * np.sqrt(np.clip(1 - np.clip((t - .9) / .1, 0, 1) ** 2, .0004, 1)); v, f = tube(p, R, nv); a = np.tile(np.arange(nv) / nv * 2 * math.pi, n); rib = .5 + .5 * np.cos(a * 10); c = np.repeat(p, nv, 0); v[:n * nv] = c + (v[:n * nv] - c) * (1 + .09 * rib)[:, None]
        col = mixc(np.tile(L3('#1f7d4a'), (n * nv, 1)), L3('#5cc46a'), rib); col = np.vstack([col, col[:1], col[-1:]]); make('limb', (v, f), g, np.hstack([col, np.ones((len(col), 1))]))
    limb([(0, 0, 0), (0, 0, 1.4), (.03, 0, 2.7)], .46); limb([(.2, 0, 1.0), (.85, 0, 1.0), (1.02, 0, 1.4), (1.02, 0, 2.05)], .26); limb([(-.2, 0, 1.35), (-.78, 0, 1.38), (-.95, 0, 1.75), (-.95, 0, 2.3)], .24)
    for x, z in ((.03, 2.78), (1.02, 2.12), (-.95, 2.36)):
        for j in range(6): t = j * math.pi / 3; add(sphere((x + math.cos(t) * .13, math.sin(t) * .13, z), (.10, .10, .13), 14, 18), mat('p', '#ff5fa0', rough=.5))
        add(sphere((x, 0, z + .05), .09, 14, 18), mat('py', '#ffd23c'))


def crystals():
    rock(5, (1.1, .9, .35), ('#6a5a7c', '#2f2540')); rng = np.random.default_rng(6)
    for i, (x, y, h, r, t) in enumerate([(0, 0, 2.3, .36, 4), (.55, -.1, 1.5, .27, 24), (-.55, -.05, 1.7, .29, -20), (.25, -.45, 1.0, .2, 14), (-.3, -.5, .9, .19, -14), (.8, .2, .9, .18, 40)]):
        o = add(lathe([(0, 0), (r * .8, .01), (r, h * .15), (r * .92, h * .72), (0, h)], 5, 6), mat('cr', ['#b06bff', '#ff6bd0', '#7a8cff'][i % 3], rough=.06, coat=1, emit=.45)); o.data.shade_flat(); o.location = (x, y, .1); o.rotation_euler = (math.radians(-6 if y < 0 else 4), math.radians(t), 0)


def volcano():
    th = np.linspace(0, 2 * math.pi, 120, endpoint=False)[None]; k = np.linspace(0, 1, 70)[:, None]; R = 1.55 - 1.10 * k ** .72; w = 1 + .07 * np.cos(th * 7 + k * 2) + .04 * np.cos(th * 13); P = np.stack([np.cos(th) * R * w, np.sin(th) * R * w * .95, k * 2.0 * np.ones_like(th) - .06 * np.cos(th * 5) * k], -1); V = P.reshape(-1, 3)
    flow = smooth(.62, .9, np.cos(np.arctan2(V[:, 1], V[:, 0]) * 3 + 1.2 + .5 * np.sin(V[:, 2] * 4))) * smooth(.35, 1.0, V[:, 2]); col = mixc(np.tile(L3('#3a2f4a'), (len(V), 1)), L3('#6a5674'), smooth(.2, 1.9, V[:, 2])); col = mixc(col, np.array([4.0, .9, .1]), flow); make('v', grid(P, wrap_v=True), mat('vm', attr='col', rough=.75, glow=.4), np.hstack([col, np.ones((len(col), 1))]))
    lava = mat('lava', '#ff7a1c', rough=.4, emit=2.2); add(sphere((0, 0, 1.90), (.43, .41, .10)), lava)
    for x, z, r in ((-.25, 2.55, .13), (.22, 2.75, .16), (.02, 3.05, .09)): add(sphere((x, 0, z), r, 20, 24), lava)


SCENES = {'meadow-0': lambda: palm(), 'meadow-1': bush, 'meadow-2': lambda: rock(3), 'dunes-0': cactus, 'dunes-1': lambda: rock(8, (1.25, .9, 1.0), ('#f0a868', '#b8643c')), 'dunes-2': lambda: palm(-.6, '#7cb84a', '#5a9a3c'),
          'volcano-0': lambda: rock(11, (1.05, .85, 1.35), ('#6a5a7c', '#2c2238'), glow=True), 'volcano-1': crystals, 'volcano-2': volcano}
POWERS = {'chili': chili, 'shell': shell, 'cold': cold, 'egg': egg, 'skin': spare}


def logo():
    font = bpy.data.fonts.load(os.environ['LOGO_FONT']); rnd = np.random.default_rng(5); back = mat('back', '#3a1d52', rough=.5)

    def letter(ch, x, z, size, col, tilt=0):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = ch; cu.font = font; cu.size = size; cu.extrude = .20; cu.bevel_depth = .045; cu.bevel_resolution = 5; cu.resolution_u = 10; o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
        xs = [c[0] for c in o.bound_box]; o.data.materials.append(mat('l', col, rough=.25, coat=.7, emit=.20)); o.rotation_euler = (math.pi / 2, math.radians(tilt), 0); o.location = (x - min(xs), 0, z)
        b = o.copy(); b.data = o.data.copy(); b.data.materials.clear(); b.data.materials.append(back); b.data.offset = .13; b.data.extrude = .16; b.data.bevel_depth = .09; b.location.y += .36; bpy.context.scene.collection.objects.link(b); return max(xs) - min(xs)
    x = -2.05
    for ch, z, t in zip('nakes', (.40, .32, .40, .32, .38), (-3, 2, -2, 3, -2)): x += letter(ch, x, z, 2.25, '#fff7e6', t) + .15
    x = -2.18
    for ch, z, t, s, c in (('&', -1.60, -6, 1.35, '#ffce2e'), ('A', -1.72, 2, 2.08, '#9be04e'), ('c', -1.76, -2, 2.08, '#9be04e'), ('r', -1.72, 2, 2.08, '#9be04e'), ('e', -1.76, -2, 2.08, '#9be04e'), ('s', -1.72, 3, 2.08, '#9be04e')): x += letter(ch, x, z, s, c, t) + (.32 if ch == '&' else .15)
    # the S is a snake
    look = SKINS['ember']; s = [(-5.05, -.05, -1.02), (-4.86, -.05, -1.62), (-4.15, -.05, -1.98), (-3.32, -.05, -1.72), (-2.98, -.05, -1.02), (-3.36, -.06, -.36), (-4.12, -.08, .10), (-4.72, -.1, .70), (-4.66, -.1, 1.48), (-4.02, -.12, 1.92), (-3.36, -.14, 1.80)]
    r = ([0, .03, .30, .55, 1], [.03, .08, .36, .44, .42]); body(s, r, look, lambda t, at: np.tile([[0, -1.0, .1]], (len(t), 1)), n=1000, nv=64)
    p = spline(s, 400); p[:, 1] += .42; add(tube(p, np.interp(np.linspace(0, 1, 400), *r) + .17, 32), back)
    head(look, (-3.10, -.55, 1.72), turn=8, nod=4).scale = (1.02,) * 3; add(sphere((-3.10, .35, 1.86), (1.06, .2, 1.0)), back)


def main(job):
    kind, _, name = job.partition(':'); n = int(64 * Q) or 8
    if kind == 'snake': reset(n, (int(640 * Q), int(640 * Q))); lights(world=.42, key=2.7, fill=.8, rim=2.4); bounce_floor(0, '#9fc98a'); ortho_cam(4.9, (0, 0, 2.05), math.radians(14)); snake(name); f = f'snake-{name}'
    elif kind == 'power': reset(n, (int(288 * Q), int(288 * Q))); lights(world=.8, key=3.2, fill=1.2, rim=2.0); ortho_cam(3.0 if name != 'shell' else 2.9, (0, 0, 0), math.radians(8)); POWERS[name](); f = f'power-{name}'
    elif kind == 'scene': reset(n, (int(320 * Q), int(320 * Q))); lights(world=.75 if 'volcano' not in name else .6, key=3.3, rim=1.8); bounce_floor(0, '#ffe9bd' if 'volcano' not in name else '#8a5a6a'); ortho_cam({'0': 4.9, '1': 3.6, '2': 3.4}[name[-1]] if name not in ('dunes-2', 'volcano-2', 'volcano-0', 'dunes-0') else {'dunes-2': 4.9, 'volcano-2': 4.6, 'volcano-0': 3.8, 'dunes-0': 4.3}[name], (0, 0, 1.45 if name in ('meadow-0', 'dunes-2') else 1.15), math.radians(36)); SCENES[name](); f = name
    elif kind == 'icon': reset(n, (int(512 * Q), int(512 * Q))); lights(world=.42, key=2.7, fill=.8, rim=2.4); ortho_cam(3.25, (0, 0, 2.86), math.radians(10)); snake('ember'); f = 'icon'
    else: reset(n, (int(1100 * Q), int(600 * Q))); lights(world=.75, key=2.9, fill=1.2); ortho_cam(11.5, (.22, 0, .10), math.radians(4)); logo(); f = 'logo'
    render(f'{OUT}/{f}.png')


for j in sys.argv[2:]:
    if not j.startswith('q='): main(j)
