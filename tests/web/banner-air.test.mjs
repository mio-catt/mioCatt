// 방송(공방) 배너 상태 판정(calendar/banner-air.js) 시험 — DOM 없이 (항목, 지금 시각) → 상태만 확인해요.
// 당일 강조(today) → 방송 중 On Air(live) → 종료 후 다시보기(ended) 로 시간에 따라 바뀌어야 해요.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/features/calendar/banner-air.js', import.meta.url), 'utf8');
const c = {}; vm.runInNewContext(src + '\nthis.api={bnAir,bnCount,bnAirNext}', c);
const { bnAir, bnCount, bnAirNext } = c.api;
// 한국 시간 → 밀리초 (KST = UTC+9)
const kst = (s) => Date.parse(s.replace(' ', 'T') + ':00+09:00');
const B = { at: '12/09', time: '20:30', dur: 60 };
const ph = (s, b = B) => bnAir(b, kst(s)).ph;

test('파일은 DOM·화면 상태를 쓰지 않는다', () => {
  assert.ok(!/\b(document|window|localStorage|fetch|\$|esc)\b/.test(src.replace(/\/\/.*$/gm, '')));
});

test('방송 전날은 pre, 방송 당일은 시작 전까지 today (하루의 시작은 한국 05:00)', () => {
  assert.equal(ph('2026-12-08 12:00'), 'pre');
  assert.equal(ph('2026-12-09 04:59'), 'pre');       // 아직 전날(05:00 전)
  assert.equal(ph('2026-12-09 05:00'), 'today');
  assert.equal(ph('2026-12-09 20:29'), 'today');
});

test('시작 시각부터 live(On Air), 시작 + dur 분 뒤부터 ended(다시보기)', () => {
  assert.equal(ph('2026-12-09 20:30'), 'live');
  assert.equal(ph('2026-12-09 21:29'), 'live');
  assert.equal(ph('2026-12-09 21:30'), 'ended');
  assert.equal(ph('2026-12-10 12:00'), 'ended');
  assert.equal(ph('2026-12-16 12:00'), 'ended');
});

test('dur 가 없거나 이상하면 60분, 길면 그만큼 방송 중', () => {
  assert.equal(ph('2026-12-09 21:29', { at: '12/09', time: '20:30' }), 'live');
  assert.equal(ph('2026-12-09 21:30', { at: '12/09', time: '20:30', dur: -5 }), 'ended');
  assert.equal(ph('2026-12-09 21:59', { at: '12/09', time: '20:30', dur: 90 }), 'live');
  assert.equal(ph('2026-12-09 22:00', { at: '12/09', time: '20:30', dur: 90 }), 'ended');
});

test('시각 정보가 없거나 틀린 항목은 항상 pre (기존 D-n 표시 그대로)', () => {
  for (const b of [null, {}, { at: '12/09' }, { at: '12/09', time: '25:00' }, { at: '12/09', time: '20:60' }, { at: '12/09', time: '8pm' }, { at: 'x', time: '20:30' }]) {
    assert.deepEqual(JSON.parse(JSON.stringify(bnAir(b, kst('2026-12-09 21:00')))), { ph: 'pre', st: 0, en: 0 });   // vm 안에서 만든 객체라 JSON 으로 옮겨 비교
  }
});

test('새벽 방송(12/10 01:00): 전날 밤은 pre(방송 날짜가 달력 기준), 시작하면 live, 끝나면 ended', () => {
  const b = { at: '12/10', time: '01:00', dur: 60 };
  assert.equal(ph('2026-12-09 23:00', b), 'pre');
  assert.equal(ph('2026-12-10 01:30', b), 'live');
  assert.equal(ph('2026-12-10 05:00', b), 'ended');
});

test('st·en 은 한국 시간 20:30 / 21:30 의 UTC 밀리초', () => {
  const a = bnAir(B, kst('2026-12-09 10:00'));
  assert.equal(new Date(a.st).toISOString(), '2026-12-09T11:30:00.000Z');
  assert.equal(new Date(a.en).toISOString(), '2026-12-09T12:30:00.000Z');
});

test('bnCount: 분 단위로 올려서 시간·분 글자로', () => {
  assert.equal(bnCount(4 * 3600000 + 12 * 60000), '방송까지 4시간 12분');
  assert.equal(bnCount(4 * 3600000 + 12 * 60000 - 1), '방송까지 4시간 12분');   // 4시간 11분 59.999초 → 12분으로 올림
  assert.equal(bnCount(3600000), '방송까지 1시간');
  assert.equal(bnCount(45 * 60000), '방송까지 45분');
  assert.equal(bnCount(1), '방송까지 1분');
  assert.equal(bnCount(0), '곧 시작'); assert.equal(bnCount(-5000), '곧 시작'); assert.equal(bnCount(NaN), '곧 시작');
});

test('bnAirNext: 다음에 상태가 바뀌는 시각 (시작 전 → 시작, 방송 중 → 종료, 종료 후 → 없음)', () => {
  const a = bnAir(B, kst('2026-12-09 10:00'));
  assert.equal(bnAirNext(B, kst('2026-12-08 10:00')), a.st);
  assert.equal(bnAirNext(B, kst('2026-12-09 10:00')), a.st);
  assert.equal(bnAirNext(B, kst('2026-12-09 20:45')), a.en);
  assert.equal(bnAirNext(B, kst('2026-12-09 21:45')), 0);
  assert.equal(bnAirNext({}, kst('2026-12-09 10:00')), 0);
});

test('기본 방송 배너(content/events/banners.js): 시각·길이가 있고 다시보기 기간이 방송일 뒤까지 이어져요', () => {
  const data = readFileSync(new URL('../../content/events/banners.js', import.meta.url), 'utf8');
  const w = { Array }; vm.runInNewContext(data, { window: w, Array, BN_HERO16: 'https://x/y.webp' });
  const h = w.NTE_BANNERS.filter((x) => x.hero)[0];
  assert.ok(h, '방송 배너가 있어요');
  assert.match(h.time, /^\d{1,2}:\d{2}$/); assert.ok(h.dur > 0);
  const md = (s) => { const a = s.split('/'); return +a[0] * 100 + +a[1]; };
  assert.ok(md(h.end) > md(h.at), '종료 후 다시보기로 보여줄 기간(end)이 방송일보다 뒤');
  assert.equal(bnAir(h, kst('2026-12-09 20:30')).ph, 'live');
  assert.equal(bnAir(h, kst('2026-12-09 22:00')).ph, 'ended');
});
