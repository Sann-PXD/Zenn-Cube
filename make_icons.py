"""Membuat ikon aplikasi Android dari logo.png. Dijalankan otomatis oleh workflow GitHub."""
import os
import sys

from PIL import Image

src, res = sys.argv[1], sys.argv[2]

logo = Image.open(src).convert('RGBA')
w, h = logo.size
s = min(w, h)
left, top = (w - s) // 2, (h - s) // 2
logo = logo.crop((left, top, left + s, top + s))


def edge_color():
    """Warna latar ikon = warna pinggir logo (supaya menyatu)."""
    m = max(2, s // 60)
    pts = []
    for t in (0.35, 0.5, 0.65):
        k = int(t * s)
        for x, y in ((k, m), (k, s - 1 - m), (m, k), (s - 1 - m, k)):
            r, g, b, a = logo.getpixel((x, y))
            if a > 200:
                pts.append((r, g, b))
    if not pts:
        return (18, 21, 27)
    return tuple(sum(p[i] for p in pts) // len(pts) for i in range(3))


def save(img, folder, name):
    d = os.path.join(res, folder)
    os.makedirs(d, exist_ok=True)
    img.save(os.path.join(d, name))


bg = edge_color()
sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for dpi, px in sizes.items():
    # ikon biasa (Android lama)
    save(logo.resize((px, px), Image.LANCZOS), 'mipmap-' + dpi, 'ic_launcher.png')
    # ikon adaptif (Android 8+): kanvas 108dp, logo di area aman 72dp
    full = px * 108 // 48
    inner = int(full * 72 / 108)
    fg = Image.new('RGBA', (full, full), (0, 0, 0, 0))
    fg.paste(logo.resize((inner, inner), Image.LANCZOS), ((full - inner) // 2, (full - inner) // 2))
    save(fg, 'mipmap-' + dpi, 'ic_launcher_foreground.png')

os.makedirs(os.path.join(res, 'values'), exist_ok=True)
with open(os.path.join(res, 'values', 'ic_launcher_background.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
            '    <color name="ic_launcher_background">#%02X%02X%02X</color>\n</resources>\n' % bg)
print('ikon dibuat, warna latar #%02X%02X%02X' % bg)
