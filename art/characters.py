"""Penguin, hats, walrus. All built facing -Y (towards the camera)."""
import math
import numpy as np
from lib import *

TEAMS = {
    'blue': dict(body='#3f78cf', dark='#2c5cab', scarf='#ffc23d', scarf2='#fff3d6'),
    'red':  dict(body='#e8604f', dark='#c2443c', scarf='#3fc1b0', scarf2='#eafff6'),
}
NECK = 1.07


def lin(h):
    return np.array(srgb(h)[:3])


# ---------------------------------------------------------------- penguin
PROFILE = [(0, .06), (.42, .05), (.72, .20), (.885, .52), (.86, .86), (.785, 1.12), (.80, 1.36),
           (.79, 1.62), (.66, 1.90), (.38, 2.09), (0, 2.16)]


def body_radius(z):
    p = spline(PROFILE, 200)
    return np.interp(z, p[:, 1], p[:, 0])


def penguin_colour(p, team):
    """White heart face + round tummy + blush, painted by position."""
    T = TEAMS[team]
    phi = np.arctan2(p[:, 0], -p[:, 1])
    s, z = phi * .80, p[:, 2]
    e = lambda cx, cz, rx, rz: np.sqrt(((s - cx) / rx) ** 2 + ((z - cz) / rz) ** 2)
    face = np.minimum(np.minimum(e(-.27, 1.56, .37, .37), e(.27, 1.56, .37, .37)), e(0, 1.34, .50, .27))
    tummy = e(0, .55, .60, .66)
    w = np.maximum(1 - smooth(.93, 1.05, face), 1 - smooth(.95, 1.05, tummy))[:, None]
    base = lin(T['body']) * (1 - smooth(.9, 0., z)[:, None] * .35) + lin(T['dark']) * (smooth(.9, 0., z)[:, None] * .35)
    c = base * (1 - w) + lin('#fff8ec') * w
    blush = np.exp(-(((np.abs(s) - .53) / .125) ** 2 + ((z - 1.375) / .095) ** 2))[:, None] * .85
    c = c * (1 - blush) + lin('#ff9c94') * blush
    return np.hstack([c, np.ones((len(p), 1))])


def bend_pose(pose):
    """Returns a function that moves neutral-pose points into the pose."""
    if pose == 'slide':
        def f(p):
            p = np.asarray(p, float)
            z = p[:, 2]
            k = smooth(.70, 1.45, z)                      # head lifts to look ahead
            ang = np.radians(-72) * k
            y, dz = p[:, 1], z - 1.05
            c, s = np.cos(ang), np.sin(ang)
            q = np.stack([p[:, 0], y * c - dz * s, y * s + dz * c + 1.05], 1)
            q = q @ rot('x', 84).T
            q[:, 1] += 1.02
            q[:, 2] += .80
            return q
        return f
    if pose == 'oof':
        def f(p):
            q = np.asarray(p, float) - [0, 0, .1]
            q = q @ rot('x', -20).T @ rot('y', 8).T
            return q + [0, 0, .20]
        return f
    if pose == 'cheer':
        return lambda p: np.asarray(p, float) + [0, 0, .16]
    return lambda p: np.asarray(p, float)


def penguin(team='blue', pose='stand', eyes=None, fuzz=1.0):
    T = TEAMS[team]
    root = empty('penguin')
    D = bend_pose(pose)
    eyes = eyes or {'stand': 'open', 'slide': 'open', 'oof': 'wide', 'cheer': 'happy'}[pose]

    skin = mat('skin', attr='col', rough=.9, sheen=.3)
    furm = mat('fur', attr='col', rough=.75, sheen=.25, glow=.16)
    orange = mat('orange', '#ff9d2e', rough=.38, sss=.35, coat=.25, sss_r=(1, .4, .1))
    black = mat('eye', '#120d14', rough=.12, coat=1.0)
    white = mat('white', '#ffffff', rough=.3, emit=.9)
    eyew = mat('eyew', '#ffffff', rough=.25, coat=.6)
    mouth = mat('mouth', '#a8322f', rough=.5)

    # body ------------------------------------------------------------
    v, f = lathe(PROFILE, 110, 144)
    col = penguin_colour(v, team)
    v = v.copy()
    front = np.clip(-v[:, 1], 0, None)
    v[:, 1] -= front * .10 * np.exp(-((v[:, 2] - .55) / .4) ** 2)         # tummy
    v[:, 0] *= 1 + .05 * np.exp(-((v[:, 2] - 1.42) / .22) ** 2)            # chubby cheeks
    b = make('body', (D(v), f), skin, col, root)
    comb = lambda P: np.broadcast_to((0, .15, -1) if pose != 'slide' else (0, 1, .1), P.shape)
    face_z = D(np.array([[0, -.8, 1.5]]))[0]
    short = lambda P: .42 + .58 * smooth(.30, .75, np.linalg.norm(P - face_z, axis=1))
    fur(b, int(80000 * fuzz), .052, .0056, furm, comb, .55, .24, root, len_fn=short)

    # flippers ----------------------------------------------------------
    ab = {'stand': 20, 'slide': 48, 'oof': 118, 'cheer': 148}[pose]
    for sgn in (-1, 1):
        fv, ff = sphere((0, 0, 0), (1, 1, 1), 40, 48)
        t = (1 - fv[:, 2]) / 2                                      # 0 shoulder, 1 tip
        wide = .27 * (1 - .35 * t)
        q = np.stack([fv[:, 0] * .105 - .10 * np.sin(t * 2.6), fv[:, 1] * wide, -t * .80 + .06], 1)
        q[:, 0] *= -1
        q = q * [sgn, 1, 1]
        q = q @ rot('x', {'stand': 6, 'slide': 0, 'oof': 14, 'cheer': 8}[pose]).T @ rot('y', -sgn * ab).T
        q = q + [sgn * .73, .02, 1.02 if pose != 'cheer' else .98]
        c = np.hstack([np.tile(lin(T['dark']) * .5 + lin(T['body']) * .5, (len(q), 1)), np.ones((len(q), 1))])
        o = make('flip', (D(q), ff), skin, c, root)
        fur(o, int(12000 * fuzz), .042, .0056, furm, (0, 0, -1), .45, .28, root)

    # tail ----------------------------------------------------------------
    tv, tf = sphere((0, .86, .30), (.15, .17, .10))
    o = make('tail', (D(tv), tf), skin, np.hstack([np.tile(lin(T['body']) * .9, (len(tv), 1)), np.ones((len(tv), 1))]), root)
    fur(o, int(4000 * fuzz), .045, .006, furm, (0, 1, 0), .5, .3, root)

    # feet ------------------------------------------------------------------
    for sgn in (-1, 1):
        parts = [((0, .02, .10), (.17, .20, .095)), ((-.13, -.18, .085), (.088, .15, .078)),
                 ((0, -.235, .085), (.092, .16, .080)), ((.13, -.18, .085), (.088, .15, .078))]
        for c, r in parts:
            q, ff = sphere(c, r, 24, 32)
            if pose == 'slide':
                q = q @ rot('x', 82).T @ rot('z', sgn * -8).T + [sgn * .36, .10, .06]
            elif pose in ('oof', 'cheer'):
                q = q @ rot('x', -24).T @ rot('z', sgn * 22).T + [sgn * .42, -.42, .02 if pose == 'oof' else .0]
            else:
                q = q @ rot('z', sgn * 16).T + [sgn * .37, -.42, 0]
            make('foot', (D(q), ff), orange, parent=root)

    # face --------------------------------------------------------------------
    ez, ex = 1.575, .285
    for sgn in (-1, 1):
        phi = math.asin(ex / .80) * sgn
        n = np.array([math.sin(phi), -math.cos(phi), .0])
        c = np.array([n[0] * .80, n[1] * .80, ez])
        R = rot('z', math.degrees(phi))
        put = lambda q, off=0.0: q @ R.T + c + n * off
        if eyes == 'open':
            q, ff = sphere((0, 0, 0), (.108, .062, .138)); make('eye', (D(put(q, .035)), ff), black, parent=root)
            q, ff = sphere((-.034, -.062, .052), (.036, .016, .042), 16, 20); make('hl', (D(put(q, .035)), ff), white, parent=root)
            q, ff = sphere((.036, -.060, -.050), (.018, .010, .020), 12, 16); make('hl', (D(put(q, .035)), ff), white, parent=root)
        elif eyes == 'wide':
            q, ff = sphere((0, 0, 0), (.150, .070, .172)); make('eye', (D(put(q, .035)), ff), eyew, parent=root)
            q, ff = sphere((-.01 * sgn, -.058, .0), (.056, .026, .064)); make('pup', (D(put(q, .035)), ff), black, parent=root)
            q, ff = sphere((-.022, -.088, .024), (.018, .008, .020), 12, 16); make('hl', (D(put(q, .035)), ff), white, parent=root)
        else:                                      # happy arcs / blink
            up = 1 if eyes == 'happy' else -.55
            a = np.linspace(-1, 1, 24)
            path = np.stack([a * .125, -.025 - .03 * (1 - a ** 2), up * (.085 * (1 - a ** 2) - .04)], 1)
            q, ff = tube(path, .026 * (1 - .45 * np.abs(a) ** 3), 14)
            make('lid', (D(put(q, .055)), ff), black, parent=root)
        if eyes == 'wide':
            a = np.linspace(-1, 1, 14)
            tilt = -sgn * .42
            path = np.stack([a * .10, np.full_like(a, -.03), .235 + a * .10 * tilt + .012 * (1 - a ** 2)], 1)
            q, ff = tube(path, .024 * (1 - .5 * np.abs(a) ** 3), 12)
            make('brow', (D(put(q, -.06)), ff), mat('brow', TEAMS[team]['dark'], rough=.8), parent=root)

    # beak ------------------------------------------------------------------------
    open_ = {'stand': 0, 'slide': .35, 'oof': 1, 'cheer': .8}[pose]
    def beak(sz, up):
        q, ff = sphere((0, 0, 0), (1, 1, 1), 32, 40)
        y = np.clip(-q[:, 1], 0, 1)
        x = q[:, 0] * .150 * (1 - .50 * y ** 1.6)
        zz = q[:, 2] * sz * (1 - .55 * y ** 1.4)
        return np.stack([x, q[:, 1] * .215, zz + up * y ** 2], 1), ff
    q, ff = beak(.080, -.030)
    make('beak', (D(q @ rot('x', open_ * 13).T + [0, -.80, 1.435 + open_ * .025]), ff), orange, parent=root)
    if open_:
        q, ff = beak(.052, .0)
        make('beak2', (D(q * [.86, .82, 1] @ rot('x', -open_ * 24).T * [1, 1, 1] + [0, -.79, 1.395 - open_ * .025]), ff), orange, parent=root)
        q, ff = sphere((0, -.83, 1.408), (.095, .085, .05 + .03 * open_))
        make('mouth', (D(q), ff), mouth, parent=root)

    # tuft of hair -------------------------------------------------------------------
    for a, ln in ((-28, .20), (4, .27), (32, .19)):
        t = np.linspace(0, 1, 12)
        path = np.stack([np.sin(math.radians(a)) * ln * t * 1.1, .10 * t ** 2 + .02, 2.12 + ln * t * math.cos(math.radians(a))], 1)
        q, ff = tube(path, .040 * (1 - t ** 1.6) + .006, 12)
        make('tuft', (D(q), ff), mat('tuft', T['body'], rough=.8, sheen=.3), parent=root)

    scarf(root, D, pose, T)
    return root


def scarf(root, D, pose, T):
    sm = mat('scarf', attr='col', rough=.95, sheen=.5)
    nu, nv = 720, 72
    u = np.linspace(0, 1, nu, endpoint=False)[:, None]
    v = np.linspace(0, 1, nv, endpoint=False)[None]
    a, b = u * 2 * math.pi, v * 2 * math.pi
    h = knit(u * 52, v * 7, .034)
    R0 = body_radius(np.array([NECK]))[0]
    wob = .018 * np.sin(a * 3 + 1)
    rr = R0 + .035 + (.118 + h) * np.cos(b)
    P = np.stack([rr * np.sin(a), -rr * np.cos(a), NECK - .01 + wob + (.150 + h) * np.sin(b)], -1)
    stripe = ((u * 11) % 1 < .22)
    C = np.where((stripe * np.ones_like(v))[..., None] > 0, lin(T['scarf2']), lin(T['scarf']))
    C = C * (.72 + .28 * np.clip(h / .034, 0, 1))[..., None]
    vs, fs = grid(P, True, True)
    make('scarf', (D(vs), fs), sm, np.hstack([C.reshape(-1, 3), np.ones((nu * nv, 1))]), root)

    # hanging tail with fringe
    L, W = .62, .30
    phi0, lift, curl = {'stand': (38, .06, .05), 'slide': (168, .16, .10), 'oof': (52, .30, .22), 'cheer': (40, .10, .08)}[pose]
    nu, nv = 200, 90
    t = np.linspace(0, 1, nu)[:, None]
    w = np.linspace(0, 1, nv, endpoint=False)[None]
    ang = w * 2 * math.pi
    ex, ey = np.cos(ang), np.sin(ang)
    sq = lambda x, p: np.sign(x) * np.abs(x) ** p
    hx = sq(ex, .55) * W / 2 * (1 - .12 * np.sin(t * math.pi))
    h = knit(t * 14, (hx / W + .5) * 4, .028)
    zc = NECK - .06 - t * L
    rc = body_radius(np.clip(zc, .05, 2)) + .07 + lift * t ** 1.5 + .10 * np.exp(-(t / .12) ** 2) + curl * np.sin(t * 5) * .3
    off = sq(ey, .8) * (.042 + h * (ey > 0) * 1.0 + h * (ey <= 0))
    ph = math.radians(phi0) + hx / .86 + .10 * t
    P = np.stack([(rc + off) * np.sin(ph), -(rc + off) * np.cos(ph), zc * np.ones_like(hx)], -1)
    st = ((t > .58) & (t < .68)) | ((t > .78) & (t < .88))
    C = np.where((st * np.ones_like(w))[..., None] > 0, lin(T['scarf2']), lin(T['scarf']))
    C = C * (.72 + .28 * np.clip(h / .028, 0, 1))[..., None]
    vs, fs = grid(P, False, True)
    make('stail', (D(vs), fs), sm, np.hstack([C.reshape(-1, 3), np.ones((nu * nv, 1))]), root)
    fr = mat('fringe', T['scarf'], rough=.95, sheen=.5)
    rcE, zE = float(rc[-1, 0]), float(zc[-1, 0])
    for k in np.linspace(-.42, .42, 7):
        ph = math.radians(phi0) + k * W / .86 + .10
        s = np.linspace(0, 1, 8)
        r = rcE + .02 * s
        path = np.stack([r * np.sin(ph + .02 * k * s), -r * np.cos(ph), zE + .02 - s * .13], 1)
        q, ff = tube(path, .024 + .006 * np.sin(s * 3), 10)
        make('fr', (D(q), ff), fr, parent=root)


# ---------------------------------------------------------------- hats
HATS = ['beanie', 'party', 'propeller', 'viking', 'wizard', 'crown']


def hat(kind, pose='stand'):
    """A hat that sits on the penguin's head and follows its pose."""
    root = empty('hat')
    D = bend_pose(pose)
    n0 = len(bpy.data.objects)
    top = 1.78                                    # brim height
    R = body_radius(np.array([top]))[0] + .045

    def add(vf, m, col=None):
        v, f = vf
        v = np.asarray(v, float)
        v = (v - [0, 0, top]) @ rot('x', -10).T + [0, .06, top]      # tipped back off the face
        return make('hat', (D(v), f), m, col, root)

    ones = lambda n: np.ones((n, 1))
    if kind == 'beanie':
        m = mat('wool', attr='col', rough=.95, sheen=.5)
        nu, nv = 640, 120
        a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
        t = np.linspace(0, 1, nv)[None]
        h = knit(t * 15, a / (2 * math.pi) * 40, .034)
        r = R * np.cos(t * math.pi / 2) ** .72 + h * (1 - t ** 4)
        z = top - .02 + .52 * np.sin(t * math.pi / 2)
        P = np.stack([r * np.sin(a), -r * np.cos(a), z * np.ones_like(a)], -1)
        band = (t * 7) % 2 < 1
        C = np.where((band * np.ones_like(a))[..., None] > 0, lin('#8f5bd1'), lin('#ffd1e6')) * (.7 + .3 * np.clip(h / .034, 0, 1))[..., None]
        v, f = grid(P, True, False)
        add((v, f), m, np.hstack([C.reshape(-1, 3), ones(nu * nv)]))
        b = np.linspace(0, 2 * math.pi, 40, endpoint=False)[None]
        hh = .022 * np.abs(np.sin(a * 34)) ** .7
        rr = R + .02 + (.055 + hh) * np.cos(b)
        P = np.stack([rr * np.sin(a), -rr * np.cos(a), top + .02 + (.115 + hh) * np.sin(b)], -1)
        v, f = grid(P, True, True)
        add((v, f), mat('cuff', '#7a47bd', rough=.95, sheen=.5))
        v, f = sphere((0, 0, top + .64), .17)
        o = add((v, f), mat('pom', attr='col', rough=.9), np.hstack([np.tile(lin('#fff4fa'), (len(v), 1)), ones(len(v))]))
        fur(o, 9000, .13, .008, mat('pomf', attr='col', rough=.8, sheen=.4, glow=.22), (0, 0, 0), 0, .35, root)
    elif kind == 'party':
        m = mat('card', attr='col', rough=.35, coat=.4)
        nu, nv = 200, 120
        a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
        t = np.linspace(0, 1, nv)[None]
        r = .50 * (1 - t) + .02
        P = np.stack([r * np.sin(a), -r * np.cos(a), (top + .16 + .76 * t) * np.ones_like(a)], -1)
        k = np.floor((a / (2 * math.pi) * 3 + t * 2.2) * 2 % 4)
        pal = np.array([lin('#ff5d8f'), lin('#fff3d6'), lin('#36c2d9'), lin('#ffd23f')])
        add(grid(P, True, False), m, np.hstack([pal[k.astype(int)].reshape(-1, 3), ones(nu * nv)]))
        v, f = sphere((0, 0, top + .94), .10)
        o = add((v, f), mat('pom', attr='col'), np.hstack([np.tile(lin('#ffd23f'), (len(v), 1)), ones(len(v))]))
        fur(o, 6000, .13, .008, mat('pomf', attr='col', rough=.7, glow=.15), (0, 0, 0), 0, .4, root)
        for i in range(22):
            q = i / 22 * 2 * math.pi
            v, f = sphere((.51 * math.sin(q), -.51 * math.cos(q), top + .18), .062, 14, 18)
            add((v, f), mat('trim', '#fff3d6', rough=.8, sheen=.6))
    elif kind == 'propeller':
        pal = [lin(c) for c in ('#ff4f4f', '#ffd23f', '#38b6ff', '#4fd17a')]
        nu, nv = 240, 60
        a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
        t = np.linspace(0, 1, nv)[None]
        seam = np.abs(np.sin(a * 4)) ** .25
        r = (R + .01) * np.cos(t * math.pi / 2) ** .8 * (.965 + .035 * seam)
        P = np.stack([r * np.sin(a), -r * np.cos(a), (top + .44 * np.sin(t * math.pi / 2)) * np.ones_like(a)], -1)
        k = np.floor(a / (2 * math.pi) * 8).astype(int) % 4
        C = np.array(pal)[k[:, 0]][:, None].repeat(nv, 1)
        add(grid(P, True, False), mat('felt', attr='col', rough=.8, sheen=.5), np.hstack([C.reshape(-1, 3), ones(nu * nv)]))
        v, f = sphere((0, 0, 0), (1, 1, 1), 30, 48)
        v = v * [.44, .34, .045]; v[:, 1] -= .84; v[:, 2] += top + .09 - .16 * np.clip(-v[:, 1] - .7, 0, 1)
        add((v, f), mat('peak', '#ff4f4f', rough=.6, sheen=.4))
        add(tube([(0, 0, top + .40), (0, 0, top + .68)], .028, 14, n=6), mat('stick', '#fff3d6', rough=.4))
        for s, c in ((-1, '#ff4f4f'), (1, '#38b6ff')):
            v, f = sphere((0, 0, 0), (.24, .10, .022), 24, 36)
            v = v @ rot('x', 22 * s).T + [s * .25, 0, 0]
            v = v @ rot('z', 24).T + [0, 0, top + .68]
            add((v, f), mat('blade', c, rough=.25, coat=.6))
        add(sphere((0, 0, top + .70), .062), mat('knob', '#ffd23f', rough=.25, coat=.6))
    elif kind == 'viking':
        iron = mat('iron', '#b9c4d4', rough=.32, metal=.85, bump=.25, bump_scale=9)
        gold = mat('gold', '#ffbf3a', rough=.28, metal=.8)
        bone = mat('bone', '#fff0d2', rough=.45, sss=.3, coat=.2)
        nu, nv = 120, 50
        a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
        t = np.linspace(0, 1, nv)[None]
        r = (R + .03) * np.cos(t * math.pi / 2) ** .75
        P = np.stack([r * np.sin(a), -r * np.cos(a), (top + .47 * np.sin(t * math.pi / 2)) * np.ones_like(a)], -1)
        add(grid(P, True, False), iron)
        q = np.linspace(0, 2 * math.pi, 90, endpoint=False)
        add(tube(np.stack([(R + .035) * np.sin(q), -(R + .035) * np.cos(q), np.full_like(q, top + .02)], 1), .075, 18, True), gold)
        q = np.linspace(-.92, .92, 40) * math.pi / 2
        add(tube(np.stack([np.zeros_like(q), (R + .04) * np.sin(q), top + .02 + .48 * np.cos(q) ** .8], 1), .045, 14), gold)
        for i in range(10):
            q = (i + .5) / 10 * 2 * math.pi
            add(sphere(((R + .10) * math.sin(q), -(R + .10) * math.cos(q), top + .02), .035, 12, 14), iron)
        for s in (-1, 1):
            t = np.linspace(0, 1, 40)
            path = np.stack([s * (.60 + .42 * np.sin(t * 1.9)), np.zeros_like(t) - .02, top + .20 + .62 * t ** 1.5], 1)
            add(tube(path, .125 * (1 - t) ** .75 + .012, 20), bone)
            add(sphere((s * .64, -.02, top + .20), (.10, .15, .15)), gold)
    elif kind == 'wizard':
        cl = mat('cloth', attr='col', rough=.85, sheen=.6)
        nu, nv = 160, 160
        a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
        t = np.linspace(0, 1, nv)[None]
        r = .60 * (1 - t) ** .9 + .03 + .018 * np.sin(t * 26) * (1 - t)
        cx = .34 * t ** 2.4
        z = top + .05 + 1.12 * t - .30 * t ** 5
        P = np.stack([r * np.sin(a) + cx, -r * np.cos(a) + .10 * t ** 2, z * np.ones_like(a)], -1)
        C = np.tile(lin('#5a43c6'), (nu, nv, 1)) * (.85 + .25 * t[..., None])
        add(grid(P, True, False), cl, np.hstack([C.reshape(-1, 3), ones(nu * nv)]))
        t2 = np.linspace(0, 1, 40)[None]
        r = .55 + .46 * t2
        P = np.stack([r * np.sin(a), -r * np.cos(a), top + .07 - .02 * t2 + .06 * np.sin(a * 3 + .6) * t2 + .05 * np.sin(t2 * math.pi)], -1)
        P2 = P - [0, 0, .035]
        v, f = grid(np.concatenate([P, P2[:, ::-1]], 1), True, True)
        add((v, f), cl, np.hstack([np.tile(lin('#4a35ae'), (len(v), 1)), ones(len(v))]))
        q = np.linspace(0, 2 * math.pi, 90, endpoint=False)
        add(tube(np.stack([.585 * np.sin(q), -.585 * np.cos(q), np.full_like(q, top + .14)], 1), .06, 14, True), mat('band', '#ffc83d', rough=.5, sheen=.4))
        star = mat('star', '#ffe07a', rough=.3, emit=.25, coat=.4)
        for ang, h, sz in ((0, .46, .15), (62, .32, .10), (-58, .36, .11), (128, .46, .13), (-126, .36, .11), (180, .62, .10), (30, .74, .075), (-30, .70, .07)):
            tt = h / 1.12
            rr = .60 * (1 - tt) ** .9 + .03
            k = np.arange(10) * math.pi / 5
            rad = np.where(np.arange(10) % 2 == 0, sz, sz * .48)
            ring = np.stack([rad * np.sin(k), np.zeros(10), rad * np.cos(k)], 1)
            v = np.vstack([ring, [[0, -.035, 0]], [[0, .02, 0]]])
            f = [(10, (i + 1) % 10, i, i) for i in range(10)] + [(11, i, (i + 1) % 10, i) for i in range(10)]
            v = v @ rot('x', -24).T @ rot('z', ang).T
            q = math.radians(ang)
            v = v + [(rr + .012) * math.sin(q) + .34 * tt ** 2.4, -(rr + .012) * math.cos(q) + .1 * tt ** 2, top + .05 + h]
            o = add((v, np.array(f)), star)
            o.data.shade_flat()
    elif kind == 'crown':
        gold = mat('gold', '#ffc02e', rough=.22, metal=.75, coat=.4)
        velvet = mat('velvet', '#c22f5a', rough=.8, sheen=1.0)
        Rc = .62
        nu, nv = 280, 30
        a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[:, None]
        t = np.linspace(0, 1, nv)[None]
        tri = np.abs(((a / (2 * math.pi) * 7) % 1) * 2 - 1)
        H = .16 + .28 * tri ** 1.3
        r = Rc * (1 + .16 * t)
        P = np.stack([r * np.sin(a), -r * np.cos(a), top + .05 + H * t], -1)
        Pi = np.stack([(r - .05) * np.sin(a), -(r - .05) * np.cos(a), top + .05 + H * t], -1)
        add(grid(np.concatenate([P, Pi[:, ::-1]], 1), True, True), gold)
        q = np.linspace(0, 2 * math.pi, 90, endpoint=False)
        add(tube(np.stack([(Rc + .01) * np.sin(q), -(Rc + .01) * np.cos(q), np.full_like(q, top + .06)], 1), .062, 16, True), gold)
        add(sphere((0, 0, top + .12), (.60, .60, .36)), velvet)
        cols = ('#ff4f7a', '#35c6f4', '#59d98b')
        for i in range(7):
            q = i / 7 * 2 * math.pi
            add(sphere((Rc * 1.16 * math.sin(q), -Rc * 1.16 * math.cos(q), top + .54), .062, 18, 20), gold)
            q += math.pi / 7
            add(sphere(((Rc + .075) * math.sin(q), -(Rc + .075) * math.cos(q), top + .07), (.055, .055, .055), 16, 18), mat('gem', cols[i % 3], rough=.08, coat=1, emit=.12))
    return root
