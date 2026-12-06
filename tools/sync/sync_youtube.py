#!/usr/bin/env python3
"""공식 유튜브 채널(@NTE_KO)의 새 영상을 data/characters.json 의 각 캐릭터 '영상 모음'에 자동으로 추가합니다.

- Claude 와 무관하게 GitHub Actions(무료)에서 돌아갑니다. API 키가 필요 없어요(공개 RSS 피드 사용).
- 제목에 캐릭터 이름(또는 데이터의 선택 필드 ytAlias)이 '딱 한 명'만 들어 있는 영상만 추가합니다. 없거나 여러 명이면 '보류'로 로그에만 남겨요.
- 이미 들어 있는 영상(ID 기준: watch·youtu.be·shorts·embed·live 주소 모두 같은 ID 로 인식)은 건너뜁니다.
- 쇼츠 여부는 https://www.youtube.com/shorts/<ID> 로 확인합니다. 확인이 불확실하면(네트워크 오류 등) 그 영상은 이번엔 보류하고 다음 실행에서 다시 봅니다.
- 쓰기 전에 카탈로그 형식을 검사하고, 임시 파일에 쓴 뒤 한 번에 교체합니다. 새 영상이 없으면 파일을 건드리지 않습니다.

종료 코드(운영자가 '정상 무변경'과 '못 가져옴'을 구분할 수 있게):
  0 정상(반영했거나, 새 영상이 없음)   2 피드를 못 가져옴(네트워크/HTTP)   3 피드가 예상과 다름(다른 채널·형식 오류)   4 카탈로그/쓰기 오류
요약은 표준 출력의 'RESULT:' 줄, 그리고 GitHub Actions 에서는 $GITHUB_OUTPUT(status, added)과 $GITHUB_STEP_SUMMARY 에 남습니다.

사용:  python3 tools/sync/sync_youtube.py                # 실제 반영
       python3 tools/sync/sync_youtube.py --dry-run      # 파일 수정 없이 결과만 출력
       python3 tools/sync/sync_youtube.py --feed-file x.xml --no-short-check --data 복사본.json   # 테스트용
"""
import argparse, datetime as dt, json, os, re, subprocess, sys, tempfile, urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'deploy'))
import catalog_check

CHANNEL_ID = 'UC0042GfGERAl0AzXR0j8TPA'  # https://www.youtube.com/@NTE_KO
FEED = 'https://www.youtube.com/feeds/videos.xml?channel_id=' + CHANNEL_ID
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'character-site', 'data', 'characters.json')
NS = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}
UA = {'User-Agent': 'Mozilla/5.0 (compatible; nte-archive-sync/1.1)'}
MAX_FEED_BYTES = 2 * 1024 * 1024
VID = re.compile(r'[A-Za-z0-9_-]{11}')
YT_HOSTS = {'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'}
OK, FEED_ERR, FEED_BAD, DATA_ERR = 0, 2, 3, 4


def video_id(url):
    """YouTube 주소에서 영상 ID 를 꺼냄(watch?v= · youtu.be/ · /shorts/ · /embed/ · /live/ · /v/). 다른 사이트나 잘못된 길이는 None."""
    try:
        u = urllib.parse.urlparse(str(url or '').strip())
    except ValueError:
        return None
    host = (u.hostname or '').lower()
    if host == 'youtu.be':
        c = u.path.lstrip('/').split('/')[0]
    elif host in YT_HOSTS:
        parts = [x for x in u.path.split('/') if x]
        if parts and parts[0] in ('shorts', 'embed', 'live', 'v') and len(parts) > 1:
            c = parts[1]
        elif parts and parts[0] == 'watch':
            c = (urllib.parse.parse_qs(u.query).get('v') or [''])[0]
        else:
            return None
    else:
        return None
    return c if VID.fullmatch(c) else None


def http(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read(MAX_FEED_BYTES + 1)
    if len(raw) > MAX_FEED_BYTES:
        raise ValueError('피드가 너무 커요')
    return raw


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def is_short(vid):
    """True=쇼츠(/shorts/<ID> 가 그대로 200), False=일반 영상(watch 로 3xx 리다이렉트), None=확인 불가(오류·차단·5xx)."""
    req = urllib.request.Request('https://www.youtube.com/shorts/' + vid, headers=UA, method='HEAD')
    try:
        with urllib.request.build_opener(_NoRedirect).open(req, timeout=15) as r:
            return True if r.status == 200 else None
    except urllib.error.HTTPError as ex:
        return False if 300 <= ex.code < 400 else None
    except Exception:
        return None


def clean_title(t):
    t = re.sub(r'^\s*[\[《<【(]\s*(?:이환|NTE|Neverness to Everness)[^\]》>】)]*[\]》>】)]\s*', '', t, flags=re.I)
    return re.sub(r'\s+', ' ', t).strip()


def kst_date(published):
    d = dt.datetime.fromisoformat(published.replace('Z', '+00:00'))
    kst = dt.timezone(dt.timedelta(hours=9))
    d = d.replace(tzinfo=dt.timezone.utc) if d.tzinfo is None else d
    return d.astimezone(kst).strftime('%Y-%m-%d')


def names_of(c):
    out = []
    for n in [c.get('name')] + (c.get('ytAlias') if isinstance(c.get('ytAlias'), list) else []):
        if isinstance(n, str) and n.strip():
            out.append(n.strip())
    return out


def match_chars(title, chars):
    low = title.lower(); hit = {}
    for cid, c in chars.items():
        for nm in names_of(c):
            if re.fullmatch(r'[A-Za-z0-9 ]+', nm):
                ok = re.search(r'(?<![A-Za-z0-9])' + re.escape(nm.lower()) + r'(?![A-Za-z0-9])', low)
            else:
                ok = nm in title
            if ok:
                hit[cid] = max(hit.get(cid, ''), nm, key=len)
    # '라크리모사' 처럼 다른 이름을 포함하는 이름이 있으면 더 긴 이름만 인정
    return [h for h in hit if not any(o != h and hit[h] in hit[o] and hit[h] != hit[o] for o in hit)]


def parse_feed(xml):
    """(entries, dropped) 를 돌려줍니다. 예상한 Atom 피드가 아니거나 다른 채널이면 ValueError."""
    try:
        root = ET.fromstring(xml)
    except ET.ParseError as ex:
        raise ValueError('XML 을 읽을 수 없어요: %s' % ex)
    if root.tag != '{%s}feed' % NS['a']:
        raise ValueError('Atom 피드가 아니에요(루트 %s)' % root.tag)
    cid = (root.findtext('yt:channelId', default='', namespaces=NS) or '').strip()
    if cid.removeprefix('UC') != CHANNEL_ID.removeprefix('UC'):  # 실제 피드는 'UC' 없이 ID 만 줘요
        raise ValueError('예상한 채널의 피드가 아니에요(channelId=%r)' % cid)
    entries, dropped = [], 0
    for e in root.findall('a:entry', NS):
        vid = (e.findtext('yt:videoId', default='', namespaces=NS) or '').strip()
        title = (e.findtext('a:title', default='', namespaces=NS) or '').strip()
        pub = (e.findtext('a:published', default='', namespaces=NS) or '').strip()
        if VID.fullmatch(vid) and title:
            entries.append((vid, title, pub))
        else:
            dropped += 1
    return entries, dropped


def atomic_write_text(path, text):
    d = os.path.dirname(os.path.abspath(path)); fd, tmp = tempfile.mkstemp(prefix='.sync-', suffix='.tmp', dir=d)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8', newline='') as f:
            f.write(text); f.flush(); os.fsync(f.fileno())
        os.chmod(tmp, os.stat(path).st_mode & 0o7777)
        os.replace(tmp, path)
    except BaseException:
        try: os.unlink(tmp)
        except OSError: pass
        raise


def report(status, lines, added=0):
    py = sys.version.split()[0]
    try:
        rev = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True, timeout=10).stdout.strip() or '?'
    except Exception:
        rev = '?'
    print('RESULT: %s (added=%d, python=%s, rev=%s)' % (status, added, py, rev))
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            f.write('status=%s\nadded=%d\n' % (status, added))
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write('### 새 영상 확인: **%s**\n\n- 추가 %d개 · Python %s · 스크립트 리비전 `%s` · %s UTC\n' % (status, added, py, rev, dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%d %H:%M')))
            for l in lines[:40]:
                f.write('- ' + l + '\n')


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--feed-file')
    ap.add_argument('--no-short-check', action='store_true')
    ap.add_argument('--data', default=DATA)
    a = ap.parse_args(argv)

    try:
        with open(a.data, encoding='utf-8') as f:
            raw = f.read()
        chars = json.loads(raw)
    except (OSError, ValueError) as ex:
        print('카탈로그를 읽을 수 없어요: %s' % ex); report('data_error', ['카탈로그 읽기 실패: %s' % ex]); return DATA_ERR
    prob = catalog_check.problems(chars)
    if prob:
        print('카탈로그 형식 오류(수정 전에는 영상을 추가하지 않아요):\n  ' + '\n  '.join(prob[:10])); report('data_error', prob); return DATA_ERR

    known = set()
    for c in chars.values():
        for v in c.get('videos') or []:
            i = video_id(v if isinstance(v, str) else v.get('url'))
            if i:
                known.add(i)

    try:
        if a.feed_file:
            with open(a.feed_file, 'rb') as f:
                xml = f.read()
        else:
            xml = http(FEED)
    except (urllib.error.URLError, OSError, ValueError, TimeoutError) as ex:
        print('피드를 가져오지 못했어요: %s (정상 무변경이 아니라 "수집 실패"예요. 다음 실행 때 다시 시도해요)' % ex)
        print('::warning::YouTube 피드를 가져오지 못했어요: %s' % ex)
        report('feed_error', ['피드 가져오기 실패: %s' % ex]); return FEED_ERR
    try:
        entries, dropped = parse_feed(xml)
    except ValueError as ex:
        print('피드 형식 오류: %s' % ex); print('::warning::YouTube 피드가 예상과 달라요: %s' % ex)
        report('feed_invalid', ['피드 형식 오류: %s' % ex]); return FEED_BAD
    print('피드 영상 %d개(무효 항목 %d개 버림), 이미 등록된 영상 ID %d개' % (len(entries), dropped, len(known)))

    added, held = [], []
    for vid, title, pub in reversed(entries):  # 오래된 것부터
        if vid in known:
            continue
        hit = match_chars(title, chars)
        if len(hit) != 1:
            held.append((vid, title, '캐릭터 이름 없음' if not hit else '여러 캐릭터: ' + ','.join(chars[h]['name'] for h in hit))); continue
        date = ''
        if pub:
            try:
                date = kst_date(pub)
            except ValueError:
                held.append((vid, title, '발행일 형식 오류: %r' % pub)); continue
        short = False
        if not a.no_short_check:
            short = is_short(vid)
            if short is None:
                held.append((vid, title, '쇼츠 여부 확인 불가(다음 실행에서 다시 확인)')); continue
        c = chars[hit[0]]
        if c.get('videos') is None:
            c['videos'] = []
        item = {'title': clean_title(title), 'url': ('https://www.youtube.com/shorts/' if short else 'https://www.youtube.com/watch?v=') + vid}
        if date:
            item['date'] = date
        if short:
            item['type'] = 'short'
        item = {k: item[k] for k in sorted(item)}
        c['videos'].append(item); known.add(vid)
        added.append((c['name'], item))

    lines = ['추가: %s · %s' % (n, it['title']) for n, it in added] + ['보류(%s): %s [%s]' % (why, t, v) for v, t, why in held]
    for l in lines:
        print(l)
    if not added:
        print('새로 추가할 영상이 없어요.')
        report('unchanged', lines); return OK
    prob = catalog_check.problems(chars)
    if prob:
        print('결과가 카탈로그 형식에 맞지 않아 저장하지 않아요: ' + '; '.join(prob[:5])); report('data_error', prob); return DATA_ERR
    if a.dry_run:
        print('(dry-run: 파일은 수정하지 않았어요)')
        report('dry_run', lines, len(added)); return OK
    out = json.dumps(chars, ensure_ascii=False, indent=2) + ('\n' if raw.endswith('\n') else '')
    try:
        json.loads(out)
        atomic_write_text(a.data, out)
    except (ValueError, OSError) as ex:
        print('저장 실패(원본은 그대로예요): %s' % ex); report('data_error', ['저장 실패: %s' % ex]); return DATA_ERR
    print('characters.json 에 %d개 영상을 추가했어요.' % len(added))
    report('changed', lines, len(added)); return OK


if __name__ == '__main__':
    sys.exit(main())
