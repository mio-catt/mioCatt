#!/usr/bin/env python3
"""trace_map.py(지도 비트맵 → 벡터 SVG) 자동 검증. 실행: python3 -m unittest discover -s tests/tools -p "test_trace_map.py" -v
작은 합성 그림(어두운 바다 위 밝은 길 · 흐린 건물)으로, 결과가 올바른 SVG 인지 · 큰 모양이 살아 있는지 · 임베드가 다른 지도를 건드리지 않는지 확인해요."""
import base64, json, os, re, sys, tempfile, unittest, warnings
warnings.simplefilter("ignore", ResourceWarning)
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'deploy'))
import trace_map as T

TH = [3, 8, 14, 20, 30, 50, 80]


def fake(path, size=96):
    a = np.full((size, size, 3), 6, np.uint8)
    a[20:76, 44:50] = 95          # 길(밝은 세로줄)
    a[40:44, 10:86] = 95          # 길(가로줄)
    a[52:66, 14:36] = 26          # 흐린 건물 자리
    Image.fromarray(a).save(path)


class TraceMap(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.src = os.path.join(self.d, 'in.png')
        fake(self.src)

    def test_svg_shape(self):
        svg, cent, stats = T.trace(self.src, thresholds=TH, bright=1.5, size=512, feather=0.04)
        self.assertTrue(svg.startswith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 960" width="512" height="512"'))
        self.assertTrue(svg.rstrip().endswith('</svg>'))
        self.assertGreaterEqual(svg.count('<path '), 4)
        self.assertEqual(svg.count('<linearGradient'), 4, '가장자리 번짐 4개')
        self.assertNotRegex(svg, r'<script|href=|<image|onload', '도형 말고는 없어요')
        self.assertIn('#', svg)
        # 색은 --bright 배로 구워져요: 가장 밝은 단계(원본 95) → 95*1.5 = 142 = 0x8e
        self.assertRegex(svg, r'fill="#8e8e8e"')

    def test_roads_survive(self):
        """길(밝은 곳)이 있는 자리는 다시 그렸을 때도 밝고, 바다는 어두워요(비트맵과 비교)."""
        import subprocess, shutil
        if not shutil.which('rsvg-convert'):
            self.skipTest('rsvg-convert 없음')
        svg, _, _ = T.trace(self.src, thresholds=TH, bright=1.0, size=96, feather=0.0)
        out = os.path.join(self.d, 'o.svg'); open(out, 'w', encoding='utf-8').write(svg)
        png = os.path.join(self.d, 'o.png'); subprocess.run(['rsvg-convert', '-w', '96', '-h', '96', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('L')).astype(float); s = np.asarray(Image.open(self.src).convert('L')).astype(float)
        self.assertLess(np.abs(r - s).mean(), 4.0, '평균 오차')
        self.assertGreater(r[42, 20:80].mean(), 70, '가로 길'); self.assertGreater(r[30:60, 47].mean(), 70, '세로 길')
        self.assertLess(r[5:15, 5:15].mean(), 12, '바다')
        self.assertGreater(r[59, 20:30].mean(), 18, '흐린 건물 자리도 남아요')

    def test_roads_are_crisp_single_layer(self):
        """--roads: 길은 맨 위 한 겹(딱 떨어지는 가장자리), 길 둘레에 건물 단계의 후광 테두리가 없어요."""
        import subprocess, shutil
        if not shutil.which('rsvg-convert'):
            self.skipTest('rsvg-convert 없음')
        svg, _, stats = T.trace(self.src, thresholds=[3, 8, 14, 20, 30, 46], bright=1.0, size=96 * 8, feather=0.0, roads=56.0, sharpen=3.0, blur=0.5)
        self.assertEqual(stats[-1][0], 'road'); self.assertGreaterEqual(stats[-1][2], 1)
        self.assertRegex(svg.rstrip().split('\n')[-2], r'^<path fill="#[0-9a-f]{6}"', '길 한 겹이 맨 위(맨 마지막 path)')
        out = os.path.join(self.d, 'r.svg'); open(out, 'w', encoding='utf-8').write(svg)
        png = os.path.join(self.d, 'r.png'); subprocess.run(['rsvg-convert', '-w', '768', '-h', '768', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('L')).astype(float)
        row = r[42 * 8 - 40: 42 * 8 + 40, 40 * 8]   # 가로 길(두께 4픽셀 = 32) 단면: 바깥 → 안 → 바깥
        inside = (row > 80).sum(); self.assertTrue(24 <= inside <= 44, '길 두께 ' + str(inside))
        edge = row[(row > 25) & (row < 70)]   # 가장자리 번짐(중간 밝기) 칸 수 — 또렷하면 아주 적어요
        self.assertLessEqual(len(edge), 6, '가장자리 번짐 ' + str(len(edge)))

    def test_steepen_keeps_range_and_faint(self):
        g = np.zeros((20, 20)); g[:, 10:] = 100; g = T.gaussian_filter(g, 1.0)
        s = T.steepen(g, 2.5)
        self.assertGreaterEqual(s.min(), g.min() - 1e-9); self.assertLessEqual(s.max(), g.max() + 1e-9)
        self.assertLess(np.abs(np.diff(s[10])).max() , 100); self.assertGreater(np.abs(np.diff(s[10])).max(), np.abs(np.diff(g[10])).max(), '가장자리가 더 가팔라져요')
        f = np.zeros((20, 20)); f[8:12, 8:12] = 10; self.assertTrue(np.allclose(T.steepen(f, 2.5), f), '밝기 차이가 작은 흐린 무늬는 그대로')

    def test_embed_keeps_other_maps(self):
        js = os.path.join(self.d, 'map-art.js')
        open(js, 'w', encoding='utf-8').write('var NM_ART = {"other": "data:image/webp;base64,AAAA"};\n')
        T.embed('<svg xmlns="http://www.w3.org/2000/svg"/>', 'main', js)
        t = open(js, encoding='utf-8').read(); art = json.loads(re.search(r'var NM_ART = (\{.*\});', t, re.S).group(1))
        self.assertEqual(art['other'], 'data:image/webp;base64,AAAA')
        self.assertEqual(base64.b64decode(art['main'].split(',')[1]), b'<svg xmlns="http://www.w3.org/2000/svg"/>')
        T.embed('<svg xmlns="http://www.w3.org/2000/svg"/>', 'main', js)   # 다시 해도 같은 결과
        self.assertEqual(open(js, encoding='utf-8').read(), t)

    def test_cli_needs_output(self):
        with self.assertRaises(SystemExit):
            T.main([self.src])


def road_tile(path, kind='v'):
    """256×256 타일: 어두운 땅(15) 위에 밝은 길(83) 한 줄 + 건물(45) 하나."""
    a = np.full((256, 256, 3), 15, np.uint8)
    if kind == 'v':
        a[:, 100:116] = 83
    a[40:80, 160:200] = 45
    Image.fromarray(a).save(path, quality=95)


class Patches(unittest.TestCase):
    """높은 확대 단계 타일(<단계>_<가로>_<세로>.jpg)을 벡터 조각으로 얹는 부분."""
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.td = os.path.join(self.d, 'tiles'); os.makedirs(self.td)

    def test_load_tiles_filters_names_and_levels(self):
        for n in ['3_1_1.jpg', '6_20_29.JPG', '2_0_0.jpg', '4_99_0.jpg', 'x_1_1.jpg', '3_1.jpg', 'note.txt', '5_3_4.png']:
            open(os.path.join(self.td, n), 'wb').write(b'x')
        got = T.load_tiles(self.td)
        self.assertEqual(sorted(got), [(3, 1, 1), (5, 3, 4), (6, 20, 29)], '단계 2 이하 · 범위 밖 · 이상한 이름은 빼요')
        self.assertEqual(T.load_tiles(os.path.join(self.d, 'none')), {}); self.assertEqual(T.load_tiles(''), {})

    def test_tile_groups_connected_components(self):
        g = T.tile_groups({(1, 1), (2, 1), (1, 2), (5, 5), (6, 6)})
        self.assertEqual(g, [(1, 1, 3, 3), (5, 5, 6, 6), (6, 6, 7, 7)], '가로·세로로 이어진 칸끼리만 한 덩어리(대각선은 따로)')

    def test_compose_uses_tile_and_fills_holes_from_lower_level(self):
        base = np.zeros((1024, 1024, 3)); base[:, :] = 40; base[0:256, 0:256] = 200   # 단계 2 의 (0,0)칸만 밝음
        road_tile(os.path.join(self.td, '3_0_0.jpg'))
        tiles = T.load_tiles(self.td)
        one = T.compose(3, 0, 0, 1, 1, tiles, base); self.assertEqual(one.shape, (256, 256, 3))
        self.assertGreater(one[100, 108].mean(), 70, '있는 타일 그대로')
        two = T.compose(3, 0, 0, 2, 1, tiles, base)   # (1,0)칸은 타일이 없어서 단계 2 (0,0)칸(밝음 200)을 2배 키워 채워요
        self.assertEqual(two.shape, (256, 512, 3)); self.assertGreater(two[:, 256:].mean(), 190); self.assertLess(two[0, 0].mean(), 30)
        deep = T.compose(5, 0, 0, 1, 1, {}, base)   # 한참 아래 단계(5)도 단계 2 까지 거슬러 올라가 채워요
        self.assertEqual(deep.shape, (256, 256, 3)); self.assertGreater(deep.mean(), 190)

    def test_patch_svg_shape_and_position(self):
        road_tile(os.path.join(self.td, '4_5_6.jpg'))
        base = np.full((1024, 1024, 3), 15.0)
        frag, info = T.patch_svg(self.td, base, 10240, bright=1.0, bld_gain=0.0, hi_gain=0.0)
        self.assertEqual(len(info), 1); self.assertEqual(info[0]['level'], 4); self.assertEqual(info[0]['cells'], (5, 6, 6, 7))
        tu = 10240 / 16   # 단계 4 에서 타일 한 칸 = 640 지도 단위
        self.assertIn('translate(%d %d)' % (5 * tu, 6 * tu), frag, '조각 위치(칸 번호 × 칸 크기)')
        self.assertEqual(frag.count('<mask '), 2); self.assertEqual(frag.count('<linearGradient'), 2)
        self.assertRegex(frag, r'<g mask="url\(#pmv0\)"><g mask="url\(#pmh0\)">')
        self.assertNotRegex(frag, r'<script|href=|<image|onload', '도형 말고는 없어요')
        for ref in re.findall(r'url\(#([a-z0-9]+)\)', frag):
            self.assertIn('id="%s"' % ref, frag, '가림막 · 그라데이션 참조가 다 정의돼 있어요')

    def test_patch_renders_in_the_right_place(self):
        import subprocess, shutil
        if not shutil.which('rsvg-convert'):
            self.skipTest('rsvg-convert 없음')
        road_tile(os.path.join(self.td, '3_2_3.jpg'))   # 단계 3: 칸 크기 1280 단위 → (2,3) 칸은 x 2560~3840, y 3840~5120
        base = np.full((1024, 1024, 3), 15.0)
        frag, _ = T.patch_svg(self.td, base, 10240, bright=1.0, bld_gain=0.0, hi_gain=0.0)
        svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10240 10240" width="1024" height="1024"><rect width="10240" height="10240" fill="#000"/>' + frag + '</svg>'
        out = os.path.join(self.d, 'p.svg'); open(out, 'w', encoding='utf-8').write(svg)
        png = os.path.join(self.d, 'p.png'); subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', out, '-o', png], check=True)
        r = np.asarray(Image.open(png).convert('L')).astype(float)
        # 길: 타일 x 100~116 → 지도 단위 2560 + 100*5 = 3060~3140 → 1024px 그림에서 x 306~314. 타일 가운데 높이(y≈4480 → 448)
        self.assertGreater(r[448, 310], 60, '길이 제자리(x 310)에 있어요'); self.assertLess(r[448, 290], 30, '길 옆은 땅(어두움)')
        self.assertLess(r[448, 100], 5, '조각 밖은 그대로(바다 검정)')
        self.assertGreater(r[400, 310], 20, '가림막이 한가운데를 가리지 않아요')

    def test_patch_tolerance_trades_size_for_detail(self):
        from PIL import ImageDraw
        im = Image.new('RGB', (256, 256), (15, 15, 15)); dr = ImageDraw.Draw(im)
        dr.ellipse((40, 40, 216, 216), fill=(110, 110, 110)); dr.ellipse((90, 90, 166, 166), fill=(15, 15, 15))   # 굽은 고리 모양
        im.save(os.path.join(self.td, '4_1_1.jpg'))
        base = np.full((1024, 1024, 3), 15.0)
        fine, _ = T.patch_svg(self.td, base, 10240, bright=1.0, bld_gain=0.0, hi_gain=0.0, tol=0.25, min_area=2.0)
        coarse, _ = T.patch_svg(self.td, base, 10240, bright=1.0, bld_gain=0.0, hi_gain=0.0)   # 기본값(PATCH_TOL)
        self.assertGreater(len(fine), 0); self.assertLess(len(coarse), len(fine), '허용 오차를 키우면 그림이 작아져요')
        self.assertEqual((T.PATCH_TOL, T.PATCH_MIN_AREA), (0.8, 4.0))

    def test_empty_patch_is_skipped_and_no_tiles_means_none(self):
        Image.fromarray(np.full((256, 256, 3), 1, np.uint8)).save(os.path.join(self.td, '3_0_5.jpg'))   # 바다뿐인 타일
        frag, info = T.patch_svg(self.td, np.zeros((1024, 1024, 3)), 10240); self.assertEqual((frag, info), ('', []))
        self.assertEqual(T.patch_svg(os.path.join(self.d, 'none'), np.zeros((1024, 1024, 3)), 10240), ('', []))

    def test_trace_inserts_patches_below_edge_feather(self):
        src = os.path.join(self.d, 'in.png'); fake(src)   # 96px 기본 그림(세상 960 단위)
        road_tile(os.path.join(self.td, '3_1_1.jpg'))
        svg, _, stats = T.trace(src, thresholds=TH, bright=1.5, size=512, feather=0.04, tile_dir=self.td)
        self.assertIn('<mask ', svg); self.assertEqual([x for x in stats if x[0] == 'patch'][0][1], 3)
        self.assertLess(svg.index('<mask '), svg.index('id="fl"'), '지도 가장자리 번짐(맨 위)보다 아래에 얹어요')
        plain, _, _ = T.trace(src, thresholds=TH, bright=1.5, size=512, feather=0.04)
        self.assertNotIn('<mask ', plain)


if __name__ == '__main__':
    unittest.main()
