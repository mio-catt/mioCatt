#!/usr/bin/env python3
"""추천 콘솔 배치 표(apps/web/src/features/characters/console-layouts.js)를 만들어요.

콘솔 칸은 5×5 판에서 장착 불가 칸 5개를 뺀 20칸이고(배치 유형 1~4, gear.js 의 CTYPE), 게임의 추천은 그 20칸을
조합 시너지 필수 드라이브 4개 + 그 외 드라이브로 빈틈없이 채운 모양이에요. 캐릭터 특성이 'Ⅲ형 드라이브 1개당 +N%' 라서
**3칸 드라이브(Ⅲ형)가 많을수록(Ⅱ형 특화는 2칸 드라이브가 많을수록)** 좋은 배치예요.

  키 = 배치 유형 | 방향까지 구분한 필수 모양 4개 | 특화 칸 수
  블록마다 왼쪽 위를 기준으로 (행, 열) 좌표를 나열해요. 가로 2칸은 0001, 세로 2칸은 0010이에요.
  원래 방향과 개수가 일치하는 기존 배치는 같은 번호에 보존하고 빈 자리만 계산해요.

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
def shape_of(rows): return norm([(r, c) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == '1'])
def fam_key(shapes):
    # gear.js layFam과 같은 키. 평행이동만 허용하고 중복도 보존해요.
    return '+'.join(sorted(''.join(f'{r}{c}' for r, c in norm(shape)) for shape in shapes))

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

# (배치 유형, 카트리지, 특화 칸 수) → 배치 번호 순서로 (꼬리표, 행) 또는 None(계산)
# 사진과 기존 추천에서 방향이 맞는 배치를 유지해요. 같은 조각이라도 방향이 다르면 별도로 계산해요.
LAYOUTS = {
    (1, '디아볼로스', 3): [
        None,
        ('', ['11.aa', '1bbb2', '33332', '.cc4.', '.c44.']),
        ('', ['1a.2b', '1a22b', '3333b', '.44c.', '.4cc.']),
        ('', ['1a.22', '1aa2b', '3333b', '.cc4.', '.c44.']),
    ],
    (1, '음속 블루 고슴도치', 3): [
        None,
        ('', ['ab.11', 'abb21', 'a3322', '.34c.', '.44c.']),
        None,
    ],
    (1, '잃어버린 빛', 3): [
        ('', ['a1.22', 'a113b', 'a443b', '.c43.', '.cc3.']),
        None, None, None,
    ],
    (2, '숲속 반딧불의 마음', 3): [
        ('', ['.aabb', 'ca1b2', 'c11.2', '31..2', '3344.']),
        ('', ['.12aa', '112ab', '1c2.b', '3c..b', '3344.']),
        None,
    ],
    (2, '스트리트 복서', 3): [
        ('', ['.1122', '11332', '444.a', 'bb..a', 'bccc.']),
        None, None, None,
    ],
    (2, '잃어버린 빛', 3): [None, None, None],
    (2, '진홍: 쌍둥이 나비', 3): [
        None,
        ('공식 추천', ['.1222', '1133a', '433.a', '4b..a', 'bbcc.']),
        ('', ['.1123', '11223', '444.a', 'bb..a', 'bccc.']),
        ('', ['.1222', '1133a', 'b33.a', 'b4..a', 'b4cc.']),
    ],
    (3, '디아볼로스', 3): [None, None, None],
    (3, '스트리트 복서', 3): [None, None, None],
    (3, '악마의 피: 저주', 3): [
        ('', ['aa1b.', '211b.', '21.b3', '.44c3', '.4cc3']),
        ('', ['122a.', '12aa.', '1b.34', '.b334', '.b3cc']),
        ('', ['aaab.', '11bb.', '12.34', '.2334', '.23cc']),
    ],
    (3, '음속 블루 고슴도치', 3): [
        None,
        None,
        ('', ['1122.', '312a.', '33.aa', '.bcc4', '.bc44']),
    ],
    (3, '잃어버린 빛', 3): [
        ('', ['a11b.', 'a21b.', 'a2.33', '.24cc', '.244c']),
        ('', ['1aa2.', '11a2.', '33.2b', '.3c2b', '.cc44']),
        ('', ['11aa.', 'b2a3.', 'b2.33', '.2c44', '.2cc4']),
    ],
    (3, '작은 대모험', 2): [None, None, None],
    (4, '숲속 반딧불의 마음', 2): [
        ('', ['.....', 'a1bcc', 'a1b2d', '3122d', '33244']),
        ('', ['.....', 'a1123', 'ab223', 'cb243', 'cdd44']),
        ('', ['.....', 'aa12b', 'c112b', 'c132d', '4433d']),
    ],
    (4, '스트리트 복서', 3): [
        ('', ['.....', 'ab111', 'ab22c', 'a332c', '3344c']),
        ('', ['.....', '111aa', '2233a', 'b3344', 'bccc4']),
        ('', ['.....', 'aa111', 'a2233', '22bb3', 'ccc44']),
    ],
    (4, '잃어버린 빛', 3): [
        ('', ['.....', '11233', 'ab243', 'ab244', 'ab2cc']),
        ('', ['.....', '122ab', '132ab', '133ab', '144cc']),
        ('', ['.....', '1aaa2', '11bb2', '33442', 'ccc42']),
    ],
    (4, '티아의 심야 선술집', 3): [
        ('', ['.....', '11122', 'aa32b', '4a3bb', '443cc']),
        ('', ['.....', '122aa', '12b3a', '1cb33', 'cc444']),
        ('', ['.....', '11aa2', '1bbb2', '34442', '33ccc']),
    ],
}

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
        tokens = [('R', norm(s)) for s in req_shapes] + [('O', n) for n in cb]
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
                    for o in ([sh] if tk[0] == 'R' else orients(sh)):
                        a = o[0]; dr, dc = first[0] - a[0], first[1] - a[1]
                        cs = [(r + dr, c + dc) for r, c in o]
                        if all(x in remaining for x in cs):
                            rec(remaining - frozenset(cs), left[:i] + left[i + 1:], placed + [(tk[0], tuple(cs))])
        # 필수 드라이브의 방향은 고정하고 나머지 조각만 회전해요.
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
        if rr not in seen and all(dist(rr, prev) for prev in taken):
            seen.add(rr); rows_all.append(list(rr))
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
    """생성한 행이 키와 맞는지(판 모양 · 20칸 · 필수 모양 묶음 · 조각이 이어져 있는지) 확인해요."""
    t, fam, obj = key.split('|'); t = int(t)
    def bad(msg): raise SystemExit('배치 %s(%s): %s' % (src, key, msg))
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
    got = fam_key(v for k, v in pcs.items() if k.isdigit())
    if got != fam: bad('필수 드라이브가 %s 인데 키는 %s 예요' % (got, fam))
    n = sum(1 for v in pcs.values() if len(v) == int(obj))
    return n

def build():
    carts = read_cartridges()
    table = {}
    for (t, cart, obj), slots in LAYOUTS.items():
        req = carts[cart]
        key = f'{t}|{fam_key(req)}|{obj}'
        if key in table or not 1 <= len(slots) <= 4:
            raise ValueError(f'{cart}: 중복 키 또는 배치 개수 오류 {key}')
        fixed = [slot[1] for slot in slots if slot]
        missing = slots.count(None)
        if missing:
            _, sols = tilings(t, req, obj)
            extra = pick(sols, missing, key, fixed)
            if len(extra) != missing:
                raise ValueError(f'{cart}: 서로 다른 배치가 부족해요 ({key})')
            generated = iter(extra)
        table[key] = []
        for i, slot in enumerate(slots, 1):
            tag, rows = slot if slot else ('', next(generated))
            validate(key, rows, f'{cart} #{i}')
            table[key].append({'n': f'배치 {i}', 't': tag, 'r': rows})
    return table

def render_js(table):
    lines = ['  // 추천 콘솔 배치 표 — 자동 생성(tools/deploy/make_console_layouts.py). 손으로 고치지 마세요.',
             "  // 키 = '배치 유형|방향을 포함한 필수 드라이브 좌표 묶음|특화 칸 수'. 값 = 배치 목록 {n 이름 · t 꼬리표 · r 5개 행}. 행: . 장착 불가 · 숫자 = 필수 드라이브 한 개 · 영문자 = 그 외 드라이브 한 개",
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
