#!/usr/bin/env python3
"""tile_map.py(타일 원본을 그대로 쌓은 지도 SVG) 자동 검증. 실행: python3 -m unittest discover -s tests/tools -p "test_tile_map.py" -v
작은 합성 타일로, 원본 바이트가 그대로 들어가는지 · 단계 순서(낮은 것 먼저) · 위치 · 한 가지 색 칸이 사각형이 되는지 · 단계 2 빈 칸이 기본 그림에서 채워지는지 확인해요."""
from pathlib import Path
import base64, os, re, shutil, subprocess, sys, tempfile, unittest, warnings
warnings.simplefilter("ignore", ResourceWarning)
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'deploy'))
import tile_map as M


def road_tile(path, base=15, road=120):
    a = np.full((256, 256, 3), base, np.uint8)
    a[:, 100:116] = road      # 세로 길
    a[60:64, :] = road        # 가로 길
    Image.fromarray(a).save(path, quality=95)


def flat_tile(path, v=7):
    Image.fromarray(np.full((256, 256, 3), v, np.uint8)).save(path, quality=95)


class TileMap(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.td = os.path.join(self.d, 'tiles'); os.makedirs(self.td)
        self.base = os.path.join(self.d, 'base.webp')
        b = np.full((1024, 1024, 3), 20, np.uint8); b[256:512, 0:256] = (30, 60, 90)   # 단계 2 의 (0,1)칸만 색이 달라요
        b[300:310, 20:240] = 120
        Image.fromarray(b).save(self.base, lossless=True)

    def test_load_all_filters_names_and_levels(self):
        for n in ['2_1_1.jpg', '3_1_1.jpg', '6_20_29.JPG', '1_0_0.jpg', '4_99_0.jpg', '7_0_0.jpg', 'x_1_1.jpg', '3_1.jpg', 'note.txt', '5_3_4.png']:
            with open(os.path.join(self.td, n), 'wb') as fh:
                fh.write(b'x')
        self.assertEqual(sorted(M.load_all(self.td)), [(2, 1, 1), (3, 1, 1), (5, 3, 4), (6, 20, 29)], '단계 2~6 · 범위 안 · 이름이 맞는 것만')
        self.assertEqual(M.load_all(os.path.join(self.d, 'none')), {}); self.assertEqual(M.load_all(''), {})

    def test_load_all_also_reads_nested_subfolders_any_depth(self):
        for n in ['2_0_0.jpg', '2/2_1_1.jpg', '3/3_2_2.jpg', '6/6_1_1.jpg', '6/0-7/6_9_9.jpg', '6/0-7/more/6_5_5.jpg']:
            p = os.path.join(self.td, n); os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'wb') as fh:
                fh.write(b'x')
        self.assertEqual(sorted(M.load_all(self.td)), [(2, 0, 0), (2, 1, 1), (3, 2, 2), (6, 1, 1), (6, 5, 5), (6, 9, 9)],
                          '바로 안이든 몇 단계 하위 폴더든(이름은 안 봄) 다 읽어요')

    def test_originals_are_embedded_byte_for_byte(self):
        p = os.path.join(self.td, '3_2_3.jpg'); road_tile(p)
        svg, st = M.build(self.td, self.base)
        with open(p, 'rb') as f:
            raw = f.read()
        self.assertIn(base64.b64encode(raw).decode(), svg, '타일 JPEG 바이트가 하나도 안 바뀌고 들어가요(벡터로 따지 않아요)')
        self.assertTrue(svg.startswith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10240 10240" width="4096" height="4096"'))
        self.assertNotRegex(svg, r'<script|onload|<path', '도형 · 스크립트 없이 그림과 사각형뿐이에요')

    def test_position_size_and_overlap(self):
        road_tile(os.path.join(self.td, '4_5_6.jpg'))
        svg, _ = M.build(self.td, self.base)
        tu = 10240 / 16   # 단계 4: 한 칸 640 단위
        m = re.search(r'<image x="%d" y="%d" width="([\d.]+)" height="([\d.]+)"' % (5 * tu, 6 * tu), svg)
        self.assertTrue(m, '칸 번호 × 칸 크기 자리에 있어요')
        self.assertGreater(float(m.group(1)), tu); self.assertLess(float(m.group(1)), tu + 4, '이웃과의 틈을 덮을 만큼만 살짝 커요(타일 픽셀 0.6칸)')

    def test_lower_levels_are_drawn_first(self):
        for n in ['6_9_9.jpg', '3_1_1.jpg', '5_5_7.jpg', '4_3_2.jpg']:
            road_tile(os.path.join(self.td, n))
        svg, st = M.build(self.td, self.base)
        pos = {z: svg.index('x="%s" y="%s"' % (M.T._f(x * 10240 / 2 ** z), M.T._f(y * 10240 / 2 ** z))) for z, x, y in [(3, 1, 1), (4, 3, 2), (5, 5, 7), (6, 9, 9)]}
        self.assertLess(pos[3], pos[4]); self.assertLess(pos[4], pos[5]); self.assertLess(pos[5], pos[6])
        self.assertEqual(st['levels'], {2: 16, 3: 1, 4: 1, 5: 1, 6: 1})

    def test_flat_tiles_become_rects_and_cost_almost_nothing(self):
        flat_tile(os.path.join(self.td, '3_0_0.jpg')); road_tile(os.path.join(self.td, '3_1_0.jpg'))
        svg, st = M.build(self.td, self.base)
        tu = 1280
        self.assertRegex(svg, r'<rect x="0" y="0" width="[\d.]+" height="[\d.]+" fill="#070707"/>', '한 가지 색 칸은 사각형 하나')
        self.assertNotRegex(svg, r'<image x="0" y="0" width="1280', '그 칸을 그림으로 또 넣지 않아요')
        self.assertIn('<image x="%d" y="0"' % tu, svg)

    def test_flat_tile_matching_what_is_underneath_is_skipped(self):
        flat_tile(os.path.join(self.td, '3_1_1.jpg'), v=21)   # 아래(단계 2 의 (0,0)칸 = 20)와 거의 같은 색 → 안 깔아도 같아요
        flat_tile(os.path.join(self.td, '3_3_0.jpg'), v=3)    # 아래(20)와 많이 다른 바다 → 깔아요
        svg, st = M.build(self.td, self.base)
        self.assertEqual(st['skipped'], 1); self.assertEqual(st['rect'], 15 + 1, '단계 2 의 한 가지 색 칸 15개 + 깔린 바다 칸 1개')
        self.assertNotIn('<rect x="1280" y="1280"', svg); self.assertIn('<rect x="3840" y="0"', svg)

    def test_level2_gaps_come_from_the_base_picture(self):
        road_tile(os.path.join(self.td, '2_2_2.jpg'))   # 타일이 있는 칸은 타일을 써요
        svg, st = M.build(self.td, self.base)
        self.assertEqual(st['levels'][2], 16); self.assertEqual(st['base_crop'], 15)
        self.assertIn('image/webp', svg, '기본 그림에서 자른 칸은 무손실 webp 로')
        # (0,1)칸(색이 달라요)이 기본 그림 값(30,60,90)으로 들어갔는지 — 그려서 확인
        if not shutil.which('rsvg-convert'):
            self.skipTest('rsvg-convert 없음')
        out = os.path.join(self.d, 'a.svg'); Path(out).write_text(svg, encoding='utf-8')
        png = os.path.join(self.d, 'a.png'); subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('RGB')).astype(int)
        self.assertLess(abs(r[256 + 100, 100, 2] - 90), 8, '(0,1)칸 파랑이 제자리에')
        self.assertLess(abs(r[300 + 3, 100, 0] - 120), 10, '기본 그림의 밝은 줄이 그대로')

    def test_higher_level_tile_renders_over_lower_in_the_right_place(self):
        if not shutil.which('rsvg-convert'):
            self.skipTest('rsvg-convert 없음')
        road_tile(os.path.join(self.td, '3_2_3.jpg'), base=15, road=200)   # 단계 3 의 (2,3)칸 = x 2560~3840, y 3840~5120 → 1024px 그림에서 x 256~384, y 384~512
        svg, _ = M.build(self.td, self.base)
        out = os.path.join(self.d, 'b.svg'); Path(out).write_text(svg, encoding='utf-8')
        png = os.path.join(self.d, 'b.png'); subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('L')).astype(int)
        # 세로 길: 타일 x 100~116 → 1024px 그림에서 x = 256 + 100/2 ~ 256 + 116/2 = 306~314
        self.assertGreater(r[450, 310], 150, '길이 제자리에'); self.assertLess(r[450, 285], 60, '길 옆은 땅')

    # ---- 512px 타일 묶음(z3 = 25×25칸, z4 = 51×51칸, webp) ----
    def _w512(self, z, x, y, color=None, road=False, ok=True):
        d = os.path.join(self.d, 'w512', 'z%d' % z); os.makedirs(d, exist_ok=True)
        p = os.path.join(d, '%d_%d.webp' % (x, y))
        if not ok:
            with open(p, 'wb') as fh:
                fh.write(b'No Content: x')
            return p
        a = np.full((512, 512, 3), color if color is not None else 15, np.uint8)
        if road:
            a[:, 200:232] = 200
        Image.fromarray(a).save(p, 'WEBP', lossless=True)
        return p

    def test_load_512_skips_broken_and_out_of_range(self):
        self._w512(3, 10, 10, road=True); self._w512(4, 50, 50, road=True)
        self._w512(3, 11, 11, ok=False)            # 내려받다 만 글자 파일
        self._w512(3, 25, 0, road=True); self._w512(4, 51, 3, road=True)   # 범위 밖
        with open(os.path.join(self.d, 'w512', 'z3', 'readme.txt'), 'w') as fh:
            fh.write('x')
        self.assertEqual(sorted(M.load_512(os.path.join(self.d, 'w512'))), [(3, 10, 10), (4, 50, 50)])
        self.assertEqual(M.load_512(''), {}); self.assertEqual(M.load_512(os.path.join(self.d, 'none')), {})

    def test_layer_order_is_by_detail(self):
        self.assertEqual(M.layer_order(set()), [('j', 2), ('j', 3), ('j', 4), ('j', 5), ('j', 6)])
        self.assertEqual(M.layer_order({3, 4}), [('j', 2), ('j', 3), ('j', 4), ('j', 5), ('w', 3), ('j', 6), ('w', 4)], '자세한 정도(칸당 픽셀 수) 순서')

    def test_512_tiles_embed_original_bytes_position_and_draw_order(self):
        road_tile(os.path.join(self.td, '6_20_20.jpg'))
        p3 = self._w512(3, 10, 10, road=True); p4 = self._w512(4, 20, 20, road=True)
        svg, st = M.build(self.td, self.base, os.path.join(self.d, 'w512'))
        for p in (p3, p4):
            with open(p, 'rb') as f:
                self.assertIn(base64.b64encode(f.read()).decode(), svg, '512px 타일 webp 바이트도 그대로 들어가요')
        u3, u4 = 10240 / 25, 10240 / 51
        self.assertRegex(svg, r'<image x="%s" y="%s" width="([\d.]+)"' % (M.T._f(10 * u3), M.T._f(10 * u3)))
        self.assertRegex(svg, r'<image x="%s" y="%s" width="([\d.]+)"' % (M.T._f(20 * u4), M.T._f(20 * u4)))
        i3, i4, i6 = svg.index('x="%s"' % M.T._f(10 * u3)), svg.index('x="%s"' % M.T._f(20 * u4)), svg.index('x="%s"' % M.T._f(20 * 10240 / 64))
        self.assertLess(i3, i6, '512px z3 는 단계 6 보다 아래'); self.assertLess(i6, i4, '512px z4 는 단계 6 위')
        self.assertEqual(st['w512'], {3: 1, 4: 1})
        self.assertIn('<filter id="wfix"', svg); self.assertEqual(svg.count('<g filter="url(#wfix)">'), 2); self.assertEqual(svg.count('</g>'), 2)

    def test_no_512_dir_means_no_filter(self):
        svg, st = M.build(self.td, self.base)
        self.assertNotIn('wfix', svg); self.assertEqual(st['w512'], {})

    def test_flat_512_tile_like_what_is_underneath_is_skipped(self):
        self._w512(4, 5, 5, color=20)     # 아래(기본 그림 = 20)와 같은 한 가지 색
        self._w512(4, 6, 6, color=90)     # 다른 색 → 사각형
        svg, st = M.build(self.td, self.base, os.path.join(self.d, 'w512'))
        u4 = 10240 / 51
        self.assertNotIn('x="%s" y="%s"' % (M.T._f(5 * u4), M.T._f(5 * u4)), svg)
        self.assertRegex(svg, r'<rect x="%s" y="%s" width="[\d.]+" height="[\d.]+" fill="#5a5a5a"/>' % (M.T._f(6 * u4), M.T._f(6 * u4)))

    def test_512_tile_renders_in_the_right_place(self):
        if not shutil.which('rsvg-convert'):
            self.skipTest('rsvg-convert 없음')
        self._w512(4, 25, 25, road=True)     # z4 (25,25) = x 5019.6~5220.4 → 1024px 그림에서 x 502~522, 길(타일 x 200~232 = 칸의 39~45%)은 x 510~512
        svg, _ = M.build(self.td, self.base, os.path.join(self.d, 'w512'))
        out = os.path.join(self.d, 'c.svg'); Path(out).write_text(svg, encoding='utf-8')
        png = os.path.join(self.d, 'c.png'); subprocess.run(['rsvg-convert', '-w', '2048', '-h', '2048', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('L')).astype(int)
        # 2048px 그림: 1단위 = 0.2px → 길 x = (5019.6 + 0.39*200.8)*0.2 ~ (5019.6 + 0.453*200.8)*0.2 = 1019.6 ~ 1022
        self.assertGreater(r[1030, 1021], 120, '길이 제자리에'); self.assertLess(r[1030, 1000], 60, '길 옆은 땅')

    # ---- 가려진 타일 빼기 ----
    def test_hidden_tiles_are_pruned_but_partly_visible_ones_stay(self):
        road_tile(os.path.join(self.td, '5_2_2.jpg'))
        for x, y in [(4, 4), (5, 4), (4, 5), (5, 5)]:
            road_tile(os.path.join(self.td, '6_%d_%d.jpg' % (x, y)))                  # 단계 5 (2,2) 를 네 칸이 통째로 덮어요
        road_tile(os.path.join(self.td, '5_7_7.jpg'))
        for x, y in [(14, 14), (15, 14), (14, 15)]:
            road_tile(os.path.join(self.td, '6_%d_%d.jpg' % (x, y)))                  # 단계 5 (7,7) 은 세 칸만 덮여서 한 귀퉁이가 비쳐요
        z5 = lambda c: r'<image x="%s" y="%s" width="32\d' % (M.T._f(c * 320), M.T._f(c * 320))   # 단계 5 는 폭 320대, 단계 6 은 160대 — 좌표가 같아도 구분해요
        svg, st = M.build(self.td, self.base)
        self.assertNotRegex(svg, z5(2), '가려진 타일은 빠져요')
        self.assertRegex(svg, z5(7), '조금이라도 비치면 남아요')
        self.assertEqual(st['pruned'], 1); self.assertGreater(st['pruned_bytes'], 0)
        svg2, st2 = M.build(self.td, self.base, prune=False)
        self.assertEqual(st2['pruned'], 0); self.assertRegex(svg2, z5(2))
        self.assertGreater(len(svg2), len(svg))

    def test_512_tile_hides_the_small_tile_under_it(self):
        u = 10240 / 51
        pick = lambda: next((x, k) for x in range(51) for k in range(64) if 160 * k >= u * x + 1 and 160 * (k + 1) <= u * (x + 1) - 1)
        x, k = pick()
        road_tile(os.path.join(self.td, '6_%d_%d.jpg' % (k, k)))
        self._w512(4, x, x, road=True)
        # 같은 자리: x 가 같은 한 칸(정사각) — 대각선에서 단계 6 칸 (k,k) 이 512px 칸 (x,x) 안에 통째로 들어가요
        svg, st = M.build(self.td, self.base, os.path.join(self.d, 'w512'))
        self.assertNotRegex(svg, r'<image x="%s" y="%s" width="160\.' % (M.T._f(k * 160), M.T._f(k * 160)))
        self.assertEqual(st['pruned'], 1)

    # ---- 아티팩트 전용: 거의 다 덮인 흐린 타일 빼기(--lite-artifact) ----
    def _lite_tiles(self):
        road_tile(os.path.join(self.td, '5_7_7.jpg'))
        for x, y in [(14, 14), (15, 14), (14, 15)]:
            road_tile(os.path.join(self.td, '6_%d_%d.jpg' % (x, y)))                  # 단계 5 (7,7) 의 3/4 만 덮여요
        road_tile(os.path.join(self.td, '5_2_2.jpg'))
        for x, y in [(4, 4), (5, 4), (4, 5), (5, 5)]:
            road_tile(os.path.join(self.td, '6_%d_%d.jpg' % (x, y)))                  # 단계 5 (2,2) 는 통째로 덮여요(기본으로도 빠져요)

    def test_lite_cover_drops_mostly_covered_tiles_only_when_asked(self):
        self._lite_tiles()
        z5 = lambda c: r'<image x="%s" y="%s" width="32\d' % (M.T._f(c * 320), M.T._f(c * 320))
        svg0, st0 = M.build(self.td, self.base)                                        # 기본(사이트용): 3/4 덮인 타일은 남아요
        self.assertRegex(svg0, z5(7)); self.assertEqual(st0['lite'], 0)
        svg1, st1 = M.build(self.td, self.base, cover=0.99)                           # 99% 이상 덮인 것만 빼니까 3/4 는 그대로
        self.assertEqual(svg1, svg0)
        svg2, st2 = M.build(self.td, self.base, cover=0.7)                            # 70% 이상이면 3/4 덮인 타일도 빠져요
        self.assertNotRegex(svg2, z5(7)); self.assertEqual(st2['lite'], 1); self.assertGreater(st2['lite_bytes'], 0)
        self.assertLess(len(svg2), len(svg0))
        for c in (4, 5):   # 덮은 쪽(단계 6)은 그대로
            self.assertIn('<image x="%s" y="%s"' % (M.T._f(c * 160), M.T._f(c * 160)), svg2)

    def test_prune_covered_keeps_flat_rects_and_does_not_count_dropped_tiles(self):
        e = lambda x, y, sz, nb: ('', x, y, sz, '<e %s %s/>' % (x, y), nb)
        top = e(0, 0, 400, 100)                      # 맨 위(그림)
        mid = e(0, 0, 400, 100)                      # 맨 위가 통째로 덮음 → 빠져요
        low = e(0, 0, 400, 100)                      # 맨 위만 덮은 걸로 세요(빠진 mid 는 안 세요) → 이것도 빠져요
        flat = ('', 0, 0, 400, '<rect/>', 0)         # 용량 0 인 사각형은 안 빼요
        kept = M.prune_covered([low, flat, mid, top], 0.99)
        self.assertEqual([i[4] for i in kept], ['<rect/>', '<e 0 0/>'])
        self.assertEqual(len(M.prune_covered([e(0, 0, 400, 5), e(200, 0, 400, 5)], 0.99)), 2, '반만 덮이면 둘 다 남아요')

    def test_swap_artifact_replaces_exactly_one_map_picture(self):
        h = os.path.join(self.d, 'a.html')
        with open(h, 'w', encoding='utf-8') as f:
            f.write('<script>var NM_ART = {\n  "main": "data:image/svg+xml;base64,AAAA",\n  "other": "data:image/webp;base64,BBBB"\n};</script>')
        M.swap_artifact(h, 'main', '<svg/>')
        out = Path(h).read_text(encoding='utf-8')
        self.assertIn('"main": "data:image/svg+xml;base64,' + base64.b64encode(b'<svg/>').decode() + '"', out)
        self.assertIn('"other": "data:image/webp;base64,BBBB"', out); self.assertNotIn('AAAA', out)
        with self.assertRaises(SystemExit):
            M.swap_artifact(h, 'nope', '<svg/>')
        with open(h, 'w', encoding='utf-8') as f:
            f.write('"main": "data:image/svg+xml;base64,AA" "main": "data:image/svg+xml;base64,BB"')
        with self.assertRaises(SystemExit):
            M.swap_artifact(h, 'main', '<svg/>')

    def test_lite_artifact_cli_leaves_site_files_alone(self):
        self._lite_tiles()
        h = os.path.join(self.d, 'a.html')
        with open(h, 'w', encoding='utf-8') as f:
            f.write('var NM_ART = {\n  "main": "data:image/svg+xml;base64,AAAA"\n};')
        art = Path(M.T.ART_JS); before = art.read_bytes() if art.exists() else None
        M.main([self.td, '--base', self.base, '--lite-artifact', h, '--lite-cover', '0.7'])
        after = art.read_bytes() if art.exists() else None
        self.assertEqual(before, after, '사이트용 map-art.js 는 그대로')
        svg = base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)"', Path(h).read_text(encoding='utf-8')).group(1)).decode()
        self.assertTrue(svg.startswith('<svg')); self.assertNotRegex(svg, r'<image x="2240" y="2240" width="32\d')

    # ---- 다듬은 타일(clean_tiles.py 결과, 512px webp) ----
    def _clean(self, z, x, y, ok=True, v=15):
        d = os.path.join(self.d, 'clean'); os.makedirs(d, exist_ok=True)
        p = os.path.join(d, '%d_%d_%d.webp' % (z, x, y))
        if not ok:
            with open(p, 'wb') as fh:
                fh.write(b'No Content: x')
            return p
        a = np.full((512, 512, 3), v, np.uint8); a[:, 200:232] = 190
        Image.fromarray(a).save(p, 'WEBP', quality=90)
        return p

    def test_load_clean_filters(self):
        self._clean(6, 3, 3); self._clean(6, 4, 3, ok=False); self._clean(7, 0, 0); self._clean(3, 9, 0)
        self.assertEqual(sorted(M.load_clean(os.path.join(self.d, 'clean'))), [(6, 3, 3)], '진짜 webp · 단계 2~6 · 범위 안만')
        self.assertEqual(M.load_clean(''), {}); self.assertEqual(M.load_clean(os.path.join(self.d, 'none')), {})

    def test_clean_tile_replaces_original_jpg(self):
        p = os.path.join(self.td, '6_20_20.jpg'); road_tile(p)
        c = self._clean(6, 20, 20)
        svg, st = M.build(self.td, self.base, dir_clean=os.path.join(self.d, 'clean'))
        with open(p, 'rb') as f:
            self.assertNotIn(base64.b64encode(f.read()).decode(), svg, '다듬은 타일이 있으면 원본 jpg 는 안 깔아요')
        with open(c, 'rb') as f:
            self.assertIn(base64.b64encode(f.read()).decode(), svg, '다듬은 타일 바이트가 그대로 들어가요')
        self.assertRegex(svg, r'<image x="%s" y="%s" width="160\.\d+" height="160\.\d+" preserveAspectRatio="none" href="data:image/webp;base64,' % (M.T._f(20 * 160), M.T._f(20 * 160)))
        self.assertEqual(st['clean'], 1)
        svg0, st0 = M.build(self.td, self.base)
        self.assertEqual(st0['clean'], 0); self.assertIn('data:image/jpeg', svg0)

    def test_clean_flat_tile_still_skipped_against_underlying(self):
        d = os.path.join(self.d, 'clean'); os.makedirs(d, exist_ok=True)
        Image.fromarray(np.full((512, 512, 3), 20, np.uint8)).save(os.path.join(d, '5_4_4.webp'), 'WEBP', lossless=True)
        svg, st = M.build(self.td, self.base, dir_clean=d)
        self.assertEqual(st['skipped'] >= 1, True); self.assertNotRegex(svg, r'<image x="1280" y="1280"')

    def test_feather_edges_present(self):
        svg, _ = M.build(self.td, self.base)
        for i in ('fl', 'fr', 'ft', 'fb'):
            self.assertIn('id="%s"' % i, svg)
            self.assertIn('url(#%s)' % i, svg)


if __name__ == '__main__':
    unittest.main()
