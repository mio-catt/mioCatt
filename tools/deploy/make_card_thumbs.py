#!/usr/bin/env python3
"""캐릭터 목록 카드 · 파티 아바타 · 상세 일러스트용 '작은 그림' 만들기 (이슈 #2 의 WEB-14 · ASSET-01 — 첫 화면 전송량 줄이기).

배경: 목록 카드가 쓰는 일러스트는 2160×2560 원본(파일당 0.2~1.5MB)인데 화면에서는 가로 200~300px 로 보여요.
  카드는 그림을 `scale(cardZoom)` 으로 키워서 '상반신 한 칸'만 보여 주고(list-cards.css), 파티 아바타는 `scale(2.4)` 로 얼굴만 보여 줘요(parties.css).
  그래서 **실제로 보이는 부분만 잘라서** 작게 저장해요(카드 600×800 · 얼굴 144×144). 화면에서는 같은 자리에 그대로 놓고 확대(transform)만 꺼요.

만드는 것(character-site/assets/):
  NTE_img_CharacterThumb_<이름>.webp   카드용 3:4 (600×800) — 데이터의 cardZoom/cardX/cardY(없으면 2.2 · 56% · 9%)로 자른 부분
  NTE_img_CharacterFace_<이름>.webp    파티 아바타용 정사각 (144×144) — scale(2.4) · origin 50% 13% 로 보이는 부분
  NTE_img_CharacterDetail_<이름>.webp  상세 화면 일러스트용 (가로 1152px, 자르지 않고 줄이기만) — 상세는 최대 510×638px 로 보여 줘요(원본이 1400px 보다 넓을 때만)

쓰는 법 (Pillow 필요 — 이 도구에서만 써요):
  python3 tools/deploy/make_card_thumbs.py make              작은 그림 파일 만들기(바뀐 게 없으면 같은 결과)
  python3 tools/deploy/make_card_thumbs.py apply ids.json    아티팩트에 올린 뒤 받은 id({"파일이름.webp": "<32자리 id>", …})로
                                                             이름표(shared/asset-names.js)와 짝 표(shared/assets/card-thumbs.js)를 새로 써요
                                                             (이름표에 이미 있는 파일은 id 를 다시 안 줘도 돼요 — 새로 만든 것만)
  python3 tools/deploy/make_card_thumbs.py list              만들 파일 이름과 값을 보여 줘요(아무것도 쓰지 않음)

안전장치: 짝 표(CARD_TH · FACE_TH · DETAIL_TH)는 '원본 그림 id → [작은 그림 id, 만들 때의 cardZoom · cardX · cardY]' 예요. 화면은 지금 데이터의 값이
  만들 때와 같을 때만 작은 그림을 쓰고, 다르면(값을 고쳤거나 원본을 바꿨으면) 원래 그림으로 보여 줘요 → 낡은 작은 그림이 잘못 보이지 않아요.
  (tests/web/card-thumbs.test.mjs 가 표 · 파일 · 데이터가 맞는지 검사해요.)
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'character-site'
NAMES_JS = ROOT / 'apps' / 'web' / 'src' / 'shared' / 'asset-names.js'
TABLE_JS = ROOT / 'apps' / 'web' / 'src' / 'shared' / 'assets' / 'card-thumbs.js'

DEF_Z, DEF_X, DEF_Y = 2.2, 56.0, 9.0   # list-cards.css 의 var(--cz, 2.2) · var(--cx, 56%) · var(--cy, 9%)
CARD_W, CARD_H = 600, 800
FACE = 144
FACE_S, FACE_OX, FACE_OY = 2.4, 50.0, 13.0   # parties.css .pt-av img: scale(2.4), transform-origin 50% 13%
QUALITY = 80
DETAIL_W, DETAIL_Q, DETAIL_MIN = 1152, 82, 1400   # 상세 일러스트: 가로 1152px · 품질 82 · 원본이 1400px 보다 넓을 때만


def asset_files():
    txt = NAMES_JS.read_text(encoding='utf-8')
    return {i: n for i, n in re.findall(r'"([0-9a-f]{32})": "(NTE_img_[^"]+)"', txt)}


def num(v, d):
    try:
        f = float(v)
        return f if f == f and abs(f) != float('inf') else d
    except (TypeError, ValueError):
        return d


def blob_id(u):
    m = re.match(r'^/_blob/([0-9a-f]{32})$', u or '') if isinstance(u, str) else None
    return m.group(1) if m else ''


def card_window(w, h, z, ox, oy):
    """list-cards.css: .art(3:4 상자) 안의 <img> = object-fit: cover · object-position: 50% 0 · transform: scale(z) · origin(ox%, oy%).
    상자를 가로 3 × 세로 4 로 두고, 원본 그림에서 보이는 창(left, top, right, bottom)을 원본 픽셀로 돌려줘요."""
    Wb, Hb = 3.0, 4.0
    k = max(Wb / w, Hb / h)               # cover
    dw, dh = w * k, h * k
    px, py = (Wb - dw) * 0.5, (Hb - dh) * 0.0   # object-position 50% 0
    x0 = Wb * (ox / 100.0) * (1 - 1 / z); y0 = Hb * (oy / 100.0) * (1 - 1 / z)
    x1, y1 = x0 + Wb / z, y0 + Hb / z
    return ((x0 - px) / k, (y0 - py) / k, (x1 - px) / k, (y1 - py) / k)


def face_window(w, h):
    """parties.css: .pt-av(정사각) 안의 <img> = cover · object-position 50% 0 · scale(2.4) · origin(50%, 13%)."""
    Wb = Hb = 1.0
    k = max(Wb / w, Hb / h)
    dw, dh = w * k, h * k
    px, py = (Wb - dw) * 0.5, 0.0
    s, ox, oy = FACE_S, FACE_OX / 100.0, FACE_OY / 100.0
    x0, y0 = Wb * ox * (1 - 1 / s), Hb * oy * (1 - 1 / s)
    x1, y1 = x0 + Wb / s, y0 + Hb / s
    return ((x0 - px) / k, (y0 - py) / k, (x1 - px) / k, (y1 - py) / k)


def crop(im, win, size):
    l, t, r, b = win
    # 창이 그림 밖으로 나가면(없어야 하지만) 투명으로 채워요
    box = (round(l), round(t), round(r), round(b))
    out = im.crop(box) if hasattr(im, 'crop') else im
    return out.resize(size, Image.LANCZOS)


def plan():
    """[(원본 id, 종류 'card'|'face', 파일 이름, 값(z,x,y 또는 None), 원본 파일 이름)] — 같은 그림은 한 번만."""
    files = asset_files()
    data = json.loads((SITE / 'data' / 'characters.json').read_text(encoding='utf-8'))
    out, seen = [], set()
    for c in sorted(data.values(), key=lambda c: (c.get('order') or 0, c.get('id') or '')):
        src = c.get('listImage') or c.get('image')
        fid = blob_id(src)
        if not fid or fid not in files:
            continue
        stem = re.sub(r'^NTE_img_Character_', '', files[fid]).rsplit('.', 1)[0]
        if not files[fid].startswith('NTE_img_Character_'):
            continue
        z, x, y = num(c.get('cardZoom'), DEF_Z), num(c.get('cardX'), DEF_X), num(c.get('cardY'), DEF_Y)
        if ('card', fid) not in seen:
            seen.add(('card', fid)); out.append((fid, 'card', 'NTE_img_CharacterThumb_%s.webp' % stem, (z, x, y), files[fid]))
        if ('face', fid) not in seen:
            seen.add(('face', fid)); out.append((fid, 'face', 'NTE_img_CharacterFace_%s.webp' % stem, None, files[fid]))
    # 상세 화면 일러스트(detailimagefh 가 있으면 그것, 없으면 image) — 카드 그림과 다른 파일일 수 있어요
    for c in sorted(data.values(), key=lambda c: (c.get('order') or 0, c.get('id') or '')):
        fid = blob_id(c.get('detailimagefh') or c.get('image'))
        if not fid or fid not in files or not files[fid].startswith('NTE_img_Character_') or ('detail', fid) in seen:
            continue
        with Image.open(SITE / 'assets' / files[fid]) as im:
            if im.size[0] <= DETAIL_MIN:
                continue
        seen.add(('detail', fid))
        out.append((fid, 'detail', 'NTE_img_CharacterDetail_%s.webp' % re.sub(r'^NTE_img_Character_', '', files[fid]).rsplit('.', 1)[0], None, files[fid]))
    return out


def cmd_make():
    n = 0
    for fid, kind, name, val, srcname in plan():
        im = Image.open(SITE / 'assets' / srcname).convert('RGBA')
        w, h = im.size
        q = QUALITY
        if kind == 'card':
            thumb = crop(im, card_window(w, h, val[0], val[1], val[2]), (CARD_W, CARD_H))
        elif kind == 'face':
            thumb = crop(im, face_window(w, h), (FACE, FACE))
        else:
            thumb = im.resize((DETAIL_W, round(h * DETAIL_W / w)), Image.LANCZOS); q = DETAIL_Q
        thumb.save(SITE / 'assets' / name, 'WEBP', quality=q, method=6)
        n += 1
        print('%-8s %-52s %6d KB  (원본 %d KB)' % (kind, name, (SITE / 'assets' / name).stat().st_size // 1024, (SITE / 'assets' / srcname).stat().st_size // 1024))
    print('만들었어요: %d개' % n)


def cmd_list():
    for fid, kind, name, val, srcname in plan():
        print(kind, name, val, fid)


def fmt(v):
    return ('%g' % v)


def cmd_apply(ids_path):
    txt = NAMES_JS.read_text(encoding='utf-8')
    have = {n: i for i, n in re.findall(r'"([0-9a-f]{32})": "(NTE_img_Character(?:Thumb|Face|Detail)_[^"]+)"', txt)}   # 이미 이름표에 있는 것
    ids = dict(have)
    ids.update(json.loads(Path(ids_path).read_text(encoding='utf-8')))
    p = plan()
    missing = [name for _, _, name, _, _ in p if name not in ids]
    if missing:
        sys.exit('id 가 빠진 파일: ' + ', '.join(missing))
    # 이름표(asset-names.js): 사용처 묶음을 ConsoleCoin 묶음 바로 앞에 새로 써요
    for use in ('CharacterDetail', 'CharacterFace', 'CharacterThumb'):
        txt = re.sub(r'    // %s\n(?:    "[0-9a-f]{32}": "[^"]+",\n)+' % use, '', txt)
    groups = {'CharacterDetail': [], 'CharacterFace': [], 'CharacterThumb': []}
    for _, kind, name, _, _ in p:
        groups[{'card': 'CharacterThumb', 'face': 'CharacterFace', 'detail': 'CharacterDetail'}[kind]].append((name, ids[name]))
    add = ''
    for use in ('CharacterDetail', 'CharacterFace', 'CharacterThumb'):
        add += '    // %s\n' % use + ''.join('    "%s": "%s",\n' % (i, n) for n, i in sorted(groups[use]))
    anchor = '    // ConsoleCoin\n'
    assert txt.count(anchor) == 1, '이름표에서 ConsoleCoin 묶음을 못 찾았어요'
    txt = txt.replace(anchor, add + anchor)
    NAMES_JS.write_text(txt, encoding='utf-8')
    # 짝 표
    card, face, detail = {}, {}, {}
    for fid, kind, name, val, _ in p:
        if kind == 'card':
            card[fid] = [ids[name], val[0], val[1], val[2]]
        elif kind == 'face':
            face[fid] = ids[name]
        else:
            detail[fid] = ids[name]
    js = ('  // 카드 · 파티 아바타용 작은 그림 짝 표 — tools/deploy/make_card_thumbs.py 가 써요(손으로 고치지 마세요).\n'
          '  //   CARD_TH[원본 그림 id] = [작은 그림 id, 만들 때의 cardZoom, cardX, cardY]  → 지금 데이터의 값이 같을 때만 써요(characters/list.js)\n'
          '  //   FACE_TH[원본 그림 id] = 얼굴 그림 id(144px, 고정 확대라 값 조건이 없어요)\n'
          '  //   DETAIL_TH[원본 그림 id] = 상세 일러스트 줄인 그림 id(가로 1152px — 상세 확대 zoom 이 1 보다 크면 쓰지 않아요, characters/list.js)\n'
          '  var CARD_TH = ' + json.dumps(card, ensure_ascii=False, separators=(',', ':')) + ';\n'
          '  var FACE_TH = ' + json.dumps(face, ensure_ascii=False, separators=(',', ':')) + ';\n'
          '  var DETAIL_TH = ' + json.dumps(detail, ensure_ascii=False, separators=(',', ':')) + ';\n')
    TABLE_JS.write_text(js, encoding='utf-8')
    print('이름표 %d줄 · 짝 표 카드 %d · 얼굴 %d · 상세 %d 를 썼어요' % (len(p), len(card), len(face), len(detail)))


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['make']:
        cmd_make()
    elif a[:1] == ['list']:
        cmd_list()
    elif a[:1] == ['apply'] and len(a) == 2:
        cmd_apply(a[1])
    else:
        sys.exit(__doc__)
