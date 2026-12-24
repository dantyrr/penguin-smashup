"""Trim, pack and compress rendered frames.  python pack.py FRAMES_DIR PROPS_DIR ASSETS_DIR"""
import json, sys, glob, os
from PIL import Image

frames_dir, props_dir, out = sys.argv[1:4]
os.makedirs(out + '/ui', exist_ok=True)
groups = {}


def add(group, path, name=None):
    im = Image.open(path).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 6 else 0)
    box = a.getbbox() or (0, 0, 1, 1)
    groups.setdefault(group, []).append((name or os.path.basename(path)[:-4], im.crop(box), box, im.width))


for p in sorted(glob.glob(frames_dir + '/*.png')):
    n = os.path.basename(p)[:-4]
    if n.endswith('cheer_00'):
        continue                                    # the big portrait is used instead
    add('_'.join(n.split('_')[:2]) if n.startswith('hat_') else n.split('_')[0], p)
for p in sorted(glob.glob(props_dir + '/*.png')):
    n = os.path.basename(p)[:-4]
    if n.startswith('big_'):
        add('portraits', p)
    elif n.startswith('walrus'):
        add('walrus', p)
    elif n.startswith(('ball', 'coin_', 'floe')) or n in ('banana', 'buoy'):
        add('things', p)
    if n in ('giant', 'banana', 'gift', 'boot', 'buoy', 'fish', 'rocket') or n in ('coin_00', 'ball0_00', 'walrus0_01'):
        im = Image.open(p).convert('RGBA')
        b = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
        s = max(b[2] - b[0], b[3] - b[1]) + 6
        sq = Image.new('RGBA', (s, s))
        sq.paste(im.crop(b), ((s - b[2] + b[0]) // 2, (s - b[3] + b[1]) // 2))
        sq.resize((224, 224), Image.LANCZOS).save(f"{out}/ui/{n.split('_')[0].rstrip('0')}.webp", quality=90, method=6)
    if n.startswith('ice'):
        Image.open(p).convert('RGBA').save(f'{out}/{n}.webp', quality=90, alpha_quality=95, method=6)

sheet = {'atlases': [], 'frames': {}}
for g, items in groups.items():
    items.sort(key=lambda t: -t[1].height)
    pages, W = [], 2048
    for it in items:                               # shelves, tallest first
        w, h = it[1].width + 4, it[1].height + 4
        for pg in pages:
            for sh in pg['shelves']:
                if sh['x'] + w <= W and h <= sh['h']:
                    pos = (sh['x'], sh['y']); sh['x'] += w; break
            else:
                if pg['y'] + h > W:
                    continue
                pg['shelves'].append({'x': w, 'y': pg['y'], 'h': h}); pos = (0, pg['y']); pg['y'] += h
            pg['items'].append((it, pos)); break
        else:
            pages.append({'shelves': [{'x': w, 'y': 0, 'h': h}], 'y': h, 'items': [(it, (0, 0))]})
    for i, pg in enumerate(pages):
        name = g if i == 0 else f'{g}{i + 1}'
        im = Image.new('RGBA', (max(p[0] + it[1].width for it, p in pg['items']) + 2, pg['y']))
        for (fn, crop, box, src), (x, y) in pg['items']:
            im.paste(crop, (x + 1, y + 1))
            sheet['frames'][fn] = [len(sheet['atlases']), x + 1, y + 1, crop.width, crop.height, box[0], box[1], src]
        sheet['atlases'].append(name)
        im.save(f'{out}/{name}.webp', quality=88, alpha_quality=92, method=6)
        print(name, im.size, os.path.getsize(f'{out}/{name}.webp') // 1024, 'KB')
json.dump(sheet, open(out + '/sprites.json', 'w'), separators=(',', ':'))

# app icon: a portrait on the sea, with room for round and square masks
big = props_dir + '/big_blue_cheer.png'
if os.path.exists(big):
    n = 1024
    bg = Image.new('RGBA', (n, n))
    top, bot = (255, 205, 150), (58, 160, 190)
    for y in range(n):
        k = min(1, y / n * 1.15)
        bg.paste(tuple(int(a + (b - a) * k) for a, b in zip(top, bot)) + (255,), (0, y, n, y + 1))
    im = Image.open(big).convert('RGBA')
    s = int(n * 1.22)
    im = im.resize((s, s), Image.LANCZOS)
    bg.alpha_composite(im.crop((s // 2 - n // 2, s // 2 - n // 2 - 10, s // 2 + n // 2, s // 2 + n // 2 - 10)))
    for z in (192, 512):
        bg.convert('RGB').resize((z, z), Image.LANCZOS).save(f'{out}/icon-{z}.png', optimize=True)
