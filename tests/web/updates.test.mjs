// 업데이트(#업데이트) · 공지(#공지) 화면: 자료 모양, 목차·섹션·리스트로 그려 주는 글, 분류·점검 시간 표시, 나무위키 표시 없음.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const UP = rd('content/updates/versions.js'), NT = rd('content/notices/notices.js'), JS = rd('apps/web/src/features/updates/updates.js');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function load(over = {}) {
  const els = {}, el = id => els[id] || (els[id] = { id, innerHTML: '', addEventListener(t, f) { this[t] = f; } });
  const win = { ...over }, ctx = { window: win, esc, $: el, document: { getElementById: () => null }, Date, Math, String, Array, RegExp, isNaN };
  vm.createContext(ctx); vm.runInContext(UP, ctx); vm.runInContext(NT, ctx); vm.runInContext(JS, ctx);
  Object.assign(win, over);   // 자료 파일이 채운 뒤 시험용 자료로 덮어써요
  return { ctx, win, els, T: ctx.window.NT_TEST };
}

test('업데이트 자료: 1.6 → 1.0 최신순, 날짜·영상 주소 모양이 맞고 나무위키 표시가 없다', () => {
  const { win } = load(), list = win.NTE_UPDATES;
  assert.deepEqual(Array.from(list, v => v.v), ['1.6', '1.5', '1.4', '1.3', '1.2', '1.1', '1.0']);
  for (const v of list) {
    assert.match(v.cn, /^\d{4}-\d{2}-\d{2}$/); assert.match(v.gl, /^\d{4}-\d{2}-\d{2}$/); assert.ok(v.gl > v.cn, v.v + ' 글로벌은 중국보다 늦어요');
    assert.ok(v.title && v.blocks.length >= 5, v.v); assert.equal(v.blocks[0].h, '신규 콘텐츠', v.v + ' 첫 섹션');
    for (const x of v.vids || []) assert.match(x.id, /^[A-Za-z0-9_-]{11}$/, v.v + ' ' + x.k);
    for (const b of v.blocks) {
      assert.ok(b.h && ((b.g && b.g.length) || (b.l && b.l.length) || b.t), v.v + ' ' + b.h);
      if (b.p) assert.ok(b.t, v.v + ' ' + b.h + ': 소개 문단은 표 앞에만 써요');
      const items = l => { assert.ok(Array.isArray(l) && l.length, v.v + ' ' + b.h + ' 빈 리스트'); for (const it of l) { if (typeof it === 'string') assert.ok(it.length > 1 && !/^[-·•*]\s/.test(it), '항목에 기호를 직접 적지 않아요: ' + it); else { assert.ok(it.x && it.l.length >= 1, '하위 항목'); items(it.l); } } };
      if (b.l) items(b.l);
      for (const g of b.g || []) { assert.ok(g.s, v.v + ' ' + b.h + ' 소제목'); items(g.l); }
      if (b.t) { assert.ok(b.t.head.length >= 2 && b.t.rows.length >= 1, v.v + ' ' + b.h); for (const r of b.t.rows) assert.equal(r.length, b.t.head.length, v.v + ' ' + b.h + ' 칸 수'); }
    }
  }
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].gl > list[i].gl, '날짜도 최신순');
  assert.deepEqual(Array.from(list[0].vids.map(x => x.k)), ['PV', '프리뷰 특별 방송'], '1.6 은 PV · 프리뷰 특별 방송'); assert.equal(list[0].vids[0].id, '-RxSHNpIW6Y'); assert.equal(list[1].vids.length, 2);
  const tables = list.reduce((n, v) => n + v.blocks.filter(b => b.t).length, 0), lists = list.reduce((n, v) => n + v.blocks.filter(b => b.l || b.g).length, 0);
  assert.ok(lists > tables, '나열은 리스트가 주고 표는 짝이 있는 자료에만 써요(리스트 섹션 ' + lists + ' · 표 ' + tables + ')');
  assert.ok(list.every(v => v.blocks.some(b => b.l)), '모든 버전에 「주요 개선 사항」 리스트가 있어요');
  assert.ok(!/namu|나무위키/i.test(UP + NT + JS), '자료·코드에 나무위키 표시·링크가 없어요');
  assert.ok(!/https?:\/\//.test(UP), '자료에는 바깥 주소를 직접 적지 않아요(영상은 11글자 번호만)');
});

test('업데이트 화면: 버전 고르기 · 목차 · 섹션 띠 · ■ 소제목과 - 리스트 · 한정 보드 표(꼬리표) · 유튜브는 작은 버튼', () => {
  const { T } = load(), now = new Date(2026, 11, 13), h = T.upHtml('', now);
  assert.equal((h.match(/class="up-tab[ "]/g) || []).length, 7); assert.match(h, /class="up-tab on" href="#업데이트-1-6" aria-current="page"/);
  assert.match(h, /1\.6<\/b><small>예정<\/small>/);
  assert.match(h, /출시 예정 · D-10/, '2026-12-13 → 글로벌 12-23 은 D-10');
  assert.match(h, /중국 <b>2026\.12\.17<\/b>/); assert.match(h, /글로벌 <b>2026\.12\.23<\/b>/);
  assert.match(h, /<p class="up-hello">안녕하세요\. 1\.6 버전 「인형의 아름다운 소원」 업데이트 내용을 정리했어요\.<\/p>/);
  assert.match(h, /class="up-nbox">아직 나오지 않은 버전이에요/, '1.6 에는 안내 박스'); assert.ok(!/up-nbox/.test(T.upHtml('1-5', now)), '안내 문구가 없는 버전은 박스를 만들지 않아요');
  // 목차: ■ 섹션 + (소제목이 둘 이상이면) - 소제목, 누르면 같은 화면 안에서 이동
  assert.match(h, /<div class="up-toc" id="up-toc" role="navigation" aria-label="목차"><h4>목차<\/h4><ul class="up-tl"><li><a href="#업데이트-1-6" data-to="up-s1">신규 콘텐츠<\/a><ul><li><a href="#업데이트-1-6" data-to="up-s1-g1">메인 스토리<\/a><\/li>/);
  assert.ok(!/data-to="up-s2-g/.test(h), '소제목이 없는 표 섹션에는 하위 목차가 없어요');
  assert.ok(!/data-to="up-s4-g/.test(T.upHtml('1-0', now)), '소제목이 하나뿐인 섹션(1.0 버전 혜택)은 목차에 하위 항목을 달지 않아요');
  assert.match(h, /<section class="up-blk" id="up-s1"><h4><span>신규 콘텐츠<\/span><button type="button" class="up-top" data-to="up-toc" aria-label="목차로 이동">목차<\/button><\/h4>/);
  assert.match(h, /<div class="up-grp one" id="up-s1-g1"><h5>메인 스토리<\/h5><ul class="up-ls"><li>「뒤틀린 카니발의 밤」<\/li><\/ul><\/div>/, '■ 소제목 + - 항목(항목이 하나면 한 줄 모양 one)');
  assert.match(h, /<div class="up-grp" id="up-s5-g1"><h5>신규 버전 이벤트<\/h5>/, '항목이 여럿이면 소제목 아래 세로 리스트');
  assert.match(h, /<h5>신규 버전 이벤트<\/h5><ul class="up-ls"><li>이상 결투<\/li><li>과거의 잔상<\/li>/);
  assert.match(h, /<section class="up-blk" id="up-s6"><h4><span>주요 개선 사항<\/span>[^]*?<ul class="up-ls"><li>「땅땅땅」 경매 조력자 「앨리」 추가<\/li>/, '섹션에 바로 붙은 리스트');
  assert.match(T.upHtml('1-5', now), /<li>「땅땅땅」<ul><li>소장품 진열장 기능 추가<\/li>/, '하위 항목은 한 칸 들여써요');
  assert.match(h, /<span>한정 보드와 아크 연구 모집<\/span>[^]*?<\/h4><div class="up-tw"><table class="up-tb wide"><thead><tr><th scope="col">시기<\/th><th scope="col">한정 보드<\/th><th scope="col">아크 연구 모집<\/th>/);
  // 칸이 2개인 표(코스튬)는 모바일에서도 표 그대로 두려고 wide 꼬리표를 붙이지 않아요
  assert.match(h, /<span>신규 캐릭터 코스튬<\/span>[^]*?<\/h4><div class="up-tw"><table class="up-tb"><thead>/);
  assert.match(h, /<tr><th scope="row"><span class="up-rl">전반<\/span><small class="up-pd">12\.23 ~ 1\.13<\/small><\/th><td data-l="한정 보드"><span class="up-cl">다양체 이론 — 니샤 <em class="up-tg nw">신규<\/em><\/span><span class="up-cl">생명선 — 일로이 <em class="up-tg rr">복각<\/em><\/span><\/td>/);
  assert.match(h, /<span>향후 업데이트 예고<\/span>/); assert.match(h, /class="up-blk soon"/);
  assert.ok(!/<ul class="up-ls"><li>[^<]{90,}/.test(h), '항목은 한 줄 요약으로 짧게 써요');
  assert.equal((h.match(/class="up-yt"/g) || []).length, 2, '1.6: PV + 프리뷰 특별 방송'); assert.match(h, /href="https:\/\/youtu\.be\/-RxSHNpIW6Y" target="_blank" rel="noopener noreferrer"/); assert.match(h, /href="https:\/\/youtu\.be\/NVOMzgo9Bl4" target="_blank" rel="noopener noreferrer"/);
  const h15 = T.upHtml('1-5', now); assert.equal((h15.match(/class="up-yt"/g) || []).length, 2); assert.match(h15, />PV<span class="sr-only">/);
  assert.match(h15, /<\/header><div class="up-intro"><p>조금은 믿기 힘든 세이브 데이터\. 실화이면서도 허구인 이야기\.<\/p><p>전화로 오래도록 수다 떨어 볼래\?<\/p><\/div><p class="up-vids">/, '버전 소개 문구는 제목·날짜 바로 아래, 영상 버튼보다 위');
  assert.match(h, /<\/header><div class="up-intro"><p>「무대로 돌아오셨군요, 공주님\.」<\/p><p>「기대하지\.\.\. 그대의 결말을\.」<\/p><\/div><p class="up-vids">/, '1.6 PV 소개 문구도 같은 자리'); assert.ok(!/up-quote/.test(h15));
  assert.match(T.upHtml('1-1', now), /<div class="up-intro"><p>자욱한 안개 너머로 파도 소리가 울려 퍼집니다\./);
  assert.match(T.upHtml('1-3', now), /<span>최적화 및 오류 수정<\/span>/); assert.match(T.upHtml('1-3', now), /<h5>오류 수정<\/h5>/);
  assert.match(T.upHtml('1-4', now), /<th scope="row">Lv\.45<\/th>/, '멤버십 보상은 표');
  assert.match(T.upHtml('1-0', now), /페르소나 5: 더 팬텀 X/);
});

test('업데이트 화면: 출시 상태 · 모르는 버전 주소는 맨 앞(최신) 버전 · 글자는 이스케이프', () => {
  const { T } = load(), d = n => new Date(2026, 11, n);
  assert.deepEqual({ ...T.upStatus({ gl: '2026-12-23' }, d(22)) }, { k: 'soon', t: '출시 예정 · D-1' });
  assert.equal(T.upStatus({ gl: '2026-12-23' }, d(23)).k, 'today'); assert.equal(T.upStatus({ gl: '2026-12-23' }, d(24)).k, 'done');
  assert.match(T.upHtml('9-9', d(13)), /class="up-tab on" href="#업데이트-1-6"/);
  assert.equal(T.upId('1.6'), '1-6');
  assert.equal(T.upTxt('a [신규] <b>'), 'a <em class="up-tg nw">신규</em> &lt;b&gt;');
  const bad = load({ NTE_UPDATES: [{ v: '9.9', title: '<img src=x onerror=1>', cn: '2030-01-01', gl: '2030-01-02', vids: [{ k: '<b>', id: 'bad' }, { k: 'PV', id: 'abcdefghijk' }],
    blocks: [{ h: '<i>', p: ['<script>'], l: [{ x: '<q>', l: ['<w>'] }], g: [{ s: '<k>', l: ['<z>'], n: ['<n>'] }], t: { head: ['<u>', '&'], rows: [['"', ['<s>', 'x [복각]']]] } }], note: '<m>' }] });
  const h = bad.T.upHtml('', d(13));
  assert.ok(!/<img|<script|<u>|<s>|<q>|<w>|<k>|<z>|<n>|<m>/.test(h) && ['&lt;q&gt;', '&lt;w&gt;', '&lt;k&gt;', '&lt;z&gt;', '&lt;n&gt;', '&lt;m&gt;'].every(x => h.includes(x)) && h.includes('&lt;script&gt;') && h.includes('&lt;u&gt;') && h.includes('&lt;i&gt;') && h.includes('&lt;s&gt;'), '자료의 글자가 태그로 살아나지 않아요');
  assert.match(h, /&lt;img src=x onerror=1&gt;/);
  assert.equal((h.match(/class="up-yt"/g) || []).length, 1, '영상 번호가 11글자가 아니면 링크를 만들지 않아요');
  assert.equal(load({ NTE_UPDATES: [] }).T.upHtml('', d(13)).includes('등록된 업데이트가 아직 없어요'), true);
});

test('공지 자료: 번호·분류·날짜 모양, 최신 글이 위', () => {
  const { win } = load(), list = win.NTE_NOTICES, ids = new Set();
  assert.ok(list.length >= 8);
  for (const n of list) {
    assert.match(String(n.id), /^[A-Za-z0-9_-]{1,40}$/); assert.ok(!ids.has(n.id), '번호가 겹침 ' + n.id); ids.add(n.id);
    assert.ok(['추가', '개선', '점검', '안내'].includes(n.cat), n.id); assert.match(n.date, /^\d{4}-\d{2}-\d{2}$/); assert.ok(n.title);
    assert.ok((n.body || []).length || (n.list || []).length || (n.g || []).length, n.id + ' 본문');
    for (const g of n.g || []) assert.ok(g.s && g.l && g.l.length, n.id + ' 소제목 묶음');
    if (n.cat === '점검') assert.ok(n.mt && n.mt.from && n.mt.to, '점검 공지에는 시작·종료 시각이 있어야 해요');
    if (n.time != null) assert.match(n.time, /^([01]\d|2[0-3]):[0-5]\d$/, n.id + ' 시각 모양');
  }
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].date >= list[i].date, '최신순');
});

test('공지 화면: 분류별 개수 · 첫 글 펼침 · 번호 주소는 그 글 펼침 · 점검 시간(시작~종료·걸린 시간)', () => {
  const notices = [
    { id: '3', date: '2026-12-13', cat: '점검', title: '정기 점검', mt: { from: '2026-12-13 03:00', to: '2026-12-13 05:30', note: '접속이 잠시 끊겨요' }, body: ['점검이 있어요.'] },
    { id: '2', date: '2026-12-12', cat: '추가', title: '새 기능', list: ['하나', '<둘>'] },
    { id: '1', date: '2026-12-01', cat: '안내', title: '밤샘 점검 안내', mt: { from: '2026-12-01 23:00', to: '2026-12-02 01:00' }, body: ['x'] }];
  const { T } = load({ NTE_NOTICES: notices }), h = T.ntHtml('', '');
  assert.match(h, /전체 <small>3<\/small>/); assert.match(h, /점검 <small>1<\/small>/); assert.match(h, /추가 <small>1<\/small>/); assert.match(h, /개선 <small>0<\/small>/);
  assert.equal((h.match(/<details[^>]* open>/g) || []).length, 1); assert.match(h, /id="nt-3" open/);
  assert.match(h, /12월 13일\(일\) 03:00 ~ 05:30 <small>\(한국 시간 · 2시간 30분\)<\/small>/);
  assert.match(h, /접속이 잠시 끊겨요/); assert.match(h, /12월 1일\(화\) 23:00 ~ 12월 2일\(수\) 01:00 <small>\(한국 시간 · 2시간\)<\/small>/, '날짜를 넘기면 종료 날짜도 적어요');
  assert.match(h, /<ul class="up-ls"><li>하나<\/li><li>&lt;둘&gt;<\/li><\/ul>/); assert.ok(!/<둘>/.test(h));
  const gh = load({ NTE_NOTICES: [{ id: '5', date: '2026-12-13', cat: '추가', title: 't', body: ['머리말'], g: [{ s: '소제목', l: ['a', 'b'], n: ['주의'] }] }] }).T.ntHtml('', '');
  assert.match(gh, /<div class="up-grp"><h5>소제목<\/h5><ul class="up-ls"><li>a<\/li><li>b<\/li><\/ul><p class="up-note">※ 주의<\/p><\/div>/, '공지도 ■ 소제목 + - 항목 + ※ 안내');
  assert.match(T.ntHtml('2', ''), /id="nt-2" open/); assert.ok(!/id="nt-3" open/.test(T.ntHtml('2', '')));
  const f = T.ntHtml('', '점검'); assert.equal((f.match(/<details/g) || []).length, 1); assert.match(f, /data-nc="점검" aria-pressed="true"/);
  const none = load({ NTE_NOTICES: [notices[1]] }).T.ntHtml('', '점검'); assert.match(none, /등록된 점검 공지가 아직 없어요/); assert.ok(!/<details/.test(none));
  assert.equal(T.dur('2026-12-13 03:00', '2026-12-13 03:45'), '45분'); assert.equal(T.dur('2026-12-13 05:00', '2026-12-13 03:00'), '');
});

test('공지 묶음: 같은 날 · 같은 분류 글은 한 글로 묶고 시각 순 소제목으로 나눠요(번호 주소는 그 소제목으로 열려요)', () => {
  const N = [
    { id: '9', date: '2026-12-13', time: '15:00', cat: '추가', title: '늦게 올린 글', list: ['<b>둘</b>'] },
    { id: '8', date: '2026-12-13', time: '09:30', cat: '추가', title: '일찍 올린 글', body: ['첫째'] },
    { id: '7', date: '2026-12-13', time: '12:00', cat: '개선', title: '개선 한 건', list: ['x'] },
    { id: '6', date: '2026-12-13', time: '13:00', cat: '추가', title: '낮에 올린 글', g: [{ s: '소제목', l: ['y'] }] },
    { id: '5', date: '2026-12-12', cat: '추가', title: '어제 글 하나', list: ['z'] },
    { id: '4', date: '2026-12-12', cat: '안내', title: '안내 A', list: ['a'] }, { id: '3', date: '2026-12-12', cat: '안내', title: '안내 B', list: ['b'] }];
  const { T } = load({ NTE_NOTICES: N }), h = T.ntHtml('', '');
  assert.equal((h.match(/<details/g) || []).length, 4, '추가 셋 → 1, 개선 1, 어제 추가 1, 어제 안내 둘 → 1');
  assert.match(h, /전체 <small>4<\/small>/); assert.match(h, /추가 <small>2<\/small>/); assert.match(h, /안내 <small>1<\/small>/, '분류별 개수는 묶은 글 기준');
  assert.match(h, /12월 13일\(일\) 홈페이지 추가 사항 \(3건\)/); assert.match(h, /12월 12일\(토\) 홈페이지 안내 \(2건\)/); assert.ok(!/개선 사항 \(1건\)/.test(h), '한 건뿐이면 묶지 않고 원래 제목 그대로');
  const at = id => h.indexOf('id="nt-' + id + '"');
  assert.ok(at('8') > 0 && at('8') < at('6') && at('6') < at('9'), '이른 시각부터: 09:30 → 13:00 → 15:00');
  assert.match(h, /<h4 class="nt-sh"><time datetime="2026-12-13T09:30">09:30<\/time><span>일찍 올린 글<\/span><\/h4><p>첫째<\/p>/);
  assert.match(h, /<li>&lt;b&gt;둘&lt;\/b&gt;<\/li>/); assert.ok(!/<b>둘<\/b>/.test(h), '묶어도 이스케이프');
  assert.match(h, /id="nt-7"/); assert.ok(!/<section class="nt-sub" id="nt-7"/.test(h), '한 건짜리 글은 소제목 없이 그대로');
  assert.match(h, /<details class="nt-it c0" id="nt-g20261213-0" open>/, '맨 위 글(묶음)이 펼쳐짐');
  const w = T.ntHtml('8', ''); assert.match(w, /id="nt-g20261213-0" open/, '묶음 안 글의 번호 주소 → 그 묶음이 펼쳐짐'); assert.ok(/id="nt-8"/.test(w));
  const t = T.ntHtml('', '추가'); assert.equal((t.match(/<details/g) || []).length, 2);
  // 시각이 하나라도 없으면 먼저 쓴 글(적힌 순서의 반대)부터
  const g2 = T.ntGroup([{ id: 'b', date: '2026-12-01', cat: '추가', title: 'B' }, { id: 'a', date: '2026-12-01', cat: '추가', title: 'A', time: '08:00' }]);
  assert.equal(g2.length, 1); assert.deepEqual(Array.from(g2[0].grp.map(x => x.id)), ['a', 'b']);
  // 고정 글 · 점검 형식 글은 묶지 않아요
  const mt = { from: '2026-12-01 04:00', to: '2026-12-01 07:00' };
  const g3 = T.ntGroup([{ id: 'p1', date: '2026-12-01', cat: '안내', title: 'P1', pin: true, body: ['x'] }, { id: 'p2', date: '2026-12-01', cat: '안내', title: 'P2', pin: true, body: ['x'] }, { id: 'm1', date: '2026-12-01', cat: '점검', title: 'M1', mt }, { id: 'm2', date: '2026-12-01', cat: '점검', title: 'M2', mt }]);
  assert.equal(g3.length, 4);
});

test('공지 자료: 같은 날 같은 분류 묶음에 들어갈 글에는 올린 시각이 다 적혀 있어요', () => {
  const { T, win } = load(), by = {};
  for (const n of win.NTE_NOTICES) if (!n.pin && !n.mt && !n.mx) (by[n.date + '|' + n.cat] = by[n.date + '|' + n.cat] || []).push(n);
  const groups = Object.values(by).filter(a => a.length > 1);
  assert.ok(groups.length >= 3, '실제 자료에도 묶이는 날이 있어요');
  for (const a of groups) for (const n of a) assert.match(n.time || '', /^\d{2}:\d{2}$/, n.id + ' 은(는) 같은 날 같은 분류 글이 있어 시각이 필요해요');
  const h = T.ntHtml('', ''); for (const n of win.NTE_NOTICES) assert.equal((h.match(new RegExp('id="nt-' + n.id + '"', 'g')) || []).length, 1, n.id + ' 은(는) 화면에 한 번만');
});

test('한정 보드 표: 전반·후반 칸에 기간이 붙고, 캘린더의 캐릭터 일정과 같아요', () => {
  const { T, win } = load(), cal = rd('content/events/calendar-events.js'), md = x => { const m = /^(?:\d{4}-)?(\d{1,2})[-/](\d{1,2})$/.exec(x); return m ? +m[1] + '.' + +m[2] : x; };
  const wins = {}; for (const b of cal.split(/\n    '(?=\d\.\d)/).slice(1)) { const a = []; for (const m of b.matchAll(/\['c', '[^']*', '([^']+)', '([^']+)'\]/g)) { const k = md(m[1]) + ' ~ ' + md(m[2]); if (!a.includes(k)) a.push(k); } wins[b.slice(0, 3)] = a; }
  assert.ok(Object.keys(wins).length >= 7);
  for (const u of win.NTE_UPDATES) {
    const blk = u.blocks.find(b => b.h === '한정 보드와 아크 연구 모집'); assert.ok(blk, u.v + ' 표');
    const got = blk.t.rows.map(r => Array.isArray(r[0]) ? r[0][1] : ''), lab = blk.t.rows.map(r => Array.isArray(r[0]) ? r[0][0] : r[0]);
    assert.deepEqual(Array.from(lab), ['전반', '후반'], u.v); assert.deepEqual(Array.from(got), wins[u.v], u.v + ' 한정 보드 기간이 캘린더 일정과 달라요');
    assert.ok((blk.n || []).some(x => /기간은 한국 서버/.test(x)), u.v + ' 기준 안내');
  }
  const h = T.upHtml('1-0', new Date(2027, 0, 1)); assert.match(h, /<th scope="row"><span class="up-rl">후반<\/span><small class="up-pd">5\.13 ~ 6\.3<\/small><\/th>/);
  assert.match(h, /<p class="up-note">※ 기간은 한국 서버\(GMT\+9\) 기준이고, 종료일 오전 6시 59분에 끝나요\.<\/p>/);
  // 첫 칸을 글자로만 적은 표는 그대로
  assert.match(T.upHtml('1-0', new Date(2027, 0, 1)), /<th scope="row">[^<]*<\/th>/);
});

test('메뉴·화면 틀: 상단 메뉴와 사이트맵에 업데이트·공지, 화면 틀과 라우터 연결', () => {
  const header = rd('apps/web/src/app/header.html'), main = rd('apps/web/src/app/main.html'), router = rd('apps/web/src/app/router-data.js'), mf = rd('apps/web/manifest.json');
  assert.equal((header.match(/href="#업데이트"/g) || []).length, 2); assert.equal((header.match(/href="#공지"/g) || []).length, 2);
  assert.match(main, /id="updates-view"[^>]*hidden/); assert.match(main, /id="up-box"/); assert.match(main, /id="notice-view"[^>]*hidden/); assert.match(main, /id="nt-box"/);
  assert.match(router, /upRender\(um\[2\]/); assert.match(router, /ntRender\(um\[2\]/); assert.match(router, /\$\('updates-view'\)\.hidden = ubd !== 'updates'/);
  assert.ok(mf.indexOf('content/updates/versions.js') < mf.indexOf('features/updates/updates.js') && mf.indexOf('features/updates/updates.js') < mf.indexOf('app/router-data.js'), '자료 → 화면 → 라우터 순서');
  assert.match(mf, /features\/updates\/updates\.css/);
});

test('업데이트 맨 위 키 비주얼 · 공지 분류별 배너: 버전마다 한 장, 분류에 맞는 배너', () => {
  const { T, ctx } = load(), now = new Date(2026, 11, 13);
  const art = rd('apps/web/src/shared/assets/update-art.js'), nart = rd('apps/web/src/shared/assets/notice-art.js'), mf = rd('apps/web/manifest.json');
  vm.runInContext(art + nart, ctx);   // var UP_ART · NT_ART
  for (const v of ['1.6', '1.5', '1.4', '1.3', '1.2', '1.1', '1.0']) {
    assert.match(art, new RegExp('"' + v.replace('.', '\\.') + '": "data:image/webp;base64,'), v + ' 키 비주얼');
    const h = T.upHtml(v.replace('.', '-'), now);
    assert.match(h, new RegExp('<article class="up-ver" aria-labelledby="up-vt"><figure class="up-art"><img src="data:image/webp;base64,[A-Za-z0-9+/=]+" width="1280" height="720" alt="' + v.replace('.', '\\.') + ' 버전 「'), v + ' 맨 위에 그림');
  }
  assert.ok(mf.indexOf('assets/update-art.js') < mf.indexOf('features/updates/updates.js') && mf.indexOf('assets/notice-art.js') < mf.indexOf('features/updates/updates.js'), '그림 자료 → 화면 순서');
  const one = c => T.ntArt(c);
  assert.match(one('추가'), /alt="패치 노트"/); assert.match(one('개선'), /alt="패치 노트"/); assert.match(one('점검'), /alt="점검 안내"/); assert.match(one('안내'), /alt="공지"/);
  assert.equal(one('모름'), '', '모르는 분류에는 배너가 없어요');
  const nt = load({ NTE_NOTICES: [{ id: '1', date: '2026-12-13', cat: '점검', title: 't', mt: { from: '2026-12-13 03:00', to: '2026-12-13 05:00' }, body: ['x'] }] });
  vm.runInContext(nart, nt.ctx); const h = nt.T.ntHtml('', ''); assert.match(h, /<div class="nt-bd"><figure class="nt-art"><img [^>]*alt="점검 안내"[^>]*loading="lazy"/, '점검 글 맨 위에 점검 안내 배너');
});
