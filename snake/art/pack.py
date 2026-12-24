"""Turn the renders into the game's pictures.   python pack.py RENDERS ../assets"""
import sys, glob, os
from PIL import Image, ImageDraw

src, dst = sys.argv[1:3]


def trim(im, pad=4):
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 * (v > 8)).getbbox()
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


for f in sorted(glob.glob(f'{src}/*.png')):
    name = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGBA')
    if name == 'icon':
        big = Image.new('RGB', im.size, '#7fcf3f'); d = ImageDraw.Draw(big); c = im.width / 2
        for i in range(60): r = im.width * .75 * (1 - i / 60); k = i / 60; d.ellipse((c - r, c * .8 - r, c + r, c * .8 + r), fill=tuple(int(a + (b - a) * k) for a, b in zip((95, 185, 50), (190, 240, 110))))
        big.paste(im, (0, 0), im)
        for n in (192, 512): big.resize((n, n), Image.LANCZOS).save(f'{dst}/icon-{n}.png', optimize=True)
        continue
    if name == 'logo' or '-' in name and name.split('-')[0] in ('meadow', 'dunes', 'volcano'): im = trim(im)
    im.save(f'{dst}/{name}.webp', quality=88, alpha_quality=92, method=6)
