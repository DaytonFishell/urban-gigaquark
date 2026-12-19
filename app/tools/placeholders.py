"""Regenerate the small placeholder sprites, meadow and install icons with Python 3."""
import math
from pathlib import Path
import random
import struct
import zlib

APP = Path(__file__).resolve().parents[1]
INK = '353b37'
CREAM = 'fff1cb'
COLORS = dict(dog='dc9d6b', cat='a9a6cc', bird='edd17f', fish='abccdb', lizard='a6c989')
STAGES = ('egg', 'baby', 'child', 'teen', 'adult', 'elder')


class Image:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.data = bytearray(w * h * 4)

    def box(self, x, y, w, h, color):
        row = (bytes.fromhex(color) + b'\xff') * w
        for j in range(max(0, y), min(self.h, y + h)):
            left, right = max(0, x), min(self.w, x + w)
            if right > left:
                i = (j * self.w + left) * 4
                self.data[i:i + (right-left)*4] = row[:(right-left)*4]

    def oval(self, x, y, rx, ry, color):
        for dy in range(-ry, ry+1):
            dx = round(rx * math.sqrt(max(0, 1 - (dy/ry)**2)))
            self.box(x-dx, y+dy, 2*dx+1, 1, color)

    def save(self, path, scale=1):
        def chunk(tag, data):
            return struct.pack('!I', len(data)) + tag + data + struct.pack('!I', zlib.crc32(tag + data))
        rows = []
        for y in range(self.h):
            row = self.data[y*self.w*4:(y+1)*self.w*4]
            expanded = b''.join(row[i:i+4]*scale for i in range(0,len(row),4))
            rows.append((b'\x00'+expanded)*scale)
        header = struct.pack('!2I5B', self.w*scale, self.h*scale, 8, 6, 0, 0, 0)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(b''.join(rows),9)) + chunk(b'IEND',b''))


def companion(species, stage):
    im = Image(32,32)
    tint = COLORS[species]
    size = [0,6,7,8,9,9][STAGES.index(stage)]
    egg = stage == 'egg'
    width, height = (8,10) if egg else (size,size-1)
    y = 24-height
    im.oval(16,y,width+1,height+1,INK)
    im.oval(16,y,width,height,CREAM if egg else tint)
    if egg:
        for x, dy in [(12,-4),(17,-6),(20,-2)]:
            im.box(x,y+dy,3,2,tint)
    elif species in ('cat','dog'):
        for x in (16-size, 13+size):
            top = y-height-2 if species=='cat' else y-4
            im.box(x,top,4,7,INK)
            im.box(x+1,top+1,2,5,tint)
    elif species == 'fish':
        im.box(4,y-3,4,7,INK)
        im.box(5,y-2,4,5,tint)
    elif species == 'lizard':
        im.box(3,y+3,7,3,INK)
        im.box(2,y+1,3,3,tint)
    elif species == 'bird':
        im.box(15,y+2,3,2,'d68c47')
        im.box(15,y-height-2,2,3,tint)
    for x in (12,19):
        im.box(x,y+1,2,3,INK)
        im.box(x-1,y+4,2,1,'ecab92')
    im.box(15,y+4,3,1,INK)
    if stage == 'elder':
        for x in (11,18):
            im.box(x,y-1,4,1,CREAM)
    return im


for animal in COLORS:
    for stage in STAGES:
        companion(animal,stage).save(APP/'src/sprites'/f'{animal}-{stage}.png')

for size in (192,512):
    icon = companion('cat','egg')
    for i in range(0,len(icon.data),4):
        if not icon.data[i+3]:
            icon.data[i:i+4] = bytes.fromhex('c5dba9ff')
    icon.save(APP/'public'/f'icon-{size}.png',size//32)

scene = Image(240,148)
scene.box(0,0,240,148,'d4e5df')
scene.oval(180,29,12,12,'fff1c9')
for x,y in [(25,27),(100,17),(200,45),(57,51)]:
    scene.box(x,y,24,3,'f7f3db')
    scene.box(x+5,y-3,12,3,'f7f3db')
for baseline, amp, phase, color in [(79,12,0,'abc6b2'),(89,9,1,'96b99b'),(102,6,3,'b9cf9a'),(121,8,4,'a5bf86')]:
    for x in range(240):
        y = int(baseline+amp*math.sin(x/35+phase)+4*math.sin(x/17))
        scene.box(x,y,1,148-y,color)
rng = random.Random(32)
for _ in range(175):
    x,y = rng.randrange(240),rng.randrange(109,148)
    scene.box(x,y,2,1,'88a979')
    scene.box(x+2,y-1,1,1,'88a979')
for x,y in [(15,125),(32,116),(205,127),(186,121),(50,136),(221,118),(17,137)]:
    scene.box(x,y,1,4,'708b67')
    scene.box(x-1,y-1,3,2,'fff0c7')
scene.save(APP/'src/meadow.png')

