// 업데이트(#업데이트) · 공지(#공지) 화면: 자료 모양, 그려 주는 글, 분류·점검 시간 표시, 나무위키 표시 없음.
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
    assert.ok(v.title && v.blocks.length >= 5, v.v); assert.equal(v.blocks[0].h, '개요', v.v + ' 첫 묶음은 개요(줄글)');
    for (const x of v.vids || []) assert.match(x.id, /^[A-Za-z0-9_-]{11}$/, v.v + ' ' + x.k);
    for (const b of v.blocks) {
      assert.ok(b.h && ((b.p && b.p.length) || b.t), v.v + ' ' + b.h);
      for (const t of b.p || []) assert.ok(typeof t === 'string' && t.length > 20 && !/^[·•\-\*]\s/.test(t), '문단은 줄글: ' + t.slice(0, 20));
      if (b.t) { assert.ok(b.t.head.length >= 2 && b.t.rows.length >= 1, v.v + ' ' + b.h); for (const r of b.t.rows) assert.equal(r.length, b.t.head.length, v.v + ' ' + b.h + ' 칸 수'); }
    }
  }
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].gl > list[i].gl, '날짜도 최신순');
  assert.equal(list[0].vids.length, 1, '1.6 은 프리뷰 특별 방송만'); assert.equal(list[1].vids.length, 2);
  const tables = list.reduce((n, v) => n + v.blocks.filter(b => b.t).length, 0), paras = list.reduce((n, v) => n + v.blocks.reduce((m, b) => m + (b.p ? b.p.length : 0), 0), 0);
  assert.ok(paras > tables * 1.3, '줄글이 주고 표는 가끔이에요(문단 ' + paras + ' · 표 ' + tables + ')');
  assert.ok(!/namu|나무위키/i.test(UP + NT + JS), '자료·코드에 나무위키 표시·링크가 없어요');
  assert.ok(!/https?:\/\//.test(UP), '자료에는 바깥 주소를 직접 적지 않아요(영상은 11글자 번호만)');
});

test('업데이트 화면: 버전 고르기 · 줄글 문단 · 한정 보드 표(꼬리표) · 유튜브는 작은 버튼', () => {
  const { T } = load(), now = new Date(2026, 11, 13), h = T.upHtml('', now);
  assert.equal((h.match(/class="up-tab[ "]/g) || []).length, 7); assert.match(h, /class="up-tab on" href="#업데이트-1-6" aria-current="page"/);
  assert.match(h, /1\.6<\/b><small>예정<\/small>/);
  assert.match(h, /출시 예정 · D-10/, '2026-12-13 → 글로벌 12-23 은 D-10');
  assert.match(h, /중국 <b>2026\.12\.17<\/b>/); assert.match(h, /글로벌 <b>2026\.12\.23<\/b>/);
  assert.match(h, /<section class="up-blk"><h4>개요<\/h4><p>새 메인 스토리 「뒤틀린 카니발의 밤」이 열려요/, '개요는 문단');
  assert.match(h, /<h4>한정 보드와 아크 연구 모집<\/h4><div class="up-tw"><table class="up-tb wide"><thead><tr><th scope="col">시기<\/th><th scope="col">한정 보드<\/th><th scope="col">아크 연구 모집<\/th>/);
  // 칸이 2개인 표(코스튬)는 모바일에서도 표 그대로 두려고 wide 꼬리표를 붙이지 않아요
  assert.match(h, /<h4>신규 캐릭터 코스튬<\/h4><div class="up-tw"><table class="up-tb"><thead>/);
  assert.match(h, /<tr><th scope="row">전반<\/th><td data-l="한정 보드"><span class="up-cl">다양체 이론 — 니샤 <em class="up-tg nw">신규<\/em><\/span><span class="up-cl">생명선 — 일로이 <em class="up-tg rr">복각<\/em><\/span><\/td>/);
  assert.match(h, /<h4>향후 업데이트 예고<\/h4>/); assert.match(h, /class="up-blk soon"/);
  assert.ok(!/<ul|<li/.test(h), '업데이트 내역에는 글머리 목록을 쓰지 않아요(줄글 + 표)');
  assert.equal((h.match(/class="up-yt"/g) || []).length, 1); assert.match(h, /href="https:\/\/youtu\.be\/NVOMzgo9Bl4" target="_blank" rel="noopener noreferrer"/);
  const h15 = T.upHtml('1-5', now); assert.equal((h15.match(/class="up-yt"/g) || []).length, 2); assert.match(h15, />PV<span class="sr-only">/);
  assert.match(h15, /class="up-quote"/); assert.ok(!/class="up-quote"/.test(h), '소개 문구가 없는 버전은 인용 칸을 만들지 않아요');
  assert.match(T.upHtml('1-3', now), /<h4>최적화 및 오류 수정<\/h4>/);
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
    blocks: [{ h: '<i>', p: ['<script>'], t: { head: ['<u>', '&'], rows: [['"', ['<s>', 'x [복각]']]] } }] }] });
  const h = bad.T.upHtml('', d(13));
  assert.ok(!/<img|<script|<u>|<s>/.test(h) && h.includes('&lt;script&gt;') && h.includes('&lt;u&gt;') && h.includes('&lt;i&gt;') && h.includes('&lt;s&gt;'), '자료의 글자가 태그로 살아나지 않아요');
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
    assert.ok((n.body || []).length || (n.list || []).length, n.id + ' 본문');
    if (n.cat === '점검') assert.ok(n.mt && n.mt.from && n.mt.to, '점검 공지에는 시작·종료 시각이 있어야 해요');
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
  assert.match(h, /&lt;둘&gt;/); assert.ok(!/<둘>/.test(h));
  assert.match(T.ntHtml('2', ''), /id="nt-2" open/); assert.ok(!/id="nt-3" open/.test(T.ntHtml('2', '')));
  const f = T.ntHtml('', '점검'); assert.equal((f.match(/<details/g) || []).length, 1); assert.match(f, /data-nc="점검" aria-pressed="true"/);
  const none = load({ NTE_NOTICES: [notices[1]] }).T.ntHtml('', '점검'); assert.match(none, /등록된 점검 공지가 아직 없어요/); assert.ok(!/<details/.test(none));
  assert.equal(T.dur('2026-12-13 03:00', '2026-12-13 03:45'), '45분'); assert.equal(T.dur('2026-12-13 05:00', '2026-12-13 03:00'), '');
});

test('메뉴·화면 틀: 상단 메뉴와 사이트맵에 업데이트·공지, 화면 틀과 라우터 연결', () => {
  const header = rd('apps/web/src/app/header.html'), main = rd('apps/web/src/app/main.html'), router = rd('apps/web/src/app/router-data.js'), mf = rd('apps/web/manifest.json');
  assert.equal((header.match(/href="#업데이트"/g) || []).length, 2); assert.equal((header.match(/href="#공지"/g) || []).length, 2);
  assert.match(main, /id="updates-view"[^>]*hidden/); assert.match(main, /id="up-box"/); assert.match(main, /id="notice-view"[^>]*hidden/); assert.match(main, /id="nt-box"/);
  assert.match(router, /upRender\(um\[2\]/); assert.match(router, /ntRender\(um\[2\]/); assert.match(router, /\$\('updates-view'\)\.hidden = ubd !== 'updates'/);
  assert.ok(mf.indexOf('content/updates/versions.js') < mf.indexOf('features/updates/updates.js') && mf.indexOf('features/updates/updates.js') < mf.indexOf('app/router-data.js'), '자료 → 화면 → 라우터 순서');
  assert.match(mf, /features\/updates\/updates\.css/);
});
