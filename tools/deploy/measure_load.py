#!/usr/bin/env python3
"""화면별 첫 로딩 측정 (이슈 #2 의 Phase 5 '대표 화면의 전송량·요청 수·표시 시간 전후 비교').

저장소를 로컬 서버로 띄우고, 모바일(390px · 캐시 없음 · CPU 4배 느리게) 브라우저로 대표 화면을 열어
요청 수 · 받은 바이트(서버가 알려 준 Content-Length 합, 압축 전) · 그림 바이트 · DOM 개수 · 표시 시간(LCP)을 표로 보여 줘요.

  python3 tools/deploy/measure_load.py                 표로 출력
  python3 tools/deploy/measure_load.py --json out.json 결과를 파일에도 저장(전후 비교용)
  python3 tools/deploy/measure_load.py --compare a.json b.json   두 결과 비교

필요: Python playwright + Chromium(없으면 안내만 하고 끝나요). 로컬 서버는 압축을 하지 않아서 '압축 전' 크기예요 —
GitHub Pages 는 HTML·JSON 을 gzip 으로 보내서 실제 전송량은 더 작아요(HTML 약 1/3 · JSON 약 1/3.5). 시간은 이 컴퓨터 기준이라 같은 컴퓨터끼리만 비교하세요.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PORT = 8793
ROUTES = [('홈', ''), ('캐릭터 목록', '#캐릭터-목록'), ('캘린더', '#calendar'), ('갤러리', '#gallery'), ('캐릭터 상세', None)]


def first_character_name():
    d = json.loads((ROOT / 'character-site' / 'data' / 'characters.json').read_text(encoding='utf-8'))
    return sorted(d.values(), key=lambda c: (c.get('order') or 0, c.get('id') or ''))[0]['name']


def measure():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit('playwright 가 없어서 측정할 수 없어요(pip install playwright · playwright install chromium).')
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    res = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            for name, h in ROUTES:
                h = h if h is not None else '#' + first_character_name()
                ctx = b.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=2, is_mobile=True)
                pg = ctx.new_page()
                cdp = ctx.new_cdp_session(pg)
                cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
                reqs = []
                pg.on('response', lambda r: reqs.append((r.url, int(r.headers.get('content-length') or 0), r.request.resource_type)))
                pg.add_init_script("window.__lcp=0;new PerformanceObserver(l=>{const e=l.getEntries().pop();window.__lcp=Math.round(e.startTime)}).observe({type:'largest-contentful-paint',buffered:true});")
                pg.goto('http://localhost:%d/character-site/index.html%s' % (PORT, h))
                pg.wait_for_load_state('load')
                pg.wait_for_timeout(3000)
                r = pg.evaluate("()=>({lcp:window.__lcp,nodes:document.getElementsByTagName('*').length})")
                r.update(requests=len(reqs), bytes=sum(x[1] for x in reqs), img_requests=sum(1 for x in reqs if x[2] == 'image'), img_bytes=sum(x[1] for x in reqs if x[2] == 'image'))
                res[name] = r
                ctx.close()
            b.close()
    finally:
        srv.kill()
    return res


def show(res):
    print('%-10s %6s %10s %8s %10s %7s %6s' % ('화면', '요청', '받은 바이트', '그림 수', '그림 바이트', 'LCP ms', 'DOM'))
    for k, r in res.items():
        print('%-10s %6d %9.2fMB %8d %9.2fMB %7d %6d' % (k, r['requests'], r['bytes'] / 1e6, r['img_requests'], r['img_bytes'] / 1e6, r['lcp'], r['nodes']))


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['--compare'] and len(a) == 3:
        x, y = (json.loads(Path(f).read_text(encoding='utf-8')) for f in a[1:])
        for k in x:
            if k in y:
                print('%-10s 받은 바이트 %.2fMB → %.2fMB · 그림 %.2fMB → %.2fMB · 요청 %d → %d' % (k, x[k]['bytes'] / 1e6, y[k]['bytes'] / 1e6, x[k]['img_bytes'] / 1e6, y[k]['img_bytes'] / 1e6, x[k]['requests'], y[k]['requests']))
    else:
        out = measure()
        show(out)
        if a[:1] == ['--json'] and len(a) == 2:
            Path(a[1]).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
