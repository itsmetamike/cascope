# Draws worker/assets/icon.png (180x180, used by the TON Connect manifest).
# A pair of glasses with a candle chart in the left lens. Usage: python3 scripts/make-icon.py
from PIL import Image, ImageDraw
from pathlib import Path

S = 4  # supersample, then shrink for smooth edges
W = 180 * S
BG, LIME, DIM = (0, 0, 0), (198, 255, 26), (90, 115, 12)

im = Image.new('RGB', (W, W), BG)
d = ImageDraw.Draw(im)
d.rounded_rectangle([0, 0, W - 1, W - 1], radius=36 * S, fill=(14, 14, 14))

# lenses
lens_y0, lens_y1 = 62 * S, 118 * S
for x0 in (18 * S, 98 * S):
    d.rounded_rectangle([x0, lens_y0, x0 + 64 * S, lens_y1], radius=16 * S, outline=LIME, width=6 * S)
d.line([82 * S, 80 * S, 98 * S, 80 * S], fill=LIME, width=6 * S)  # bridge

# candles in the left lens: hollow up, solid down
candles = [(30, 96, 104, 88, 108, False), (42, 90, 98, 84, 102, True), (54, 80, 90, 74, 94, True)]
for cx, top, bot, wick_t, wick_b, up in candles:
    x = cx * S
    d.line([x + 3 * S, wick_t * S, x + 3 * S, wick_b * S], fill=DIM, width=2 * S)
    box = [x, top * S, x + 7 * S, bot * S]
    if up:
        d.rectangle(box, outline=LIME, width=2 * S, fill=(14, 14, 14))
    else:
        d.rectangle(box, fill=LIME)

# a bright dot in the right lens: the alert
d.ellipse([124 * S, 84 * S, 136 * S, 96 * S], fill=LIME)

out = Path(__file__).resolve().parent.parent / 'worker' / 'assets' / 'icon.png'
im.resize((180, 180), Image.LANCZOS).save(out, optimize=True)
print('wrote', out)
