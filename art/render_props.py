"""python render_props.py OUT job [job...]   jobs: walrus ball banana coin gift boot buoy fish rocket ice:N scene:N giant"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *; from characters import *; from props import *


def still(out, name, build, width, cz, res=360, samples=48, angs=(0,), elev=SPRITE_ELEV, floor=True, spin=None):
    reset(samples, (res, res)); lights()
    if floor: bounce_floor()
    ortho_cam(width, (0, 0, cz), elev)
    r = build()
    for i, a in enumerate(angs):
        if spin: spin(r, i)
        else: r.rotation_euler[2] = math.radians(a)
        render(f'{out}/{name}_{i:02d}.png' if len(angs) > 1 else f'{out}/{name}.png')


def main(out, jobs, q=1.0):
    os.makedirs(out, exist_ok=True)
    for job in jobs:
        n, _, arg = job.partition(':')
        S = lambda s: max(8, int(s * q))
        if n == 'walrus':
            for st in ((0, 1) if not arg else (int(arg),)):
                still(out, f'walrus{st}', lambda: walrus(st), 5.6, 1.45, 480, S(40), [k * 45 for k in range(8)] if q >= 1 else [30, 180])
        elif n == 'ball':
            import mathutils as mu
            for d in range(8):
                def spin(r, i, d=d):
                    a = math.radians(d * 45)
                    ax = mu.Vector((math.cos(a), math.sin(a), 0))           # rolls towards (sin a, -cos a)
                    r.rotation_mode = 'QUATERNION'
                    r.rotation_quaternion = mu.Quaternion(ax, math.radians(i * 45)) @ mu.Quaternion((0, 0, 1), a)
                    r.location = (0, 0, .8)
                still(out, f'ball{d}', bowling_ball, 2.0, .8, 176, S(32), range(8) if q >= 1 else [0], spin=spin)
                if q < 1: break
        elif n == 'coin':
            def spin(r, i): r.rotation_euler[2] = math.radians(i * 22.5); r.location = (0, 0, .75)
            still(out, 'coin', coin, 1.5, .75, 128, S(48), range(8) if q >= 1 else [0], elev=math.radians(12), spin=spin)
        elif n in ('banana', 'gift', 'boot', 'buoy', 'fish', 'rocket'):
            fn, w, cz, ang, el = dict(banana=(banana, 2.8, .35, 20, 38), gift=(gift, 2.3, .78, 24, 24), boot=(boot, 2.3, .55, -28, 24),
                                      buoy=(lifebuoy, 2.6, .98, -22, 14), fish=(fish_pile, 2.4, .55, 12, 26), rocket=(rocket, 2.8, .92, 0, 10))[n]
            still(out, n, fn, w, cz, 300, S(64), [ang], elev=math.radians(el), floor=n != 'buoy')
        elif n == 'giant':                                       # icon: enormous friend, tiny rival
            def build():
                r = empty('g'); a = penguin('blue', 'cheer'); a.parent = r
                b = penguin('red', 'oof'); b.parent = r; b.scale = (.42,) * 3; b.location = (1.15, -1.0, 0)
                return r
            still(out, 'giant', build, 3.5, 1.08, 300, S(64), [0], elev=math.radians(16))
        elif n == 'big':                                         # menu portraits, same framing as the sprites
            team, pose = arg.split(':')
            reset(S(56), (720, 720)); lights(); bounce_floor(); ortho_cam(3.7, (0, 0, 1.12), SPRITE_ELEV)
            if team in TEAMS:
                penguin(team, pose)
            else:
                b = penguin('blue', pose, fuzz=.001)
                hat(team, pose)
                for o in b.children_recursive: o.is_holdout = True
            render(f'{out}/big_{team}_{pose}.png')
        elif n == 'ice':
            s = int(arg)
            reset(S(26), (1200, 1200)); lights(world=.65, key=3.0)
            w = 14.6
            ortho_cam(w, (0, 0, -.4), ELEV)
            iceberg(s)
            render(f'{out}/ice{s}.png')
        elif n == 'floe':
            i = int(arg)
            reset(S(48), (420, 420)); lights(world=.65, key=3.0)
            ortho_cam((3.2, 3.2, 3.6, 5.2)[i], (0, 0, (.2, .2, .5, .8)[i]), ELEV if i < 2 else math.radians(36))
            if i == 0: floe(3, 1.15, .35)
            if i == 1: floe(8, 1.0, .45, .35)
            if i == 2:
                floe(5, 1.35, .40, .55)
                p = pine(1.7, 1); p.location = (-.35, .1, .62)
                p = pine(1.1, 2); p.location = (.62, -.05, .48)
            if i == 3:
                floe(12, 2.1, .45)
                g = igloo(); g.location = (-.25, .35, .40); g.rotation_euler[2] = math.radians(22)
                p = pine(1.9, 4); p.location = (1.25, .75, .42)
                l = lantern(); l.location = (1.05, -.65, .42); l.scale = (.85,) * 3
            render(f'{out}/floe{i}.png')
        print('DONE', job, flush=True)


if __name__ == '__main__':
    a = sys.argv[1:]
    q = 1.0
    if a[0] == '-q': q = float(a[1]); a = a[2:]
    main(a[0], a[1:], q)
