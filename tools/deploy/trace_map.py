#!/usr/bin/env python3
"""지도 비트맵(webp·png)을 벡터(SVG)로 바꿔요 — 확대해도 깨지지 않는 NAPS 지도용.

  python3 tools/deploy/trace_map.py content/map/source/NTE_img_MapArt_main-1024.webp --embed main
  python3 tools/deploy/trace_map.py <입력 그림> <출력 .svg> [--thresholds …] [--tol 0.3] [--bright 1.5] [--size 4096] [--blur 0.6] [--sharpen 3] [--denoise 3] [--csmooth 1.5] [--roads 56] [--bld-gain 0.35] [--min-area 1.0]

  --embed <지도 id> : 만든 SVG 를 apps/web/src/shared/assets/map-art.js 에 그 id 의 그림으로 넣어요(다른 지도 그림은 그대로 둬요). 출력 .svg 는 안 줘도 돼요.

방법(색 단계 겹쳐 그리기): 그림의 밝기를 단계(기본 28단계, --thresholds)로 나누고, 단계마다 「그 밝기 이상인 곳」의 윤곽선을 따서(marching squares, 소수점 위치까지)
어두운 단계부터 차례로 겹쳐 칠해요. 흐린 선·건물 윤곽까지 남도록 어두운 쪽 단계를 촘촘하게 뒀어요. 윤곽선은 곡선(3차 베지어)으로 이어서 확대해도 각지지 않게 하고, 꺾이는 모서리(건물·교차로)는 그대로 둬요.
- 조각 그림이 원래 1024px 비트맵이라 윤곽의 위치는 그 해상도 안에서만 정확해요. 선이 매끄럽게 확대될 뿐, 없던 자세한 모양이 생기지는 않아요.
- 더 자세한 곳은 높은 확대 단계 타일(<단계>_<가로>_<세로>.jpg, 256×256, 단계 3 이상)을 content/map/source/tiles/<지도 id>/ 에 넣으세요(--tiles 로 폴더를 바꿀 수도 있어요).
  타일이 있는 곳만 따로 벡터로 따서 기본 지도 위에 얹고, 가장자리는 서서히 섞어요(--patch-feather). 빠진 칸은 아래 단계 그림을 키워 채워요.
- 색은 --bright 배만큼 밝게 구워 넣어요(원본 지도가 어두운 판이라). 1 이면 원본 밝기.
- 쓰는 것: numpy · scipy · scikit-image · Pillow (설치 안 하고 있는 것만 써요).
"""
import argparse
import base64
import math
import os
import re
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter, median_filter, minimum_filter
from skimage.measure import find_contours, approximate_polygon


def kmeans_1d(values, weights, k, iters=60):
    """밝기(0~255) 히스토그램을 가중치로 쓰는 1차원 k-평균. 빈 칸 없이 고르게 나뉘도록 분위로 시작해요."""
    order = np.argsort(values)
    v, w = values[order].astype(float), weights[order].astype(float)
    cum = np.cumsum(w) / w.sum()
    # 시작점: 어두운 쪽에 몰린 분포라서 로그 간격으로 흩어 놓아요(바다 · 땅 · 건물 · 길이 각각 한 단계씩 갖게)
    c = np.unique(np.quantile(v, np.linspace(0.0, 1.0, k)))
    c = np.unique(np.concatenate([c, np.geomspace(max(v.min(), 1), max(v.max(), 2), k)]))
    c = c[np.linspace(0, len(c) - 1, k).round().astype(int)]
    for _ in range(iters):
        idx = np.abs(v[:, None] - c[None, :]).argmin(axis=1)
        nc = np.array([np.average(v[idx == j], weights=w[idx == j]) if np.any(idx == j) else c[j] for j in range(k)])
        if np.allclose(nc, c, atol=1e-3):
            break
        c = nc
    return np.sort(c)


def steepen(gray, k=2.5, gate=28.0):
    """굵은 가장자리(길·큰 건물)의 번진 경계를 가파르게 — 확대했을 때 가장자리가 또렷하도록.
    3×3 안의 최저·최고 밝기 사이에서 S자 곡선으로 밀어요. 밝기 차이가 gate 아래인 흐린 선·건물 윤곽은 그대로 둬요."""
    lo, hi = minimum_filter(gray, size=3), maximum_filter(gray, size=3)
    rng = np.maximum(hi - lo, 1e-6)
    t = np.clip((gray - lo) / rng, 0, 1)
    t2 = 0.5 + 0.5 * np.tanh(k * (t - 0.5)) / np.tanh(k * 0.5)
    wgt = np.clip((rng - gate) / gate, 0, 1)
    return gray + wgt * (lo + t2 * rng - gray)


def corner_flags(p, deg):
    """각 점에서 꺾인 각이 deg 도를 넘으면 모서리(True)."""
    n = len(p)
    a = p - np.roll(p, 1, axis=0)
    b = np.roll(p, -1, axis=0) - p
    na, nb = np.linalg.norm(a, axis=1), np.linalg.norm(b, axis=1)
    cos = np.einsum('ij,ij->i', a, b) / np.maximum(na * nb, 1e-9)
    return np.degrees(np.arccos(np.clip(cos, -1, 1))) > deg


def num(v, prev_digit):
    """정수 v 를 path 에 쓸 글자로: 음수는 '-' 가 구분자 노릇을 하고, 양수는 앞 숫자와 붙지 않게 공백을 넣어요."""
    t = str(int(v))
    return t if (t[0] == '-' or not prev_digit) else ' ' + t


def emit(cmd, nums, state):
    """path 명령 cmd(c · l)와 숫자들을 이어 붙여요. 같은 명령이 이어지면 글자를 생략해요(SVG 규칙)."""
    out = ''
    if state['cmd'] != cmd:
        out += cmd
        state['cmd'] = cmd
        state['digit'] = False
    for v in nums:
        t = num(v, state['digit'])
        out += t
        state['digit'] = True
    return out


def smooth_path(p, corner_deg, k):
    """닫힌 점 목록 p(마지막 점 = 처음 점 아님; 픽셀 단위) → SVG path(좌표를 k 배 해서 정수로, 상대 좌표).
    모서리가 아닌 곳은 Catmull-Rom 곡선(3차 베지어), 모서리는 꺾어요."""
    n = len(p)
    if n < 3:
        return ''
    cor = corner_flags(p, corner_deg)
    q = p * k
    r = np.round(q)
    st = {'cmd': 'M', 'digit': False}
    out = 'M' + str(int(r[0][0])) + ' ' + str(int(r[0][1]))
    st['digit'] = True
    for i in range(n):
        p0, p1, p2, p3 = q[(i - 1) % n], q[i], q[(i + 1) % n], q[(i + 2) % n]
        r1, r2 = r[i], r[(i + 1) % n]
        t1 = np.zeros(2) if cor[i] else (p2 - p0) / 6.0
        t2 = np.zeros(2) if cor[(i + 1) % n] else (p3 - p1) / 6.0
        if not t1.any() and not t2.any():
            out += emit('l', [r2[0] - r1[0], r2[1] - r1[1]], st)
        else:
            c1, c2 = np.round(p1 + t1), np.round(p2 - t2)
            out += emit('c', [c1[0] - r1[0], c1[1] - r1[1], c2[0] - r1[0], c2[1] - r1[1], r2[0] - r1[0], r2[1] - r1[1]], st)
    return out + 'z'


def area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def contour_paths(g, level, tol_long, tol_short, pad, k, min_area, csmooth, corner):
    """배열 g 에서 밝기 level 의 닫힌 윤곽선들을 SVG path 조각 목록으로(좌표 k 배 정수)."""
    d = []
    for c in find_contours(g, level):
        if len(c) < 4 or not np.allclose(c[0], c[-1]):
            continue
        if csmooth > 0 and len(c) > 12:   # 윤곽선 자체의 픽셀 단위 울퉁불퉁함을 눌러요(닫힌 곡선이라 끝을 이어서)
            c = gaussian_filter1d(c[:-1], csmooth, axis=0, mode='wrap'); c = np.vstack([c, c[:1]])
        c = approximate_polygon(c, tol_long if len(c) > 120 else tol_short)[:-1]
        if len(c) < 3:
            continue
        q = np.stack([c[:, 1] - pad + 0.5, c[:, 0] - pad + 0.5], axis=1)   # (열, 행) → (x, y), 픽셀 가운데 → 픽셀 모서리 기준
        if area(q) < min_area:
            continue
        d.append(smooth_path(q, corner, k))
    return d


def trace(path_in, levels=10, tol=0.3, bright=1.5, size=4096, blur=0.7, min_area=1.2, corner=48.0, thresholds=None, blur_low=1.0, soft_below=14.0, tol_soft=0.55, sharpen=0.0, feather=0.0, denoise=0.0, median=0, csmooth=0.0, denoise_from=22.0, hi_gain=0.0, roads=0.0, bld_gain=0.0, tile_dir='', patch_opts=None):
    im = Image.open(path_in).convert('RGB')
    rgb = np.asarray(im).astype(float)
    h, w = rgb.shape[:2]
    gray = rgb.mean(axis=2)
    gray_raw = gray
    if denoise > 0:   # JPEG 잡티(8×8 블록 얼룩)가 건물 안의 얼룩 무늬로 따라오지 않게, 가장자리는 지키는 잡티 제거
        import cv2
        gray = cv2.fastNlMeansDenoising(np.clip(gray.round(), 0, 255).astype(np.uint8), None, denoise, 5, 21).astype(float)
    if median > 1:
        gray = median_filter(gray, size=int(median), mode='nearest')
    hist = np.bincount(np.clip(gray.round().astype(int), 0, 255).ravel(), minlength=256)
    vals = np.arange(256)[hist > 0]
    if thresholds:
        thr = np.array(sorted(thresholds), dtype=float)
        cent = np.concatenate([[thr[0] / 2.0], (thr[:-1] + thr[1:]) / 2.0, [(thr[-1] + gray.max()) / 2.0]])
    else:
        cent = kmeans_1d(vals, hist[hist > 0], levels)
        thr = (cent[:-1] + cent[1:]) / 2.0
    sg = lambda a: steepen(a, sharpen) if sharpen else a
    sgray, sgray_raw = sg(gray), sg(gray_raw)
    near = None
    if roads > 0:
        # 길 분리: 길(밝은 곳)은 따로 한 겹으로 또렷하게 그리고, 건물·땅 단계는 「길을 주변 값으로 메운 그림」에서 따요.
        # 그래야 길 가장자리의 번진 경계가 건물 단계의 겹겹이 테두리(흐릿한 후광)로 남지 않아요.
        from scipy.ndimage import binary_dilation
        near = binary_dilation(gaussian_filter(gray_raw, blur) >= roads * 0.9, iterations=2)
        wgt = (~near).astype(float)

        def fill(a):
            out, miss = a.copy(), near.copy()
            for sig in (3.0, 8.0, 20.0):
                num, den = gaussian_filter(a * wgt, sig), gaussian_filter(wgt, sig)
                ok = miss & (den > 0.02)
                out[ok] = num[ok] / den[ok]
                miss &= ~ok
            out[miss] = np.median(a[~near])
            return out
        sgray_road, sgray, sgray_raw = steepen(gray_raw, max(sharpen, 4.0)), fill(sgray), fill(sgray_raw)   # 길 겹은 잡티 제거 없이(얇은 길의 꼭대기를 안 깎게) 가파르게
    # 단계별 색: 그 단계에 속한 픽셀의 평균 색
    band = np.digitize(gray_raw, thr)   # 잡티 제거 전 밝기로 나눠야 길(얇고 밝은 선)의 진짜 밝기가 색에 담겨요
    colors = []
    for j in range(len(cent)):
        m = (band == j) if near is None else ((band == j) & ~near)
        colors.append(rgb[m].mean(axis=0) if m.any() else np.array([cent[j]] * 3))
    # 얇고 밝은 길은 흐림·잡티 제거에서 꼭대기가 깎여 원본보다 어두워져요 → 밝은 단계(40 → 78)일수록 색을 hi_gain 비율까지 올려 맞춰요
    for j in range(1, len(cent)):
        t = thr[j - 1]   # 건물 단계(18 → 40)는 bld_gain 비율까지 밝혀 땅과 구분되게 해요
        colors[j] = np.clip(colors[j] * (1.0 + hi_gain * float(np.clip((t - 40.0) / 38.0, 0, 1)) + bld_gain * float(np.clip((t - 18.0) / 22.0, 0, 1))), 0, 255 / max(bright, 1e-9))
    pad = 3
    def padded(sig, src):
        g = np.pad(gaussian_filter(src, sig), pad, mode='edge')
        g[:pad, :] = g[-pad:, :] = cent[0]   # 그림 밖은 가장 어두운 단계로 둬서 윤곽이 닫혀요
        g[:, :pad] = g[:, -pad:] = cent[0]
        return g
    # 잡티 제거본은 건물·길 단계(denoise_from 이상)에만 써요 — 아주 흐린 지형선·건물 윤곽(그 아래 단계)은 잡티 제거가 지워 버려서 원래 밝기로 따요
    g_fine, g_fine_raw, g_soft = padded(blur, sgray), padded(blur, sgray_raw), padded(blur_low, sgray_raw)
    k = 10   # 좌표를 10 배 해서 정수로 적어요(0.1 픽셀 단위) — 글자 수가 크게 줄어요
    hexc = lambda c: '#%02x%02x%02x' % tuple(int(min(255, round(x * bright))) for x in c)
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" shape-rendering="geometricPrecision">' % (w * k, h * k, size, round(size * h / w)),
             '<rect width="%d" height="%d" fill="%s"/>' % (w * k, h * k, hexc(colors[0]))]
    stats = []
    def paths(g, level, tol_):
        return contour_paths(g, level, tol_, tol, pad, k, min_area, csmooth, corner)
    for j in range(1, len(cent)):
        soft = thr[j - 1] < soft_below   # 어두운 바다·땅 빛번짐은 흐림을 더 줘서 윤곽이 울퉁불퉁하지 않게
        d = paths(g_soft if soft else (g_fine if thr[j - 1] >= denoise_from else g_fine_raw), thr[j - 1], tol_soft if soft else tol)
        if d:
            parts.append('<path fill="%s" fill-rule="evenodd" d="%s"/>' % (hexc(colors[j]), ''.join(d)))
        stats.append((j, round(float(cent[j]), 1), len(d)))
    if roads > 0:   # 길: 맨 위에 한 겹, 반쯤 밝아지는 자리(roads)에서 딱 잘라 가장자리가 또렷해요
        d = paths(padded(min(blur, 0.45), sgray_road), roads, tol)
        core = gray_raw >= roads + 18
        rc = rgb[core].mean(axis=0) * (1.0 + 0.25 * hi_gain) if core.any() else np.array([cent[-1]] * 3)
        if d:
            parts.append('<path fill="%s" fill-rule="evenodd" d="%s"/>' % (hexc(rc), ''.join(d)))
        stats.append(('road', round(float(roads), 1), len(d)))
    patch_info = []
    if tile_dir:   # 자세한 조각(높은 확대 단계 타일)을 기본 지도 위에 얹어요 — 지도 가장자리 번짐보다 아래에
        frag, patch_info = patch_svg(tile_dir, rgb, w * k, bright=bright, bld_gain=bld_gain, hi_gain=hi_gain, **(patch_opts or {}))
        if frag:
            parts.append(frag)
    if feather > 0:   # 그림 네 가장자리를 바다색으로 번지게 해서 그림 끝과 빈 공간 사이의 줄이 안 보이게(화면 쪽 CSS 가림 대신 그림에 구워요)
        fw, fh, sea = round(w * k * feather), round(h * k * feather), hexc(colors[0])
        parts.append('<defs>' + ''.join('<linearGradient id="%s" x1="%d" y1="%d" x2="%d" y2="%d"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></linearGradient>' % (i, *xy, sea, sea)
                                         for i, xy in (('fl', (0, 0, 1, 0)), ('fr', (1, 0, 0, 0)), ('ft', (0, 0, 0, 1)), ('fb', (0, 1, 0, 0)))) + '</defs>')
        parts.append('<rect width="%d" height="%d" fill="url(#fl)"/><rect x="%d" width="%d" height="%d" fill="url(#fr)"/><rect width="%d" height="%d" fill="url(#ft)"/><rect y="%d" width="%d" height="%d" fill="url(#fb)"/>'
                     % (fw, h * k, w * k - fw, fw, h * k, w * k, fh, h * k - fh, w * k, fh))
    parts.append('</svg>')
    return '\n'.join(parts), cent, stats + [('patch', p['level'], p['cells'], p['paths']) for p in patch_info]


# ── 자세한 조각(높은 확대 단계 타일) 얹기 ────────────────────────────────────────────────────────
# 타일 이름은 <확대 단계>_<가로 칸>_<세로 칸>.jpg(256×256). 확대 단계 z 에서는 세상이 2^z × 2^z 칸이에요. 기본 그림(1024px)은 단계 2(4×4칸).
# 단계 3 이상 타일이 있는 곳만 따로 벡터로 따서(자세한 조각) 기본 지도 위에 얹고, 가장자리는 서서히 섞어서 이음새가 안 보이게 해요.
BASE_LEVEL = 2
TILE_PX = 256
TILE_RE = re.compile(r'^(\d+)_(\d+)_(\d+)\.(?:jpe?g|png|webp)$', re.I)
PATCH_THRESHOLDS = '6.5,27,36.5,42.5,64'   # 바다 | 땅(빗금 무늬는 이 아래) | 건물 세 톤 | 길
PATCH_FEATHER = 64.0   # 조각 가장자리를 섞는 폭(지도 단위 = 기본 그림 6.4픽셀)
PATCH_TOL = 0.8        # 조각 윤곽선 단순화 허용 오차(조각 픽셀) — 타일이 수백 장이어도 지도 그림이 아티팩트 한도(16MB)에 들어오게
PATCH_MIN_AREA = 4.0   # 이보다 작은 조각 얼룩은 버려요(제곱 픽셀)


def load_tiles(tile_dir):
    """폴더의 {(z, x, y): 파일 경로} — 단계 3 이상만(2 이하는 기본 그림이 이미 담고 있어요)."""
    tiles = {}
    if tile_dir and os.path.isdir(tile_dir):
        for name in sorted(os.listdir(tile_dir)):
            m = TILE_RE.match(name)
            if m and int(m.group(1)) > BASE_LEVEL:
                z, x, y = (int(v) for v in m.groups())
                if x < 2 ** z and y < 2 ** z:
                    tiles[(z, x, y)] = os.path.join(tile_dir, name)
    return tiles


def tile_groups(cells):
    """한 단계에서 가로·세로로 이어진 칸 덩어리들 → 덩어리마다 (x0, y0, x1, y1)(끝은 포함 안 함)."""
    left, out = set(cells), []
    while left:
        stack, comp = [left.pop()], []
        while stack:
            x, y = stack.pop()
            comp.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n in left:
                    left.discard(n)
                    stack.append(n)
        xs, ys = [c[0] for c in comp], [c[1] for c in comp]
        out.append((min(xs), min(ys), max(xs) + 1, max(ys) + 1))
    return sorted(out, key=lambda b: (b[1], b[0]))


def compose(level, x0, y0, x1, y1, tiles, base_rgb):
    """단계 level 의 칸 [x0,x1)×[y0,y1) 을 한 장(RGB, float)으로 — 타일이 있으면 그걸, 없는 칸은 한 단계 아래 그림을 2배 키워서 채워요."""
    out = np.zeros(((y1 - y0) * TILE_PX, (x1 - x0) * TILE_PX, 3), dtype=np.float32)   # 큰 덩어리는 수천만 픽셀이라 float32 로(메모리 절반)
    hole = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            p = tiles.get((level, x, y))
            if p:
                out[(y - y0) * TILE_PX:(y - y0 + 1) * TILE_PX, (x - x0) * TILE_PX:(x - x0 + 1) * TILE_PX] = np.asarray(Image.open(p).convert('RGB').resize((TILE_PX, TILE_PX)), dtype=np.float32)
            else:
                hole.append((x, y))
    if hole:
        px0, py0, px1, py1 = x0 // 2, y0 // 2, (x1 + 1) // 2, (y1 + 1) // 2
        if level - 1 == BASE_LEVEL:
            up = base_rgb[py0 * TILE_PX:py1 * TILE_PX, px0 * TILE_PX:px1 * TILE_PX]
        else:
            up = compose(level - 1, px0, py0, px1, py1, tiles, base_rgb)
        big = np.asarray(Image.fromarray(np.clip(up, 0, 255).astype(np.uint8)).resize((up.shape[1] * 2, up.shape[0] * 2), Image.BICUBIC), dtype=np.float32)
        for x, y in hole:
            oy, ox = (y - 2 * py0) * TILE_PX, (x - 2 * px0) * TILE_PX
            out[(y - y0) * TILE_PX:(y - y0 + 1) * TILE_PX, (x - x0) * TILE_PX:(x - x0 + 1) * TILE_PX] = big[oy:oy + TILE_PX, ox:ox + TILE_PX]
    return out


def trace_patch(rgb, thresholds, kk, bright=1.5, blur=0.7, tol=0.25, csmooth=1.2, corner=48.0, min_area=2.0, bld_gain=0.35, hi_gain=0.18, median=3):
    """조각 한 장(RGB)을 색 단계 겹쳐 그리기로 따요 → (바다색 hex, [(색 hex, path d), …]). 좌표는 조각 픽셀 × kk 정수."""
    from scipy.ndimage import median_filter as med
    rgb = np.asarray(rgb, dtype=np.float32)
    gray_raw = rgb.mean(axis=2)
    gray = med(gray_raw, size=median, mode='nearest') if median > 1 else gray_raw
    thr = np.array(sorted(thresholds), dtype=float)
    band = np.digitize(gray_raw, thr)
    flat = np.abs(gray_raw - gaussian_filter(gray_raw, 1.5)) < 4.0   # 가장자리에 걸린 픽셀(밝기 섞임)은 빼고 색을 재요
    colors = []
    for j in range(len(thr) + 1):
        m = (band == j) & flat
        if not m.any():
            m = band == j
        colors.append(np.median(rgb[m], axis=0) if m.any() else np.array([gray_raw.mean()] * 3))
    for j in range(1, len(colors)):   # 기본 지도와 같은 밝기 보정(건물 단계는 땅과 구분되게, 길은 살짝 밝게)
        t = thr[j - 1]
        colors[j] = np.clip(colors[j] * (1.0 + hi_gain * float(np.clip((t - 40.0) / 38.0, 0, 1)) + bld_gain * float(np.clip((t - 18.0) / 22.0, 0, 1))), 0, 255 / max(bright, 1e-9))
    pad = 3
    g = np.pad(gaussian_filter(gray, blur), pad, mode='edge')
    g[:1, :] = g[-1:, :] = 0.0   # 맨 바깥 한 줄은 가장 어둡게 — 가장자리에 닿은 모양도 닫힌 윤곽이 돼요(바깥 3픽셀은 가림막이 잘라 내요)
    g[:, :1] = g[:, -1:] = 0.0
    hexc = lambda c: '#%02x%02x%02x' % tuple(int(min(255, round(x * bright))) for x in c)
    out = []
    for j in range(1, len(colors)):
        d = contour_paths(g, thr[j - 1], tol, tol, pad, kk, min_area, csmooth, corner)
        if d:
            out.append((hexc(colors[j]), ''.join(d)))
    return hexc(colors[0]), out


def patch_svg(tile_dir, base_rgb, world_w, bright=1.5, thresholds=None, bld_gain=0.35, hi_gain=0.18, feather=PATCH_FEATHER, blur=0.7, csmooth=1.2, tol=PATCH_TOL, min_area=PATCH_MIN_AREA):
    """타일 폴더 → 기본 지도 위에 얹을 SVG 조각들(문자열)과 요약. 낮은 단계부터 차례로 얹어서 높은 단계가 맨 위에 와요."""
    tiles = load_tiles(tile_dir)
    if not tiles:
        return '', []
    thr = thresholds or [float(x) for x in PATCH_THRESHOLDS.split(',')]
    defs, body, info = [], [], []
    n = 0
    for z in sorted({t[0] for t in tiles}):
        for (x0, y0, x1, y1) in tile_groups({(x, y) for (zz, x, y) in tiles if zz == z}):
            rgb = compose(z, x0, y0, x1, y1, tiles, base_rgb)
            tu = world_w / 2 ** z   # 타일 한 칸의 지도 단위 크기
            pxu = tu / TILE_PX      # 조각 픽셀 한 칸의 지도 단위 크기
            kk = max(1, int(math.ceil(pxu / 0.25)))   # 좌표 한 눈금 ≈ 지도 단위 0.25 (화면 확대 4배에서도 1픽셀 안쪽)
            sea, layers = trace_patch(rgb, thr, kk, bright=bright, blur=blur, tol=tol, csmooth=csmooth, min_area=min_area, bld_gain=bld_gain, hi_gain=hi_gain)
            shape = rgb.shape
            del rgb   # 큰 덩어리가 다음 덩어리와 한꺼번에 메모리에 남지 않게
            if not layers:   # 땅·바다뿐인 조각은 기본 지도와 다를 게 없어요 — 얹지 않아요
                continue
            ox, oy, w, h = x0 * tu, y0 * tu, (x1 - x0) * tu, (y1 - y0) * tu
            fe = min(feather, 0.15 * min(w, h))
            fo = fe / w, fe / h
            defs.append('<linearGradient id="ph%d"><stop offset="0" stop-color="#000"/><stop offset="%.4f" stop-color="#fff"/><stop offset="%.4f" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' % (n, fo[0], 1 - fo[0]))
            defs.append('<linearGradient id="pv%d" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="%.4f" stop-color="#fff"/><stop offset="%.4f" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' % (n, fo[1], 1 - fo[1]))
            for tag, gid in (('h', 'ph'), ('v', 'pv')):
                defs.append('<mask id="pm%s%d" maskUnits="userSpaceOnUse" x="%s" y="%s" width="%s" height="%s"><rect x="%s" y="%s" width="%s" height="%s" fill="url(#%s%d)"/></mask>'
                            % (tag, n, _f(ox), _f(oy), _f(w), _f(h), _f(ox), _f(oy), _f(w), _f(h), gid, n))
            sc = pxu / kk
            body.append('<g mask="url(#pmv%d)"><g mask="url(#pmh%d)"><g transform="translate(%s %s) scale(%s)"><rect width="%d" height="%d" fill="%s"/>%s</g></g></g>'
                        % (n, n, _f(ox), _f(oy), '%.6f' % sc, shape[1] * kk, shape[0] * kk, sea,
                           ''.join('<path fill="%s" fill-rule="evenodd" d="%s"/>' % (c, d) for c, d in layers)))
            info.append({'level': z, 'cells': (x0, y0, x1, y1), 'size_px': (shape[1], shape[0]), 'kk': kk, 'layers': len(layers), 'paths': sum(d.count('M') for _, d in layers)})
            n += 1
    if not body:
        return '', []
    return '<defs>' + ''.join(defs) + '</defs>' + ''.join(body), info


def _f(v):
    """지도 단위 숫자 → 짧은 글자(정수면 소수점 없이)."""
    return ('%d' % v) if float(v).is_integer() else ('%.3f' % v).rstrip('0').rstrip('.')


THRESHOLDS = '3,5,7,9,11,14.5,16,17.5,19,21,23,25,27,29,31,34,37,40,44,48,53,58,64,70,78,86,92,97'
ROAD_THRESHOLDS = '3,5,7,9,11,14.5,16,17.5,19,21,24,28,33,39,46'   # --roads 일 때(건물·땅 단계). 길은 따로 한 겹
ART_JS = 'apps/web/src/shared/assets/map-art.js'


def embed(svg, map_id, js_path=ART_JS):
    """map-art.js 의 NM_ART 에서 map_id 칸만 이 SVG(data URI)로 바꿔요."""
    import json
    import os
    import re
    art = {}
    if os.path.exists(js_path):
        m = re.search(r'var NM_ART = (\{.*\});', open(js_path, encoding='utf-8').read(), re.S)
        if m:
            art = json.loads(m.group(1))
    raw = svg.encode('utf-8')
    art[map_id] = 'data:image/svg+xml;base64,' + base64.b64encode(raw).decode('ascii')
    # 사이트용 파일 이름표(apps/web/inline-names.json)도 새 그림의 해시로 맞춰요(이름은 NTE_img_MapArt_<지도 id>)
    import hashlib
    names_path = os.path.join(os.path.dirname(os.path.abspath(js_path)), '..', '..', '..', 'inline-names.json')
    if os.path.exists(names_path):
        names = json.load(open(names_path, encoding='utf-8'))
        want = 'NTE_img_MapArt_' + map_id
        names = {k: v for k, v in names.items() if v != want}
        names[hashlib.sha256(raw).hexdigest()[:20]] = want
        with open(names_path, 'w', encoding='utf-8') as f:
            f.write(json.dumps(names, ensure_ascii=False, indent=1) + '\n')
    head = '// 지도 그림(자동 생성 — tools/deploy/trace_map.py --embed 로 만들어요). 지도 id → data URI.\n// 그림 원본 비트맵은 content/map/source/ 에 있어요. 직접 고치지 마세요.\n'
    with open(js_path, 'w', encoding='utf-8') as f:
        f.write(head + 'var NM_ART = ' + json.dumps(art, ensure_ascii=False, indent=2) + ';\n')


def main(argv=None):
    ap = argparse.ArgumentParser(description='지도 비트맵 → 벡터(SVG)')
    ap.add_argument('input')
    ap.add_argument('output', nargs='?', default='')
    ap.add_argument('--embed', default='', help='만든 SVG 를 map-art.js 에 이 지도 id 의 그림으로 넣어요')
    ap.add_argument('--levels', type=int, default=10, help='밝기 단계 수(--thresholds 를 비우면 이 수만큼 k-평균으로 나눠요)')
    ap.add_argument('--thresholds', default='', help='밝기 경계를 직접 정해요(쉼표). 흐린 선·건물 윤곽을 살리려고 어두운 쪽을 촘촘하게 뒀어요')
    ap.add_argument('--tol', type=float, default=0.3, help='윤곽 단순화 허용 오차(픽셀)')
    ap.add_argument('--bright', type=float, default=1.5, help='색을 밝게 구워 넣는 배수(1 = 원본)')
    ap.add_argument('--size', type=int, default=4096, help='SVG 가로 크기(px) — 화면에서 확대 한계를 정해요(세로는 비율대로)')
    ap.add_argument('--blur', type=float, default=0.6, help='JPEG 잡티를 누르는 흐림(픽셀)')
    ap.add_argument('--blur-low', type=float, default=1.0, help='어두운 구간(--soft-below 미만)의 흐림 — 바다·땅 경계의 빛번짐을 매끈하게')
    ap.add_argument('--soft-below', type=float, default=14.0, help='이 밝기 경계보다 어두운 쪽은 흐림 · 허용 오차를 크게')
    ap.add_argument('--sharpen', type=float, default=3.0, help='굵은 가장자리를 또렷하게(S자 곡선 세기, 0 = 안 함, 보통 2~3)')
    ap.add_argument('--feather', type=float, default=0.04, help='네 가장자리를 바다색으로 번지게 할 폭(그림 너비의 비율, 0 = 안 함)')
    ap.add_argument('--denoise', type=float, default=3.0, help='잡티 제거 세기(0 = 안 함, 보통 2~5)')
    ap.add_argument('--median', type=int, default=0, help='메디안 필터 크기(0 = 안 함, 3 이면 3×3)')
    ap.add_argument('--csmooth', type=float, default=1.5, help='윤곽선 매끈하게(점 몇 개 폭으로 흐리기, 0 = 안 함, 보통 1~2)')
    ap.add_argument('--denoise-from', type=float, default=22.0, help='잡티 제거본을 쓰기 시작하는 밝기 경계(그보다 어두운 흐린 선은 원래 밝기로)')
    ap.add_argument('--hi-gain', type=float, default=0.18, help='밝은 단계(길) 색을 더 밝게 맞추는 비율(0 = 안 함)')
    ap.add_argument('--roads', type=float, default=56.0, help='길을 따로 또렷하게 그릴 밝기 경계(0 = 안 함, 기본 56). 주면 그 아래 단계로만 건물·땅을 나눠요')
    ap.add_argument('--bld-gain', type=float, default=0.35, help='건물 단계 색을 밝게 해서 땅과 구분하는 비율(0 = 원본 그대로, 보통 0.3)')
    ap.add_argument('--min-area', type=float, default=1.0, help='이보다 작은 얼룩은 버려요(제곱 픽셀)')
    ap.add_argument('--tiles', default=None, help='높은 확대 단계 타일 폴더(<단계>_<가로>_<세로>.jpg). 안 주면 --embed 의 지도 id 로 content/map/source/tiles/<id>/ 를 봐요. 없으면 기본 지도만')
    ap.add_argument('--patch-thresholds', default=PATCH_THRESHOLDS, help='조각을 나누는 밝기 경계(쉼표) — 땅의 빗금 무늬(밝기 13~23) 위로 잡아야 무늬가 안 따라와요')
    ap.add_argument('--patch-feather', type=float, default=PATCH_FEATHER, help='조각 가장자리를 기본 지도와 섞는 폭(지도 단위, 10 = 기본 그림 1픽셀)')
    ap.add_argument('--patch-tol', type=float, default=PATCH_TOL, help='조각 윤곽선 단순화 허용 오차(조각 픽셀). 작을수록 매끈하지만 그림이 커져요(0.25 = 아주 촘촘, 0.8 = 기본, 1.0 이상은 횡단보도 줄무늬가 사라져요)')
    ap.add_argument('--patch-min-area', type=float, default=PATCH_MIN_AREA, help='이보다 작은 조각 얼룩은 버려요(제곱 픽셀)')
    a = ap.parse_args(argv)
    th = [float(x) for x in (a.thresholds or (ROAD_THRESHOLDS if a.roads > 0 else THRESHOLDS)).split(',') if x.strip()]
    if a.roads > 0:
        th = [t for t in th if t < a.roads - 3]
    tile_dir = a.tiles if a.tiles is not None else (os.path.join('content', 'map', 'source', 'tiles', a.embed) if a.embed else '')
    patch_opts = {'thresholds': [float(x) for x in a.patch_thresholds.split(',') if x.strip()], 'feather': a.patch_feather, 'tol': a.patch_tol, 'min_area': a.patch_min_area}
    svg, cent, stats = trace(a.input, a.levels, a.tol, a.bright, a.size, a.blur, a.min_area, thresholds=th or None, blur_low=a.blur_low, soft_below=a.soft_below, sharpen=a.sharpen, feather=a.feather, denoise=a.denoise, median=a.median, csmooth=a.csmooth, denoise_from=a.denoise_from, hi_gain=a.hi_gain, roads=a.roads, bld_gain=a.bld_gain, tile_dir=tile_dir, patch_opts=patch_opts)
    if not a.output and not a.embed:
        ap.error('출력 .svg 나 --embed 중 하나는 있어야 해요')
    if a.output:
        with open(a.output, 'w', encoding='utf-8') as f:
            f.write(svg)
        print('만듦: %s (%.0f KB)' % (a.output, len(svg.encode('utf-8')) / 1024))
    if a.embed:
        embed(svg, a.embed)
        print('넣음: %s [%s] (SVG %.0f KB)' % (ART_JS, a.embed, len(svg.encode('utf-8')) / 1024))
    print('단계별 윤곽 수', stats)


if __name__ == '__main__':
    main()
