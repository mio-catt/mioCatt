#!/usr/bin/env python3
"""커뮤니티 저장 데이터(비공개 저장소 nte-comments 의 comments/*.json)가 이슈 §6.2 의 제약을 지키는지 점검합니다.
본문은 암호문이라 읽지 않고, 구조·관계·집계만 봐요. 파일은 바꾸지 않습니다.

  댓글 대상   한 글은 한 게시판(캐릭터 또는 파티)에만 속하고, 부모 답글은 같은 게시판의 최상위 글이어야 해요.
  파티 슬롯   최상위 파티 글의 pm: 슬롯 1~4, 후보 1~4, 돌파 0~6, 한 슬롯 안 후보 중복 없음. pm 이 없으면 '미색인'으로 세요.
  투표        추천·비추천 목록에 같은 값이 두 번 없고, 한 사람이 양쪽에 동시에 없고, 글쓴이 본인 표가 없어요.
  축약 투표    투표는 12자리 축약값이에요. 같은 데이터 안의 글쓴이 번호(앞 12자리)와 맞는 표만 '연결 가능', 나머지는 집계로만 보존.
  작업키      글 하나의 i 는 게시판 안에서 유일해요(재시도해도 중복 저장되지 않게 하는 열쇠).
사용:  python3 tools/deploy/comments_check.py <comments 폴더 또는 파일…>      (오류가 있으면 종료 코드 1)
"""
import json, os, re, sys

HEX12, HEX24, KEY = re.compile(r'^[0-9a-f]{12}$'), re.compile(r'^[0-9a-f]{24}$'), re.compile(r'^[A-Za-z0-9]{1,40}$')
CID = re.compile(r'^[A-Za-z0-9_-]{1,40}$')


def meta_problem(m):
    if not isinstance(m, dict) or not isinstance(m.get('ti'), str) or not m['ti'].strip() or len(m['ti']) > 40: return '제목이 올바르지 않아요'
    s = m.get('m')
    if not isinstance(s, list) or not 1 <= len(s) <= 4: return '슬롯은 1~4개여야 해요'
    for n, sl in enumerate(s):
        o = sl.get('o') if isinstance(sl, dict) else None
        if not isinstance(o, list) or not 1 <= len(o) <= 4: return '슬롯 %d 의 후보는 1~4개여야 해요' % (n + 1)
        ids = [q[0] for q in o if isinstance(q, list) and q]
        for q in o:
            if not (isinstance(q, list) and len(q) == 2 and isinstance(q[0], str) and CID.match(q[0]) and isinstance(q[1], int) and not isinstance(q[1], bool) and 0 <= q[1] <= 6): return '슬롯 %d 후보 형식/돌파(0~6)가 올바르지 않아요' % (n + 1)
        if len(set(ids)) != len(ids): return '슬롯 %d 에 같은 후보가 두 번 있어요' % (n + 1)
    return None


def audit(boards):
    """boards: {게시판ID: [글…]} → {err:[…], stat:{…}}"""
    err, stat = [], {'boards': len(boards), 'items': 0, 'replies': 0, 'tombstones': 0, 'edited': 0,
                     'votesUp': 0, 'votesDown': 0, 'votesLinkable': 0, 'votesUnlinkable': 0, 'partyIndexed': 0, 'partyUnindexed': 0}
    authors = set()
    for items in boards.values():
        for it in items:
            if isinstance(it, dict) and isinstance(it.get('u'), str) and HEX24.match(it['u']): authors.add(it['u'][:12])
    for bid, items in boards.items():
        if not isinstance(items, list): err.append('%s: 글 목록이 배열이 아니에요' % bid); continue
        by = {}
        for it in items:
            if not isinstance(it, dict): err.append('%s: 글이 객체가 아니에요' % bid); continue
            i = it.get('i')
            if not isinstance(i, str) or not KEY.match(i): err.append('%s: 작업키가 올바르지 않아요 %r' % (bid, i)); continue
            if i in by: err.append('%s: 작업키 %s 가 두 번 있어요(중복 저장)' % (bid, i)); continue
            by[i] = it
        for i, it in by.items():
            stat['items'] += 1
            where = '%s.%s' % (bid, i)
            if it.get('k') != bid: err.append('%s: 글의 게시판(k=%r)이 들어 있는 파일과 달라요' % (where, it.get('k')))
            if not (isinstance(it.get('u'), str) and HEX24.match(it['u'])): err.append('%s: 글쓴이 번호 형식이 올바르지 않아요' % where)
            if not isinstance(it.get('t'), (int, float)) or isinstance(it.get('t'), bool): err.append('%s: 작성 시각이 숫자가 아니에요' % where)
            if isinstance(it.get('e'), (int, float)): stat['edited'] += 1
            if it.get('g'): stat['tombstones'] += 1
            p = it.get('p')
            if p is not None:
                stat['replies'] += 1
                par = by.get(p)
                if par is None: err.append('%s: 부모 %s 가 같은 게시판에 없어요(다른 대상을 가리키거나 사라짐)' % (where, p))
                elif par.get('p') is not None: err.append('%s: 부모 %s 가 최상위 글이 아니에요(답글은 맨 위 글 아래로 모여야 해요)' % (where, p))
                if 'pm' in it: err.append('%s: 답글에 슬롯 정보(pm)가 있어요' % where)
            up, dn = it.get('up') or [], it.get('dn') or []
            for nm, arr in (('up', up), ('dn', dn)):
                if not isinstance(arr, list) or any(not (isinstance(x, str) and HEX12.match(x)) for x in arr): err.append('%s: %s 투표 값 형식이 올바르지 않아요' % (where, nm)); continue
                if len(set(arr)) != len(arr): err.append('%s: %s 에 같은 사람이 두 번 있어요' % (where, nm))
            if isinstance(up, list) and isinstance(dn, list):
                if set(up) & set(dn): err.append('%s: 같은 사람이 추천과 비추천에 모두 있어요' % where)
                if isinstance(it.get('u'), str) and it['u'][:12] in set(up) | set(dn): err.append('%s: 글쓴이 본인의 표가 있어요' % where)
                stat['votesUp'] += len(up); stat['votesDown'] += len(dn)
                for x in list(up) + list(dn):
                    stat['votesLinkable' if x in authors else 'votesUnlinkable'] += 1
            if bid == 'party' and p is None and not it.get('g'):
                if it.get('pm') is None: stat['partyUnindexed'] += 1
                else:
                    pr = meta_problem(it['pm'])
                    if pr: err.append('%s: 슬롯 정보(pm) — %s' % (where, pr))
                    else: stat['partyIndexed'] += 1
    return {'err': err, 'stat': stat}


def load(paths):
    files = []
    for p in paths:
        if os.path.isdir(p): files += [os.path.join(p, f) for f in sorted(os.listdir(p)) if f.endswith('.json')]
        else: files.append(p)
    boards = {}
    for f in files:
        d = json.load(open(f, encoding='utf-8'))
        boards[os.path.basename(f)[:-5]] = d.get('items', []) if isinstance(d, dict) else d
    return boards


if __name__ == '__main__':
    if len(sys.argv) < 2: print(__doc__); sys.exit(2)
    r = audit(load(sys.argv[1:]))
    for m in r['err'][:100]: print('[오류]', m)
    print('요약:', json.dumps(r['stat'], ensure_ascii=False), '— 오류 %d' % len(r['err']))
    sys.exit(1 if r['err'] else 0)
