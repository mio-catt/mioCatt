#!/usr/bin/env python3
"""카탈로그 데이터 모델 검사 — 이슈 §6.1 의 요구를 지금 데이터에서 확인 가능한 범위로 옮긴 것이에요.
catalog_check.py 가 '형식'이라면 이쪽은 '관계와 일관성'입니다.

  미디어   공급자(provider)+공급자 안의 ID 로 한 건씩. 같은 캐릭터 안의 중복은 오류, 여러 캐릭터에 걸친 같은 영상은
           '한 레코드에 여러 캐릭터 연결'이 필요하다는 안내(info). 캐릭터 없는 공용 일러스트는 그대로 허용.
  캘린더   일정은 연도 없이 M/D 로 적혀 있어서, 앞 일정보다 거꾸로 가면 연도가 넘어간 것으로 보고 풀어서 비교해요(연도를 직접 적은 YYYY-MM-DD 도 쓸 수 있어요 — 1.6 처럼 해를 넘기는 새 일정).
           버전 사이 공백·겹침, 일정이 버전 기간 밖으로 나감, 서버별 기간이 버전 기간을 덮는지, 서버를 적지 않은 일정의 시각 기준(CALTZ=GMT+9) 명시 여부, 서버마다 tz(중국 GMT+8, 그 외 GMT+9) 명시 여부.
  육성     growth.<탭>.cost[i] 가 [] 이면 '재료가 안 드는 구간', 배열이 아니면 '자료 없음' — 서로 다른 상태로 세요.
           재료 count 는 0 이상 정수, 재료 id(없으면 name) 필요. (지금 카탈로그에는 growth 자료가 아직 없어요)
  육성가이드 growthGuide(원작자 카드를 글로 옮긴 칸): status 는 pending/unreleased 만(그땐 다른 내용 없음). 그 밖에는 출처의 원작자·사이트가 반드시 있어야 하고(링크·제목·버전·날짜는 원본에 있을 때만),
           포지션·스킬 육성·소재 4개(강적·계열·계략 무대 스테이지·보스 모두 나무위키 목록의 이름)·추천 스탯(있으면)(칸 수 = 머리글 수, 제목 괄호 = 머리글)·각성·참고사항 형식과 **강조** 짝이 맞아야 해요. 미출시 캐릭터는 unreleased 여야 해요.
  스킬     설명의 {n} 자리표시마다 vals[n-1] 가 있어야 하고, 계수(coef) 행은 최대 레벨+공명 보너스(1) 만큼의 값을 가져야 해요(모자라면 마지막 값이 반복돼
           틀린 수치가 조용히 나와요). 도시 스킬의 레벨별 효과는 최대 레벨 이하, 중간이 비면 경고.
  콘솔     새 형식(sets·rows·tips·trait)의 추천 배치 행은 1~9칸 같은 너비의 [.g0-9a-z] 문자열, sets 의 시너지(syn)는 label+shapes. 콘솔 유형(consoleType)은 1~4.
           (콘솔 배치 명단에는 이름만 있는데 카탈로그에 그 이름이 없으면 안내: ID 로 consoleType 을 지정해야 연결돼요)
  참조     --against 이전 판: 사라진 캐릭터 ID 는 contracts/retired-characters.json 에 은퇴로 적혀 있어야 해요.
           --refs 커뮤니티가 가리키는 캐릭터 ID 목록(파티 글의 슬롯 등)이 카탈로그나 은퇴 목록에 있어야 해요.
사용:
  python3 tools/deploy/model_check.py [characters.json] [--against 이전판.json] [--refs ids.txt] [--strict]
오류가 있으면 종료 코드 1. --strict 는 경고도 오류로 봐요.
"""
import json, os, re, subprocess, sys
from datetime import date

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DEFAULT = os.path.join(ROOT, 'character-site', 'data', 'characters.json')
RETIRED = os.path.join(ROOT, 'contracts', 'retired-characters.json')
BASE_YEAR = 2026  # 1.0 버전 시작(4/29)의 해. 연도 전환 검사용 기준
# 육성 소재 4칸의 순서는 [강적 · 일반 적 소재 계열 · 이능력 강화 소재를 주는 후디니의 계략 무대 스테이지 · 보스]. 네 칸 모두 나무위키 '이환/적'·'이환/육성 재료' 표기 그대로만 받아요
# (원작 카드의 줄임말 '라이더·고래·아라크네·T여사·부호·장미·하트·컵·모자' 나 소재 이름이 섞이지 않게). 새 적·스테이지가 나오면 여기와 docs/data-model.md 를 같이 고쳐요.
STRONG_ENEMIES = ('머리 없는 라이더', '둥지새', '왕나비', '심해 감옥', '비트 마왕', '세레니티', '검은 책')
BOSS_ENEMIES = ('멈추지 않는 아라크네', '모픽스', '수금원', '우아한 부패자, 둥지 어미')
MATERIAL_FAMILY_TIERS = {  # 계열 → 1·2·3단계 소재 이름(레벨·이능력 탭 '필요한 재료' 셋째 줄이 가이드의 계열과 맞는지 검사해요)
    '속삭임': ('잃어버린 속삭임', '모호한 속삭임', '모순된 속삭임'),
    '실루엣': ('빛바랜 실루엣', '초점 잃은 실루엣', '어두운 실루엣'),
    '숫자 부호': ('흐릿한 숫자 부호', '미해독 숫자 부호', '뒤틀린 숫자 부호'),
    '망상': ('허황된 망상', '간절한 망상', '초월적 망상'),
}
MATERIAL_FAMILIES = ('속삭임', '실루엣', '숫자 부호', '망상')  # 둘째 칸: 일반 적이 주는 계열 이름(모순된·모호한·잃어버린 속삭임처럼 3단계 소재의 묶음 이름)
MATERIAL_STAGES = ('비둘기 조심', '포커 티 파티', '서프라이즈 파티', '텔레파시', '탈옥의 예술')  # 셋째 칸: 후디니의 계략 무대 — 이능력 강화 소재(「올리브 가지」·「백장미」·「검은 모자」·「두근대는 밤」·「제2의 자아」 계열)를 주는 스테이지


# ── 미디어 ──
def media_key(m):
    """영상/일러스트 주소 → (공급자, 공급자 안의 ID). 모르는 형식이면 None."""
    u = m.get('url') if isinstance(m, dict) else m
    if not isinstance(u, str): return None
    r = re.match(r'^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:[^#]*&)?v=|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])', u)
    if r: return ('youtube', r.group(1))
    r = re.match(r'^https?://(?:www\.)?(?:x|twitter)\.com/([A-Za-z0-9_]+)/status/(\d+)', u)
    if r: return ('x', r.group(2))
    return None


def check_media(data, global_illusts, out):
    seen = {}  # key → [(캐릭터 or '(공용)', 종류)]
    for cid, c in data.items():
        for kind in ('videos', 'illusts'):
            mine = set()
            for i, m in enumerate(c.get(kind) or []):
                k = media_key(m)
                if k is None:
                    out['warn'].append('%s: %s[%d] 의 주소에서 공급자·ID 를 알 수 없어요' % (cid, kind, i)); continue
                if k in mine: out['err'].append('%s: %s 에 같은 %s:%s 가 두 번 있어요' % (cid, kind, *k))
                mine.add(k); seen.setdefault(k, []).append((cid, kind))
    for i, m in enumerate(global_illusts or []):
        k = media_key(m)
        if k is None: out['warn'].append('공용 일러스트[%d] 주소에서 공급자·ID 를 알 수 없어요' % i); continue
        seen.setdefault(k, []).append(('(공용)', 'illusts'))
    shared = {k: v for k, v in seen.items() if len(v) > 1}
    for k, v in sorted(shared.items()):
        out['info'].append('같은 미디어 %s:%s 가 %d 곳에 있어요 → 한 레코드에 캐릭터 여러 명을 연결하는 형태가 필요해요: %s' % (k[0], k[1], len(v), ', '.join('%s/%s' % x for x in v)))
    out['stat']['media'] = len(seen); out['stat']['mediaShared'] = len(shared)


# ── 캘린더 ──
def md(s):
    r = re.match(r'^(\d{1,2})/(\d{1,2})$', s) if isinstance(s, str) else None
    if not r: return None
    m, d = int(r.group(1)), int(r.group(2))
    return (m, d) if 1 <= m <= 12 and 1 <= d <= 31 else None


def iso(s):
    """'YYYY-MM-DD' → date. 이 형식이 아니면 None, 형식은 맞는데 없는 날짜(2027-02-30 등)면 False."""
    r = re.match(r'^(\d{4})-(\d{2})-(\d{2})$', s) if isinstance(s, str) else None
    if not r: return None
    try: return date(int(r.group(1)), int(r.group(2)), int(r.group(3)))
    except ValueError: return False


def cal_date(s, ref):
    """일정 날짜 한 칸 — 'YYYY-MM-DD'(연도가 적힌 날짜, 화면도 그대로 써요) 또는 'M/D'(ref 에 가장 가까운 해). 알 수 없거나 없는 날짜면 None."""
    d = iso(s)
    if d is not None: return d or None
    x = md(s)
    return near(x, ref) if x else None


def near(x, ref):
    """M/D → ref 날짜에서 가장 가까운 해의 날짜(연도 전환: 12/23 다음 1/6 이면 다음 해). 없는 날짜(2/30 등)면 None."""
    best = None
    for y in (ref.year - 1, ref.year, ref.year + 1):
        try: d = date(y, x[0], x[1])
        except ValueError: return None
        if best is None or abs((d - ref).days) < abs((best - ref).days): best = d
    return best


def check_calendar(cal, out):
    if not cal: out['err'].append('캘린더 자료를 읽지 못했어요'); return
    if not re.match(r'^GMT[+-]\d{1,2}$', cal.get('basis') or ''):
        out['err'].append('서버를 적지 않은 일정의 시각 기준(CALTZ, 예: GMT+9)이 없거나 형식이 달라요')
    CALD, CALV, CALT = cal['CALD'], cal['CALV'], cal['CALT']
    order = [v for g in CALV for v in g[1]]
    prev_end, res, standing = None, {}, []
    for v in order:
        if v not in CALD:
            out['warn'].append('%s: 일정 자료가 아직 없어요(버전 목록에는 있음)' % v); continue
        c = CALD[v]; p = c.get('period') or []
        if len(p) != 2 or any(iso(x) is None and not md(x) for x in p): out['err'].append('%s: period 가 M/D 또는 YYYY-MM-DD 두 개가 아니에요 %r' % (v, p)); continue
        s0 = md(p[0])
        ref = prev_end or date(BASE_YEAR, s0[0] if s0 else 1, 1)
        S = cal_date(p[0], ref)
        if S is None: out['err'].append('%s: 없는 날짜예요 %r' % (v, p)); continue
        E = cal_date(p[1], S)
        if E is None or E <= S: out['err'].append('%s: 끝이 시작보다 늦지 않아요 %r' % (v, p)); continue
        if (E - S).days > 190: out['warn'].append('%s: 한 버전이 6개월보다 길어요 — 연도 전환이 잘못 해석됐는지 확인해 주세요' % v)
        servers = []
        for x in c.get('servers') or []:
            a_ = cal_date(x.get('start'), S)
            b_ = cal_date(x.get('end'), a_) if a_ else None
            if not a_ or not b_ or b_ < a_: out['err'].append('%s: 서버 "%s" 기간이 올바르지 않아요' % (v, x.get('name'))); continue
            servers.append((x.get('name'), a_, b_))
            tz = x.get('tz')
            if not isinstance(tz, str) or not re.match(r'^GMT[+-]\d{1,2}$', tz) or int(tz[3:]) not in range(-12, 15):
                out['err'].append('%s: 서버 "%s" 에 시각 기준 tz(예: GMT+8)가 없거나 형식이 달라요 %r' % (v, x.get('name'), tz))
            if a_ < S or b_ > E: out['err'].append('%s: 서버 "%s" 기간이 버전 기간을 벗어나요' % (v, x.get('name')))
        if servers:
            if min(x[1] for x in servers) != S or max(x[2] for x in servers) != E:
                out['warn'].append('%s: 서버별 기간을 합쳐도 버전 기간(%s~%s)과 같지 않아요' % (v, p[0], p[1]))
            tzs = {x.get('tz') for x in c.get('servers') or []}
            if len(servers) > 1 and len(tzs) == 1: out['warn'].append('%s: 서버가 여럿인데 시각 기준이 모두 같아요(%s) — 서버마다 다른지 확인해 주세요' % (v, next(iter(tzs))))
        if prev_end is not None:
            if S > prev_end: out['err'].append('%s: 앞 버전 끝(%s)과 시작(%s) 사이에 공백이 있어요' % (v, prev_end, S))
            elif S < prev_end:
                # 서버별로 시작이 다른 버전이면(예: 중국 먼저) 앞 버전과 겹치는 게 정상 — 가장 늦은 서버 시작이 앞 버전 끝과 맞아야 해요
                if servers and max(x[1] for x in servers) == prev_end: out['info'].append('%s: 앞 버전과 %s~%s 가 겹치는 건 서버별 시작일 차이 때문이에요' % (v, S, prev_end))
                else: out['err'].append('%s: 앞 버전과 기간이 겹쳐요(앞 끝 %s, 시작 %s)' % (v, prev_end, S))
        res[v] = (S, E); prev_end = E
        for ev in c.get('ev') or []:
            if len(ev) != 4 or ev[0] not in CALT: out['err'].append('%s: 일정 형식이 올바르지 않아요 %r' % (v, ev)); continue
            a_ = cal_date(ev[2], S); b_ = cal_date(ev[3], a_) if a_ else None
            if not a_ or not b_: out['err'].append('%s: 일정 날짜가 올바르지 않아요 %r' % (v, ev)); continue
            if b_ < a_: out['err'].append('%s: "%s" 끝이 시작보다 빨라요' % (v, ev[1])); continue
            if ev[0] == 'p': standing.append((a_, b_, ev[1], v)); continue  # 상시 이벤트는 버전 경계와 상관없이 이어져요 — 아래에서 따로 이어짐을 확인
            if a_ < S or b_ > E: out['err'].append('%s: "%s" 가 버전 기간(%s~%s)을 벗어나요' % (v, ev[1], p[0], p[1]))
    standing.sort()
    for x, y in zip(standing, standing[1:]):
        if y[0] > x[1]: out['err'].append('상시 이벤트 "%s"(끝 %s)와 "%s"(시작 %s) 사이에 공백이 있어요' % (x[2], x[1], y[2], y[0]))
        elif y[0] < x[1]: out['err'].append('상시 이벤트 "%s" 와 "%s" 기간이 겹쳐요' % (x[2], y[2]))
    out['stat']['calendarVersions'] = len(res); out['stat']['standingEvents'] = len(standing)


# ── 육성 ──
def check_event_links(data, cal, out):
    """픽업(c) 일정은 제목 끝 '(표시 이름)' 으로 캐릭터를 찾아요(화면의 bnFind). 이름을 고치거나 오타가 나면 조용히 연결이 끊겨서(배너에서 캐릭터가 빠짐) 경고로 알려요.
    등록 전의 신규 캐릭터를 미리 적어 두는 경우도 있어서 오류가 아니라 경고예요."""
    if not cal: return
    names = {}
    for cid, c in data.items():
        if isinstance(c, dict): names.setdefault(c.get('name'), []).append(cid)
    total = linked = 0
    for v, o in cal['CALD'].items():
        for e in o.get('ev', []):
            if not e or e[0] != 'c' or len(e) < 2 or not isinstance(e[1], str): continue
            total += 1
            m = re.search(r'\(([^)]+)\)\s*$', e[1]); ids = names.get(m.group(1)) if m else None
            if not m: out['warn'].append('%s: 픽업 일정 %r 의 제목 끝에 (캐릭터 표시 이름)이 없어요' % (v, e[1]))
            elif not ids: out['warn'].append('%s: 픽업 일정 %r 의 캐릭터 이름 %r 이 카탈로그에 없어요(표시 이름이 바뀌었거나 아직 등록 전이에요)' % (v, e[1], m.group(1)))
            elif len(ids) > 1: out['warn'].append('%s: 픽업 일정 %r 의 이름 %r 을 가진 캐릭터가 여럿이에요(%s) — 화면은 첫 번째만 써요' % (v, e[1], m.group(1), ', '.join(ids)))
            else: linked += 1
    out['stat']['pickupLinks'] = {'total': total, 'linked': linked}


def _check_mats(cid, tab, mats, out):
    """growth.<탭>.mats — 줄 목록[[{name,img,count}…]…]. 모르는 칸은 {} (임시 아이콘). 이미지는 https·assets/·/_blob/<id> 만, 수량은 0 이상 정수."""
    where = '%s: growth.%s.mats' % (cid, tab)
    if not isinstance(mats, list) or not mats: out['err'].append(where + ' 는 줄의 목록이어야 해요'); return
    for i, row in enumerate(mats):
        if not isinstance(row, list) or not row: out['err'].append('%s[%d] 는 칸의 목록이어야 해요' % (where, i)); continue
        for j, it in enumerate(row):
            at = '%s[%d][%d]' % (where, i, j)
            if not isinstance(it, dict): out['err'].append(at + ' 는 객체여야 해요(모르는 칸은 {})'); continue
            if 'name' in it and not _txt(it['name']): out['err'].append(at + '.name 이 비었어요')
            img = it.get('img')
            if img is not None and not (isinstance(img, str) and re.match(r'^(https://|assets/|/_blob/[0-9a-f]{32}$)', img)): out['err'].append('%s.img 는 https:// · assets/ · /_blob/<id> 만 쓸 수 있어요(%r)' % (at, img))
            n = it.get('count')
            if n is not None and (isinstance(n, bool) or not isinstance(n, int) or n < 0): out['err'].append('%s.count 가 0 이상 정수가 아니에요 %r' % (at, n))


def _check_family_row(cid, tab, mats, c, out):
    """레벨·이능력 탭 '필요한 재료' 셋째 줄(3칸) = 가이드(growthGuide.materials[1])가 가리키는 일반 적 소재 계열의 1→3단계. 이름이 있는 칸이 하나라도 있으면 계열과 순서가 맞아야 해요."""
    if not isinstance(mats, list) or len(mats) < 3 or not isinstance(mats[2], list): return
    names = [it.get('name') if isinstance(it, dict) else None for it in mats[2]]
    if not any(names): return
    gm = ((c.get('growthGuide') or {}).get('materials')) or []
    fam = gm[1] if len(gm) > 1 else None
    want = MATERIAL_FAMILY_TIERS.get(fam)
    if want is None and not gm and (c.get('growthGuide') or {}).get('status') == 'unreleased':
        # 가이드가 아직 없는 미출시 캐릭터 — 가리킬 계열이 없으니, 이름이 어느 계열의 1→3단계와 순서까지 같은지만 봐요(가이드가 생기면 위 검사가 적용돼요)
        if tuple(names) not in MATERIAL_FAMILY_TIERS.values(): out['err'].append('%s: growth.%s.mats 셋째 줄 %s 이(가) 어느 일반 소재 계열의 1→3단계와도 달라요(미출시)' % (cid, tab, names))
        return
    if want is None: out['err'].append('%s: growth.%s.mats 셋째 줄에 소재 이름이 있는데 가이드의 일반 소재 계열(%r)을 알 수 없어요' % (cid, tab, fam)); return
    if tuple(names) != want: out['err'].append('%s: growth.%s.mats 셋째 줄 %s 이(가) 가이드 계열 %s 의 1→3단계 %s 와 달라요' % (cid, tab, names, fam, list(want)))


def _check_console_stats(cid, t, out):
    """growth.console.main / .sub — 콘솔 탭의 '메인·서브 속성 스탯 추천' 글줄. 빈 글줄 없이 문자열 목록이어야 해요."""
    for k in ('main', 'sub'):
        if k not in t: continue
        v = t[k]
        if not isinstance(v, list) or not v or not all(_txt(x) for x in v): out['err'].append('%s: growth.console.%s 는 빈 글이 없는 문자열 목록이어야 해요(%r)' % (cid, k, v))


def _check_level_range(cid, tab, t, out):
    """레벨·아크 탭의 구간(min·max) — 현재/목표 레벨 조절이 이 범위로 움직여요. 둘 다 정수(불리언 제외)이고 min < max, rec 가 있으면 그 사이."""
    lo, hi, rec = t.get('min', 1), t.get('max'), t.get('rec')
    isint = lambda v: isinstance(v, int) and not isinstance(v, bool)
    if not (isint(lo) and isint(hi) and 1 <= lo < hi): out['err'].append('%s: growth.%s.min·max 는 1 ≤ min < max 인 정수여야 해요(min=%r, max=%r)' % (cid, tab, lo, hi)); return
    if rec is not None and not (isint(rec) and lo <= rec <= hi): out['err'].append('%s: growth.%s.rec 는 min~max 사이 정수여야 해요(%r)' % (cid, tab, rec))
    calc = t.get('calc')
    if calc is not None:  # 계산 모델 이름 — 표는 apps/web/src/features/growth/calculator.js 의 GW_MODELS
        ok = {'level': ('char',), 'ark': ('ark-s', 'ark-a')}[tab]
        if calc not in ok: out['err'].append('%s: growth.%s.calc 는 %s 중 하나여야 해요(%r)' % (cid, tab, ' · '.join(ok), calc))
        elif (lo, hi) != (1, 80): out['err'].append('%s: growth.%s.calc 는 min 1 · max 80 일 때만 쓸 수 있어요(min=%r, max=%r)' % (cid, tab, lo, hi))


def check_growth(data, out):
    st = {'chars': 0, 'zero': 0, 'missing': 0, 'filled': 0}
    for cid, c in data.items():
        g = c.get('growth')
        if g is None: continue
        if not isinstance(g, dict): out['err'].append('%s: growth 가 객체가 아니에요' % cid); continue
        st['chars'] += 1
        for tab, t in g.items():
            if isinstance(t, dict) and 'mats' in t: _check_mats(cid, tab, t['mats'], out)
            if isinstance(t, dict) and 'basis' in t and not _txt(t['basis']): out['err'].append('%s: growth.%s.basis 는 비어 있지 않은 글이어야 해요(%r)' % (cid, tab, t['basis']))
            if tab in ('level', 'skill') and isinstance(t, dict): _check_family_row(cid, tab, t.get('mats'), c, out)
            if tab in ('level', 'ark') and isinstance(t, dict) and ('min' in t or 'max' in t): _check_level_range(cid, tab, t, out)
            if tab == 'console' and isinstance(t, dict): _check_console_stats(cid, t, out)
            if not isinstance(t, dict) or 'cost' not in t: continue
            cost = t['cost']
            if not isinstance(cost, list): out['err'].append('%s: growth.%s.cost 가 배열이 아니에요' % (cid, tab)); continue
            lo, hi = t.get('min'), t.get('max')
            if isinstance(lo, int) and isinstance(hi, int) and hi > lo and len(cost) not in (hi - lo, 0):
                out['warn'].append('%s: growth.%s.cost 길이 %d 가 구간 수 %d 와 달라요' % (cid, tab, len(cost), hi - lo))
            for i, mats in enumerate(cost):
                if mats is None or not isinstance(mats, list): st['missing'] += 1; continue  # 자료 없음
                if not mats: st['zero'] += 1; continue  # 재료가 안 드는 구간
                st['filled'] += 1
                for m in mats:
                    n = m.get('count') if isinstance(m, dict) else None
                    if not isinstance(m, dict) or not (m.get('id') or m.get('name')): out['err'].append('%s: growth.%s.cost[%d] 재료에 id/name 이 없어요' % (cid, tab, i))
                    elif isinstance(n, bool) or not isinstance(n, int) or n < 0: out['err'].append('%s: growth.%s.cost[%d] 수량이 0 이상 정수가 아니에요 %r' % (cid, tab, i, n))
    out['stat']['growth'] = st


def _txt(v): return isinstance(v, str) and v.strip() != ''


def check_growth_guide(data, out):
    """growthGuide — docs/data-model.md '육성 가이드'. 출처가 빠진 칸이나 짝이 안 맞는 표를 화면에 올리지 않도록 막아요.
    카드마다 담긴 항목이 달라서(도시 일상·사이클 패시브·추천 스탯은 없는 카드도 있어요) 그 셋은 선택이고, 버전·날짜도 원본에 적혀 있을 때만 받아요."""
    st = {'ok': 0, 'pending': 0, 'unreleased': 0, 'missing': 0}
    TEXT_KEYS = ('position', 'skillOrder')  # 필수 글 항목
    OPT_TEXT_KEYS = ('cycle',)  # 있으면 비어 있지 않아야 하는 항목
    for cid, c in data.items():
        g = c.get('growthGuide')
        if g is None: st['missing'] += 1; continue
        if not isinstance(g, dict): out['err'].append('%s: growthGuide 가 객체가 아니에요' % cid); continue
        stt = g.get('status')
        if stt is not None:
            if stt not in ('pending', 'unreleased'): out['err'].append('%s: growthGuide.status 는 pending/unreleased 만 쓸 수 있어요(%r)' % (cid, stt)); continue
            st[stt] += 1
            extra = [k for k in g if k != 'status']
            if extra: out['err'].append('%s: growthGuide 가 %s 인데 내용(%s)이 같이 있어요 — 내용이 있으면 status 를 빼세요' % (cid, stt, ', '.join(extra)))
            continue
        st['ok'] += 1
        w = lambda m: out['err'].append('%s: growthGuide %s' % (cid, m))
        src = g.get('source')
        if not isinstance(src, dict): w('source(출처)가 없어요')
        else:
            for k in ('author', 'site'):
                if not _txt(src.get(k)): w('source.%s 가 비었어요 — 원작자와 출처 사이트는 꼭 적어야 해요' % k)
            for k in ('title', 'ver', 'date', 'authorUrl', 'siteUrl'):  # 원본에 적혀 있을 때만 — 없는 버전·날짜는 지어 쓰지 않아요
                if k in src and not _txt(src[k]): w('source.%s 는 없으면 항목째 빼세요(빈 글자는 안 돼요)' % k)
            for k in ('authorUrl', 'siteUrl'):
                if _txt(src.get(k)) and not src[k].startswith('https://'): w('source.%s 은 https:// 주소여야 해요' % k)
            if _txt(src.get('date')) and not re.match(r'^\d{4}-\d{2}-\d{2}$', src['date']): w('source.date 는 YYYY-MM-DD 여야 해요(%r)' % src['date'])
        for k in TEXT_KEYS:
            if not _txt(g.get(k)): w('%s 가 비었어요' % k)
        for k in OPT_TEXT_KEYS:
            if k in g and not _txt(g[k]): w('%s 는 없으면 항목째 빼세요(빈 글자는 안 돼요)' % k)
        city = g.get('city')
        if city is not None:  # 도시 일상은 없는 카드도 있어요
            if not isinstance(city, dict) or not (_txt(city.get('hl')) or (isinstance(city.get('lines'), list) and city['lines'])): w('city 에 hl 이나 lines 가 있어야 해요')
            elif not all(_txt(x) for x in city.get('lines', [])) or ('hl' in city and not _txt(city['hl'])): w('city 의 글이 비었어요')
        mats = g.get('materials')
        if not isinstance(mats, list) or not all(_txt(x) for x in mats): w('materials 는 글자 목록이어야 해요')
        elif len(mats) != 4: w('materials 는 4개여야 해요(지금 %d개)' % len(mats))
        else:
            if mats[0] not in STRONG_ENEMIES: w('materials 첫 칸은 강적 이름이어야 해요(%r) — %s' % (mats[0], ' · '.join(STRONG_ENEMIES)))
            if mats[1] not in MATERIAL_FAMILIES: w('materials 둘째 칸은 일반 소재 계열 이름이어야 해요(%r) — %s' % (mats[1], ' · '.join(MATERIAL_FAMILIES)))
            if mats[2] not in MATERIAL_STAGES: w('materials 셋째 칸은 후디니의 계략 무대 스테이지 이름이어야 해요(%r) — %s' % (mats[2], ' · '.join(MATERIAL_STAGES)))
            if mats[3] not in BOSS_ENEMIES: w('materials 마지막 칸은 보스 이름이어야 해요(%r) — %s' % (mats[3], ' · '.join(BOSS_ENEMIES)))
        for k in ('weapons', 'console'):  # 추천 무기·콘솔 세팅은 아래 아크·콘솔 탭과 겹쳐 가이드 칸에 두지 않아요(그려지지도 않으니 조용히 남지 않게 막아요)
            if k in g: w('%s 는 가이드 칸에 두지 않아요 — 추천 무기·콘솔 세팅은 아크·콘솔 탭(arkInfo·consoleInfo)에 있어요' % k)
        stats = g.get('stats')
        if stats is None: pass  # 추천 스탯 표는 없는 카드도 있어요
        elif not isinstance(stats, dict) or not _txt(stats.get('title')) or not isinstance(stats.get('rows'), list) or not stats['rows']: w('stats 에 title 과 rows 가 있어야 해요')
        else:
            cols = stats.get('cols')
            if cols is not None:
                if not isinstance(cols, list) or not cols or not all(_txt(x) for x in cols): w('stats.cols 는 글자 목록이어야 해요')
                elif '(' + '/'.join(cols) + ')' not in stats['title']: w('stats.title 괄호의 칸 이름이 cols(%s)와 달라요 — 머리글이 틀려져요' % '/'.join(cols))
            for i, r in enumerate(stats['rows']):
                cells, text = (r.get('cells'), r.get('text')) if isinstance(r, dict) else (None, None)
                if not isinstance(r, dict) or not _txt(r.get('label')) or (cells is None) == (text is None): w('stats.rows[%d] 는 label 과 cells/text 중 하나가 있어야 해요' % i)
                elif cells is not None and (not isinstance(cells, list) or not all(_txt(x) for x in cells) or (isinstance(cols, list) and len(cells) != len(cols))): w('stats.rows[%d].cells 가 글자 목록이 아니거나 cols 칸 수와 달라요' % i)
                elif text is not None and not _txt(text): w('stats.rows[%d].text 가 비었어요' % i)
        aw = g.get('awaken')
        if not isinstance(aw, list) or not aw or not all(isinstance(x, dict) and _txt(x.get('label')) and _txt(x.get('text')) for x in aw): w('awaken 은 {label, text} 목록이어야 해요')
        notes = g.get('notes')
        if notes is not None and (not isinstance(notes, list) or not all(_txt(x) for x in notes)): w('notes 는 글자 목록이어야 해요')
        img = g.get('img')
        if img is not None and not (isinstance(img, str) and re.match(r'^(https://|/_blob/|assets/)', img)): w('img 는 https:// · assets/ · /_blob/ 로 시작해야 해요')
        texts = [g.get(k) for k in TEXT_KEYS + OPT_TEXT_KEYS] + [x.get('text') for x in aw if isinstance(x, dict)] + (notes if isinstance(notes, list) else []) + [r.get('text') for r in (stats or {}).get('rows', []) if isinstance(r, dict) and isinstance(stats, dict)]
        for t in texts:
            if isinstance(t, str) and t.count('**') % 2: w('강조(**) 표시의 짝이 안 맞아요: %r' % t)
    for cid, c in data.items():  # 출시 여부는 스킬 자료 유무로 가늠해요(출시 전 캐릭터는 스킬이 비어 있어요)
        g = c.get('growthGuide')
        if not isinstance(g, dict): continue
        sk = c.get('skills')
        has_skills = isinstance(sk, dict) and any(isinstance(d, dict) and (d.get('text') or d.get('coef') or d.get('vals')) for d in sk.values())  # 이름만 있는 자리표시 슬롯은 제외해요
        if g.get('status') == 'unreleased' and has_skills: out['err'].append('%s: 스킬이 있는 캐릭터인데 growthGuide.status 가 unreleased 예요' % cid)
        elif g.get('status') != 'unreleased' and not has_skills: out['warn'].append('%s: 스킬이 없는 캐릭터(출시 전?)는 growthGuide.status 를 unreleased 로 두세요' % cid)
    out['stat']['growthGuide'] = st


# ── 스킬 · 콘솔 ──
SKILL_BONUS = 1  # 공명 효과로 전투·서포트 스킬 레벨이 +1 (화면의 skBonus)
CONSOLE_ROSTER = {1: ['사키리', '아들러', '하니엘', '호토리', '일로이', 'Exe'], 2: ['민트', '백장', '스키아', '치즈', '카오스', '잔홍', '링코'], 3: ['감정사', '다포딜', '우미츠키', '파디아', '하토르'], 4: ['구원', '에드가', '나나리', '라크리모사', '신쿠']}  # gear.js 의 CTYPE 와 같아야 해요


def check_skills(data, out):
    st = {'skills': 0, 'coef_rows': 0}
    for cid, c in data.items():
        sk = c.get('skills')
        if sk is None: continue
        if not isinstance(sk, dict): out['err'].append('%s: skills 가 객체가 아니에요' % cid); continue
        for key, d in sk.items():
            if not isinstance(d, dict): out['err'].append('%s: skills.%s 가 객체가 아니에요' % (cid, key)); continue
            st['skills'] += 1
            city = key in ('city', 'city2')
            mx = d.get('max') if isinstance(d.get('max'), int) and d.get('max') > 0 else (5 if key == 'city' else 2 if key == 'city2' else 10)
            vals = d.get('vals') if isinstance(d.get('vals'), list) else []
            for n in sorted({int(m) for m in re.findall(r'\{(\d+)\}', str(d.get('text') or ''))}):
                v = vals[n - 1] if 0 < n <= len(vals) else None
                if v is None or v == '' or v == []: out['err'].append('%s: skills.%s 설명의 {%d} 에 해당하는 vals 가 없거나 비어 있어요(자리표시가 그대로 화면에 나가요)' % (cid, key, n))
            if city:
                lv = vals[0] if vals and isinstance(vals[0], list) else None
                if lv is not None:
                    if len(lv) > mx: out['err'].append('%s: skills.%s 레벨별 효과 %d 개가 최대 레벨 %d 보다 많아요' % (cid, key, len(lv), mx))
                    blanks = [i + 1 for i, t in enumerate(lv) if not str(t).strip()]
                    if blanks and any(str(t).strip() for t in lv[blanks[0]:]): out['warn'].append('%s: skills.%s 레벨 %s 의 효과가 비어 있어요(뒤쪽 레벨 번호는 원본 위치를 지켜요)' % (cid, key, blanks))
                continue
            need = mx + SKILL_BONUS
            for r in d.get('coef') or []:
                st['coef_rows'] += 1
                a = r[1] if isinstance(r, (list, tuple)) and len(r) == 2 and isinstance(r[1], list) else None
                if a is None: out['err'].append('%s: skills.%s.coef 행이 [이름, [값…]] 형식이 아니에요' % (cid, key)); continue
                if len(a) < need: out['err'].append('%s: skills.%s.coef %r 의 값이 %d 개뿐이에요(최대 레벨 %d + 공명 %d = %d 개 필요, 모자라면 마지막 값이 반복돼요)' % (cid, key, r[0], len(a), mx, SKILL_BONUS, need))
                if any(not isinstance(x, (int, float, str)) or isinstance(x, bool) or (isinstance(x, str) and not x.strip()) for x in a): out['err'].append('%s: skills.%s.coef %r 에 비었거나 숫자·문자가 아닌 값이 있어요' % (cid, key, r[0]))
    out['stat']['skills'] = st


def lay_ok(l):
    r = l.get('rows') if isinstance(l, dict) else None
    if not isinstance(r, list) or not r or len(r) > 9 or not isinstance(r[0], str): return False
    return 1 <= len(r[0]) <= 9 and all(isinstance(x, str) and len(x) == len(r[0]) and re.fullmatch(r'[.g0-9a-z]+', x) for x in r)


def check_console(data, out):
    names = {c.get('name') for c in data.values() if isinstance(c, dict)}
    pinned = {cid for cid, c in data.items() if isinstance(c, dict) and c.get('consoleType') is not None}
    for t, ns in CONSOLE_ROSTER.items():
        for n in ns:
            if n not in names: out['info'].append('콘솔 배치 유형 %d 명단의 "%s" 가 카탈로그의 이름에 없어요 — 개명했거나 이름이 다른 캐릭터라면 그 캐릭터 문서에 consoleType: %d 를 직접 적어 연결하세요' % (t, n, t))
    for cid, c in data.items():
        if not isinstance(c, dict): continue
        ct = c.get('consoleType')
        if ct is not None and (isinstance(ct, bool) or ct not in CONSOLE_ROSTER): out['err'].append('%s: consoleType 은 1~4 여야 해요: %r' % (cid, ct))
        ci = c.get('consoleInfo')
        if not isinstance(ci, dict): continue
        for si, s in enumerate(ci.get('sets') or []):
            if not isinstance(s, dict): out['err'].append('%s: consoleInfo.sets[%d] 가 객체가 아니에요' % (cid, si)); continue
            for li, l in enumerate(s.get('layouts') or []):
                if not lay_ok(l): out['err'].append('%s: consoleInfo.sets[%d].layouts[%d] 의 행이 1~9칸 같은 너비의 [.g0-9a-z] 문자열이 아니에요' % (cid, si, li))
            syn = s.get('syn')
            if syn is not None and not (isinstance(syn, dict) and syn.get('label') and isinstance(syn.get('shapes'), list) and syn['shapes'] and all(isinstance(sh, list) and sh and all(isinstance(x, str) and x for x in sh) for sh in syn['shapes'])):
                out['err'].append('%s: consoleInfo.sets[%d].syn 은 label 과 shapes(문자열 행의 배열들)가 필요해요' % (cid, si))
    out['stat']['console'] = {'pinned': len(pinned)}


# ── 참조 보존 ──
def load_retired():
    try:
        with open(RETIRED, encoding='utf-8') as f: return json.load(f)
    except (OSError, ValueError): return {}


def check_refs(data, old, refs, retired, out):
    known = set(data) | set(retired)
    if old is not None:
        for cid in old:
            if cid not in data and cid not in retired:
                out['err'].append('캐릭터 %s 가 새 판에서 사라졌는데 contracts/retired-characters.json 에 은퇴로 적혀 있지 않아요(예전 글이 가리킬 수 있어요)' % cid)
        om = {k for c in old.values() for kind in ('videos', 'illusts') for k in [media_key(m) for m in (c.get(kind) or [])] if k}
        nm = {k for c in data.values() for kind in ('videos', 'illusts') for k in [media_key(m) for m in (c.get(kind) or [])] if k}
        gone = om - nm
        if gone: out['warn'].append('이전 판보다 사라진 미디어 %d개(예: %s:%s) — 삭제인지 주소 변경인지 확인해 주세요' % ((len(gone),) + sorted(gone)[0]))
    for r in refs or []:
        if r not in known: out['err'].append('커뮤니티 글이 카탈로그에 없는 캐릭터 ID %s 를 가리켜요' % r)
    for cid, r in retired.items():
        if cid in data: out['err'].append('%s 는 은퇴 목록에 있는데 카탈로그에도 있어요' % cid)
        if not isinstance(r, dict) or not r.get('name'): out['err'].append('은퇴 목록 %s 에 name 이 필요해요' % cid)
        elif r.get('redirectTo') and r['redirectTo'] not in data: out['err'].append('은퇴 %s 의 redirectTo %s 가 카탈로그에 없어요' % (cid, r['redirectTo']))


def content_json():
    return json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools', 'deploy', 'extract_content.mjs')]))


def run(data, content=None, old=None, refs=None, retired=None):
    out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
    content = content or {}
    check_media(data, content.get('illusts'), out)
    check_calendar(content.get('calendar'), out)
    check_event_links(data, content.get('calendar'), out)
    check_growth(data, out)
    check_growth_guide(data, out)
    check_skills(data, out)
    check_console(data, out)
    check_refs(data, old, refs, load_retired() if retired is None else retired, out)
    return out


if __name__ == '__main__':
    a = sys.argv[1:]; strict = '--strict' in a; a = [x for x in a if x != '--strict']
    opt = {}
    while '--against' in a or '--refs' in a:
        for f in ('--against', '--refs'):
            if f in a: i = a.index(f); opt[f] = a[i + 1]; del a[i:i + 2]
    path = a[0] if a else DEFAULT
    data = json.load(open(path, encoding='utf-8'))
    old = json.load(open(opt['--against'], encoding='utf-8')) if '--against' in opt else None
    refs = [l.strip() for l in open(opt['--refs'], encoding='utf-8') if l.strip()] if '--refs' in opt else None
    r = run(data, content_json(), old, refs)
    for k, lab in (('err', '오류'), ('warn', '경고'), ('info', '안내')):
        for m in r[k]: print('[%s] %s' % (lab, m))
    print('요약:', json.dumps(r['stat'], ensure_ascii=False), '— 오류 %d, 경고 %d, 안내 %d' % (len(r['err']), len(r['warn']), len(r['info'])))
    sys.exit(1 if r['err'] or (strict and r['warn']) else 0)
