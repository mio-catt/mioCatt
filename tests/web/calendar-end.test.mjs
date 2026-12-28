// 일정 종료 시각(content/events/calendar-events.js 의 CALEND·CALEND_SV) 시험 — 시계를 바꿔 가며 언제 '종료'가 되는지 확인해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b));
const kst = s => Date.parse(s.replace(' ', 'T') + ':00+09:00');
const cal = read('apps/web/src/features/calendar/calendar.js'), list = read('apps/web/src/features/characters/list.js');
const src = read('content/events/calendar-events.js') + cut(cal, 'function cY(', 'var CALVL') +
  read('apps/web/src/features/calendar/banner-today.js') + cut(read('apps/web/src/features/calendar/pickup-panel.js'), 'function pickupItems(', 'function pickupRow(') +
  cut(list, 'function curVer(', 'function cardHtml(') +
  'var store=[],BN_EVT={},BN_BG={},bnFind=()=>null,rtHash=x=>"#"+x,bnImg=x=>x||"";' + cut(read('apps/web/src/features/calendar/banner-render.js'), 'function bnItems(', 'function bnW(');
function at(time) {
  const c = vm.createContext({ window: {}, Date: class extends Date { static now() { return kst(time); } } });
  vm.runInContext(src, c); return c;
}
const pickups = t => Array.from(at(t).pickupItems(9), x => x.name.trim());

test('버전 이벤트와 픽업은 종료일 오전 6시 59분까지 진행 중', () => {
  for (const [t, n] of [['c', '다양체 이론 (니샤)'], ['e', '다음을 기약하며'], ['e', '과거의 잔상']]) {
    assert.equal(at('2027-01-13 05:00').calEnded('2027-01-13', t, n), false);
    assert.equal(at('2027-01-13 06:59').calEnded('2027-01-13', t, n), false);
    assert.equal(at('2027-01-13 07:00').calEnded('2027-01-13', t, n), true);
  }
});

test('주간 이벤트와 궤도 너머는 서버 시간 04:59 = 한국 시간 오전 5시 59분까지', () => {
  for (const [t, n] of [['e', '활력제 충전'], ['e', '픽셀 대방출'], ['p', '침묵의 고리']]) {
    assert.equal(at('2027-01-11 05:59').calEnded('2027-01-11', t, n), false);
    assert.equal(at('2027-01-11 06:00').calEnded('2027-01-11', t, n), true);
  }
});

test('마지막 날 픽업 패널은 끝나는 시각까지 남고 「오늘 종료」로 보인다', () => {
  assert.ok(pickups('2027-01-13 06:59').includes('니샤'));
  assert.match(Array.from(at('2027-01-13 06:00').pickupItems(9)).find(x => x.name === '니샤').when, /오늘 종료/);
  assert.deepEqual(pickups('2027-01-13 07:00'), ['앨리', '잔홍']);
});

test('New!·Comeback! 표시는 앞 픽업이 끝나는 시각에 후반으로 넘어간다', () => {
  const nisha = { name: '니샤', version: '1.6' }, ally = { name: '앨리', version: '1.6' };
  let c = at('2027-01-13 06:59'); assert.equal(c.isNewChar(nisha), true); assert.equal(c.isNewChar(ally), false);
  c = at('2027-01-13 07:00'); assert.equal(c.isNewChar(nisha), false); assert.equal(c.isNewChar(ally), true);
  assert.equal(at('2026-12-23 07:00').isNewChar(nisha), true);
});

test('궤도 너머 배너는 고리가 바뀌는 시각에 다음 고리로 이어지고, 두 개가 겹치거나 비지 않는다', () => {
  const rails = t => Array.from(at(t).bnItems()).filter(x => x.evKey === '궤도 너머').map(x => x.title);
  for (const [t, name] of [
    ['2026-12-29 01:20', '마음의 고리'], ['2026-12-31 05:30', '마음의 고리'], ['2026-12-31 05:59', '마음의 고리'],
    ['2026-12-31 06:00', '침묵의 고리'], ['2027-01-14 05:59', '침묵의 고리'], ['2027-01-14 06:00', '봄의 고리'], ['2027-01-28 06:00', '임계의 고리'],
  ]) assert.deepEqual(rails(t), ['궤도 너머 - ' + name], t);
});

test('진행 중인 이벤트는 많아도 배너에서 빠지지 않는다', () => {
  for (const day of ['2026-12-29', '2027-01-02', '2027-01-08', '2027-01-15', '2027-01-26']) {
    const c = at(day + ' 12:00'), t = c.bnToday(), titles = new Set(Array.from(c.bnItems()).map(x => x.title));
    for (const v of Object.keys(c.CALD)) for (const [kind, name, st, en] of c.CALD[v].ev) {
      if (kind !== 'e' || c.bnD(st) > t || c.calEnded(en, kind, name)) continue;
      assert.ok(titles.has(name), day + ': ' + name);
    }
  }
});
