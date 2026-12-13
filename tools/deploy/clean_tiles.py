#!/usr/bin/env python3
"""지도 타일(<단계>_<가로>_<세로>.jpg)의 잡티를 지우고 모서리를 매끈하게 다듬어 2배 크기(512px) webp 로 저장해요.

원본 타일은 해상도가 낮고 JPEG 잡티(바둑판 무늬)가 있어서, 크게 확대하면 모서리가 계단처럼 거칠고 가는 선이 점선처럼 끊겨 보여요.
이 도구는 타일 하나마다 (이웃 타일의 가장자리 16px 를 이어 붙여 경계가 끊기지 않게 한 뒤)
  1) 잡티 제거(fastNlMeans) → 2) 4배로 키움(bicubic) → 3) 살짝 번지게 한 뒤 국소 최소·최대 사이로 되돌려 모서리를 또렷하게(snap)
  → 4) 2배 크기로 줄여(INTER_AREA) → 5) 손실 webp 로 저장해요. 잡티가 없어서 원본 jpg 와 비슷하거나 더 작은 용량이에요.
결과는 --out 폴더에 `<단계>_<가로>_<세로>.webp`(512×512)로 쌓이고, tile_map.py 가 같은 칸의 원본 jpg 대신 깔아요(`--clean`).
원본 jpg 는 그대로 두니까, 폴더를 지우면 원래대로 돌아가요.

사용: python3 tools/deploy/clean_tiles.py content/map/source/tiles/main content/map/source/tiles/main-clean --box 6 15 13 17 15
      (--box 단계 가로0 세로0 가로1 세로1: 그 범위 칸만. 안 주면 폴더의 모든 jpg)
"""
import argparse
import io
import os
import re
import sys

import cv2
import numpy as np
from PIL import Image

TILE_PX = 256
PAD = 16             # 이웃 타일에서 이어 붙이는 가장자리(원본 픽셀)
SCALE = 4            # 안에서 키우는 배수
OUT_SCALE = 2        # 저장하는 배수(512px)
QUALITY = 92
TILE_RE = re.compile(r'^(\d+)_(\d+)_(\d+)\.(?:jpe?g|png)$', re.I)


def snap_upscale(rgb, scale=SCALE, denoise=4, sigma=2.0, k=9, gain=3.0, thr=6.0):
    """RGB(uint8) → 잡티 제거 + scale 배 확대 + 모서리를 매끈하게. 번진 그림의 국소 최소·최대 사이에서 값을 다시 벌려 또렷하게 만들고(평평한 곳은 그대로 둬요), 가는 선은 지켜요."""
    if denoise:
        rgb = cv2.fastNlMeansDenoisingColored(np.ascontiguousarray(rgb), None, denoise, denoise, 5, 15)
    up = cv2.resize(rgb, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC).astype(np.float32)
    out = np.empty_like(up)
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    for c in range(3):
        b = cv2.GaussianBlur(up[:, :, c], (0, 0), sigma)
        lo = cv2.erode(b, ker)
        hi = cv2.dilate(b, ker)
        rng = hi - lo
        t = (b - lo) / np.maximum(rng, 1e-3)
        sharp = lo + np.clip((t - 0.5) * gain + 0.5, 0, 1) * rng
        w = np.clip((rng - thr) / thr, 0, 1)   # 평평한 곳은 번진 값 그대로
        out[:, :, c] = b * (1 - w) + sharp * w
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def read_rgb(path):
    with Image.open(path) as im:
        return np.asarray(im.convert('RGB'))


def padded(tiles, z, x, y):
    """(z,x,y) 타일 + 사방 PAD px(이웃 타일이 있으면 그 그림, 없으면 거울처럼 이어 붙임)."""
    me = read_rgb(tiles[(z, x, y)])
    big = cv2.copyMakeBorder(me, PAD, PAD, PAD, PAD, cv2.BORDER_REFLECT_101)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if (dx, dy) == (0, 0) or (z, x + dx, y + dy) not in tiles:
                continue
            nb = read_rgb(tiles[(z, x + dx, y + dy)])
            # 이웃 안에서 우리 쪽으로 PAD px 만큼 맞닿은 조각 → big 안의 자리
            sx = slice(0, PAD) if dx > 0 else slice(TILE_PX - PAD, TILE_PX) if dx < 0 else slice(0, TILE_PX)
            sy = slice(0, PAD) if dy > 0 else slice(TILE_PX - PAD, TILE_PX) if dy < 0 else slice(0, TILE_PX)
            tx = slice(PAD + TILE_PX, PAD + TILE_PX + PAD) if dx > 0 else slice(0, PAD) if dx < 0 else slice(PAD, PAD + TILE_PX)
            ty = slice(PAD + TILE_PX, PAD + TILE_PX + PAD) if dy > 0 else slice(0, PAD) if dy < 0 else slice(PAD, PAD + TILE_PX)
            big[ty, tx] = nb[sy, sx]
    return big


def clean_tile(tiles, z, x, y, quality=QUALITY):
    """타일 하나를 다듬어 webp 바이트로."""
    big = padded(tiles, z, x, y)
    up = snap_upscale(big)
    c = PAD * SCALE
    core = up[c:c + TILE_PX * SCALE, c:c + TILE_PX * SCALE]
    small = cv2.resize(core, (TILE_PX * OUT_SCALE, TILE_PX * OUT_SCALE), interpolation=cv2.INTER_AREA)
    buf = io.BytesIO()
    Image.fromarray(small).save(buf, 'WEBP', quality=quality, method=6)
    return buf.getvalue()


def load_tiles(tile_dir):
    """바로 안이나, 한 단계 하위 폴더(이름은 안 봄 — 예: tile_dir/6/6_1_2.jpg)까지 봐요."""
    out = {}
    for root, dirs, files in os.walk(tile_dir):
        if os.path.relpath(root, tile_dir) != '.':
            dirs[:] = []   # 그보다 더 깊은 폴더는 안 봐요
        for name in sorted(files):
            m = TILE_RE.match(name)
            if m:
                out[tuple(int(v) for v in m.groups())] = os.path.join(root, name)
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description='지도 타일 잡티 제거 · 모서리 매끈 · 2배 webp')
    ap.add_argument('tiles', help='원본 타일 폴더(<단계>_<가로>_<세로>.jpg)')
    ap.add_argument('out', help='다듬은 타일을 둘 폴더')
    ap.add_argument('--box', nargs=5, type=int, metavar=('Z', 'X0', 'Y0', 'X1', 'Y1'), help='한 단계의 이 범위(끝 포함)만')
    ap.add_argument('--quality', type=int, default=QUALITY)
    a = ap.parse_args(argv)
    tiles = load_tiles(a.tiles)
    todo = sorted(tiles)
    if a.box:
        z, x0, y0, x1, y1 = a.box
        todo = [k for k in todo if k[0] == z and x0 <= k[1] <= x1 and y0 <= k[2] <= y1]
    os.makedirs(a.out, exist_ok=True)
    total_in = total_out = 0
    for (z, x, y) in todo:
        data = clean_tile(tiles, z, x, y, a.quality)
        with open(os.path.join(a.out, '%d_%d_%d.webp' % (z, x, y)), 'wb') as f:
            f.write(data)
        total_in += os.path.getsize(tiles[(z, x, y)]); total_out += len(data)
    print('다듬음 %d칸 · 원본 jpg %.0f KB → webp %.0f KB' % (len(todo), total_in / 1024, total_out / 1024))


if __name__ == '__main__':
    sys.exit(main())
