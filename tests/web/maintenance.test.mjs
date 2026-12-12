// 정기 점검: 매월 2번째 일요일 계산 · 점검 시간대 상태(알림 2시간 전 → 점검 중 → 끝) · 공지 자동 게시(4일 전 예고, 끝난 뒤 완료) · 점검 공지 형식 · 배선.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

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
  assert.equal(m.rows[0].t, '1월 10일(일) 오전 4시 ~ 오전 7시 이내(약 2~3시간)'); assert.deepEqual(Array.from(m.rows[0].d), ['홈페이지 이용이 원활하지 않습니다.', '점검 항목: 기능·콘텐츠 · 속도·성능 · 모바일·검색 · 보안·개인정보']);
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
