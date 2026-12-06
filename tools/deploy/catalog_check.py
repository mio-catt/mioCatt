#!/usr/bin/env python3
"""characters.json(카탈로그)의 최소 형식 검사. 백업·복원·영상 동기화·CI 가 같은 기준을 씁니다.

계약(지금 화면이 실제로 읽는 범위만):
  - 최상위는 {캐릭터ID: 캐릭터} 객체이고 비어 있지 않다.
  - 캐릭터는 객체이고, name 은 비어 있지 않은 문자열이다.
  - videos 는 없거나 null 이거나 배열이다. 원소는 URL 문자열이거나 url(문자열)을 가진 객체다.
사용:  python3 tools/deploy/catalog_check.py character-site/data/characters.json     (문제가 있으면 목록을 출력하고 종료 코드 1)
"""
import json, sys


def problems(data):
    out = []
    if not isinstance(data, dict):
        return ['최상위가 객체가 아니에요(%s)' % type(data).__name__]
    if not data:
        return ['캐릭터가 하나도 없어요']
    for cid, c in data.items():
        if not isinstance(cid, str) or not cid:
            out.append('캐릭터 ID 가 올바르지 않아요: %r' % (cid,)); continue
        if not isinstance(c, dict):
            out.append('%s: 캐릭터가 객체가 아니에요' % cid); continue
        nm = c.get('name')
        if not isinstance(nm, str) or not nm.strip():
            out.append('%s: name 이 비어 있어요' % cid)
        v = c.get('videos')
        if v is None:
            continue
        if not isinstance(v, list):
            out.append('%s: videos 가 배열이 아니에요' % cid); continue
        for i, x in enumerate(v):
            if isinstance(x, str):
                continue
            if not (isinstance(x, dict) and isinstance(x.get('url'), str)):
                out.append('%s: videos[%d] 형식이 올바르지 않아요' % (cid, i))
    return out


def stats(data):
    return len(data), sum(len(c.get('videos') or []) for c in data.values() if isinstance(c, dict))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        print(__doc__); sys.exit(2)
    try:
        d = json.load(open(sys.argv[1], encoding='utf-8'))
    except (OSError, ValueError) as ex:
        print('읽을 수 없어요: %s' % ex); sys.exit(1)
    p = problems(d)
    if p:
        print('\n'.join(p[:50])); sys.exit(1)
    print('정상: 캐릭터 %d명, 영상 %d개' % stats(d))
