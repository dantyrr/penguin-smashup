"""Render penguin + hat frames.  python render_sprites.py OUT job [job...]
job = team:pose  or  hat:kind:pose.   16 directions, 22.5 degrees apart, frame 0 faces the camera."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *; from characters import *

SIZE, WIDTH, CZ = 360, 3.7, 1.12          # pixels, world units across, height of the frame centre
DIRS = 16


def shoot(roots, out, name, dirs):
    for k in dirs:
        p = f'{out}/{name}_{k:02d}.png'
        if os.path.exists(p):
            continue
        for r in roots:
            r.rotation_euler[2] = math.radians(k * 360 / DIRS)
            for o in r.children_recursive:                 # bulging eyes and brows must not peek over the head from behind
                if o.name.split('.')[0] in ('brow', 'eye', 'pup', 'hl'):
                    o.hide_render = 6 <= k <= 10
        render(p)


def main(out, jobs):
    os.makedirs(out, exist_ok=True)
    for job in jobs:
        a = job.split(':')
        reset(40 if a[0] != 'hat' else 32, (SIZE, SIZE)); lights(); bounce_floor(); ortho_cam(WIDTH, (0, 0, CZ), SPRITE_ELEV)
        if a[0] == 'hat':
            kind, pose = a[1:]
            body = penguin('blue', 'stand' if pose == 'blink' else pose, fuzz=0.001)
            h = hat(kind, pose)
            for o in body.children_recursive:
                o.is_holdout = True
            shoot([body, h], out, f'hat_{kind}_{pose}', [0] if pose == 'cheer' else range(DIRS))
        else:
            team, pose = a
            r = penguin(team, 'stand' if pose == 'blink' else pose, 'closed' if pose == 'blink' else None)
            shoot([r], out, f'{team}_{pose}', {'cheer': [0], 'blink': [15, 0, 1]}.get(pose, range(DIRS)))
        print('DONE', job, flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
