#!/usr/bin/env python3
"""clean_tiles.py(타일 잡티 제거 · 모서리 매끈 · 2배 webp) 자동 검증. 실행: python3 -m unittest tests/tools/test_clean_tiles.py -v
합성 타일(바둑판 잡티가 낀 땅 + 길)로, 잡티가 줄고 · 길 밝기와 모양이 지켜지고 · 이웃 타일 가장자리가 이어 붙고 · 512px webp 가 나오는지 확인해요."""
import io, os, shutil, sys, tempfile, unittest, warnings
warnings.simplefilter("ignore", ResourceWarning)
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'deploy'))
import clean_tiles as C


def noisy_road(path=None, seed=0):
    rng = np.random.RandomState(seed)
    a = np.full((256, 256, 3), 16, np.int16)
    a[:, 100:116] = 120                                  # 세로 길
    yy, xx = np.mgrid[0:256, 0:256]
    a += (((xx + yy) % 2) * 4 - 2)[:, :, None]           # 바둑판 잡티(±2)
    a += rng.randint(-1, 2, a.shape)
    a = np.clip(a, 0, 255).astype(np.uint8)
    if path:
        Image.fromarray(a).save(path, quality=92)
    return a


class CleanTiles(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.d, ignore_errors=True)

    def test_snap_upscale_removes_noise_keeps_road(self):
        a = noisy_road()
        out = C.snap_upscale(a)
        self.assertEqual(out.shape, (256 * C.SCALE, 256 * C.SCALE, 3))
        ground_in = a[:, 20:80].astype(float).std(); ground_out = out[:, 20 * C.SCALE:80 * C.SCALE].astype(float).std()
        self.assertLess(ground_out, ground_in * 0.4, '땅의 잡티가 크게 줄어요')
        self.assertAlmostEqual(out[:, 104 * C.SCALE:112 * C.SCALE].astype(float).mean(), 120, delta=6)   # 길 밝기는 그대로
        row = out[400, :, 0].astype(int)       # 길 가장자리: 땅 → 길로 바뀌는 폭이 좁아요(또렷)
        i = int(np.argmax(row > 70))
        self.assertLessEqual(int(np.argmax(row > 110)) - i, 5 * C.SCALE // 2 + 4)

    def test_padded_joins_neighbours(self):
        for name, v in (('6_5_5.jpg', 40), ('6_6_5.jpg', 90), ('6_5_6.jpg', 150)):
            Image.fromarray(np.full((256, 256, 3), v, np.uint8)).save(os.path.join(self.d, name), quality=100)
        tiles = C.load_tiles(self.d)
        big = C.padded(tiles, 6, 5, 5)
        self.assertEqual(big.shape, (256 + 2 * C.PAD, 256 + 2 * C.PAD, 3))
        P = C.PAD
        self.assertAlmostEqual(float(big[P + 50, P + 256 + 4].mean()), 90, delta=3, msg='오른쪽 이웃이 이어 붙어요')
        self.assertAlmostEqual(float(big[P + 256 + 4, P + 50].mean()), 150, delta=3, msg='아래 이웃이 이어 붙어요')
        self.assertAlmostEqual(float(big[P + 50, 4].mean()), 40, delta=3, msg='이웃이 없는 쪽은 자기 그림을 거울처럼 이어요')

    def test_load_tiles_also_reads_nested_subfolders_any_depth(self):
        os.makedirs(os.path.join(self.d, '6', '0-7'))
        Image.fromarray(np.full((256, 256, 3), 10, np.uint8)).save(os.path.join(self.d, '2_0_0.jpg'))
        Image.fromarray(np.full((256, 256, 3), 20, np.uint8)).save(os.path.join(self.d, '6', '6_1_2.jpg'))
        Image.fromarray(np.full((256, 256, 3), 30, np.uint8)).save(os.path.join(self.d, '6', '0-7', '6_3_3.jpg'))
        self.assertEqual(sorted(C.load_tiles(self.d)), [(2, 0, 0), (6, 1, 2), (6, 3, 3)])

    def test_clean_tile_is_512_webp_and_small(self):
        p = os.path.join(self.d, '6_3_3.jpg'); noisy_road(p)
        data = C.clean_tile(C.load_tiles(self.d), 6, 3, 3)
        im = Image.open(io.BytesIO(data)); self.assertEqual(im.format, 'WEBP'); self.assertEqual(im.size, (512, 512))
        self.assertLess(len(data), os.path.getsize(p) * 1.5, '잡티가 없어서 원본 jpg 와 비슷한 크기예요')

    def test_cli_box_only_processes_that_range(self):
        src = os.path.join(self.d, 'src'); out = os.path.join(self.d, 'out'); os.makedirs(src)
        for n in ('6_3_3.jpg', '6_4_3.jpg', '6_9_9.jpg', '5_3_3.jpg'):
            noisy_road(os.path.join(src, n))
        C.main([src, out, '--box', '6', '3', '3', '4', '3'])
        self.assertEqual(sorted(os.listdir(out)), ['6_3_3.webp', '6_4_3.webp'])
        self.assertEqual(sorted(os.listdir(src)), ['5_3_3.jpg', '6_3_3.jpg', '6_4_3.jpg', '6_9_9.jpg'], '원본은 그대로예요')


if __name__ == '__main__':
    unittest.main()
