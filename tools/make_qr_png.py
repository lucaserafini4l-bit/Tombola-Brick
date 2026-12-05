"""Crea qr/qr-tombola-trece.png (solo QR) e qr/locandina-tombola-trece.png (da inoltrare nel gruppo)."""
import json, os
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '..', 'qr')
m = json.load(open(os.path.join(out, 'matrix.json')))
n, rows, url = m['n'], m['rows'], m['url']

def qr_image(px, margin=4):
    cell = px // (n + margin * 2); size = cell * (n + margin * 2)
    im = Image.new('RGB', (size, size), 'white'); d = ImageDraw.Draw(im)
    for r in range(n):
        for c in range(n):
            if rows[r][c] == '1':
                x, y = (c + margin) * cell, (r + margin) * cell
                d.rectangle([x, y, x + cell - 1, y + cell - 1], fill='black')
    return im

qr_image(1000).save(os.path.join(out, 'qr-tombola-trece.png'))

def font(name_list, size):
    for nme in name_list:
        for base in ('C:/Windows/Fonts/',):
            p = base + nme
            if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
bold = ['segoeuib.ttf', 'arialbd.ttf']; reg = ['segoeui.ttf', 'arial.ttf']

W, H = 1080, 1500
img = Image.new('RGB', (W, H)); d = ImageDraw.Draw(img)
for y in range(H):  # sfondo sfumato viola
    t = y / H; d.line([(0, y), (W, y)], fill=(int(42 - 18 * t), int(15 - 5 * t), int(92 - 30 * t)))
def center(text, y, f, fill):
    w = d.textlength(text, font=f); d.text(((W - w) / 2, y), text, font=f, fill=fill)
center('TOMBOLA', 70, font(bold, 130), (255, 207, 51))
center('DEL TRECE', 200, font(bold, 130), (255, 90, 160))
center('30 ANNI  •  90 FIGURE  •  GIOCA DAL TELEFONO', 360, font(bold, 34), (220, 210, 255))
card = Image.new('RGB', (760, 760), 'white'); card.paste(qr_image(720).resize((720, 720), Image.NEAREST), (20, 20))
mask = Image.new('L', card.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, 759, 759], 36, fill=255)
img.paste(card, ((W - 760) // 2, 440), mask)
center('Inquadra e gioca!', 1235, font(bold, 70), (255, 255, 255))
center('Apri la fotocamera del telefono e punta il QR', 1325, font(reg, 36), (220, 210, 255))
center('Stanza TRECE30', 1385, font(bold, 36), (255, 207, 51))
img.save(os.path.join(out, 'locandina-tombola-trece.png'))
os.remove(os.path.join(out, 'matrix.json'))
print('ok', url)
