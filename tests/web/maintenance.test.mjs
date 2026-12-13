// 정기 점검: 매월 2번째 일요일 계산 · 점검 시간대 상태(알림 2시간 전 → 점검 중 → 끝) · 공지 자동 게시(4일 전 예고, 끝난 뒤 완료) · 점검 공지 형식 · 배선.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { keyLines } from '../../tools/deploy/maint_key.mjs';

const rd = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const w = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);   // 한국 시계에 적힌 시각

function load(over) {   // document 가 없으니 화면 부분은 건너뛰고 계산·공지 부분만 돌아가요
  const win = {}, ctx = { window: win, Date, Math, String, Array, RegExp, isNaN, decodeURIComponent, esc, $: () => null, document: { getElementById: () => null } };
  delete ctx.document; vm.createContext(ctx);
  vm.runInContext(rd('content/maintenance/schedule.js'), ctx);
  if (over) Object.assign(win.NTE_MAINT, over);
  vm.runInContext(rd('apps/web/src/features/maintenance/maint.js'), ctx);
  return { win, T: win.MT_TEST, C: win.NTE_MAINT };
}

test('정기 점검 설정: 2번째 일요일 오전 4시 · 2~3시간 · 4일 전 예고 · 2시간 전 알림 · 4영역', () => {
  const { C } = load();
  assert.equal(C.nth, 2); assert.equal(C.weekday, 0); assert.equal(C.start, '04:00'); assert.deepEqual(Array.from(C.hours), [2, 3]);
  assert.equal(C.announceDays, 4); assert.equal(C.alertHours, 2); assert.match(C.first, /^\d{4}-\d{2}$/);
  assert.equal(C.areas.length, 4);
  for (const a of C.areas) { assert.ok(a.h && a.s && a.l.length >= 3, a.h); assert.ok(a.s.length <= 10, '짧은 이름은 화면에 칩으로 나가요'); }
});

test('매월 2번째 일요일 날짜 계산', () => {
  const { T } = load();
  const d = (y, m) => T.nthDay(y, m, 2, 0), dow = (y, m, day) => new Date(Date.UTC(y, m - 1, day)).getUTCDay();
  assert.deepEqual([[2026, 12], [2027, 1], [2027, 2], [2027, 3], [2027, 4], [2027, 8]].map(([y, m]) => d(y, m)), [13, 10, 14, 14, 11, 8]);
  for (let y = 2027; y <= 2030; y++) for (let m = 1; m <= 12; m++) {   // 어느 달이든 일요일이고 8~14일 사이
    const x = d(y, m); assert.equal(dow(y, m, x), 0, `${y}-${m}`); assert.ok(x >= 8 && x <= 14, `${y}-${m} ${x}`);
  }
});

test('점검 1회: 04:00 시작 · 06:00(최소)~07:00(최대) · 시작 달 이전·건너뛰기·예외', () => {
  const { T } = load(), o = T.occ(2027, 1);
  assert.equal(o.date, '2027-01-10'); assert.equal(T.wstr(o.start), '2027-01-10 04:00'); assert.equal(T.wstr(o.min), '2027-01-10 06:00'); assert.equal(T.wstr(o.max), '2027-01-10 07:00'); assert.equal(o.end, o.max);
  assert.equal(T.span(o), '오전 4시부터 오전 6시~7시까지'); assert.equal(T.howLong(o), '약 2~3시간'); assert.equal(T.rowEnd(o), '오전 7시 이내');
  assert.equal(T.occ(2026, 12), null, '시작 달(first) 이전은 점검 없음');
  const sk = load({ overrides: [{ date: '2027-01-10', skip: true }] }).T; assert.equal(sk.occ(2027, 1), null); assert.ok(sk.occ(2027, 2));
  const ch = load({ overrides: [{ date: '2027-02-14', start: '05:30', hours: [2, 4] }] }).T.occ(2027, 2);
  assert.equal(ch.date, '2027-02-14'); assert.equal(ch.start, w(2027, 2, 14, 5, 30)); assert.equal(ch.max, w(2027, 2, 14, 9, 30)); assert.equal(ch.min, w(2027, 2, 14, 7, 30));
  const dn = load({ overrides: [{ date: '2027-01-10', done: { to: '06:10' } }] }).T.occ(2027, 1);
  assert.equal(dn.end, w(2027, 1, 10, 6, 10)); assert.equal(dn.doneEnd, dn.end); assert.equal(load().T.kor(dn.end), '오전 6시 10분');
});

test('상태: 2시간 전부터 알림 → 04:00 점검 중 → 06시 이후 곧 마무리 → 07:00 끝', () => {
  const { T } = load(), k = (...t) => T.state(w(...t));
  assert.equal(k(2027, 1, 10, 1, 59).k, 'none');
  assert.equal(k(2027, 1, 10, 2, 0).k, 'alert'); assert.equal(k(2027, 1, 10, 2, 0).left, 2 * 3600000); assert.equal(k(2027, 1, 10, 3, 59).k, 'alert');
  assert.deepEqual([k(2027, 1, 10, 4, 0).k, k(2027, 1, 10, 4, 0).phase, k(2027, 1, 10, 4, 0).mins], ['on', 'run', 0]);
  assert.equal(k(2027, 1, 10, 5, 59).phase, 'run'); assert.equal(k(2027, 1, 10, 6, 0).phase, 'soon'); assert.equal(k(2027, 1, 10, 6, 59).k, 'on');
  assert.equal(k(2027, 1, 10, 7, 0).k, 'none'); assert.equal(k(2027, 1, 11, 4, 0).k, 'none');
  assert.equal(k(2026, 12, 13, 4, 10).k, 'none', '첫 점검(2027-01) 전에는 오늘 2번째 일요일이어도 화면이 뜨지 않아요');
  assert.equal(k(2027, 2, 14, 4, 30).k, 'on', '다음 달도 같은 규칙');
  const early = load({ overrides: [{ date: '2027-01-10', done: { to: '05:30' } }] }).T; assert.equal(early.state(w(2027, 1, 10, 5, 30)).k, 'none', '일찍 끝났다고 적으면 그 시각에 풀려요');
});

test('공지 자동 게시: 4일 전 0시에 예고(고정) → 끝나면 완료 · 예고 고정 해제 · 회차 제한', () => {
  const { T } = load(), ids = (...t) => Array.from(T.notices(w(...t)), n => n.id + (n.pin ? '*' : ''));
  assert.deepEqual(ids(2027, 1, 5, 23, 59), []); assert.deepEqual(ids(2027, 1, 6, 0, 0), ['mt-2027-01-pre*']);
  assert.deepEqual(ids(2027, 1, 10, 6, 59), ['mt-2027-01-pre*']); assert.deepEqual(ids(2027, 1, 10, 7, 0), ['mt-2027-01-done', 'mt-2027-01-pre']);
  const n = T.notices(w(2027, 1, 10, 8)); assert.deepEqual(Array.from(n, x => x.date), ['2027-01-10', '2027-01-06']);
  for (const x of n) { assert.equal(x.cat, '점검'); assert.match(x.id, /^[A-Za-z0-9_-]{1,40}$/, '주소(#공지-<id>)에 쓸 수 있는 글자만'); }
  assert.deepEqual(ids(2027, 2, 11), ['mt-2027-02-pre*', 'mt-2027-01-done', 'mt-2027-01-pre']);
  const many = T.notices(w(2028, 6, 1)); assert.ok(many.length <= 12 && many.length >= 11, '여섯 회차까지만 남겨요: ' + many.length);
  assert.equal(load({ first: '2099-01' }).T.notices(w(2027, 1, 10, 8)).length, 0);
});

test('점검 공지는 넥슨 공지처럼 짧아요: 인사 · 핵심 안내 · 양해 · ▣ 점검시간과 작업영향 · 마무리', () => {
  const { T } = load(), [pre] = T.notices(w(2027, 1, 7)), m = pre.mx;
  assert.equal(pre.title, '1/10(일) 홈페이지 정기 점검 안내'); assert.ok(!pre.g && !pre.list && !pre.mt, '긴 목록·시간 상자 없이 mx 한 덩어리');
  assert.deepEqual(Array.from(m.lead), ['1월 10일(일) 오전 4시부터 오전 6시~7시까지 홈페이지 정기 점검이 진행되어,', '홈페이지 이용이 원활하지 않습니다.']);
  assert.equal(m.sec, '점검시간과 작업영향'); assert.equal(m.rows.length, 1);
  assert.equal(m.rows[0].t, '1월 10일(일) 오전 4시 ~ 오전 7시 이내(약 2~3시간)'); assert.deepEqual(Array.from(m.rows[0].d), ['홈페이지 이용이 원활하지 않습니다.']);
  assert.ok(m.after.some(t => /감사합니다/.test(t)));
  const done = T.notices(w(2027, 1, 10, 8))[0]; assert.equal(done.title, '1/10(일) 홈페이지 정기 점검 완료 안내');
  assert.equal(done.mx.rows[0].t, '1월 10일(일) 오전 4시 ~ 오전 7시 이내'); assert.match(done.mx.rows[0].d[0], /추가로 알려드리겠습니다/, '실제 종료 시각을 모를 땐 아는 척하지 않아요');
  // 실제 종료 시각·결과를 적으면 그대로 반영
  const real = load({ overrides: [{ date: '2027-01-10', note: '조금 늦게 시작해요', done: { to: '06:10', l: ['링크 점검 이상 없음'], n: ['※ 이상 없음'] } }] }).T;
  const r = real.notices(w(2027, 1, 10, 8)); assert.equal(r[0].mx.rows[0].t, '1월 10일(일) 오전 4시 ~ 오전 6시 10분(2시간 10분)'); assert.equal(r[0].mx.rows[0].d.length, 0);
  assert.deepEqual(Array.from(r[0].mx.rows[1].d), ['링크 점검 이상 없음']); assert.deepEqual(Array.from(r[0].n), ['※ 이상 없음']); assert.deepEqual(Array.from(r[1].n), ['※ 조금 늦게 시작해요']);
});

test('공지 게시판: 자동 점검 글이 날짜 자리에 끼고, 점검 형식(mx)이 안전하게 그려져요', () => {
  const win = {}, els = {}, ctx = { window: win, Date, Math, String, Array, RegExp, isNaN, decodeURIComponent, esc, $: id => els[id] || (els[id] = { id, innerHTML: '', addEventListener() {} }), document: { getElementById: () => null } };
  vm.createContext(ctx);
  for (const f of ['content/maintenance/schedule.js', 'apps/web/src/features/maintenance/maint.js']) vm.runInContext(rd(f), ctx);
  delete ctx.document; ctx.document = { getElementById: () => null };
  vm.runInContext(rd('content/updates/versions.js'), ctx); vm.runInContext(rd('content/notices/notices.js'), ctx); vm.runInContext(rd('apps/web/src/features/updates/updates.js'), ctx);
  const T = win.NT_TEST, base = win.NTE_NOTICES.length;
  win.NTE_MAINT_API.clock = () => w(2026, 12, 20);
  assert.equal(T.ntHtml('', '').includes('mt-2027'), false, '시작 달 이전엔 자동 글 없음'); assert.ok(win.NTE_MAINT_API.notices(w(2026, 12, 20)).length === 0);
  win.NTE_MAINT_API.clock = () => w(2027, 1, 10, 8);
  const html = T.ntHtml('', ''), at = id => html.indexOf('id="nt-' + id + '"');
  assert.ok(at('mt-2027-01-done') >= 0 && at('mt-2027-01-pre') > at('mt-2027-01-done'), '완료 글이 예고 글보다 위');
  assert.ok(at('10') > at('mt-2027-01-pre'), '적어 둔 공지(2026-12)는 아래에 그대로'); assert.ok(html.includes('점검 <small>2</small>'), '점검 분류 개수에 포함');
  const first = html.slice(at('mt-2027-01-done'), at('mt-2027-01-pre'));
  assert.match(first, /<p class="nt-mx">안녕하세요, NTE World 방문자 여러분\.<\/span>|<p class="nt-mx"><span class="nt-ln">안녕하세요, NTE World 방문자 여러분\.<\/span><\/p>/);
  assert.match(first, /<p class="nt-mx nt-key"><span class="nt-ln">1월 10일\(일\) 홈페이지 정기 점검이 완료되어,<\/span><span class="nt-ln">홈페이지를 정상적으로 이용하실 수 있습니다\.<\/span><\/p>/);
  assert.match(first, /<p class="nt-mx nt-sec"><span class="nt-ln">▣ 점검시간<\/span><\/p><p class="nt-mx nt-win"><span class="nt-ln nt-wt">- 1월 10일\(일\) 오전 4시 ~ 오전 7시 이내<\/span><span class="nt-ln nt-wd">: 정확한/);
  const evil = T.ntMx({ lead: ['<img src=x onerror=alert(1)>'], rows: [{ t: '<b>x</b>', d: ['"y"'] }], after: ['a&b'] });
  assert.ok(!/<img|<b>/.test(evil)); assert.ok(evil.includes('&lt;img') && evil.includes('&lt;b&gt;x') && evil.includes('&quot;y&quot;') && evil.includes('a&amp;b'));
  assert.equal(T.ntMx(null), ''); assert.equal(T.ntMx({ hello: '', rows: [] }), '');
  assert.equal(base, win.NTE_NOTICES.length, '자동 글은 적어 둔 목록을 바꾸지 않아요');
});

test('배선: 설정·로직이 updates.js 보다 먼저 올라가고, 화면·알림 문구와 미리보기·건너뛰기 주소가 있다', () => {
  const man = JSON.parse(rd('apps/web/manifest.json')).parts, ix = f => man.indexOf(f);
  assert.ok(ix('../../content/maintenance/schedule.js') > 0 && ix('src/features/maintenance/maint.js') > ix('../../content/maintenance/schedule.js'));
  assert.ok(ix('src/features/maintenance/maint.js') < ix('src/features/updates/updates.js'), '공지가 그려질 때 점검 API 가 있어야 해요');
  assert.ok(ix('src/features/maintenance/maint.css') > 0);
  assert.ok(ix('src/shared/assets/maint-art.js') > 0 && ix('src/shared/assets/maint-art.js') < ix('src/features/maintenance/maint.js'), '마스코트 그림(MT_ART)이 먼저');
  assert.match(rd('apps/web/src/shared/assets/maint-art.js'), /^\s*\/\/[^\n]*\n\s*var MT_ART = "data:image\/webp;base64,[A-Za-z0-9+/=]{1000,}";\s*$/);
  const js = rd('apps/web/src/features/maintenance/maint.js'), css = rd('apps/web/src/features/maintenance/maint.css');
  assert.ok(js.includes('현재 NTE World 홈페이지 점검 중입니다') && js.includes('불편을 끼쳐드려 죄송합니다.'), '점검 화면 문구');
  for (const q of ['maint=preview', 'maint=alert', 'maint=off', 'mnow=']) assert.ok(js.includes(q), q);
  assert.ok(js.includes('role", \'alert\'') || js.includes("setAttribute('role', 'alert')"));
  assert.ok(css.includes('html.mt-on') && css.includes('.mt-screen') && css.includes('.mt-bar') && css.includes('.mt-art'));
  assert.ok(js.includes('MT_ART') && js.includes('class="mt-art"') && js.includes('alt=""'), '점검 화면에 마스코트(꾸밈 그림이라 alt 비움)');
  assert.ok(!/https?:\/\//.test(js + css), '바깥 주소 없음');
});

// ---- 관리자(나만): 미리보기·점검 화면 끄기·시각 바꿔 보기는 관리자만. 다른 방문자는 실제 점검 시간에만 점검 화면·알림 ----
// 관리자 표식은 열쇠에서만 나오는 값(adminTok 으로 확인)이라 공개된 해시로는 흉내 낼 수 없어요
function loadAdm({ search = '', store = {}, session = {}, claude, key } = {}) {
  const win = {}, ls = { ...store }, ss = { ...session };
  const mk = o => ({ getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; } });
  if (claude) win.claude = claude;
  const ctx = { window: win, location: { search }, localStorage: mk(ls), sessionStorage: mk(ss), Date, Math, String, Array, RegExp, isNaN, decodeURIComponent, esc };
  vm.createContext(ctx);
  vm.runInContext(rd('content/maintenance/schedule.js'), ctx);
  if (key !== undefined) { const k = key ? keyLines(key) : { adminHash: '', adminTok: '' }; win.NTE_MAINT.adminHash = k.adminHash; win.NTE_MAINT.adminTok = k.adminTok; }
  vm.runInContext(rd('apps/web/src/features/maintenance/maint.js'), ctx);
  return { win, T: win.MT_TEST, API: win.NTE_MAINT_API, ls, ss };
}
const hashOf = k => createHash('sha256').update(k).digest('hex');
const tokFor = k => keyLines(k).tok;
const tick = () => new Promise(r => setTimeout(r, 0));
const REAL = w(2027, 1, 10, 4, 30), NOWK = () => Date.now() + 9 * 3600000;

test('열쇠 확인용 SHA-256 은 node crypto 와 같은 값을 내요(빈 글자·한글·블록 경계 길이)', () => {
  const { T } = load();
  for (const t of ['', 'abc', 'nte-mt:ABCD', '관리자 열쇠', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(63), 'a'.repeat(64), 'a'.repeat(65), 'x'.repeat(300), '가'.repeat(40)])
    assert.equal(T.sha256(t), hashOf(t), JSON.stringify(t).slice(0, 30));
});

test('열쇠: 설정엔 해시 두 개뿐이고, 하이픈·공백·소문자는 무시하며, 틀리거나 비면 안 열려요', () => {
  const C = load().C;
  assert.match(C.adminHash, /^[0-9a-f]{64}$/); assert.match(C.adminTok, /^[0-9a-f]{64}$/); assert.notEqual(C.adminHash, C.adminTok);
  const { T } = loadAdm({ key: 'ABCD-EFGH-JKMN-PQRS' });
  for (const ok of ['ABCD-EFGH-JKMN-PQRS', 'abcd efgh jkmn pqrs', ' abcdefghjkmnpqrs ']) assert.equal(T.keyOk(ok), true, ok);
  for (const bad of ['', '   ', 'ABCD-EFGH-JKMN-PQRT', 'ABCD-EFGH-JKMN', null, undefined, 'nte-mt:ABCDEFGHJKMNPQRS']) assert.equal(T.keyOk(bad), false, String(bad));
  assert.equal(loadAdm({ key: '' }).T.keyOk('ABCD-EFGH-JKMN-PQRS'), false, '해시가 없으면 열쇠로는 못 열어요');
});

test('방문자(관리자 아님): 주소에 ?maint= · ?mnow= 를 붙여도 소용없고 실제 시계를 써요', () => {
  const { T, API } = loadAdm({ search: '?maint=preview&mnow=2027-01-10T04:30' });
  assert.equal(API.admin(), false); assert.equal(T.opt('maint'), ''); assert.equal(T.opt('mnow'), '');
  assert.ok(Math.abs(API.clock() - NOWK()) < 5000, '가짜 시각이 먹히지 않아요');
  for (const q of ['?maint=off', '?maint=alert', '?mnow=2030-01-01']) assert.equal(loadAdm({ search: q }).T.opt(q.slice(1).split('=')[0]), '', q);
});

test('관리자 표식 위조: 공개된 해시·옛 표식·엉뚱한 값을 localStorage 에 넣어도 관리자가 되지 않아요', () => {
  const key = 'NTE-TEST', K = keyLines(key), C = { adminHash: K.adminHash, adminTok: K.adminTok };
  const forged = ['1', 'true', K.adminHash, K.adminTok, K.adminHash.slice(0, 16), hashOf('nte-mt-tok:NTETEST').slice(0, 63), hashOf('nte-mt-tok:WRONG'), hashOf('nte-mt:NTETEST'), hashOf('nte-mt-chk:' + K.adminTok), '', 'x'.repeat(64)];
  for (const f of forged) { const a = loadAdm({ key, search: '?maint=preview', store: { 'nte-mt-adm': f } }); assert.equal(a.API.admin(), false, f.slice(0, 20)); assert.equal(a.T.opt('maint'), '', f.slice(0, 20)); }
  assert.equal(loadAdm({ key, store: { 'nte-mt-adm': K.tok } }).API.admin(), true, '열쇠에서 나온 진짜 표식만 통해요');
  assert.equal(loadAdm({ key: '', store: { 'nte-mt-adm': K.tok } }).API.admin(), false, '설정(adminTok)이 없으면 표식이 있어도 안 열려요'); assert.ok(C.adminHash);
});

test('관리자(열쇠로 연 브라우저): 주소의 ?maint= · ?mnow= 가 먹히고, 패널에서 고른 값이 주소보다 앞서고, 해제하면 바로 잠겨요', () => {
  const key = 'NTE-TEST', { T, API, ls } = loadAdm({ search: '?maint=preview&mnow=2027-01-10T04:30', key, store: { 'nte-mt-adm': tokFor(key) } });
  assert.equal(API.admin(), true); assert.equal(T.opt('maint'), 'preview'); assert.equal(API.clock(), REAL);
  T.setO('maint', 'none'); T.setO('mnow', 'none');
  assert.equal(T.opt('maint'), 'none', '패널의 「실제 시간대로」가 주소보다 앞서요'); assert.ok(Math.abs(API.clock() - NOWK()) < 5000);
  T.setO('mnow', '2027-02-14T03:30'); assert.equal(API.clock(), w(2027, 2, 14, 3, 30)); T.setO('mnow', '2027-02-14'); assert.equal(API.clock(), w(2027, 2, 14));
  const re = loadAdm({ search: '?maint=preview', key, store: { 'nte-mt-adm': tokFor(key) }, session: { 'nte-mt-adm-maint': 'off', 'nte-mt-adm-mnow': '2027-02-14T03:30' } });
  assert.equal(re.T.opt('maint'), 'preview', '주소로 새로 준 값이 이 탭에서 전에 고른 값보다 앞서요'); assert.equal(re.T.opt('mnow'), '2027-02-14T03:30', '주소에 없으면 전에 고른 값(새로고침해도 유지)');
  re.T.setO('maint', 'alert'); assert.equal(re.T.opt('maint'), 'alert', '패널에서 방금 고른 값이 주소보다 앞서요'); assert.equal(re.ss['nte-mt-adm-maint'], 'alert');
  T.lock(); assert.equal(API.admin(), false); assert.equal(ls['nte-mt-adm'], undefined); assert.equal(T.opt('maint'), ''); assert.ok(Math.abs(API.clock() - NOWK()) < 5000);
});

test('열쇠를 넣어 열기(unlockWith): 틀린 열쇠는 아무것도 안 바꾸고, 맞으면 표식이 남아요. 열쇠를 바꾸면 예전에 열어 둔 브라우저도 잠겨요. 콘솔 지름길(unlock)은 없어요', () => {
  const key = 'NTE-TEST', a = loadAdm({ search: '?maint=preview', key });
  assert.equal(a.T.unlock, undefined, '열쇠 없이 관리자로 만드는 함수는 밖에 없어요'); assert.equal(a.API.admin(), false);
  assert.equal(a.T.unlockWith('WRONG'), false); assert.equal(a.T.unlockWith(''), false); assert.equal(a.API.admin(), false); assert.equal(a.ls['nte-mt-adm'], undefined);
  assert.equal(a.T.unlockWith('nte test'), true); assert.equal(a.API.admin(), true); assert.equal(a.ls['nte-mt-adm'], tokFor(key)); assert.ok(!Object.values(a.ls).some(v => /NTE.?TEST/i.test(v)), '열쇠 글자는 저장하지 않아요'); assert.equal(a.T.opt('maint'), 'preview');
  assert.equal(loadAdm({ search: '?maint=alert', key, store: a.ls }).API.admin(), true, '같은 열쇠면 다음에 와도 열려 있어요');
  assert.equal(loadAdm({ search: '?maint=alert', key: 'NTE-NEW', store: a.ls }).API.admin(), false, '열쇠를 바꾸면 예전에 열어 둔 브라우저도 잠겨요');
  // 저장소가 막힌 브라우저: getItem/setItem/removeItem 이 던져도 이 페이지 동안은 열려 있어요
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const ctx = vm.createContext({ window: {}, location: { search: '?maint=alert' }, localStorage: blocked, sessionStorage: blocked, Date, Math, String, Array, RegExp, isNaN, decodeURIComponent });
  vm.runInContext(rd('content/maintenance/schedule.js'), ctx); const K = keyLines(key); ctx.window.NTE_MAINT.adminHash = K.adminHash; ctx.window.NTE_MAINT.adminTok = K.adminTok;
  vm.runInContext(rd('apps/web/src/features/maintenance/maint.js'), ctx);
  const T = ctx.window.MT_TEST; assert.equal(T.isAdmin(), false); assert.equal(T.opt('maint'), '');
  assert.equal(T.unlockWith(key), true); assert.equal(T.isAdmin(), true); assert.equal(T.opt('maint'), 'alert'); T.setO('maint', 'off'); assert.equal(T.opt('maint'), 'off', '세션 저장소가 막혀도 메모리에 담겨요');
  T.lock(); assert.equal(T.isAdmin(), false);
});

test('열쇠 도구(tools/deploy/maint_key.mjs): 열쇠를 입력으로 받아 설정에 넣을 두 줄만 찍고(열쇠·표식은 안 찍어요), 그 값으로 maint.js 가 열쇠를 알아봐요', () => {
  const key = 'abcd-1234 efgh', out = execFileSync(process.execPath, [new URL('../../tools/deploy/maint_key.mjs', import.meta.url).pathname], { input: key + '\n(둘째 줄은 무시)\n', encoding: 'utf8' });
  const K = keyLines(key), lines = out.trim().split('\n');
  assert.equal(lines.length, 2); assert.equal(lines[0].trim(), `adminHash: '${K.adminHash}',`); assert.equal(lines[1].trim(), `adminTok: '${K.adminTok}',`);
  assert.ok(!out.includes(K.tok) && !/abcd/i.test(out), '열쇠와 브라우저 표식은 출력에 없어요');
  const a = loadAdm({ key });   // 같은 값을 설정에 넣으면 maint.js 가 그 열쇠로 열려요
  assert.equal(a.T.keyOk(key), true); assert.equal(a.T.tokOk(K.tok), true); assert.equal(a.T.tokOk(K.adminTok), false);
  assert.equal(a.T.tokOf(key), K.tok, '도구와 화면이 같은 규칙으로 표식을 만들어요');
  assert.throws(() => keyLines('  - '), /비었/);
  assert.throws(() => execFileSync(process.execPath, [new URL('../../tools/deploy/maint_key.mjs', import.meta.url).pathname], { input: '\n', stdio: ['pipe', 'pipe', 'pipe'] }));
});

test('아티팩트 소유자는 관리자로 열리고, 소유자가 아니거나 확인이 안 되면 열리지 않아요(실패해도 조용히)', async () => {
  const claude = r => ({ use: name => name === 'user' ? (r instanceof Error ? Promise.reject(r) : Promise.resolve(r)) : Promise.resolve(null) });
  const own = loadAdm({ search: '?maint=preview', claude: claude({ isOwner: () => Promise.resolve(true) }) });
  assert.equal(own.API.admin(), false, '확인이 오기 전엔 방문자와 같아요'); await tick(); await tick();
  assert.equal(own.API.admin(), true); assert.equal(own.T.opt('maint'), 'preview');
  for (const r of [{ isOwner: () => Promise.resolve(false) }, { isOwner: () => Promise.resolve('true') }, {}, null, new Error('x'), { isOwner: () => Promise.reject(new Error('y')) }]) {
    const v = loadAdm({ search: '?maint=preview&mnow=2027-01-10T04:30', claude: claude(r) }); await tick(); await tick(); await tick();
    assert.equal(v.API.admin(), false, String(r)); assert.equal(v.T.opt('maint'), ''); assert.ok(Math.abs(v.API.clock() - NOWK()) < 5000);
  }
  const bare = loadAdm({ claude: { use: () => { throw new Error('sync'); } } }); assert.equal(bare.API.admin(), false);
});

test('실제 점검 시간엔 누구에게나 점검 화면이 떠요(관리자 값과 무관) · 주소 값은 opt() 로만 읽어요', () => {
  const { T } = loadAdm({ search: '?maint=off&mnow=2020-01-01T00:00' });
  assert.equal(T.state(REAL).k, 'on', '방문자가 ?maint=off 를 붙여도 점검 시간엔 점검 중');
  assert.equal(T.state(w(2027, 1, 10, 2, 30)).k, 'alert'); assert.equal(T.state(w(2027, 1, 10, 7, 30)).k, 'none');
  const js = rd('apps/web/src/features/maintenance/maint.js');
  assert.ok(!/qs\('(maint|mnow)'\)/.test(js), 'qs(maint)·qs(mnow) 를 바로 읽으면 방문자에게도 먹혀요');
  assert.ok(js.includes("opt('maint')") && js.includes("opt('mnow')"));
  assert.ok(js.includes('isOwner') && js.includes('adminHash') && js.includes('adminTok') && js.includes("'nte-mt-adm'"));
  assert.ok(js.includes('MutationObserver') && js.includes('guardWatch') && js.includes('NOW()'), '점검 화면을 지우거나 숨기면 되돌리는 장치 · 불러올 때의 시계 함수를 써요');
  assert.ok(!/[0-9a-f]{64}/.test(js + rd('apps/web/src/features/maintenance/maint.css')), '해시는 설정 파일에만');
});

test('관리자 표식(adminToken): 열쇠로 연 브라우저만 내보내고, 방문자·위조값·열쇠를 바꾼 뒤엔 빈 값이에요(소유자는 표식 없이 아티팩트 경로로 처리)', () => {
  const key = 'NTE-TEST', a = loadAdm({ key }), K = keyLines(key);
  assert.equal(a.API.adminToken(), '', '방문자는 표식이 없어요'); assert.equal(a.T.adminToken(), '');
  a.T.unlockWith(key); assert.equal(a.API.adminToken(), K.tok); assert.equal(a.API.adminToken(), a.ls['nte-mt-adm']);
  assert.equal(hashOf('nte-adm-srv:' + a.API.adminToken()), K.workerHash, '서버(Worker)가 확인하는 값과 같은 규칙이에요');
  assert.equal(loadAdm({ key, store: a.ls }).API.adminToken(), K.tok, '다음에 와도 유지');
  assert.equal(loadAdm({ key: 'NTE-NEW', store: a.ls }).API.adminToken(), '', '열쇠를 바꾸면 예전 표식은 내보내지 않아요');
  for (const bad of ['x'.repeat(64), K.adminTok, K.adminHash, 'a', '']) assert.equal(loadAdm({ key, store: { 'nte-mt-adm': bad } }).API.adminToken(), '', '위조값 ' + bad.slice(0, 8));
  a.T.lock(); assert.equal(a.API.adminToken(), '');
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const ctx = vm.createContext({ window: {}, location: { search: '' }, localStorage: blocked, sessionStorage: blocked, Date, Math, String, Array, RegExp, isNaN, decodeURIComponent });
  vm.runInContext(rd('content/maintenance/schedule.js'), ctx); ctx.window.NTE_MAINT.adminHash = K.adminHash; ctx.window.NTE_MAINT.adminTok = K.adminTok;
  vm.runInContext(rd('apps/web/src/features/maintenance/maint.js'), ctx);
  assert.equal(ctx.window.NTE_MAINT_API.adminToken(), ''); ctx.window.MT_TEST.unlockWith(key); assert.equal(ctx.window.NTE_MAINT_API.adminToken(), K.tok, '저장소가 막혀도 이 페이지 동안은 메모리에 있어요');
});

test('열쇠 도구 --worker: Cloudflare 의 ADMIN_HASH 값 한 줄만 찍고, 화면의 표식과 같은 규칙이며 열쇠·표식은 찍지 않아요', () => {
  const key = 'abcd-1234 efgh', K = keyLines(key);
  const r = spawnSync(process.execPath, [new URL('../../tools/deploy/maint_key.mjs', import.meta.url).pathname, '--worker'], { input: key + '\n', encoding: 'utf8' });
  assert.equal(r.status, 0); assert.equal(r.stdout.trim(), K.workerHash); assert.match(r.stdout.trim(), /^[0-9a-f]{64}$/);
  assert.ok(!r.stdout.includes(K.tok) && !/abcd/i.test(r.stdout + r.stderr)); assert.match(r.stderr, /ADMIN_HASH/);
  assert.notEqual(K.workerHash, K.adminHash); assert.notEqual(K.workerHash, K.adminTok);
});
