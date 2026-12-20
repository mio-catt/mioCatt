#!/usr/bin/env python3
"""tools/deploy/model_check.py · comments_check.py 의 검사가 '실제로 잡아내는지'를 합성 자료로 확인합니다. 실행: python3 tests/tools/test_model_check.py"""
import copy, importlib.util, json, os, subprocess, unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')


def mod(name):
    sp = importlib.util.spec_from_file_location(name, os.path.join(ROOT, 'tools', 'deploy', name + '.py'))
    m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m


mc, cc = mod('model_check'), mod('comments_check')
CALT = {'c': [], 'e': [], 'm': [], 'p': []}


def cal(**vers):
    return {'basis': 'GMT+9', 'CALT': CALT, 'CALV': [['1.n', list(vers)]], 'CALD': vers}


def errs(r): return '\n'.join(r['err'])


class Media(unittest.TestCase):
    def run_(self, data, glob=None): return mc.run(data, {'illusts': glob or [], 'calendar': cal(**{'1.0': {'period': ['4/1', '5/1'], 'ev': []}})}, retired={})

    def test_keys(self):
        self.assertEqual(mc.media_key({'url': 'https://www.youtube.com/watch?v=abcdefghijk&t=3'}), ('youtube', 'abcdefghijk'))
        self.assertEqual(mc.media_key('https://youtu.be/abcdefghijk'), ('youtube', 'abcdefghijk'))
        self.assertEqual(mc.media_key({'url': 'https://www.youtube.com/shorts/abcdefghijk'}), ('youtube', 'abcdefghijk'))
        self.assertEqual(mc.media_key({'url': 'https://x.com/NTE_KO/status/123'}), ('x', '123'))
        self.assertIsNone(mc.media_key({'url': 'https://example.com/a'}))

    def test_duplicate_in_one_character_is_error_but_across_characters_is_info(self):
        v = {'url': 'https://youtu.be/abcdefghijk'}
        r = self.run_({'a': {'name': 'A', 'videos': [v, v]}})
        self.assertIn('두 번', errs(r))
        r = self.run_({'a': {'name': 'A', 'videos': [v]}, 'b': {'name': 'B', 'videos': [v]}})
        self.assertFalse(r['err']); self.assertEqual(r['stat']['mediaShared'], 1); self.assertTrue(any('여러 명을 연결' in m for m in r['info']))

    def test_global_illust_without_character_is_allowed(self):
        r = self.run_({'a': {'name': 'A'}}, [{'url': 'https://x.com/NTE_KO/status/9', 'title': 't'}])
        self.assertFalse(r['err']); self.assertEqual(r['stat']['media'], 1)


class Calendar(unittest.TestCase):
    def go(self, **v):
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}; mc.check_calendar(cal(**v), out); return out

    def test_clean_with_year_rollover(self):
        r = self.go(**{'1.5': {'period': ['11/5', '12/23'], 'ev': []}, '1.6': {'period': ['12/23', '2/3'], 'ev': [['e', 'x', '12/30', '1/20']]}})
        self.assertEqual(r['err'], [])

    def test_iso_dates_are_accepted(self):
        # 연도가 적힌 'YYYY-MM-DD' 도 M/D 와 섞어서 쓸 수 있다(1.6 일정이 이 형식 — 화면이 그대로 읽어요). 검사 규칙은 똑같이 적용된다
        v15 = {'period': ['11/5', '12/23'], 'ev': []}
        r = self.go(**{'1.5': v15, '1.6': {'period': ['2026-12-23', '2027-02-03'], 'servers': [{'name': 'A', 'tz': 'GMT+9', 'start': '2026-12-23', 'end': '2027-02-03'}], 'ev': [['c', 'x (A)', '2026-12-23', '2027-01-13'], ['e', 'y', '2027-01-13', '2027-02-03']]}})
        self.assertEqual(r['err'], [])
        self.assertIn('벗어나요', errs(self.go(**{'1.5': v15, '1.6': {'period': ['2026-12-23', '2027-02-03'], 'ev': [['e', 'z', '2026-12-23', '2027-02-10']]}})))   # 버전 기간 밖
        self.assertIn('공백', errs(self.go(**{'1.5': v15, '1.6': {'period': ['2026-12-25', '2027-02-03'], 'ev': []}})))                                           # 앞 버전과 공백
        self.assertIn('끝이 시작보다', errs(self.go(**{'1.5': v15, '1.6': {'period': ['2026-12-23', '2026-12-01'], 'ev': []}})))
        self.assertIn('없는 날짜', errs(self.go(**{'1.5': v15, '1.6': {'period': ['2027-02-30', '2027-03-05'], 'ev': []}})))
        for bad in (['2026-12-23'], ['2026/12/23', '2027/2/3'], ['26-12-23', '27-02-03'], ['2026-12-23', None]):
            self.assertIn('M/D 또는 YYYY-MM-DD', errs(self.go(**{'1.5': v15, '1.6': {'period': bad, 'ev': []}})), bad)

    def test_gap_and_overlap_between_versions(self):
        self.assertIn('공백', errs(self.go(**{'1.0': {'period': ['4/1', '5/1'], 'ev': []}, '1.1': {'period': ['5/3', '6/1'], 'ev': []}})))
        self.assertIn('겹쳐', errs(self.go(**{'1.0': {'period': ['4/1', '5/1'], 'ev': []}, '1.1': {'period': ['4/28', '6/1'], 'ev': []}})))

    def test_event_outside_version_and_reversed(self):
        r = self.go(**{'1.0': {'period': ['4/1', '5/1'], 'ev': [['e', '밖', '4/20', '5/9'], ['e', '거꾸로', '4/20', '4/2']]}})
        self.assertIn('벗어나요', errs(r)); self.assertIn('끝이 시작보다 빨라요', errs(r))

    def test_server_stagger_overlap_is_allowed_only_when_servers_explain_it(self):
        v1 = {'period': ['4/1', '5/10'], 'ev': []}
        ok = {'period': ['5/1', '6/1'], 'servers': [{'name': 'A', 'tz': 'GMT+8', 'start': '5/1', 'end': '5/25'}, {'name': 'B', 'tz': 'GMT+9', 'start': '5/10', 'end': '6/1'}], 'ev': []}
        r = self.go(**{'1.0': v1, '1.1': ok}); self.assertEqual(r['err'], []); self.assertTrue(any('시작일 차이' in m for m in r['info']))
        bad = dict(ok, servers=[{'name': 'A', 'tz': 'GMT+8', 'start': '5/1', 'end': '6/1'}])
        self.assertIn('겹쳐', errs(self.go(**{'1.0': v1, '1.1': bad})))

    def test_standing_events_may_cross_versions_but_must_chain(self):
        a = {'period': ['4/1', '5/1'], 'ev': [['p', 'a', '4/5', '4/19'], ['p', 'b', '4/19', '5/3']]}
        b = {'period': ['5/1', '6/1'], 'ev': [['p', 'c', '5/3', '5/17']]}
        self.assertEqual(self.go(**{'1.0': a, '1.1': b})['err'], [])
        b2 = {'period': ['5/1', '6/1'], 'ev': [['p', 'c', '5/6', '5/17']]}
        self.assertIn('공백', errs(self.go(**{'1.0': a, '1.1': b2})))

    def test_each_server_needs_its_own_timezone(self):
        v1 = {'period': ['4/1', '5/10'], 'ev': []}
        def sv(*tzs): return {'period': ['5/10', '6/1'], 'servers': [dict({'name': 'S%d' % i, 'start': '5/10', 'end': '6/1'}, **({'tz': t} if t else {})) for i, t in enumerate(tzs)], 'ev': []}
        self.assertIn('tz', errs(self.go(**{'1.0': v1, '1.1': sv('GMT+8', None)})))
        self.assertIn('tz', errs(self.go(**{'1.0': v1, '1.1': sv('GMT+8', '한국')})))
        self.assertIn('tz', errs(self.go(**{'1.0': v1, '1.1': sv('GMT+8', 'GMT+99')})))
        r = self.go(**{'1.0': v1, '1.1': sv('GMT+8', 'GMT+8')}); self.assertTrue(any('모두 같아요' in w for w in r['warn']))
        self.assertEqual(self.go(**{'1.0': v1, '1.1': sv('GMT+8', 'GMT+9')})['err'], [])

    def test_missing_time_basis_is_error(self):
        c = cal(**{'1.0': {'period': ['4/1', '5/1'], 'ev': []}}); c['basis'] = None
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}; mc.check_calendar(c, out); self.assertIn('시각 기준', errs(out))

    def test_impossible_date(self):
        self.assertIn('없는 날짜', errs(self.go(**{'1.0': {'period': ['2/30', '3/5'], 'ev': []}})))


class EventLinks(unittest.TestCase):
    def run_links(self, chars, ev):
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
        mc.check_event_links(chars, {'CALD': {'1.0': {'period': ['1/1', '2/1'], 'ev': ev}}}, out); return out
    CH = {'p01': {'name': '엘림'}, 'p02': {'name': '신쿠'}}

    def test_linked_pickups_are_counted(self):
        o = self.run_links(self.CH, [['c', '디지털 드림 (엘림)', '1/1', '1/20'], ['e', '시즌 선물', '1/1', '2/1']])
        self.assertEqual(o['warn'], []); self.assertEqual(o['stat']['pickupLinks'], {'total': 1, 'linked': 1})

    def test_renamed_or_missing_name_warns(self):
        o = self.run_links(self.CH, [['c', '뚱틀 녈 (신쿠 개명)', '1/1', '1/20'], ['c', '이름 없는 제목', '1/1', '1/20']])
        self.assertEqual(len(o['warn']), 2); self.assertIn('신쿠 개명', o['warn'][0]); self.assertIn('표시 이름', o['warn'][1])
        self.assertEqual(o['stat']['pickupLinks'], {'total': 2, 'linked': 0}); self.assertEqual(o['err'], [])

    def test_duplicate_names_warn(self):
        o = self.run_links({'p01': {'name': '엘림'}, 'p09': {'name': '엘림'}}, [['c', '디지털 드림 (엘림)', '1/1', '1/20']])
        self.assertTrue(any('여럿' in w for w in o['warn']))

    def test_real_pickups_all_link(self):
        content = mc.content_json(); data = json.load(open(mc.DEFAULT, encoding='utf-8'))
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}; mc.check_event_links(data, content['calendar'], out)
        self.assertEqual(out['warn'], []); self.assertEqual(out['stat']['pickupLinks']['total'], out['stat']['pickupLinks']['linked'])


class Growth(unittest.TestCase):
    def go(self, cost):
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
        mc.check_growth({'a': {'name': 'A', 'growth': {'level': {'min': 1, 'max': 5, 'cost': cost}}}}, out); return out

    def test_zero_and_missing_are_different_states(self):
        r = self.go([[{'id': 'm1', 'count': 3}], [], None, [{'name': '돈', 'count': 0}]])
        self.assertEqual(r['err'], [])
        self.assertEqual(r['stat']['growth'], {'chars': 1, 'zero': 1, 'missing': 1, 'filled': 2})

    def test_bad_quantities_and_ids(self):
        r = self.go([[{'id': 'm1', 'count': -1}], [{'id': 'm1', 'count': 1.5}], [{'count': 2}], [{'id': 'm', 'count': '3'}]])
        self.assertEqual(len([m for m in r['err']]), 4)

    def mats(self, mats):
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
        mc.check_growth({'a': {'name': 'A', 'growth': {'skill': {'mats': mats}}}}, out); return out

    def test_fixed_material_rows_allow_unknown_slots(self):
        # 아는 칸만 채우고 모르는 칸은 {} — 구간 합계(cost)가 없어도 줄·칸·이미지·수량 형식은 검사한다
        ok = [[{'name': '어린 새의 희망', 'img': '/_blob/' + 'a' * 32}, {'name': 'x', 'img': 'assets/a.webp', 'count': 0}], [{}], [{}, {}, {}]]
        self.assertEqual(self.mats(ok)['err'], [])

    def test_bad_fixed_material_rows(self):
        for bad in ([], 'x', [[]], [{}], [['x']], [[{'name': ' '}]], [[{'img': 'http://x/a.png'}]], [[{'img': '/_blob/zz'}]], [[{'count': -1}]], [[{'count': True}]]):
            self.assertTrue(self.mats(bad)['err'], bad)

    def test_family_row_matches_guide(self):
        # 레벨·이능력 탭 셋째 줄은 가이드의 일반 소재 계열(1→3단계)과 이름·순서가 같아야 한다 — 비어 있는({}) 줄은 통과
        def go(tab, row, fam='실루엣'):
            out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
            c = {'name': 'A', 'growthGuide': {'materials': ['머리 없는 라이더', fam, '비둘기 조심', '모픽스']}, 'growth': {tab: {'mats': [[{}], [{}], row, [{}]]}}}
            mc.check_growth({'a': c}, out); return out['err']
        tiers = [{'name': n} for n in ('빛바랜 실루엣', '초점 잃은 실루엣', '어두운 실루엣')]
        for tab in ('level', 'skill'):
            self.assertEqual(go(tab, tiers), [])
            self.assertEqual(go(tab, [{}, {}, {}]), [])
            self.assertTrue(go(tab, list(reversed(tiers))))  # 순서가 뒤바뀜
            self.assertTrue(go(tab, tiers, fam='망상'))  # 다른 계열
            self.assertTrue(go(tab, tiers, fam='없는 계열'))

    def test_family_row_of_unreleased_character(self):
        # 가이드가 아직 없는 미출시 캐릭터(status:unreleased)는 가리킬 계열이 없다 — 이름이 어느 계열의 1→3단계와 순서까지 같은지만 본다. 출시된 캐릭터는 그대로 엄격하다
        def go(row, guide):
            out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
            mc.check_growth({'a': {'name': 'A', 'growthGuide': guide, 'growth': {'level': {'mats': [[{}], [{}], row, [{}]]}}}}, out); return out['err']
        num = [{'name': n} for n in ('흐릿한 숫자 부호', '미해독 숫자 부호', '뒤틀린 숫자 부호')]
        self.assertEqual(go(num, {'status': 'unreleased'}), [])
        self.assertEqual(go([{}, {}, {}], {'status': 'unreleased'}), [])
        self.assertTrue(go(list(reversed(num)), {'status': 'unreleased'}))                       # 순서가 뒤바뀜
        self.assertTrue(go([{'name': '없는 소재'}, {}, {}], {'status': 'unreleased'}))            # 어느 계열도 아님
        self.assertTrue(go(num, {}))                                                              # 출시됐는데 가이드가 없으면 여전히 오류
        self.assertTrue(go(num, {'status': 'pending'}))

    def test_basis_must_be_text(self):
        def go(b):
            out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
            mc.check_growth({'a': {'name': 'A', 'growth': {'level': {'basis': b, 'mats': [[{}]]}}}}, out); return out['err']
        self.assertEqual(go('Lv.1 → 80'), [])
        for bad in ('', '  ', None, 5, ['x']): self.assertTrue(go(bad), bad)

    def test_level_range_must_be_ordered_ints(self):
        def go(tab, t):
            out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
            mc.check_growth({'a': {'name': 'A', 'growth': {tab: t}}}, out); return out['err']
        for tab in ('level', 'ark'):
            self.assertEqual(go(tab, {'min': 1, 'max': 80, 'mats': [[{}]]}), [])
            self.assertEqual(go(tab, {'max': 80}), [], 'min 은 생략하면 1')
            self.assertEqual(go(tab, {'min': 1, 'max': 80, 'rec': 60}), [])
            for bad in ({'min': 80, 'max': 1}, {'min': 5, 'max': 5}, {'min': 0, 'max': 80}, {'min': 1, 'max': '80'}, {'min': 1, 'max': True}, {'min': 1.5, 'max': 80}, {'min': 1}, {'min': 1, 'max': 80, 'rec': 99}, {'min': 1, 'max': 80, 'rec': 'x'}):
                self.assertTrue(go(tab, bad), bad)

    def test_calc_model(self):
        def go(tab, t):
            out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
            mc.check_growth({'a': {'name': 'A', 'growth': {tab: t}}}, out); return out['err']
        base = {'min': 1, 'max': 80}
        self.assertEqual(go('level', dict(base, calc='char')), [])
        self.assertEqual(go('ark', dict(base, calc='ark-s')), [])
        self.assertEqual(go('ark', dict(base, calc='ark-a')), [])
        for tab, bad in (('level', 'ark-s'), ('ark', 'char'), ('level', 'x'), ('ark', 5)): self.assertTrue(go(tab, dict(base, calc=bad)), (tab, bad))
        self.assertTrue(go('level', {'min': 1, 'max': 60, 'calc': 'char'}), '계산 모델은 1~80 일 때만')

    def test_console_stat_lists(self):
        def go(c):
            out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
            mc.check_growth({'a': {'name': 'A', 'growth': {'console': c}}}, out); return out
        self.assertEqual(go({'main': ['령속성 이능력 피해 증강', '치명 피해'], 'sub': ['치명 확률, 치명 피해', '피해 증가']})['err'], [])
        for bad in ({'main': []}, {'main': 'x'}, {'sub': ['']}, {'sub': [' ']}, {'main': [1]}, {'sub': None}):
            self.assertTrue(go(bad)['err'], bad)
        # 콘솔 탭의 필요한 재료(mats)도 다른 탭과 같은 칸 형식 검사를 받는다
        self.assertEqual(go({'main': ['a'], 'mats': [[{'name': '맨홀 보스', 'img': '/_blob/' + 'a' * 32}]]})['err'], [])
        self.assertTrue(go({'mats': [[{'img': 'http://x/a.png'}]]})['err'])


class GrowthGuide(unittest.TestCase):
    """CAT-02: 원작자 카드를 옮긴 육성 가이드 — 출처·적용 버전이 없거나 표가 어긋난 칸은 오류"""
    SRC = {'author': 'silly1034', 'authorUrl': 'https://arca.live/u/@silly1034', 'site': '아카라이브 이환 채널', 'title': '한 눈에 보는 모든 캐릭터 육성', 'ver': '1.5', 'date': '2026-12-01'}

    def good(self):
        return {'source': dict(self.SRC), 'position': '메인딜', 'city': {'hl': '활공', 'lines': ['카페']}, 'cycle': '지속', 'skillOrder': '**평>E=Q** > 서포트',
                'materials': ['머리 없는 라이더', '속삭임', '비둘기 조심', '모픽스'], 'stats': {'title': '추천 스탯(공격/치확/치피/통피증), 주옵 치확 기준', 'cols': ['공격', '치확', '치피', '통피증'], 'rows': [{'label': '대충', 'cells': ['1', '2', '3', '4']}]},
                'awaken': [{'label': '우선순위', 'text': '1 > 2'}], 'notes': ['메모']}

    def go(self, g, skills=True, **extra):
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
        sk = {'normal': {'text': '설명'}} if skills else {}
        mc.check_growth_guide({'a': dict({'name': 'A', 'skills': sk, 'growthGuide': g}, **extra)}, out); return out

    def test_good_passes_and_states_are_counted(self):
        r = self.go(self.good()); self.assertEqual((r['err'], r['warn']), ([], [])); self.assertEqual(r['stat']['growthGuide']['ok'], 1)
        r = self.go({'status': 'pending'}); self.assertEqual(r['err'], []); self.assertEqual(r['stat']['growthGuide']['pending'], 1)
        r = self.go({'status': 'unreleased'}, skills=False); self.assertEqual((r['err'], r['warn']), ([], [])); self.assertEqual(r['stat']['growthGuide']['unreleased'], 1)

    def test_source_author_and_site_are_required(self):
        for k in ('author', 'site'):
            g = self.good(); g['source'][k] = ''; self.assertIn('source.%s' % k, errs(self.go(g)))
            g = self.good(); del g['source'][k]; self.assertIn('source.%s' % k, errs(self.go(g)))
        g = self.good(); g['source']['authorUrl'] = 'http://arca.live/u/@silly1034'; self.assertIn('https://', errs(self.go(g)))
        g = self.good(); g['source']['siteUrl'] = 'http://nte.inven.co.kr/'; self.assertIn('source.siteUrl', errs(self.go(g)))
        g = self.good(); g['source']['date'] = '2026/12/01'; self.assertIn('YYYY-MM-DD', errs(self.go(g)))
        g = self.good(); del g['source']; self.assertIn('source(출처)', errs(self.go(g)))

    def test_version_title_and_author_link_are_optional_but_not_blank(self):
        # 원본 카드에 버전·날짜·글 제목이 적혀 있지 않으면 지어 쓰지 않고 항목째 뺀다(이환 인벤 카드)
        g = self.good(); g['source'] = {'author': 'Rune', 'site': '이환 인벤', 'siteUrl': 'https://nte.inven.co.kr/'}; self.assertEqual(self.go(g)['err'], [])
        for k in ('title', 'ver', 'date', 'authorUrl', 'siteUrl'):
            g = self.good(); g['source'][k] = ''; self.assertIn('source.%s' % k, errs(self.go(g)), '빈 글자는 안 돼요(%s)' % k)

    def test_city_cycle_and_stats_are_optional(self):
        g = self.good()
        for k in ('city', 'cycle', 'stats'): del g[k]
        self.assertEqual(self.go(g)['err'], [])
        g = self.good(); g['cycle'] = ''; self.assertIn('cycle', errs(self.go(g)))
        g = self.good(); g['city'] = {}; self.assertIn('city', errs(self.go(g)))
        g = self.good(); g['stats'] = {'title': '추천 스탯'}; self.assertIn('stats', errs(self.go(g)))

    def test_status_state_must_not_carry_content_and_must_match_release(self):
        self.assertIn('status 를 빼세요', errs(self.go(dict(self.good(), status='pending'))))
        self.assertIn('pending/unreleased', errs(self.go({'status': 'done'})))
        self.assertIn('unreleased 예요', errs(self.go({'status': 'unreleased'}, skills=True)))
        self.assertTrue(any('unreleased 로 두세요' in m for m in self.go({'status': 'pending'}, skills=False)['warn']))

    def test_name_only_placeholder_skill_does_not_count_as_released(self):
        # 이름만 있고 text/vals/coef 가 없는 자리표시용 스킬(공개 전 슬롯 구분용)은 '스킬 자료'로 보지 않아요
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}
        mc.check_growth_guide({'a': {'name': 'A', 'skills': {'city2': {'name': '도시 스킬 2'}}, 'growthGuide': {'status': 'unreleased'}}}, out)
        self.assertEqual(out['err'], [])

    def test_table_must_line_up(self):
        g = self.good(); g['stats']['rows'][0]['cells'] = ['1', '2']; self.assertIn('cols 칸 수', errs(self.go(g)))
        g = self.good(); g['stats']['cols'] = ['공격', '치확']; self.assertIn('머리글', errs(self.go(g)))
        g = self.good(); g['stats']['rows'][0]['text'] = 'x'; self.assertIn('label 과 cells/text 중 하나', errs(self.go(g)))
        g = self.good(); g['materials'] = ['a', 'b']; self.assertIn('4개', errs(self.go(g)))
        g = self.good(); del g['stats']['cols']; g['stats']['rows'] = [{'label': 'x', 'text': '글'}]; self.assertEqual(self.go(g)['err'], [], '머리글 없는 글 행은 허용')

    def test_materials_slots_use_the_official_names(self):
        # 네 칸 모두 목록의 이름만 — 카드의 줄임말·소재 이름이 섞이면 막는다
        self.assertEqual(self.go(self.good())['err'], [])
        for short in ('라이더', '고래', '망상 저편의 한 페이지'):
            g = self.good(); g['materials'][0] = short; self.assertIn('강적 이름', errs(self.go(g)), short)
        for short in ('아라크네', 'T여사', '착한 강아지 도장'):
            g = self.good(); g['materials'][3] = short; self.assertIn('보스 이름', errs(self.go(g)), short)
        for short in ('비둘기', '컵(뒤집힌 사람)', '「백장미」'):  # 셋째 칸도 스테이지 이름 — 계열 줄임말·소재 이름은 막는다
            g = self.good(); g['materials'][2] = short; self.assertIn('계략 무대', errs(self.go(g)), short)
        g = self.good(); g['materials'][2] = '탈옥의 예술'; self.assertEqual(self.go(g)['err'], [])
        for short in ('부호', '모순된 속삭임'):  # 둘째 칸은 계열 이름(숫자 부호·속삭임…)이지 줄임말·단계별 소재 이름이 아니다
            g = self.good(); g['materials'][1] = short; self.assertIn('일반 소재 계열', errs(self.go(g)), short)
        g = self.good(); g['materials'] = ['심해 감옥', '망상', '텔레파시', '우아한 부패자, 둥지 어미']; self.assertEqual(self.go(g)['err'], [])

    def test_weapons_and_console_are_not_kept_in_the_guide(self):
        # 추천 무기·콘솔 세팅은 아크·콘솔 탭과 겹쳐 가이드 칸에 두지 않는다 — 데이터에 남으면 그려지지 않으니 조용히 쌓이지 않게 막는다
        self.assertEqual(self.go(self.good())['err'], [])
        g = self.good(); g['weapons'] = ['**전무**']; self.assertIn('weapons', errs(self.go(g)))
        g = self.good(); g['console'] = [{'label': '카트리지', 'set': 'x'}]; self.assertIn('console', errs(self.go(g)))

    def test_unbalanced_emphasis_and_bad_image_are_errors(self):
        g = self.good(); g['skillOrder'] = '**평>E=Q > 서포트'; self.assertIn('짝이', errs(self.go(g)))
        g = self.good(); g['img'] = 'javascript:alert(1)'; self.assertIn('img', errs(self.go(g)))
        g = self.good(); g['img'] = 'assets/guide/a.webp'; self.assertEqual(self.go(g)['err'], [])


class Refs(unittest.TestCase):
    def test_removed_character_must_be_retired_and_community_refs_must_resolve(self):
        old = {'a': {'name': 'A'}, 'b': {'name': 'B'}}; new = {'a': {'name': 'A'}}
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}; mc.check_refs(new, old, ['a', 'b', 'zz'], {}, out)
        self.assertIn('b 가 새 판에서 사라졌는데', errs(out)); self.assertIn('zz', errs(out))
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}; mc.check_refs(new, old, ['a', 'b'], {'b': {'name': 'B', 'redirectTo': 'a'}}, out)
        self.assertEqual(out['err'], [])

    def test_retired_must_not_be_in_catalog_and_redirect_must_exist(self):
        out = {'err': [], 'warn': [], 'info': [], 'stat': {}}; mc.check_refs({'a': {'name': 'A'}}, None, None, {'a': {'name': 'A'}, 'c': {'name': 'C', 'redirectTo': 'nope'}}, out)
        self.assertIn('은퇴 목록에 있는데', errs(out)); self.assertIn('redirectTo', errs(out))

    def test_real_catalog_passes(self):
        with open(os.path.join(ROOT, 'character-site', 'data', 'characters.json'), encoding='utf-8') as f: data = json.load(f)
        r = mc.run(data, mc.content_json()); self.assertEqual(r['err'], [], r['err'])


def item(i, k='party', **o):
    return dict({'i': i, 'k': k, 't': 1, 'v': 'x', 'd': 'y', 'u': 'a' * 24}, **o)


class Community(unittest.TestCase):
    def test_clean(self):
        pm = {'ti': 't', 'm': [{'r': '', 'o': [['p01', 0], ['p02', 6]]}]}
        b = {'party': [item('p1', pm=pm), item('r1', p='p1', u='b' * 24, up=['a' * 12])], 'p01': [item('c1', k='p01')]}
        r = cc.audit(b); self.assertEqual(r['err'], []); self.assertEqual(r['stat']['partyIndexed'], 1); self.assertEqual(r['stat']['votesLinkable'], 1)

    def test_target_and_parent_constraints(self):
        b = {'p01': [item('c1', k='p01'), item('r1', k='p01', p='nope'), item('r2', k='p01', p='r3'), item('r3', k='p01', p='c1'), item('w', k='other')]}
        e = errs(cc.audit(b)); self.assertIn('부모 nope', e); self.assertIn('최상위 글이 아니에요', e); self.assertIn('게시판(k=', e)

    def test_duplicate_work_key(self):
        self.assertIn('두 번 있어요', errs(cc.audit({'p01': [item('c1', k='p01'), item('c1', k='p01')]})))

    def test_vote_constraints(self):
        a, b = 'b' * 12, 'c' * 12
        e = errs(cc.audit({'p01': [item('c1', k='p01', up=[a, a], dn=[]), item('c2', k='p01', up=[b], dn=[b]), item('c3', k='p01', up=['a' * 12])]}))
        self.assertIn('두 번', e); self.assertIn('추천과 비추천에 모두', e); self.assertIn('본인의 표', e)

    def test_party_meta_constraints(self):
        def bad(pm): return errs(cc.audit({'party': [item('p1', pm=pm)]}))
        s = lambda *o: {'r': '', 'o': list(o)}
        self.assertIn('슬롯은 1~4', bad({'ti': 't', 'm': []}))
        self.assertIn('슬롯은 1~4', bad({'ti': 't', 'm': [s(['a', 0])] * 5}))
        self.assertIn('후보는 1~4', bad({'ti': 't', 'm': [s(*[['a%d' % i, 0] for i in range(5)])]}))
        self.assertIn('돌파', bad({'ti': 't', 'm': [s(['a', 7])]}))
        self.assertIn('같은 후보가 두 번', bad({'ti': 't', 'm': [s(['a', 0], ['a', 2])]}))
        self.assertEqual(bad({'ti': 't', 'm': [s(['a', 0]), s(['a', 0])]}), '')  # 다른 슬롯의 같은 캐릭터는 허용

    def test_party_without_meta_is_counted_not_failed(self):
        r = cc.audit({'party': [item('p1')]}); self.assertEqual(r['err'], []); self.assertEqual(r['stat']['partyUnindexed'], 1)

    def test_pm_on_reply_is_error(self):
        self.assertIn('답글에 슬롯 정보', errs(cc.audit({'party': [item('p1'), item('r', p='p1', pm={'ti': 't', 'm': []})]})))


class SkillsConsole(unittest.TestCase):
    """CAT-11/12(스킬 수치·도시 스킬) · CAT-08/09(콘솔) 데이터 계약 — 이슈 §2.2"""
    def run_(self, c): return mc.run({'a': c}, {'illusts': [], 'calendar': cal(**{'1.0': {'period': ['4/1', '5/1'], 'ev': []}})}, retired={})
    GOOD = {'name': 'A', 'skills': {'normal': {'name': 'n', 'text': '피해 {1} 와 {2}', 'vals': [[1] * 11, [2] * 11], 'coef': [['x', list(range(11))]]}}}

    def test_good_passes(self):
        r = self.run_(copy.deepcopy(self.GOOD)); self.assertEqual([m for m in r['err'] if 'skills' in m or 'console' in m.lower()], [])

    def test_placeholder_without_vals(self):
        c = copy.deepcopy(self.GOOD); c['skills']['normal']['vals'] = [[1] * 11]
        self.assertIn('{2}', errs(self.run_(c)))
        c['skills']['normal']['vals'] = [[1] * 11, '']; self.assertIn('{2}', errs(self.run_(c)))

    def test_short_coef_repeats_last_value(self):
        c = copy.deepcopy(self.GOOD); c['skills']['normal']['coef'] = [['x', list(range(10))]]  # 최대 10 + 공명 1 = 11 개가 필요
        self.assertIn('10 개뿐', errs(self.run_(c)))
        c['skills']['normal']['max'] = 5; c['skills']['normal']['coef'] = [['x', list(range(6))]]; self.assertEqual([m for m in self.run_(c)['err'] if 'coef' in m], [])
        c['skills']['normal']['coef'] = [['x', [1, '', 3, 4, 5, 6]]]; self.assertIn('비었거나', errs(self.run_(c)))
        c['skills']['normal']['coef'] = [['x']]; self.assertIn('형식이 아니에요', errs(self.run_(c)))

    def test_city_levels(self):
        c = {'name': 'A', 'skills': {'city': {'name': 'c', 'vals': [['a', '', 'c']]}}}
        r = self.run_(c); self.assertTrue(any('레벨 [2]' in m for m in r['warn'])); self.assertEqual([m for m in r['err'] if 'skills' in m], [])
        c['skills']['city']['vals'] = [['a'] * 6]; self.assertIn('최대 레벨 5', errs(self.run_(c)))

    def test_console_layouts_and_syn(self):
        ok = {'name': 'A', 'consoleInfo': {'sets': [{'cartridge': 'k', 'layouts': [{'name': 'x', 'rows': ['1.2', '.g3']}], 'syn': {'label': 'l', 'shapes': [['1.', '11']]}}]}}
        self.assertEqual([m for m in self.run_(ok)['err'] if 'console' in m], [])
        for rows in ([], ['11', '1'], ['1X'], ['1-'], [1], ['1'] * 10):
            bad = copy.deepcopy(ok); bad['consoleInfo']['sets'][0]['layouts'] = [{'name': 'x', 'rows': rows}]
            self.assertIn('layouts[0]', errs(self.run_(bad)), rows)
        bad = copy.deepcopy(ok); bad['consoleInfo']['sets'][0]['syn'] = {'label': 'l'}; self.assertIn('syn', errs(self.run_(bad)))

    def test_console_type_pin_and_roster(self):
        c = {'name': '감정사', 'consoleType': 3}; self.assertEqual([m for m in self.run_(c)['err'] if 'consoleType' in m], [])
        c['consoleType'] = 9; self.assertIn('consoleType', errs(self.run_(c)))
        r = self.run_({'name': '감정사'}); self.assertTrue(any('"다포딜"' in m and 'consoleType' in m for m in r['info'])); self.assertFalse(any('"감정사"' in m for m in r['info']))


if __name__ == '__main__':
    unittest.main()
