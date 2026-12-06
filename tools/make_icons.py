"""Regenerate every favicon/app icon from one 16x16 pixel-art master (GBC LCD palette).
Run: python3 tools/make_icons.py   (needs Pillow)"""
import os
from PIL import Image

PAP, LIN, INK = (190, 222, 173), (74, 99, 123), (16, 25, 66)   # GBC theme: LCD paper, slate line, navy ink
ART = [   # . paper   # ink   + shadow (slate)   space = transparent (rounded corners)
    " ############## ",
    "#..............#",
    "#..#######.....#",
    "#..##+++###....#",
    "#..##+...##+...#",
    "#..##+...##+...#",
    "#..##+...##+...#",
    "#..#######++...#",
    "#..##+++++.....#",
    "#..##+.........#",
    "#..##+.........#",
    "#..##+.........#",
    "#..##+.........#",
    "#...++.........#",
    "#..............#",
    " ############## ",
]
COL = {".": PAP + (255,), "#": INK + (255,), "+": LIN + (255,), " ": (0, 0, 0, 0)}

master = Image.new("RGBA", (16, 16))
master.putdata([COL[c] for row in ART for c in row])
out = os.path.join(os.path.dirname(__file__), "..", "assets")

def save(name, size, opaque=False):
    img = master.resize((size, size), Image.NEAREST)
    if opaque:   # home-screen / tile icons: no transparency, paper behind the rounded corners
        bg = Image.new("RGBA", img.size, PAP + (255,)); bg.alpha_composite(img); img = bg.convert("RGB")
    img.save(os.path.join(out, name))

for s in (16, 32, 48, 64, 96, 128):
    save("favicon-%dx%d.png" % (s, s), s)
save("android-chrome-192x192.png", 192, True); save("android-chrome-512x512.png", 512, True)
save("apple-touch-icon.png", 180, True); save("apple-touch-icon-152x152.png", 152, True); save("apple-touch-icon-167x167.png", 167, True)
for s in (70, 144, 310):
    save("ms-icon-%dx%d.png" % (s, s), s, True)
master.resize((48, 48), Image.NEAREST).save(os.path.join(out, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
print("icons written")
