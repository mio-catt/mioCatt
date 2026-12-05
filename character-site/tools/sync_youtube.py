#!/usr/bin/env python3
"""공식 유튜브 채널(@NTE_KO)의 새 영상을 data/characters.json 의 각 캐릭터 '영상 모음'에 자동으로 추가합니다.

- Claude 와 무관하게 GitHub Actions(무료)에서 돌아갑니다. API 키가 필요 없어요(공개 RSS 피드 사용).
- 제목에 캐릭터 이름이 '딱 한 명'만 들어 있는 영상만 추가합니다. 이름이 없거나 여러 명이면 건너뛰고 로그에만 남겨요.
- 이미 들어 있는 영상(ID 기준)은 건너뜁니다. 새 영상이 없으면 파일을 건드리지 않습니다.
- 쇼츠는 https://www.youtube.com/shorts/<ID> 가 정상 응답하는지로 구분해서 "type":"short" 를 붙입니다.

사용:  python3 tools/sync_youtube.py                # 실제 반영
       python3 tools/sync_youtube.py --dry-run      # 파일 수정 없이 결과만 출력
       python3 tools/sync_youtube.py --feed-file x.xml --no-short-check   # 테스트용
"""
import argparse, datetime as dt, json, os, re, sys, urllib.error, urllib.request
import xml.etree.ElementTree as ET

CHANNEL_ID = 'UC0042GfGERAl0AzXR0j8TPA'  # https://www.youtube.com/@NTE_KO
FEED = 'https://www.youtube.com/feeds/videos.xml?channel_id=' + CHANNEL_ID
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'characters.json')
NS = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}
UA = {'User-Agent': 'Mozilla/5.0 (compatible; nte-archive-sync/1.0)'}
ID_RE = re.compile(r'(?:v=|youtu\.be/|/shorts/|/embed/)([A-Za-z0-9_-]{11})')


def http(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def is_short(vid):
    """/shorts/<ID> 가 그대로 200 이면 쇼츠, 일반 영상이면 watch 로 리다이렉트(3xx)돼요. 확인 실패 시 일반 영상으로 봅니다."""
    req = urllib.request.Request('https://www.youtube.com/shorts/' + vid, headers=UA, method='HEAD')
    try:
        with urllib.request.build_opener(_NoRedirect).open(req, timeout=15) as r:
            return r.status == 200
    except Exception:
        return False


def clean_title(t):
    t = re.sub(r'^\s*[\[《<【(]\s*(?:이환|NTE|Neverness to Everness)[^\]》>】)]*[\]》>】)]\s*', '', t, flags=re.I)
    return re.sub(r'\s+', ' ', t).strip()


def kst_date(published):
    d = dt.datetime.fromisoformat(published.replace('Z', '+00:00'))
    return (d + dt.timedelta(hours=9)).strftime('%Y-%m-%d') if d.tzinfo is None else d.astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%Y-%m-%d')


def match_chars(title, chars):
    low = title.lower(); hit = []
    for cid, c in chars.items():
        nm = (c.get('name') or '').strip()
        if not nm:
            continue
        if re.fullmatch(r'[A-Za-z0-9 ]+', nm):
            ok = re.search(r'(?<![A-Za-z0-9])' + re.escape(nm.lower()) + r'(?![A-Za-z0-9])', low)
        else:
            ok = nm in title
        if ok:
            hit.append(cid)
    # '라크리모사' 처럼 다른 이름을 포함하는 이름이 있으면 더 긴 이름만 인정
    hit = [h for h in hit if not any(o != h and (chars[h]['name'] in chars[o]['name']) for o in hit)]
    return hit


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--feed-file')
    ap.add_argument('--no-short-check', action='store_true')
    a = ap.parse_args()

    raw = open(DATA, encoding='utf-8').read()
    chars = json.loads(raw)
    known = set()
    for c in chars.values():
        for v in c.get('videos', []) or []:
            u = v if isinstance(v, str) else (v or {}).get('url', '')
            m = ID_RE.search(u or '')
            if m:
                known.add(m.group(1))

    xml = open(a.feed_file, 'rb').read() if a.feed_file else http(FEED)
    root = ET.fromstring(xml)
    entries = []
    for e in root.findall('a:entry', NS):
        vid = (e.findtext('yt:videoId', default='', namespaces=NS) or '').strip()
        title = (e.findtext('a:title', default='', namespaces=NS) or '').strip()
        pub = (e.findtext('a:published', default='', namespaces=NS) or '').strip()
        if re.fullmatch(r'[A-Za-z0-9_-]{11}', vid) and title:
            entries.append((vid, title, pub))
    print('피드 영상 %d개, 이미 등록된 영상 ID %d개' % (len(entries), len(known)))

    added, skipped = [], []
    for vid, title, pub in reversed(entries):  # 오래된 것부터
        if vid in known:
            continue
        hit = match_chars(title, chars)
        if len(hit) != 1:
            skipped.append((vid, title, '캐릭터 이름 없음' if not hit else '여러 캐릭터: ' + ','.join(chars[h]['name'] for h in hit)))
            continue
        short = (not a.no_short_check) and is_short(vid)
        item = {'date': kst_date(pub) if pub else '', 'title': clean_title(title), 'url': ('https://www.youtube.com/shorts/' if short else 'https://www.youtube.com/watch?v=') + vid}
        if short:
            item['type'] = 'short'
        if not item['date']:
            del item['date']
        item = {k: item[k] for k in sorted(item)}
        chars[hit[0]].setdefault('videos', []).append(item)
        known.add(vid)
        added.append((chars[hit[0]]['name'], item))

    for n, it in added:
        print('추가: %s · %s (%s)' % (n, it['title'], it['url']))
    for vid, t, why in skipped:
        print('건너뜀(%s): %s [%s]' % (why, t, vid))
    if not added:
        print('새로 추가할 영상이 없어요.')
        return 0
    if a.dry_run:
        print('(dry-run: 파일은 수정하지 않았어요)')
        return 0
    out = json.dumps(chars, ensure_ascii=False, indent=2) + ('\n' if raw.endswith('\n') else '')
    json.loads(out)  # 안전 확인
    open(DATA, 'w', encoding='utf-8', newline='').write(out)
    print('characters.json 에 %d개 영상을 추가했어요.' % len(added))
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except urllib.error.URLError as ex:
        print('피드를 읽지 못했어요: %s (다음 실행 때 다시 시도해요)' % ex)
        sys.exit(0)
