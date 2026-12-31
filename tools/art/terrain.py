"""Generate the repeating hills, sky and night tiles in public/. Python only.

One image pixel is one art cell. CSS scales the tiles up with image-rendering:pixelated,
which decodes far faster than the same art as SVG while Home scrolls."""
import math, random, struct, zlib
from pathlib import Path
PUBLIC = Path(__file__).resolve().parents[2] / 'public'
random.seed(11)
W, H = 320, 34

class Tile:
    def __init__(self, w, h):
        self.w, self.h, self.px = w, h, bytearray(w * h * 4)
    def rect(self, color, x, y, w=1, h=1):
        rgba = bytes.fromhex(color) + b'\xff'
        for j in range(max(0, y), min(self.h, y + h)):
            for i in range(x, x + w):
                at = (j * self.w + i % self.w) * 4
                self.px[at:at + 4] = rgba
    def save(self, name):
        def chunk(kind, data):
            return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
        rows = b''.join(b'\0' + self.px[y * self.w * 4:(y + 1) * self.w * 4] for y in range(self.h))
        data = (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', self.w, self.h, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))
        (PUBLIC / name).write_bytes(data)
        print(name, len(data), 'bytes')

def ridge(base, waves, step):
    raw = [base + sum(a * math.sin(2 * math.pi * k * x / W + p) for a, k, p in waves) for x in range(W)]
    return [round(raw[x - x % step]) for x in range(W)]
def body(tile, tops, color):
    for x, top in enumerate(tops):
        tile.rect(color, x, H - top, 1, top)

# Two depths, so planted trees can stand between them and the far hills can sink more slowly.
far, near = Tile(W, H), Tile(W, H)
mid = ridge(13, [(3, 3, 2), (2, 7, .4)], 3)
body(far, ridge(20, [(5, 2, 0), (3, 5, 1.2)], 4), 'dbe8c0')
body(far, mid, 'b9d08f')
for x in sorted(random.sample(range(6, W - 6, 7), 17)):
    y, tall, leaf = H - mid[x], random.choice([2, 2, 3]), random.choice(['789451', '688354'])
    far.rect('526941', x, y - 1)
    for i, w in enumerate(range(tall, -1, -1)):
        far.rect(leaf, x - w, y - 3 - 2 * i, 2 * w + 1, 2)
front = ridge(6, [(1.6, 4, .7), (1, 9, 2)], 4)
body(near, front, '1e231a')
for x in range(0, W, 4):
    if random.random() < .55:
        near.rect('c1f44d', x, H - front[x], 2)
far.save('terrain-far.png')
near.save('terrain-near.png')

sky = Tile(240, 24)
for x, y, w in [(8, 9, 22), (62, 2, 16), (104, 14, 26), (158, 5, 18), (200, 11, 14)]:
    sky.rect('ffffff', x + 4, y, max(2, w - 11), 1)
    sky.rect('ffffff', x + 2, y + 1, w - 5, 2)
    sky.rect('ffffff', x, y + 3, w, 1)
    sky.rect('dbe8c0', x, y + 4, w, 1)
sky.save('clouds.png')

sun = Tile(16, 16)
for y in range(16):
    half = round((64 - (y + .5 - 8) ** 2) ** .5)
    sun.rect('f3d55b', 8 - half, y, 2 * half)
sun.rect('fbeb9d', 4, 3, 4, 2)
sun.rect('fbeb9d', 3, 5, 2, 3)
sun.save('sun.png')

for name, count, color in (('stars-a.png', 11, '6f8460'), ('stars-b.png', 6, 'c1f44d')):
    stars = Tile(120, 24)
    for _ in range(count):
        stars.rect(color, random.randrange(120), random.randrange(24))
    stars.save(name)

sprout = Tile(7, 7)
for args in [(3, 3, 1, 4)]:
    sprout.rect('55800f', *args)
for args in [(0, 1, 3, 2), (4, 0, 3, 2), (1, 3, 2, 1), (4, 2, 2, 1)]:
    sprout.rect('c1f44d', *args)
sprout.save('sprout.png')

for name, color in (('dither-night.png', '1f281b'), ('dither-sky.png', 'e6f0cf')):
    edge = Tile(12, 6)
    for args in [(0, 0, 12), (0, 1, 2), (3, 1, 5), (9, 1, 3), (1, 2, 1), (4, 2, 3), (10, 2, 2),
                 (0, 3, 1), (5, 3, 1), (8, 3, 1), (11, 3, 1), (3, 4, 1), (6, 5, 1)]:
        edge.rect(color, *args)
    edge.save(name)
