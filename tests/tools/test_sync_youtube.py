#!/usr/bin/env python3
"""sync_youtube.py 자동 검증(네트워크 없이 가짜 피드로). 실행: python3 tests/tools/test_sync_youtube.py"""
import hashlib, json, os, shutil, sys, tempfile, unittest, warnings
warnings.simplefilter('ignore', ResourceWarning)
TOOLS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools')
for _d in ('deploy', 'sync'): sys.path.insert(0, os.path.join(TOOLS, _d))
import sync_youtube as S

CH = S.CHANNEL_ID.removeprefix('UC')  # 실제 피드 형식(UC 없음). UC 가 붙은 형식도 test_channel_id_forms 에서 확인
def entry(vid, title, pub='2026-12-01T03:00:00+00:00'):
    return '<entry><yt:videoId>%s</yt:videoId><title>%s</title><published>%s</published></entry>' % (vid, title, pub)
def feed(*es, channel=CH, root='feed'):
    return ('<?xml version="1.0"?><%s xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015"><yt:channelId>%s</yt:channelId>%s</%s>' % (root, channel, ''.join(es), root)).encode()
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()

BASE = {'p01': {'name': '나나리', 'videos': [{'url': 'https://www.youtube.com/live/AAAAAAAAAAA', 'title': '기존'}]},
        'p02': {'name': '라크리모사', 'videos': None},
        'p03': {'name': '라크', 'videos': []},
        'p04': {'name': '별칭캐', 'ytAlias': ['Aliasy'], 'videos': []}}

class T(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.data = os.path.join(self.d, 'c.json')
        json.dump(BASE, open(self.data, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); open(self.data, 'a').write('\n')
        self.feed = os.path.join(self.d, 'f.xml'); self.before = sha(self.data)
        os.environ.pop('GITHUB_OUTPUT', None); os.environ.pop('GITHUB_STEP_SUMMARY', None)
    def run_(self, xml, *extra):
        if xml is not None: open(self.feed, 'wb').write(xml)
        return S.main(['--data', self.data, '--feed-file', self.feed, '--no-short-check', *extra])
    def cat(self): return json.load(open(self.data, encoding='utf-8'))

    def test_unchanged_is_ok_and_file_untouched(self):
        self.assertEqual(self.run_(feed(entry('AAAAAAAAAAA', '나나리 영상'))), S.OK); self.assertEqual(sha(self.data), self.before)  # /live/ 주소와 같은 ID 는 중복
        self.assertEqual(self.run_(feed()), S.OK); self.assertEqual(sha(self.data), self.before)  # 정상 빈 피드

    def test_add_and_idempotent(self):
        x = feed(entry('BBBBBBBBBBB', '[이환] 나나리 소개'), entry('CCCCCCCCCCC', '라크리모사 PV'))
        self.assertEqual(self.run_(x), S.OK); c = self.cat()
        self.assertEqual([v['url'] for v in c['p01']['videos']][-1], 'https://www.youtube.com/watch?v=BBBBBBBBBBB')
        self.assertEqual(c['p02']['videos'][0]['date'], '2026-12-01')  # videos:null 이었던 캐릭터도 추가됨
        self.assertEqual(len(c['p03']['videos']), 0, '긴 이름(라크리모사)만 인정해야 해요')
        h = sha(self.data); self.assertEqual(self.run_(x), S.OK); self.assertEqual(sha(self.data), h, '같은 피드를 다시 읽으면 변화가 없어야 해요')

    def test_dry_run_writes_nothing(self):
        self.assertEqual(self.run_(feed(entry('BBBBBBBBBBB', '나나리 소개')), '--dry-run'), S.OK); self.assertEqual(sha(self.data), self.before)

    def test_bad_date_does_not_block_others(self):
        self.assertEqual(self.run_(feed(entry('BBBBBBBBBBB', '나나리 A', 'garbage'), entry('CCCCCCCCCCC', '나나리 B'))), S.OK)
        urls = [v['url'] for v in self.cat()['p01']['videos']]; self.assertIn('https://www.youtube.com/watch?v=CCCCCCCCCCC', urls); self.assertNotIn('https://www.youtube.com/watch?v=BBBBBBBBBBB', urls)

    def test_ambiguous_and_nameless_are_held(self):
        self.assertEqual(self.run_(feed(entry('BBBBBBBBBBB', '나나리와 라크리모사'), entry('CCCCCCCCCCC', '이름 없음'))), S.OK); self.assertEqual(sha(self.data), self.before)

    def test_alias(self):
        self.assertEqual(self.run_(feed(entry('BBBBBBBBBBB', 'Aliasy trailer'))), S.OK); self.assertEqual(len(self.cat()['p04']['videos']), 1)

    def test_feed_failures_have_distinct_exit_codes(self):
        self.assertEqual(self.run_(None, ), S.FEED_ERR)  # 파일 없음 = 가져오기 실패
        self.assertEqual(self.run_(feed(channel='UCwrongwrongwrongwrongwr')), S.FEED_BAD)
        self.assertEqual(self.run_(feed(root='rss')), S.FEED_BAD)
        self.assertEqual(self.run_(b'<html>not a feed'), S.FEED_BAD)
        self.assertEqual(self.run_(b'\x00\x01'), S.FEED_BAD)
        self.assertEqual(sha(self.data), self.before)

    def test_bad_catalog_stops(self):
        for bad in ('[]', '{}', 'not json', '{"p1": {"name": "x", "videos": "oops"}}', '{"p1": {"name": ""}}'):
            open(self.data, 'w').write(bad); h = sha(self.data)
            self.assertEqual(self.run_(feed(entry('BBBBBBBBBBB', 'x'))), S.DATA_ERR, bad); self.assertEqual(sha(self.data), h)

    def test_short_check_unknown_is_deferred(self):
        orig = S.is_short
        try:
            S.is_short = lambda v: None
            self.assertEqual(S.main(['--data', self.data, '--feed-file', self.feed]) if open(self.feed, 'wb').write(feed(entry('BBBBBBBBBBB', '나나리 새 영상'))) else 0, S.OK)
            self.assertEqual(sha(self.data), self.before, '확인 불가면 추가하지 않고 다음 실행으로 미뤄야 해요')
            S.is_short = lambda v: True; S.main(['--data', self.data, '--feed-file', self.feed])
            self.assertEqual(self.cat()['p01']['videos'][-1], {'date': '2026-12-01', 'title': '나나리 새 영상', 'type': 'short', 'url': 'https://www.youtube.com/shorts/BBBBBBBBBBB'})
        finally: S.is_short = orig

    def test_write_failure_keeps_original(self):
        orig = S.atomic_write_text
        try:
            def boom(*a): raise OSError('disk full')
            S.atomic_write_text = boom
            self.assertEqual(self.run_(feed(entry('BBBBBBBBBBB', '나나리 새 영상'))), S.DATA_ERR); self.assertEqual(sha(self.data), self.before)
            self.assertEqual([f for f in os.listdir(self.d) if f.startswith('.sync-')], [])
        finally: S.atomic_write_text = orig

    def test_video_id_forms(self):
        v = 'dQw4w9WgXcQ'
        for u in ('https://www.youtube.com/watch?v=%s&t=1' % v, 'https://youtu.be/%s?si=x' % v, 'https://www.youtube.com/shorts/%s' % v, 'https://www.youtube.com/embed/%s' % v, 'https://www.youtube.com/live/%s' % v, 'https://m.youtube.com/watch?v=%s' % v):
            self.assertEqual(S.video_id(u), v, u)
        for u in ('https://vimeo.com/watch?v=%s' % v, 'https://www.youtube.com/watch?v=short', 'https://evil.com/youtu.be/%s' % v, '', None, 'https://www.youtube.com/@NTE_KO'):
            self.assertIsNone(S.video_id(u), u)

    def test_channel_id_forms(self):
        for cid in (S.CHANNEL_ID, S.CHANNEL_ID.removeprefix('UC')):
            self.assertEqual(self.run_(feed(entry('BBBBBBBBBBB', '나나리 새 영상 ' + cid[:3]), channel=cid), '--dry-run'), S.OK, cid)

    def test_summary_outputs(self):
        o, s = os.path.join(self.d, 'o'), os.path.join(self.d, 's'); os.environ['GITHUB_OUTPUT'] = o; os.environ['GITHUB_STEP_SUMMARY'] = s
        self.run_(feed(entry('BBBBBBBBBBB', '나나리 새 영상'))); self.assertIn('status=changed', open(o).read()); self.assertIn('Python', open(s, encoding='utf-8').read())

if __name__ == '__main__':
    unittest.main(verbosity=1, warnings='ignore')
