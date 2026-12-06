#!/usr/bin/env python3
"""contracts/*.schema.json 이 실제 데이터와 맞는지 확인합니다(외부 패키지 없이, 이 스키마가 쓰는 키워드만 해석).
실행: python3 tests/tools/test_contracts.py"""
import json, os, re, subprocess, unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')


def load(p):
    return json.load(open(os.path.join(ROOT, p), encoding='utf-8'))


def errors(schema, v, path='$'):
    out = []
    if 'const' in schema and v != schema['const']: out.append('%s: %r 이(가) %r 이어야 해요' % (path, v, schema['const']))
    if 'enum' in schema and v not in schema['enum']: out.append('%s: %r 은(는) 허용 목록에 없어요' % (path, v))
    t = schema.get('type')
    if t == 'object':
        if not isinstance(v, dict): return out + ['%s: 객체가 아니에요' % path]
        for k in schema.get('required', []):
            if k not in v: out.append('%s: %s 가 없어요' % (path, k))
        props = schema.get('properties', {})
        for k, x in v.items():
            if k in props: out += errors(props[k], x, path + '.' + k)
            elif schema.get('additionalProperties') is False: out.append('%s: 정의되지 않은 필드 %s' % (path, k))
    elif t == 'string':
        if not isinstance(v, str): return out + ['%s: 문자열이 아니에요' % path]
        if len(v) < schema.get('minLength', 0): out.append('%s: 너무 짧아요' % path)
        if 'pattern' in schema and not re.search(schema['pattern'], v): out.append('%s: 형식이 달라요 %r' % (path, v[:60]))
    return out


class T(unittest.TestCase):
    def test_real_catalog_matches_contracts(self):
        cat, ill, vid = load('character-site/data/characters.json'), load('contracts/illust.schema.json'), load('contracts/video.schema.json')
        bad, n = [], 0
        for cid, c in cat.items():
            for i, x in enumerate(c.get('illusts') or []): n += 1; bad += ['%s.illusts[%d] %s' % (cid, i, e) for e in errors(ill, x)]
            for i, x in enumerate(c.get('videos') or []):
                if isinstance(x, dict): n += 1; bad += ['%s.videos[%d] %s' % (cid, i, e) for e in errors(vid, x)]
        self.assertGreater(n, 100)
        self.assertEqual(bad, [], '\n'.join(bad[:20]))

    def test_global_illusts_match_contract(self):
        src = open(os.path.join(ROOT, 'content/media/global-illusts.js'), encoding='utf-8').read()
        m = re.search(r'window\.NTE_ILLUSTS = (\[.*\]);', src, re.S)
        self.assertTrue(m, '전역 목록을 찾지 못했어요')
        items = json.loads(m.group(1)); ill = load('contracts/illust.schema.json')
        self.assertTrue(items)
        for x in items: self.assertEqual(errors(ill, x), [])

    def test_validator_rejects_bad_item(self):  # 검사기가 실제로 잡아내는지
        ill = load('contracts/illust.schema.json')
        self.assertTrue(errors(ill, {'title': 'x', 'artist': 'no-at', 'site': 'pixiv', 'date': '12/01', 'url': 'https://x.com/other/status/1', 'text': '', 'account': '?', 'handle': 'other'}))
        self.assertTrue(errors(ill, {'title': 'x'}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
