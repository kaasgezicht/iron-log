"""Draws the Android launcher icons and splash screens from icons/icon.svg (24x24 pixel art).
Run from app/:  python3 scripts/icons.py"""
import re, glob, os
from PIL import Image, ImageDraw

RES = "android/app/src/main/res"
svg = open("../icons/icon.svg").read()
rects = [(int(x), int(y), int(w), int(h), c) for x, y, w, h, c in
         re.findall(r'<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="(#[0-9A-Fa-f]{6})"', svg)]
BG = "#1F4FD8"

def art(px, size, off, bg=None):
    im = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for x, y, w, h, c in rects:
        d.rectangle([off + x * px, off + y * px, off + (x + w) * px - 1, off + (y + h) * px - 1], fill=c)
    return im

DPI = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
for name, k in DPI.items():
    fg = int(108 * k)                      # adaptive foreground: art in the middle 72 of 108
    px = max(1, round(72 * k / 24)); off = (fg - 24 * px) // 2
    art(px, fg, off).save(f"{RES}/mipmap-{name}/ic_launcher_foreground.png")
    lg = int(48 * k); px = lg / 24          # legacy square + round icons
    big = art(8, 192, 0, BG).resize((lg, lg), Image.NEAREST)
    big.save(f"{RES}/mipmap-{name}/ic_launcher.png")
    mask = Image.new("L", (lg, lg), 0); ImageDraw.Draw(mask).ellipse([0, 0, lg - 1, lg - 1], fill=255)
    rnd = Image.new("RGBA", (lg, lg), (0, 0, 0, 0)); rnd.paste(big, (0, 0), mask)
    rnd.save(f"{RES}/mipmap-{name}/ic_launcher_round.png")

for f in glob.glob(f"{RES}/drawable*/splash.png"):  # dark screen, icon in the middle
    w, h = Image.open(f).size
    s = Image.new("RGBA", (w, h), "#12171B")
    n = min(w, h) // 4 // 24 * 24 or 24
    icon = art(n // 24, n, 0, BG)
    s.paste(icon, ((w - n) // 2, (h - n) // 2))
    s.save(f)
print("icons done")
