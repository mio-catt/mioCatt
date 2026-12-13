#!/usr/bin/env python3
"""tile_map.py(타일 원본을 그대로 쌓은 지도 SVG) 자동 검증. 실행: python3 -m unittest discover -s tests/tools -p "test_tile_map.py" -v
작은 합성 타일로, 원본 바이트가 그대로 들어가는지 · 단계 순서(낮은 것 먼저) · 위치 · 한 가지 색 칸이 사각형이 되는지 · 단계 2 빈 칸이 기본 그림에서 채워지는지 확인해요."""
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
            open(os.path.join(self.td, n), 'wb').write(b'x')
        self.assertEqual(sorted(M.load_all(self.td)), [(2, 1, 1), (3, 1, 1), (5, 3, 4), (6, 20, 29)], '단계 2~6 · 범위 안 · 이름이 맞는 것만')
        self.assertEqual(M.load_all(os.path.join(self.d, 'none')), {}); self.assertEqual(M.load_all(''), {})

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
        out = os.path.join(self.d, 'a.svg'); open(out, 'w', encoding='utf-8').write(svg)
        png = os.path.join(self.d, 'a.png'); subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('RGB')).astype(int)
        self.assertLess(abs(r[256 + 100, 100, 2] - 90), 8, '(0,1)칸 파랑이 제자리에')
        self.assertLess(abs(r[300 + 3, 100, 0] - 120), 10, '기본 그림의 밝은 줄이 그대로')

    def test_higher_level_tile_renders_over_lower_in_the_right_place(self):
        if not shutil.which('rsvg-convert'):
            self.skipTest('rsvg-convert 없음')
        road_tile(os.path.join(self.td, '3_2_3.jpg'), base=15, road=200)   # 단계 3 의 (2,3)칸 = x 2560~3840, y 3840~5120 → 1024px 그림에서 x 256~384, y 384~512
        svg, _ = M.build(self.td, self.base)
        out = os.path.join(self.d, 'b.svg'); open(out, 'w', encoding='utf-8').write(svg)
        png = os.path.join(self.d, 'b.png'); subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('L')).astype(int)
        # 세로 길: 타일 x 100~116 → 1024px 그림에서 x = 256 + 100/2 ~ 256 + 116/2 = 306~314
        self.assertGreater(r[450, 310], 150, '길이 제자리에'); self.assertLess(r[450, 285], 60, '길 옆은 땅')

    def test_feather_edges_present(self):
        svg, _ = M.build(self.td, self.base)
        for i in ('fl', 'fr', 'ft', 'fb'):
            self.assertIn('id="%s"' % i, svg)
            self.assertIn('url(#%s)' % i, svg)


if __name__ == '__main__':
    unittest.main()
