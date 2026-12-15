"""앱 아이콘 생성: python3 tools/make_icons.py (Pillow 필요)"""
from PIL import Image, ImageDraw
import os

def icon(size):
    S = 1024
    im = Image.new('RGBA', (S, S), (255, 143, 184, 255))
    d = ImageDraw.Draw(im)
    for i in range(S):  # 세로 그라데이션
        t = i / S
        d.line([(0, i), (S, i)], fill=(255, int(143 + 60 * t), int(184 + 40 * t), 255))
    # 팔레트
    d.ellipse([170, 230, 860, 820], fill=(255, 255, 255, 255))
    d.ellipse([560, 560, 700, 700], fill=(255, int(143 + 60 * .6), int(184 + 40 * .6), 255))
    cols = [(255, 64, 129), (255, 196, 0), (0, 200, 83), (41, 121, 255), (213, 0, 249)]
    pos = [(330, 400), (470, 330), (630, 360), (300, 560), (420, 680)]
    for (x, y), c in zip(pos, cols):
        d.ellipse([x - 55, y - 55, x + 55, y + 55], fill=c + (255,))
    # 붓
    d.line([(560, 760), (830, 260)], fill=(140, 90, 60, 255), width=46)
    d.polygon([(800, 250), (880, 170), (900, 300)], fill=(74, 59, 82, 255))
    return im.resize((size, size), Image.LANCZOS)

root = os.path.join(os.path.dirname(__file__), '..', 'icons')
for s in (192, 512):
    icon(s).save(os.path.join(root, f'icon-{s}.png'))
print('ok')
