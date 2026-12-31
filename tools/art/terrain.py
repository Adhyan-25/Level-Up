"""Generate public/terrain.svg, a repeating strip of the loader's hills. Python only."""
import math, random
from pathlib import Path
random.seed(11)
W, H, S = 320, 34, 5              # columns, rows, pixels per cell
def ridge(base, waves, step):
    raw = [base + sum(a * math.sin(2 * math.pi * k * x / W + p) for a, k, p in waves) for x in range(W)]
    return [round(raw[x - x % step]) for x in range(W)]
def body(tops, color):            # stepped silhouette as one path; wraps exactly at W
    d, x = f'M0 {H}V{H - tops[0]}', 0
    for i in range(1, W):
        if tops[i] != tops[i - 1]:
            d += f'H{i}V{H - tops[i]}'
    return f'<path fill="{color}" d="{d}H{W}V{H}z"/>'
far = ridge(20, [(5, 2, 0), (3, 5, 1.2)], 4)
mid = ridge(13, [(3, 3, 2), (2, 7, .4)], 3)
near = ridge(6, [(1.6, 4, .7), (1, 9, 2)], 4)
def pine(x, y, tall, a, b):
    out = f'M{x} {y}v-1h1v1z'
    leaf = ''.join(f'M{x - w} {y - 1 - 2 * i}h{2 * w + 1}v-2h{-(2 * w + 1)}z' for i, w in enumerate(range(tall, -1, -1)))
    return f'<path fill="{b}" d="{out}"/><path fill="{a}" d="{leaf}"/>'
trees = ''
for x in sorted(random.sample(range(6, W - 6, 7), 17)):
    trees += pine(x, H - mid[x], random.choice([2, 2, 3]), random.choice(['#789451', '#688354']), '#526941')
grass = ''.join(f'M{x} {H - near[x]}h2v1h-2z' for x in range(0, W, 4) if random.random() < .55)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W * S}" height="{H * S}" viewBox="0 0 {W} {H}" shape-rendering="crispEdges">'
       + body(far, '#dbe8c0') + body(mid, '#b9d08f') + trees + body(near, '#1e231a') + f'<path fill="#c1f44d" d="{grass}"/></svg>')
out = Path(__file__).resolve().parents[2] / 'public/terrain.svg'
out.write_text(svg, encoding='utf8', newline='\n'); print(out.name, len(svg), 'bytes')
