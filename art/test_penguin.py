import sys, time; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from lib import *; from characters import *
out, only = sys.argv[1], sys.argv[2:]
JOBS = dict(a=('blue','stand',15,'beanie'), b=('red','stand',-30,'viking'), c=('blue','slide',35,None), d=('red','slide',-90,'wizard'),
            e=('red','oof',10,'party'), f=('blue','cheer',0,'crown'), g=('blue','stand',160,None), h=('red','stand',25,'propeller'), i=('red', 'slide', 180, None))
for k in only or JOBS:
    team, pose, ang, h = JOBS[k]
    reset(48, (380, 380)); lights(); bounce_floor(); ortho_cam(3.7, (0, 0, 1.12), SPRITE_ELEV)
    r = penguin(team, pose); r.rotation_euler[2] = math.radians(ang)
    if h: q = hat(h, pose); q.rotation_euler[2] = math.radians(ang)
    render(f'{out}/{k}.png')
