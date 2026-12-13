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


if __name__ == '__main__':
    unittest.main()
