#!/usr/bin/env python3
"""추천 콘솔 배치 표(apps/web/src/features/characters/console-layouts.js)를 만들어요.

콘솔 칸은 5×5 판에서 장착 불가 칸 5개를 뺀 20칸이고(배치 유형 1~4, gear.js 의 CTYPE), 게임의 추천은 그 20칸을
조합 시너지 필수 드라이브 4개 + 그 외 드라이브로 빈틈없이 채운 모양이에요. 캐릭터 특성이 'Ⅲ형 드라이브 1개당 +N%' 라서
**3칸 드라이브(Ⅲ형)가 많을수록(Ⅱ형 특화는 2칸 드라이브가 많을수록)** 좋은 배치예요.

  키     = '<배치 유형>|<필수 드라이브 모양 묶음>|<특화 칸 수>'   예) '3|II+L3+L3+I4|3'
           (모양 이름: II·I3·L3·I4·S4·Z4 …, 돌려서 같은 모양은 같은 이름. 카트리지가 달라도 필수 모양 묶음이 같으면
           같은 배치를 써요: 디아볼로스 = 잃어버린 빛, 진홍 = 스트리트 복서, 숲속 반딧불의 마음 = 악마의 피 …)
  값     = 배치 목록 [{n: 이름, t: 꼬리표, r: [5개 행]}]   행 글자: '.' 장착 불가 · '1'~'4' 필수 드라이브 한 개 · 'a'~ 그 외 드라이브 한 개

배치의 출처는 둘이에요.
  1) 운영자가 붙여 준 사진(PHOTOS): 사진을 칸 단위로 읽어 옮긴 거예요(사진 번호는 src). 같은 키로 모이는 것끼리 합쳐요.
  2) 사진이 없는 키(NEED): 이 스크립트가 가능한 배치를 모두 찾아 **특화 칸 수가 가장 많은 것** 중 서로 가장 다른 것 3개를 골라요
     (같은 입력이면 항상 같은 결과).

사용:
  python3 tools/deploy/make_console_layouts.py           # 표를 다시 만들어 저장
  python3 tools/deploy/make_console_layouts.py --check   # 저장된 파일이 지금 규칙과 같은지만 확인(다르면 종료 코드 1)
"""
import json, os, random, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GEAR = os.path.join(ROOT, 'apps/web/src/features/characters/gear.js')
OUT = os.path.join(ROOT, 'apps/web/src/features/characters/console-layouts.js')

# 배치 유형별 콘솔 칸(# = 장착 가능). gear.js 의 CGRID 와 같아야 해요(시험이 확인).
BOARD = {
    1: ['##.##', '#####', '#####', '.###.', '.###.'],
    2: ['.####', '#####', '###.#', '##..#', '####.'],
    3: ['####.', '####.', '##.##', '.####', '.####'],
    4: ['.....', '#####', '#####', '#####', '#####'],
}

# ── 모양 도우미 ──
def norm(cells):
    mr = min(r for r, c in cells); mc = min(c for r, c in cells)
    return tuple(sorted((r - mr, c - mc) for r, c in cells))
def rot(cells): return norm([(c, -r) for r, c in cells])
def orients(cells):
    out, cur = set(), norm(cells)
    for _ in range(4): out.add(cur); cur = rot(cur)
    return sorted(out)
def canon(cells): return min(orients(cells))
def shape_of(rows): return norm([(r, c) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == '1'])
_NAMED = {}
for _n, _rows in {'II': ['11'], 'I3': ['111'], 'L3': ['11', '1.'], 'I4': ['1111'], 'S4': ['.11', '11.'], 'Z4': ['11.', '.11'],
                  'L4': ['1.', '1.', '11'], 'J4': ['.1', '.1', '11'], 'T4': ['111', '.1.'], 'O4': ['11', '11']}.items():
    _NAMED[canon(shape_of(_rows))] = _n
def shape_name(cells):
    return _NAMED[canon(cells)]
def fam_key(shapes):
    names = [shape_name(s) for s in shapes]
    return '+'.join(sorted(names, key=lambda n: (_size(n), n)))
def _size(n): return {'II': 2, 'I3': 3, 'L3': 3}.get(n, 4)

def read_cartridges():
    """gear.js 의 CART_FX 에서 카트리지 이름 → 필수 드라이브 모양 4개를 읽어요."""
    src = open(GEAR, encoding='utf-8').read()
    out = {}
    for m in re.finditer(r"\n\s*'([^']+)': \{ coin: '[0-9a-f]+'", src):
        name = m.group(1)
        i = src.index('shapes:', m.end()) + len('shapes:')
        while src[i] == ' ': i += 1
        depth, j = 0, i
        while True:
            if src[j] == '[': depth += 1
            elif src[j] == ']':
                depth -= 1
                if depth == 0: break
            j += 1
        arr = json.loads(src[i:j + 1].replace("'", '"'))
        out[name] = [shape_of(rows) for rows in arr]
    return out

# ── 사진에서 옮긴 배치 ──
# 키 → [(사진 번호, 꼬리표, 행 5개)]  (꼬리표: '게임 추천' = 게임 화면의 「추천」 칸 · '공식 추천' = 사진 속 표기)
# 사진 번호는 운영자가 12-09 03:06 에 붙여 준 12장의 순서예요. 1번은 화면 캡처라 자료가 아니에요.
PHOTOS = {
    # 3·2·11번: 디아볼로스·잃어버린 빛(Ⅱ·Ⅲ·Ⅲ·Ⅳ) / 배치 유형 1·3 — 치명 확률 +32%(Ⅲ형 4개 × 8%)
    '1|II+L3+L3+I4|3': [
        ('11', '', ['a1.22', 'a113b', 'a443b', '.c43.', '.cc3.']),
        ('2-1', '', ['11.aa', '1bbb2', '33332', '.cc4.', '.c44.']),
        ('2-2', '', ['1a.2b', '1a22b', '3333b', '.44c.', '.4cc.']),
        ('2-3', '', ['1a.22', '1aa2b', '3333b', '.cc4.', '.c44.']),
    ],
    '3|II+L3+L3+I4|3': [
        ('3-1', '', ['a11b.', 'a21b.', 'a2.33', '.24cc', '.244c']),
        ('3-2', '', ['1aa2.', '11a2.', '33.2b', '.3c2b', '.cc44']),
        ('3-3', '', ['11aa.', 'b2a3.', 'b2.33', '.2c44', '.2cc4']),
    ],
    # 신쿠(잃어버린 빛) / 배치 유형 4 / Ⅲ형 특화(3칸 드라이브 4개 → 치명 피해+64%). 배치 2는 게임 화면 자체의 「추천」 표시가 있었어요(꼬리표는 운영자 요청으로 생략)
    '4|II+L3+L3+I4|3': [
        ('s-1', '', ['.....', '11233', 'ab243', 'ab244', 'ab2cc']),
        ('s-2', '', ['.....', '122ab', '132ab', '133ab', '144cc']),
        ('s-3', '', ['.....', '1aaa2', '11bb2', '33442', 'ccc42']),
    ],
    # 4번: 스트리트 복서(Ⅱ·Ⅲ·Ⅲ·Ⅳ) / 배치 유형 4 — 공격력 +40%
    '4|II+I3+L3+S4|3': [
        ('4-1', '', ['.....', 'ab111', 'ab22c', 'a332c', '3344c']),
        ('4-2', '', ['.....', '111aa', '2233a', 'b3344', 'bccc4']),
        ('4-3', '', ['.....', 'aa111', 'a2233', '22bb3', 'ccc44']),
    ],
    # 7·9번: 배치 유형 2
    '2|II+I3+L3+S4|3': [
        ('9', '', ['.1122', '11332', '444.a', 'bb..a', 'bccc.']),
        ('7-1', '공식 추천', ['.1222', '1133a', '433.a', '4b..a', 'bbcc.']),
        ('7-2', '', ['.1123', '11223', '444.a', 'bb..a', 'bccc.']),
        ('7-3', '', ['.1222', '1133a', 'b33.a', 'b4..a', 'b4cc.']),
    ],
    # 6번: 숲속 반딧불의 마음(Ⅱ·Ⅲ·Ⅲ·Ⅳ) / 배치 유형 2
    # 13번: 니샤가 실제 게임에서 쓰는 배치(운영자가 직접 칸을 짚어 줌) — 필수 드라이브 4개는 전부 들어가지만
    # 그 외 칸이 3칸으로 안 뭉쳐서 Ⅲ형 드라이브가 2개(치명 확률 +15%)뿐이에요. 배치1~2(+30%, 계산상 최대)보다
    # 낮아도, 실제로 쓰는 배치라 그대로 추가했어요(화면에는 표시 없이 조용히 끼워 넣고, 효율 최대 검증은 src로 빼요).
    '2|II+I3+L3+Z4|3': [
        ('6-1', '', ['.aabb', 'ca1b2', 'c11.2', '31..2', '3344.']),
        ('6-2', '', ['.12aa', '112ab', '1c2.b', '3c..b', '3344.']),
        ('13', '', ['.aa33', 'aa432', '144.2', '14..2', 'bbcc.']),
    ],
    # 5번: 악마의 피: 저주 / 배치 유형 3 — 치명 확률 +32%
    '3|II+I3+L3+Z4|3': [
        ('5-1', '', ['aa1b.', '211b.', '21.b3', '.44c3', '.4cc3']),
        ('5-2', '', ['122a.', '12aa.', '1b.34', '.b334', '.b3cc']),
        ('5-3', '', ['aaab.', '11bb.', '12.34', '.2334', '.23cc']),
    ],
    # 12번: 숲속 반딧불의 마음 / 배치 유형 4 / Ⅱ형 특화(2칸 드라이브 5개 → 치명 확률 +30%)
    '4|II+I3+L3+Z4|2': [
        ('12-1', '', ['.....', 'a1bcc', 'a1b2d', '3122d', '33244']),
        ('12-2', '', ['.....', 'a1123', 'ab223', 'cb243', 'cdd44']),
        ('12-3', '', ['.....', 'aa12b', 'c112b', 'c132d', '4433d']),
    ],
    # 에드가(티아의 심야 선술집) / 배치 유형 4 / Ⅲ형 특화(3칸 드라이브 6개 → HP+60%)
    '4|I3+I3+L3+L3|3': [
        ('e-1', '', ['.....', '11122', 'aa32b', '4a3bb', '443cc']),
        ('e-2', '', ['.....', '122aa', '12b3a', '1cb33', 'cc444']),
        ('e-3', '', ['.....', '11aa2', '1bbb2', '34442', '33ccc']),
    ],
}

# 사진이 없어서 직접 찾을 키(주석 = 쓰는 캐릭터)
NEED = [
    '1|L3+L3+L3+L3|3',   # 사키리·아들러·하니엘(음속 블루 고슴도치) — 일로이는 캐릭터 자료에 직접 적힌 배치가 먼저예요
    '2|II+L3+L3+I4|3',   # 치즈(잃어버린 빛)
    '3|L3+L3+L3+L3|3',   # 감정사·하토르(음속 블루 고슴도치)
    '3|II+I3+L3+S4|3',   # 하토르(스트리트 복서)
    '3|II+II+I4+S4|2',   # 파디아(작은 대모험, Ⅱ형 특화)
]
SHOW = 3     # 키마다 최소 이만큼(사진이 더 많으면 사진 전부, 최대 MAXN)
MAXN = 4

# ── 직접 찾기 ──
def tilings(t, req_shapes, obj):
    """판 t 의 20칸을 필수 모양 4개 + 그 외 드라이브로 채우는 모든 방법 중 특화 칸 수(obj 칸 드라이브 개수)가 가장 많은 것들."""
    cells = frozenset((r, c) for r in range(5) for c in range(5) if BOARD[t][r][c] == '#')
    rest = len(cells) - sum(len(s) for s in req_shapes)
    # 그 외 드라이브 칸 수 묶음 후보 (특화 칸 수 많은 순)
    def combos(total, minpart=2):
        res = []
        def go(left, mn, cur):
            if left == 0: res.append(tuple(cur)); return
            for s in range(mn, 5):
                if s <= left: go(left - s, s, cur + [s])
        go(total, minpart, []); return res
    base = sum(1 for s in req_shapes if len(s) == obj)
    cand = sorted(combos(rest), key=lambda cb: (-(base + cb.count(obj)), cb))
    allshapes = {2: [shape_of(['11'])], 3: [shape_of(['111']), shape_of(['11', '1.'])],
                 4: [shape_of(r) for r in (['1111'], ['.11', '11.'], ['11.', '.11'], ['1.', '1.', '11'], ['.1', '.1', '11'], ['111', '.1.'], ['11', '11'])]}
    for cb in cand:
        score = base + cb.count(obj)
        tokens = [('R', canon(s)) for s in req_shapes] + [('O', n) for n in cb]
        sols = []
        def rec(remaining, left, placed):
            if len(sols) >= 60000: return
            if not remaining:
                sols.append(list(placed)); return
            first = min(remaining)
            seen = set()
            for i, tk in enumerate(left):
                if tk in seen: continue
                seen.add(tk)
                shapes = [tk[1]] if tk[0] == 'R' else allshapes[tk[1]]
                for sh in shapes:
                    for o in orients(sh):
                        a = o[0]; dr, dc = first[0] - a[0], first[1] - a[1]
                        cs = [(r + dr, c + dc) for r, c in o]
                        if all(x in remaining for x in cs):
                            rec(remaining - frozenset(cs), left[:i] + left[i + 1:], placed + [(tk[0], tuple(cs))])
        # R 토큰은 모양을 돌려서, O 토큰은 가능한 모든 모양으로
        rec(cells, tokens, [])
        if sols: return score, sols
    return None, []

def render_rows(sol):
    g = [['.'] * 5 for _ in range(5)]
    reqs = sorted([p for k, p in sol if k == 'R'], key=min)
    oths = sorted([p for k, p in sol if k == 'O'], key=min)
    for i, p in enumerate(reqs):
        for r, c in p: g[r][c] = str(i + 1)
    for i, p in enumerate(oths):
        for r, c in p: g[r][c] = 'abcdefghij'[i]
    return [''.join(x) for x in g]

def joins(rows):
    s = set()
    for r in range(5):
        for c in range(5):
            if rows[r][c] == '.': continue
            if c < 4 and rows[r][c + 1] == rows[r][c]: s.add((r, c, 'h'))
            if r < 4 and rows[r + 1][c] == rows[r][c]: s.add((r, c, 'v'))
    return s
def req_mask(rows): return {(r, c) for r in range(5) for c in range(5) if rows[r][c].isdigit()}
def dist(a, b): return len(joins(a) ^ joins(b)) + len(req_mask(a) ^ req_mask(b))

def pick(sols, k, seed, taken):
    """서로 가장 다른 배치 k개(이미 있는 taken 과도 다르게). 같은 입력이면 같은 결과."""
    rows_all = []
    seen = set()
    for s in sols:
        rr = tuple(render_rows(s))
        if rr not in seen: seen.add(rr); rows_all.append(list(rr))
    rng = random.Random(seed); rng.shuffle(rows_all)
    rows_all = rows_all[:4000]
    chosen = []
    base = list(taken)
    while len(chosen) < k and rows_all:
        if not base and not chosen: best = rows_all[0]
        else:
            ref = base + chosen
            best = max(rows_all, key=lambda x: (min(dist(x, y) for y in ref), -rows_all.index(x)))
        chosen.append(best); rows_all = [x for x in rows_all if x != best]
    return chosen

def validate(key, rows, src='?'):
    """사진에서 옮긴 행이 키와 맞는지(판 모양 · 20칸 · 필수 모양 묶음 · 조각이 이어져 있는지) 확인해요."""
    t, fam, obj = key.split('|'); t = int(t)
    def bad(msg): raise SystemExit('사진 %s(%s): %s' % (src, key, msg))
    if len(rows) != 5 or any(len(r) != 5 for r in rows): bad('5×5 가 아니에요')
    for r in range(5):
        for c in range(5):
            if (rows[r][c] != '.') != (BOARD[t][r][c] == '#'): bad('(%d,%d) 가 배치 유형 %d 의 칸과 달라요' % (r, c, t))
    pcs = {}
    for r in range(5):
        for c in range(5):
            if rows[r][c] != '.': pcs.setdefault(rows[r][c], []).append((r, c))
    for ch, cells in pcs.items():
        seen, stack = {cells[0]}, [cells[0]]
        while stack:
            r, c = stack.pop()
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (r + d[0], c + d[1])
                if n in cells and n not in seen: seen.add(n); stack.append(n)
        if len(seen) != len(cells): bad('조각 %s 가 이어져 있지 않아요' % ch)
        if not 2 <= len(cells) <= 4: bad('조각 %s 가 %d칸이에요' % (ch, len(cells)))
    got = '+'.join(sorted((shape_name(norm(v)) for k, v in pcs.items() if k.isdigit()), key=lambda n: (_size(n), n)))
    if got != fam: bad('필수 드라이브가 %s 인데 키는 %s 예요' % (got, fam))
    n = sum(1 for v in pcs.values() if len(v) == int(obj))
    return n

def build():
    carts = read_cartridges()
    for key, items in PHOTOS.items():
        for src, t, rows in items: validate(key, rows, src)
    table = {}
    for key, items in PHOTOS.items():
        table[key] = [{'n': '', 't': t, 'r': rows, 'src': src} for src, t, rows in items]
    for key in NEED:
        t, fam, obj = key.split('|'); t = int(t); obj = int(obj)
        req = None
        for cn, shapes in carts.items():
            if fam_key(shapes) == fam: req = shapes; break
        if req is None: raise SystemExit('필수 모양 묶음 %s 을 가진 카트리지가 gear.js 에 없어요' % fam)
        score, sols = tilings(t, req, obj)
        if not sols: raise SystemExit('키 %s 의 배치를 찾지 못했어요' % key)
        table[key] = [{'n': '', 't': '', 'r': r, 'src': ''} for r in pick(sols, SHOW, key, [])]
    # 사진이 SHOW 보다 적은 키는 직접 찾은 것으로 채워요
    for key in list(table):
        t, fam, obj = key.split('|'); t = int(t); obj = int(obj)
        have = len(table[key])
        if have >= SHOW: continue
        req = next(sh for cn, sh in carts.items() if fam_key(sh) == fam)
        score, sols = tilings(t, req, obj)
        extra = pick(sols, SHOW - have, key, [x['r'] for x in table[key]])
        table[key] += [{'n': '', 't': '', 'r': r, 'src': ''} for r in extra]
    for key, lst in table.items():
        lst[:] = lst[:MAXN]
        for i, x in enumerate(lst): x['n'] = '배치 %d' % (i + 1)
    return table

def render_js(table):
    lines = ['  // 추천 콘솔 배치 표 — 자동 생성(tools/deploy/make_console_layouts.py). 손으로 고치지 마세요.',
             "  // 키 = '배치 유형|필수 드라이브 모양 묶음|특화 칸 수'. 값 = 배치 목록 {n 이름 · t 꼬리표 · r 5개 행}. 행: . 장착 불가 · 숫자 = 필수 드라이브 한 개 · 영문자 = 그 외 드라이브 한 개",
             '  var CON_LAY = {']
    keys = sorted(table, key=lambda k: (int(k.split('|')[0]), k))
    for ki, key in enumerate(keys):
        lines.append("    '%s': [" % key)
        for i, x in enumerate(table[key]):
            lines.append("      { n: '%s', t: '%s', r: [%s] }%s" % (x['n'], x['t'], ', '.join("'%s'" % r for r in x['r']), ',' if i < len(table[key]) - 1 else ''))
        lines.append('    ]' + (',' if ki < len(keys) - 1 else ''))
    lines.append('  };')
    return '\n'.join(lines) + '\n'

def main():
    text = render_js(build())
    if '--check' in sys.argv:
        cur = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
        if cur != text:
            print('console-layouts.js 가 규칙과 달라요 — python3 tools/deploy/make_console_layouts.py 로 다시 만드세요'); sys.exit(1)
        print('정상: console-layouts.js 가 규칙과 같아요'); return
    with open(OUT, 'w', encoding='utf-8') as f: f.write(text)
    print('저장:', os.path.relpath(OUT, ROOT), '(%d개 키)' % text.count("': ["))

if __name__ == '__main__':
    main()
