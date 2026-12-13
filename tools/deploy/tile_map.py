#!/usr/bin/env python3
"""지도 타일(<단계>_<가로>_<세로>.jpg)을 **원본 그대로** 한 장의 SVG 에 쌓아요.

예전에는 타일을 벡터로 따서(trace_map.py) 얹었는데, 그러면 모양이 뭉개지고 건물·횡단보도 같은 작은 것이 사라졌어요.
이 도구는 타일 그림을 손대지 않고(JPEG 바이트 그대로) 단계 낮은 것부터 차례로 깔아요 — 단계 2(전체 4×4칸) → 3 → 4 → 5 → 6.
그래서 어느 자리든 **그 자리에 있는 가장 자세한 원본 타일**이 보여요(타일이 없는 칸은 한 단계 낮은 타일이 늘어나 보여요).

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
TILE_RE = re.compile(r'^(\d+)_(\d+)_(\d+)\.(jpe?g|png|webp)$', re.I)
MIME = {'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp'}


def load_all(tile_dir):
    """{(단계, 가로, 세로): 파일 경로} — 단계 2 이상(범위 안)만."""
    out = {}
    if tile_dir and os.path.isdir(tile_dir):
        for name in sorted(os.listdir(tile_dir)):
            m = TILE_RE.match(name)
            if m and int(m.group(1)) >= BASE_LEVEL:
                z, x, y = (int(v) for v in m.groups()[:3])
                if z <= MAX_LEVEL and x < 2 ** z and y < 2 ** z:
                    out[(z, x, y)] = os.path.join(tile_dir, name)
    return out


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


def build(tile_dir, base_path=''):
    """타일 폴더 → (SVG 글자, 요약)."""
    tiles = load_all(tile_dir)
    base = None
    if base_path and os.path.exists(base_path):
        base = Image.open(base_path).convert('RGB')
    parts, stats = [], {'rect': 0, 'img': 0, 'img_bytes': 0, 'levels': {}, 'base_crop': 0, 'skipped': 0}
    shown = {}   # (단계, 가로, 세로) → 지금 보이는 그림(RGB 배열, 한 가지 색이면 색 하나)
    n2 = 2 ** BASE_LEVEL
    for z in range(BASE_LEVEL, MAX_LEVEL + 1):
        cells = []
        if z == BASE_LEVEL:
            cells = [(x, y) for y in range(n2) for x in range(n2)]
        else:
            cells = sorted({(x, y) for (zz, x, y) in tiles if zz == z}, key=lambda c: (c[1], c[0]))
        cnt = 0
        for (x, y) in cells:
            path = tiles.get((z, x, y))
            if path:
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
            flat = classify(im)
            if flat:
                under, sd = underlying(shown, z, x, y)
                if under is not None and sd <= FLAT + 1 and np.abs(np.asarray(under) - np.asarray(im, dtype=float).mean(axis=(0, 1))).max() <= SAME:
                    stats['skipped'] += 1   # 아래 그림과 거의 같은 색 — 깔지 않아도 같아요
                    cnt += 1
                    continue
                shown[(z, x, y)] = np.asarray(im, dtype=float).mean(axis=(0, 1))
                parts.append(tile_el(z, x, y, 'rect', flat)); stats['rect'] += 1
            else:
                shown[(z, x, y)] = np.asarray(im, dtype=np.uint8)
                if raw is None:
                    buf = io.BytesIO(); im.save(buf, 'WEBP', lossless=True, quality=100, method=6); raw = buf.getvalue()
                parts.append(tile_el(z, x, y, 'img', (mime, raw))); stats['img'] += 1; stats['img_bytes'] += len(raw)
            cnt += 1
        stats['levels'][z] = cnt
    fw = round(WORLD * FEATHER)
    grad = ''.join('<linearGradient id="%s" x1="%d" y1="%d" x2="%d" y2="%d"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></linearGradient>' % (i, *xy, SEA, SEA)
                   for i, xy in (('fl', (0, 0, 1, 0)), ('fr', (1, 0, 0, 0)), ('ft', (0, 0, 0, 1)), ('fb', (0, 1, 0, 0))))
    feather = ('<defs>' + grad + '</defs>'
               '<rect width="%d" height="%d" fill="url(#fl)"/><rect x="%d" width="%d" height="%d" fill="url(#fr)"/><rect width="%d" height="%d" fill="url(#ft)"/><rect y="%d" width="%d" height="%d" fill="url(#fb)"/>'
               % (fw, WORLD, WORLD - fw, fw, WORLD, WORLD, fw, WORLD - fw, WORLD, fw))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" shape-rendering="geometricPrecision">\n' % (WORLD, WORLD, SIZE, SIZE)
           + '<rect width="%d" height="%d" fill="#000"/>\n' % (WORLD, WORLD) + '\n'.join(parts) + '\n' + feather + '\n</svg>')
    return svg, stats


def main(argv=None):
    ap = argparse.ArgumentParser(description='지도 타일 → 원본 그대로 쌓은 SVG')
    ap.add_argument('tiles', help='타일 폴더(<단계>_<가로>_<세로>.jpg)')
    ap.add_argument('output', nargs='?', default='')
    ap.add_argument('--base', default='content/map/source/main-1024.webp', help='단계 2 의 빠진 칸을 채울 기본 그림(무손실)')
    ap.add_argument('--embed', default='', help='만든 SVG 를 map-art.js 에 이 지도 id 의 그림으로 넣어요')
    a = ap.parse_args(argv)
    if not a.output and not a.embed:
        ap.error('출력 .svg 나 --embed 중 하나는 있어야 해요')
    svg, stats = build(a.tiles, a.base)
    kb = len(svg.encode('utf-8')) / 1024
    if a.output:
        with open(a.output, 'w', encoding='utf-8') as f:
            f.write(svg)
        print('만듦: %s (%.0f KB)' % (a.output, kb))
    if a.embed:
        T.embed(svg, a.embed)
        print('넣음: %s [%s] (SVG %.0f KB)' % (T.ART_JS, a.embed, kb))
    print('단계별 타일', stats['levels'], '· 그림 %d장(%.0f KB) · 한 가지 색 %d칸(아래와 같아서 뺀 칸 %d) · 기본 그림에서 자른 칸 %d' % (stats['img'], stats['img_bytes'] / 1024, stats['rect'], stats['skipped'], stats['base_crop']))


if __name__ == '__main__':
    main()
