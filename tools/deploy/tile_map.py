#!/usr/bin/env python3
"""지도 타일(<단계>_<가로>_<세로>.jpg)을 **원본 그대로** 한 장의 SVG 에 쌓아요.

예전에는 타일을 벡터로 따서(trace_map.py) 얹었는데, 그러면 모양이 뭉개지고 건물·횡단보도 같은 작은 것이 사라졌어요.
이 도구는 타일 그림을 손대지 않고(JPEG 바이트 그대로) 단계 낮은 것부터 차례로 깔아요 — 단계 2(전체 4×4칸) → 3 → 4 → 5 → 6.
그래서 어느 자리든 **그 자리에 있는 가장 자세한 원본 타일**이 보여요(타일이 없는 칸은 한 단계 낮은 타일이 늘어나 보여요).

- `tools/deploy/clean_tiles.py` 로 잡티를 지우고 모서리를 매끈하게 다듬은 타일(`--clean` 폴더의 `<단계>_<가로>_<세로>.webp`, 512px)이 있는 칸은 원본 jpg 대신 그걸 깔아요.
- 칸 크기가 다른 **512px 타일**(`--tiles512` 폴더의 `z3/<가로>_<세로>.webp`, `z4/…` — 세상을 z3 은 25×25칸, z4 는 51×51칸으로 나눈 것)도 같은 방식으로 얹어요.
  해상도(지도 한 칸당 픽셀 수)가 낮은 것부터 차례로 깔아서(… 단계 5 → 512px z3 → 단계 6 → 512px z4) 어느 자리든 가장 자세한 원본이 위에 와요.
- 한 칸이 모두 같은 색이면(바다 · 빈 칸) 그림 대신 사각형 하나로 적어서 용량을 아껴요.
- 단계 2 의 빠진 칸은 기본 그림(`--base`, 무손실 webp)에서 그대로 잘라 와요.
- 이웃한 타일 사이에 가는 줄이 비치지 않게 오른쪽·아래로 타일 픽셀 0.6칸쯤 겹쳐 그려요(다음 타일이 위에 덮어요).
- 화면의 밝기는 SVG 가 아니라 뷰어(map.css 의 --nm-gain)에서 맞춰요 — 타일 그림은 그대로 둬요.

사용: python3 tools/deploy/tile_map.py content/map/source/tiles/main --embed main
"""
import argparse
import base64
import io
import os
import re
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trace_map as T   # embed() — map-art.js 와 사이트용 파일 이름표를 같이 맞춰 줘요

WORLD = 10240        # 지도 단위(세상 한 변) — trace_map.py 의 SVG 와 같아요
SIZE = 4096          # SVG 화면 크기(px)
BASE_LEVEL = 2       # 기본 그림 = 단계 2(4×4칸)
MAX_LEVEL = 6
TILE_PX = 256
OVERLAP = 0.6        # 타일 픽셀 단위 겹침(이웃 사이 가는 줄 방지)
FLAT = 2             # 한 칸의 밝기 최댓값 − 최솟값이 이 이하면 한 가지 색
SAME = 4             # 한 가지 색 칸이 바로 아래 단계 그림의 같은 자리와 이만큼(밝기)보다 덜 다르면 그 칸은 안 깔아요(밝게 보일 때 네모 얼룩이 비치지 않게)
SEA = '#020202'      # 그림 네 가장자리를 번지게 할 색(trace_map.py 와 같아요)
FEATHER = 0.04
GRID512 = {3: 25, 4: 51}   # 512px 타일 묶음: 이름(z3·z4) → 세상 한 변의 칸 수(위치를 겹쳐 맞춰 보고 확인한 값)
PX512 = 512
WEBP_GAIN = (0.978, 0.960, 1.018)   # 512px 타일의 색 치우침(회색 길이 살짝 초록빛)을 단계 6 jpg 와 맞추는 채널별 곱 — 겹친 자리 500만 픽셀로 맞춰 본 값. 그림 바이트는 그대로 두고 화면에서만 보정해요
CANVAS = 1024              # 지금까지 깔린 그림을 거칠게 적어 두는 판(한 변 칸 수) — 한 가지 색 칸을 뺄지 정할 때 써요
TILE_RE = re.compile(r'^(\d+)_(\d+)_(\d+)\.(jpe?g|png|webp)$', re.I)
MIME = {'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp'}


def load_all(tile_dir):
    """{(단계, 가로, 세로): 파일 경로} — 단계 2 이상(범위 안)만.
    평평하게(바로 안에) 두거나, 단계별 하위 폴더(예: tile_dir/6/6_1_2.jpg)로 나눠 둬도 둘 다 읽어요 —
    하위 폴더 이름은 보지 않고 파일 이름(<단계>_<가로>_<세로>.ext)만 보고, 하위 폴더는 한 단계까지만 봐요."""
    out = {}
    if tile_dir and os.path.isdir(tile_dir):
        for root, dirs, files in os.walk(tile_dir):
            if os.path.relpath(root, tile_dir) != '.':
                dirs[:] = []   # 하위 폴더는 한 단계까지만 봐요(그 안의 또 다른 폴더는 안 내려감)
            for name in sorted(files):
                m = TILE_RE.match(name)
                if m and int(m.group(1)) >= BASE_LEVEL:
                    z, x, y = (int(v) for v in m.groups()[:3])
                    if z <= MAX_LEVEL and x < 2 ** z and y < 2 ** z:
                        out[(z, x, y)] = os.path.join(root, name)
    return out


def load_clean(dir_clean):
    """{(단계, 가로, 세로): 파일 경로} — 다듬은 타일(`<단계>_<가로>_<세로>.webp`), 범위 안이고 진짜 webp 인 것만."""
    out = {}
    if dir_clean and os.path.isdir(dir_clean):
        for name in sorted(os.listdir(dir_clean)):
            m = re.match(r'^(\d+)_(\d+)_(\d+)\.webp$', name)
            if not m:
                continue
            z, x, y = (int(v) for v in m.groups())
            if BASE_LEVEL <= z <= MAX_LEVEL and x < 2 ** z and y < 2 ** z:
                path = os.path.join(dir_clean, name)
                with open(path, 'rb') as fh:
                    head = fh.read(12)
                if head[:4] == b'RIFF' and head[8:12] == b'WEBP':
                    out[(z, x, y)] = path
    return out


def load_512(dir512):
    """{(z, 가로, 세로): 파일 경로} — `<폴더>/z3/<가로>_<세로>.webp` 꼴, 범위 안이고 진짜 webp 인 것만."""
    out = {}
    for z, n in GRID512.items():
        d = os.path.join(dir512 or '', 'z%d' % z)
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            m = re.match(r'^(\d+)_(\d+)\.webp$', name)
            if not m:
                continue
            x, y = int(m.group(1)), int(m.group(2))
            if x >= n or y >= n:
                continue
            path = os.path.join(d, name)
            with open(path, 'rb') as fh:
                head = fh.read(12)
            if head[:4] == b'RIFF' and head[8:12] == b'WEBP':   # 내려받다 만 "No Content" 같은 글자 파일은 건너뛰어요
                out[(z, x, y)] = path
    return out


def layer_order(has512):
    """깔 순서: [('j', 단계) | ('w', 이름)] — 한 칸(지도 한 단위)당 픽셀 수가 낮은 것부터."""
    layers = [(TILE_PX * 2 ** z / WORLD, 'j', z) for z in range(BASE_LEVEL, MAX_LEVEL + 1)]
    layers += [(PX512 * n / WORLD, 'w', z) for z, n in GRID512.items() if z in has512]
    return [(k, z) for _, k, z in sorted(layers)]


def tile512_el(z, x, y, kind, payload):
    """512px 타일 하나의 SVG 요소(tile_el 과 같은 꼴)."""
    tu = WORLD / GRID512[z]
    e = OVERLAP * tu / PX512
    f = T._f
    if kind == 'rect':
        return '<rect x="%s" y="%s" width="%s" height="%s" fill="%s"/>' % (f(x * tu), f(y * tu), f(tu + e), f(tu + e), payload)
    mime, raw = payload
    return '<image x="%s" y="%s" width="%s" height="%s" preserveAspectRatio="none" href="data:%s;base64,%s"/>' % (f(x * tu), f(y * tu), f(tu + e), f(tu + e), mime, base64.b64encode(raw).decode('ascii'))


class Canvas:
    """지금까지 깔린 그림을 한 칸 = 지도 10단위쯤으로 거칠게 적어 두는 판. 한 가지 색 칸이 아래 그림과 같은지 볼 때 써요."""

    def __init__(self):
        self.a = np.zeros((CANVAS, CANVAS, 3), dtype=np.float32)
        self.k = CANVAS / WORLD

    def box(self, x0, y0, size):
        x1, y1 = int(round(x0 * self.k)), int(round(y0 * self.k))
        x2, y2 = max(x1 + 1, int(round((x0 + size) * self.k))), max(y1 + 1, int(round((y0 + size) * self.k)))
        return x1, y1, min(x2, CANVAS), min(y2, CANVAS)

    def paint(self, x0, y0, size, im):
        x1, y1, x2, y2 = self.box(x0, y0, size)
        if x2 <= x1 or y2 <= y1:
            return
        if isinstance(im, Image.Image):
            im = im.resize((x2 - x1, y2 - y1), Image.BOX)
            self.a[y1:y2, x1:x2] = np.asarray(im, dtype=np.float32)
        else:
            self.a[y1:y2, x1:x2] = np.asarray(im, dtype=np.float32)

    def look(self, x0, y0, size):
        x1, y1, x2, y2 = self.box(x0, y0, size)
        c = self.a[y1:y2, x1:x2].reshape(-1, 3)
        return c.mean(axis=0), float(c.std(axis=0).max())


def hexc(rgb):
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in rgb)


def tile_el(z, x, y, kind, payload):
    """타일 하나의 SVG 요소. kind = 'rect'(한 가지 색, payload = hex) | 'img'(payload = (mime, bytes))."""
    tu = WORLD / 2 ** z
    e = OVERLAP * tu / TILE_PX
    f = T._f
    if kind == 'rect':
        return '<rect x="%s" y="%s" width="%s" height="%s" fill="%s"/>' % (f(x * tu), f(y * tu), f(tu + e), f(tu + e), payload)
    mime, raw = payload
    return '<image x="%s" y="%s" width="%s" height="%s" preserveAspectRatio="none" href="data:%s;base64,%s"/>' % (f(x * tu), f(y * tu), f(tu + e), f(tu + e), mime, base64.b64encode(raw).decode('ascii'))


def classify(arr):
    """RGB 배열 → 한 가지 색이면 그 hex, 아니면 None."""
    a = np.asarray(arr, dtype=float)
    if (a.max(axis=(0, 1)) - a.min(axis=(0, 1))).max() <= FLAT:
        return hexc(a.mean(axis=(0, 1)))
    return None


def underlying(shown, z, x, y):
    """(z, x, y) 칸 바로 아래에 지금 보이는 그림에서 그 자리의 (평균 색, 표준편차). 아래 단계를 하나씩 거슬러 올라가요."""
    for zz in range(z - 1, BASE_LEVEL - 1, -1):
        d = z - zz
        key = (zz, x >> d, y >> d)
        if key in shown:
            a = shown[key]
            if a.ndim == 1:
                return a, 0.0
            side = TILE_PX >> d
            ox, oy = (x - ((x >> d) << d)) * side, (y - ((y >> d) << d)) * side
            c = a[oy:oy + side, ox:ox + side].reshape(-1, 3)
            return c.mean(axis=0), float(c.std(axis=0).max())
    return None, 0.0


def prune_hidden(items, step=4):
    """위에 깔린 타일에 통째로 가려진 타일을 빼요(맨 위 칸부터 거꾸로 보며, 지도 `step` 단위를 한 칸으로 한 판에 덮인 자리를 적어요).
    가려진 그림은 화면에 안 보이는데 용량만 차지하니까요. 가장자리는 안쪽으로 줄여서 세므로, 조금이라도 비치면 남겨요."""
    n = WORLD // step
    cov = np.zeros((n, n), dtype=bool)
    keep = []
    for it in reversed(items):
        _, x0, y0, size = it[:4]
        i0, i1 = int(np.ceil(x0 / step - 1e-9)), int(np.floor((x0 + size) / step + 1e-9))
        j0, j1 = int(np.ceil(y0 / step - 1e-9)), int(np.floor((y0 + size) / step + 1e-9))
        i1, j1 = min(i1, n), min(j1, n)
        if i1 > i0 and j1 > j0 and cov[j0:j1, i0:i1].all():
            continue
        if i1 > i0 and j1 > j0:
            cov[j0:j1, i0:i1] = True
        keep.append(it)
    keep.reverse()
    return keep


def prune_covered(items, min_cover=0.99, step=4):
    """(아티팩트 전용) 위에 깔린 타일이 거의 다 덮은 흐린 타일도 빼요 — 같은 자리를 더 선명한 그림이 이미 보여 주는 "겹친 사진"이에요.
    맨 위 칸부터 거꾸로 보며, 지도 `step` 단위 칸 중 위 타일이 덮은 비율이 `min_cover` 이상이면 빼요(빠진 타일은 덮은 걸로 세지 않아요).
    그림이 있는 타일만 빼고(한 가지 색 사각형은 용량이 0), 사이트용 그림에는 쓰지 않아요 — 비치던 가장자리 조각만 한 단계 낮은 그림으로 바뀌어요."""
    n = WORLD // step
    cov = np.zeros((n, n), dtype=bool)
    keep = []
    for it in reversed(items):
        _, x0, y0, size = it[:4]
        i0, i1 = int(round(x0 / step)), min(n, int(round((x0 + size) / step)))
        j0, j1 = int(round(y0 / step)), min(n, int(round((y0 + size) / step)))
        if i1 > i0 and j1 > j0:
            frac = cov[j0:j1, i0:i1].mean()
            if it[5] > 0 and frac >= min_cover:
                continue
            cov[j0:j1, i0:i1] = True
        keep.append(it)
    keep.reverse()
    return keep


def build(tile_dir, base_path='', dir512='', prune=True, dir_clean='', cover=0.0):
    """타일 폴더(+ 512px 타일 폴더) → (SVG 글자, 요약)."""
    tiles = load_all(tile_dir)
    t512 = load_512(dir512)
    clean = load_clean(dir_clean)
    base = None
    if base_path and os.path.exists(base_path):
        base = Image.open(base_path).convert('RGB')
    items = []   # (묶음('' | 'w'), x0, y0, 크기, SVG 요소, 그림 바이트 수) — 깐 순서대로
    stats = {'rect': 0, 'img': 0, 'img_bytes': 0, 'levels': {}, 'base_crop': 0, 'skipped': 0, 'w512': {}, 'w512_bytes': 0, 'clean': 0}
    shown = {}   # (단계, 가로, 세로) → 지금 보이는 그림(RGB 배열, 한 가지 색이면 색 하나)
    canvas = Canvas()
    n2 = 2 ** BASE_LEVEL
    for kind, z in layer_order({k[0] for k in t512}):
        if kind == 'w':   # 512px 타일 묶음 — 한 묶음씩 <g filter> 로 감싸 색을 맞춰요
            n = GRID512[z]
            tu = WORLD / n
            cnt = 0
            for (zz, x, y) in sorted((k for k in t512 if k[0] == z), key=lambda c: (c[2], c[1])):
                with open(t512[(zz, x, y)], 'rb') as fh:
                    raw = fh.read()
                im = Image.open(io.BytesIO(raw)).convert('RGB')
                flat = classify(im)
                if flat:
                    under, sd = canvas.look(x * tu, y * tu, tu)
                    if sd <= FLAT + 1 and np.abs(under - np.asarray(im, dtype=float).mean(axis=(0, 1))).max() <= SAME:
                        stats['skipped'] += 1
                        continue
                    canvas.paint(x * tu, y * tu, tu, np.asarray(im, dtype=float).mean(axis=(0, 1)))
                    items.append(('w', x * tu, y * tu, tu, tile512_el(z, x, y, 'rect', flat), 0)); stats['rect'] += 1
                else:
                    canvas.paint(x * tu, y * tu, tu, im)
                    items.append(('w', x * tu, y * tu, tu, tile512_el(z, x, y, 'img', ('image/webp', raw)), len(raw))); stats['img'] += 1
                    stats['img_bytes'] += len(raw); stats['w512_bytes'] += len(raw)
                cnt += 1
            stats['w512'][z] = cnt
            continue
        cells = []
        if z == BASE_LEVEL:
            cells = [(x, y) for y in range(n2) for x in range(n2)]
        else:
            cells = sorted({(x, y) for (zz, x, y) in list(tiles) + list(clean) if zz == z}, key=lambda c: (c[1], c[0]))
        tu = WORLD / 2 ** z
        cnt = 0
        for (x, y) in cells:
            path = tiles.get((z, x, y))
            cpath = clean.get((z, x, y))
            if cpath:   # 다듬은 타일(512px webp)이 있으면 원본 jpg 대신
                with open(cpath, 'rb') as fh:
                    raw = fh.read()
                im = Image.open(io.BytesIO(raw)).convert('RGB')
                mime = 'image/webp'; stats['clean'] += 1
            elif path:
                with open(path, 'rb') as fh:
                    raw = fh.read()
                im = Image.open(io.BytesIO(raw)).convert('RGB')
                ext = os.path.splitext(path)[1].lower().lstrip('.')
                mime = MIME[ext]
            elif z == BASE_LEVEL and base is not None:   # 단계 2 의 빠진 칸은 기본 그림에서 그대로(무손실)
                sx = base.width * x // n2; sy = base.height * y // n2
                im = base.crop((sx, sy, sx + base.width // n2, sy + base.height // n2))
                if im.size != (TILE_PX, TILE_PX):
                    im = im.resize((TILE_PX, TILE_PX), Image.BICUBIC)
                raw = None; mime = 'image/webp'
                stats['base_crop'] += 1
            else:
                continue
            if im.size != (TILE_PX, TILE_PX):   # 다듬은 타일은 512px — 아래 비교·기록은 256px 로 줄여서
                im = im.resize((TILE_PX, TILE_PX), Image.BOX) if cpath else im
            flat = classify(im)
            if flat:
                under, sd = underlying(shown, z, x, y)
                if under is not None and sd <= FLAT + 1 and np.abs(np.asarray(under) - np.asarray(im, dtype=float).mean(axis=(0, 1))).max() <= SAME:
                    stats['skipped'] += 1   # 아래 그림과 거의 같은 색 — 깔지 않아도 같아요
                    cnt += 1
                    continue
                shown[(z, x, y)] = np.asarray(im, dtype=float).mean(axis=(0, 1))
                canvas.paint(x * tu, y * tu, tu, shown[(z, x, y)])
                items.append(('', x * tu, y * tu, tu, tile_el(z, x, y, 'rect', flat), 0)); stats['rect'] += 1
            else:
                shown[(z, x, y)] = np.asarray(im, dtype=np.uint8)
                canvas.paint(x * tu, y * tu, tu, im)
                if raw is None:
                    buf = io.BytesIO(); im.save(buf, 'WEBP', lossless=True, quality=100, method=6); raw = buf.getvalue()
                items.append(('', x * tu, y * tu, tu, tile_el(z, x, y, 'img', (mime, raw)), len(raw))); stats['img'] += 1; stats['img_bytes'] += len(raw)
            cnt += 1
        stats['levels'][z] = cnt
    stats['pruned'] = stats['pruned_bytes'] = 0
    if prune:
        kept = prune_hidden(items)
        stats['pruned'] = len(items) - len(kept)
        stats['pruned_bytes'] = sum(i[5] for i in items) - sum(i[5] for i in kept)
        items = kept
    stats['lite'] = stats['lite_bytes'] = 0
    if cover and cover > 0:   # 아티팩트 전용: 거의 다 덮인 흐린 타일도 빼요
        kept = prune_covered(items, cover)
        stats['lite'] = len(items) - len(kept)
        stats['lite_bytes'] = sum(i[5] for i in items) - sum(i[5] for i in kept)
        items = kept
    parts, ingroup = [], False
    for it in items:
        if (it[0] == 'w') != ingroup:
            parts.append('<g filter="url(#wfix)">' if it[0] == 'w' else '</g>'); ingroup = it[0] == 'w'
        parts.append(it[4])
    if ingroup:
        parts.append('</g>')
    fw = round(WORLD * FEATHER)
    grad = ''.join('<linearGradient id="%s" x1="%d" y1="%d" x2="%d" y2="%d"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></linearGradient>' % (i, *xy, SEA, SEA)
                   for i, xy in (('fl', (0, 0, 1, 0)), ('fr', (1, 0, 0, 0)), ('ft', (0, 0, 0, 1)), ('fb', (0, 1, 0, 0))))
    wfix = ('<filter id="wfix" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="0" y="0" width="%d" height="%d"><feColorMatrix type="matrix" values="%s"/></filter>'
            % (WORLD, WORLD, '%s 0 0 0 0  0 %s 0 0 0  0 0 %s 0 0  0 0 0 1 0' % tuple('%g' % g for g in WEBP_GAIN))) if any(it[0] == 'w' for it in items) else ''
    feather = ('<defs>' + grad + wfix + '</defs>'
               '<rect width="%d" height="%d" fill="url(#fl)"/><rect x="%d" width="%d" height="%d" fill="url(#fr)"/><rect width="%d" height="%d" fill="url(#ft)"/><rect y="%d" width="%d" height="%d" fill="url(#fb)"/>'
               % (fw, WORLD, WORLD - fw, fw, WORLD, WORLD, fw, WORLD - fw, WORLD, fw))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" shape-rendering="geometricPrecision">\n' % (WORLD, WORLD, SIZE, SIZE)
           + '<rect width="%d" height="%d" fill="#000"/>\n' % (WORLD, WORLD) + '\n'.join(parts) + '\n' + feather + '\n</svg>')
    return svg, stats


def swap_artifact(html_path, map_id, svg):
    """아티팩트 HTML 의 NM_ART[map_id] (data:image/svg+xml;base64,…) 한 곳만 이 SVG 로 바꿔 써요. 못 찾거나 둘 이상이면 멈춰요."""
    with open(html_path, encoding='utf-8') as f:
        h = f.read()
    pat = re.compile(r'("%s":\s*")data:image/svg\+xml;base64,[A-Za-z0-9+/=]+(")' % re.escape(map_id))
    if len(pat.findall(h)) != 1:
        raise SystemExit('%s 에서 NM_ART["%s"] 의 SVG 그림 주소를 정확히 한 곳 찾지 못했어요(%d곳)' % (html_path, map_id, len(pat.findall(h))))
    b64 = base64.b64encode(svg.encode('utf-8')).decode('ascii')
    h = pat.sub(lambda m: m.group(1) + 'data:image/svg+xml;base64,' + b64 + m.group(2), h, count=1)
    with open(html_path, 'w', encoding='utf-8') as f:
        f.write(h)


def main(argv=None):
    ap = argparse.ArgumentParser(description='지도 타일 → 원본 그대로 쌓은 SVG')
    ap.add_argument('tiles', help='타일 폴더(<단계>_<가로>_<세로>.jpg)')
    ap.add_argument('output', nargs='?', default='')
    ap.add_argument('--tiles512', default=None, help='512px 타일 폴더(z3/·z4/ 안에 <가로>_<세로>.webp). 안 주면 타일 폴더 옆의 main-512 가 있으면 그걸 써요')
    ap.add_argument('--base', default='content/map/source/main-1024.webp', help='단계 2 의 빠진 칸을 채울 기본 그림(무손실)')
    ap.add_argument('--clean', default=None, help='다듬은 타일 폴더(<단계>_<가로>_<세로>.webp, clean_tiles.py 결과). 안 주면 타일 폴더 옆의 main-clean 이 있으면 그걸 써요')
    ap.add_argument('--keep-hidden', action='store_true', help='위 타일에 통째로 가려진 타일도 그대로 둬요(기본은 용량을 아끼려고 빼요)')
    ap.add_argument('--embed', default='', help='만든 SVG 를 map-art.js 에 이 지도 id 의 그림으로 넣어요')
    ap.add_argument('--lite-artifact', default='', metavar='HTML', help='아티팩트용 한 파일(dist/artifact.html)의 지도 그림을, 더 선명한 타일이 거의 다 덮은 흐린 타일을 뺀 가벼운 SVG 로 바꿔요(사이트용 파일은 안 건드려요)')
    ap.add_argument('--lite-cover', type=float, default=0.99, help='--lite-artifact 에서 위 타일이 이 비율 이상 덮은 타일을 빼요(기본 0.99)')
    ap.add_argument('--lite-id', default='main', help='--lite-artifact 로 바꿀 지도 id(기본 main)')
    a = ap.parse_args(argv)
    if not a.output and not a.embed and not a.lite_artifact:
        ap.error('출력 .svg · --embed · --lite-artifact 중 하나는 있어야 해요')
    d512 = a.tiles512
    if d512 is None:
        cand = os.path.join(os.path.dirname(os.path.normpath(a.tiles)), os.path.basename(os.path.normpath(a.tiles)) + '-512')
        d512 = cand if os.path.isdir(cand) else ''
    dcl = a.clean
    if dcl is None:
        cand = os.path.join(os.path.dirname(os.path.normpath(a.tiles)), os.path.basename(os.path.normpath(a.tiles)) + '-clean')
        dcl = cand if os.path.isdir(cand) else ''
    if a.lite_artifact:
        lite, ls = build(a.tiles, a.base, d512, prune=not a.keep_hidden, dir_clean=dcl, cover=a.lite_cover)
        swap_artifact(a.lite_artifact, a.lite_id, lite)
        print('아티팩트 %s 의 [%s] 지도 그림을 가벼운 판으로 바꿈: SVG %.0f KB, 겹쳐서 뺀 타일 %d장(그림 %.0f KB)' % (a.lite_artifact, a.lite_id, len(lite.encode('utf-8')) / 1024, ls['lite'], ls['lite_bytes'] / 1024))
        if not a.output and not a.embed:
            return
    svg, stats = build(a.tiles, a.base, d512, prune=not a.keep_hidden, dir_clean=dcl)
    kb = len(svg.encode('utf-8')) / 1024
    if a.output:
        with open(a.output, 'w', encoding='utf-8') as f:
            f.write(svg)
        print('만듦: %s (%.0f KB)' % (a.output, kb))
    if a.embed:
        T.embed(svg, a.embed)
        print('넣음: %s [%s] (SVG %.0f KB)' % (T.ART_JS, a.embed, kb))
    print('단계별 타일', stats['levels'], '· 그림 %d장(%.0f KB) · 한 가지 색 %d칸(아래와 같아서 뺀 칸 %d) · 기본 그림에서 자른 칸 %d · 512px 타일 %s(%.0f KB) · 가려져서 뺀 타일 %d장(%.0f KB) · 다듬은 타일 %d칸' % (stats['img'], stats['img_bytes'] / 1024, stats['rect'], stats['skipped'], stats['base_crop'], stats['w512'], stats['w512_bytes'] / 1024, stats['pruned'], stats['pruned_bytes'] / 1024, stats['clean']))


if __name__ == '__main__':
    main()
