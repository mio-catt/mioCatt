// 홈 배경 영상(app/home-video.js) 시험 — 화면 없이 가짜 문서·타이머로 코드만 실행해요.
// 사용자 요청: 메인 화면에서 유튜브 영상이 배경으로 재생되게(소리 없이). 지켜야 할 것: 소리를 켜는 명령을 절대 보내지 않음 ·
// 재생이 확인되기 전에는 보이지 않음 · 막히거나 오류면 기존 배경 유지 · 동작 줄이기/데이터 절약에서는 불러오지 않음 · 홈을 떠나면 치움.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SRC = readFileSync(new URL('../../apps/web/src/app/home-video.js', import.meta.url), 'utf8');
const ORIGIN = 'https://www.youtube-nocookie.com';

function cls() { const s = new Set(); return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c), s }; }
function setup({ protocol = 'https:', reduced = false, conn = null, hidden = false } = {}) {
  const timers = [], intervals = [], posts = [], listeners = {};
  const bg = { classList: cls(), kids: [], appendChild(f) { bg.kids.push(f); f.parent = bg; } };
  const hv = { hidden, classList: cls(), querySelector: q => (q === '.home-bg' ? bg : null) };
  const frames = [];
  const win = {
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
    removeEventListener: (t, f) => { listeners[t] = (listeners[t] || []).filter(x => x !== f); },
    matchMedia: () => ({ matches: reduced }),
    MutationObserver: class { constructor(cb) { win.mo = cb; } observe() {} },
  };
  const ctx = {
    window: win, MutationObserver: win.MutationObserver, JSON, Object, Math, encodeURIComponent, console,
    location: { protocol, origin: protocol + '//example.test' }, matchMedia: win.matchMedia, navigator: { connection: conn },
    document: {
      readyState: 'loading', getElementById: id => (id === 'home-view' ? hv : null),
      createElement: tag => { const f = { tag, attrs: {}, setAttribute(k, v) { f.attrs[k] = v; }, addEventListener(t, fn) { f.on = f.on || {}; f.on[t] = fn; }, remove() { f.removed = true; if (f.parent) f.parent.kids = f.parent.kids.filter(x => x !== f); },
        contentWindow: { postMessage: (m, o) => posts.push([JSON.parse(m), o]) } }; frames.push(f); return f; },
    },
    setTimeout: (fn, ms) => { timers.push({ fn, ms, on: true }); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].on = false; },
    setInterval: (fn, ms) => { intervals.push({ fn, ms, on: true }); return intervals.length; }, clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].on = false; },
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const msg = (data, over = {}) => (listeners.message || []).forEach(f => f({ origin: ORIGIN, source: frames[0] && frames[0].contentWindow, data: typeof data === 'string' ? data : JSON.stringify(data), ...over }));
  return { ctx, hv, bg, frames, posts, timers, intervals, listeners, win, msg };
}

test('홈 배경 영상: 사용 조건 — http(s)·동작 줄이기·데이터 절약·2g', () => {
  assert.equal(setup().ctx.hvAllowed(), true);
  assert.equal(setup({ protocol: 'file:' }).ctx.hvAllowed(), false, 'file:// 에서는 유튜브가 막혀요');
  assert.equal(setup({ reduced: true }).ctx.hvAllowed(), false, '동작 줄이기');
  assert.equal(setup({ conn: { saveData: true } }).ctx.hvAllowed(), false, '데이터 절약');
  assert.equal(setup({ conn: { effectiveType: '2g' } }).ctx.hvAllowed(), false); assert.equal(setup({ conn: { effectiveType: 'slow-2g' } }).ctx.hvAllowed(), false);
  assert.equal(setup({ conn: { effectiveType: '4g' } }).ctx.hvAllowed(), true);
});

test('홈 배경 영상: 소리 끄고 반복 재생하는 주소로 삽입하고, 사용 불가 환경이면 아무것도 만들지 않는다', () => {
  const t = setup(); t.ctx.hvStart();
  assert.equal(t.frames.length, 1); const f = t.frames[0], u = new URL(f.src);
  assert.equal(u.origin, ORIGIN); assert.equal(u.pathname, '/embed/AVC0Xtpglh4'); const q = u.searchParams;
  assert.equal(q.get('mute'), '1'); assert.equal(q.get('autoplay'), '1'); assert.equal(q.get('controls'), '0'); assert.equal(q.get('loop'), '1'); assert.equal(q.get('playlist'), 'AVC0Xtpglh4'); assert.equal(q.get('enablejsapi'), '1');
  assert.match(f.attrs.allow, /autoplay/); assert.equal(f.attrs['aria-hidden'], 'true'); assert.equal(f.tabIndex, -1); assert.equal(String(f.title).includes('소리 없음'), true);
  assert.equal(t.bg.classList.contains('on'), false, '재생이 확인되기 전에는 보이지 않음');
  for (const o of [{ reduced: true }, { protocol: 'file:' }, { conn: { saveData: true } }, { hidden: true }]) { const x = setup(o); x.ctx.hvStart(); assert.equal(x.frames.length, 0, JSON.stringify(o)); }
  t.ctx.hvStart(); assert.equal(t.frames.length, 1, '이미 있으면 또 만들지 않음');
});

test('홈 배경 영상: 플레이어가 재생 중이라고 답해야 보이고, 이때 보내는 명령에는 소리 켜기가 없다', () => {
  const t = setup(); t.ctx.hvStart(); const f = t.frames[0];
  f.on.load(); assert.equal(t.posts.at(-1)[0].event, 'listening'); assert.equal(t.posts.at(-1)[1], ORIGIN, '대상 주소를 지정해서만 보냄');
  t.msg({ event: 'onReady' }); const cmds = t.posts.map(p => p[0].func).filter(Boolean); assert.deepEqual(cmds, ['mute', 'unloadModule', 'unloadModule', 'playVideo']); assert.deepEqual(t.posts.filter(p => p[0].func === 'unloadModule').map(p => p[0].args[0]), ['captions', 'cc'], '유튜브 자막 끄기'); assert.equal(t.bg.classList.contains('on'), false, 'ready 만으로는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 3 }); assert.equal(t.bg.classList.contains('on'), false, '버퍼링 중에는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 1 }); assert.equal(t.bg.classList.contains('on'), true); assert.equal(t.hv.classList.contains('vid'), true); assert.ok(t.posts.filter(p => p[0].func === 'unloadModule').length >= 4, '재생이 시작될 때도 자막을 다시 끔');
  assert.ok(t.posts.every(p => !/unmute/i.test(JSON.stringify(p[0]))), '소리를 켜는 명령은 한 번도 보내지 않음');
  assert.equal(t.timers.filter(x => x.ms === 15000).every(x => !x.on), true, '재생 확인되면 15초 대기 취소');
  // infoDelivery(상태 보고)로도 확인
  const u = setup(); u.ctx.hvStart(); u.msg({ event: 'infoDelivery', info: { playerState: 1 } }); assert.equal(u.bg.classList.contains('on'), true);
  const w = setup(); w.ctx.hvStart(); w.msg({ event: 'infoDelivery', info: { playerState: 2 } }); assert.equal(w.bg.classList.contains('on'), false);
});

test('홈 배경 영상: 다른 출처·다른 창·깨진 메시지는 무시한다', () => {
  const t = setup(); t.ctx.hvStart();
  t.msg({ event: 'onStateChange', info: 1 }, { origin: 'https://evil.example' }); t.msg({ event: 'onStateChange', info: 1 }, { source: {} }); t.msg('not json'); t.msg('null'); t.msg('42'); t.msg({ event: 'onError' }, { origin: 'https://evil.example' });
  assert.equal(t.bg.classList.contains('on'), false); assert.equal(t.frames[0].removed, undefined, '남의 메시지로 지워지지도 않음');
});

test('홈 배경 영상: 삽입 불가(onError)·15초 무응답이면 영상을 치우고 기존 배경을 그대로 둔다', () => {
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onError', info: 101 });
  assert.equal(t.frames[0].removed, true); assert.equal(t.bg.classList.contains('on'), false); assert.equal((t.listeners.message || []).length, 0, '메시지 구독도 해제');
  const u = setup(); u.ctx.hvStart(); const tm = u.timers.find(x => x.ms === 15000 && x.on); assert.ok(tm, '15초 대기가 걸려 있음'); tm.fn();
  assert.equal(u.frames[0].removed, true); assert.equal(u.bg.classList.contains('on'), false);
  // 치운 뒤에는 홈이 다시 보일 때 새로 시도할 수 있음
  u.ctx.hvStart(); assert.equal(u.frames.length, 2);
});

test('홈 배경 영상: 홈을 떠나면 치우고 되돌아오면 다시 불러온다(hidden 감시)', () => {
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onStateChange', info: 1 }); assert.equal(t.bg.classList.contains('on'), true);
  t.hv.hidden = true; t.win.mo(); assert.equal(t.frames[0].removed, true); assert.equal(t.bg.classList.contains('on'), false); assert.equal(t.hv.classList.contains('vid'), false);
  t.hv.hidden = false; t.win.mo(); const w = t.timers.filter(x => x.ms === 600 && x.on); assert.equal(w.length, 1, '돌아오면 0.6초 뒤 시도'); w[0].fn(); assert.equal(t.frames.length, 2);
});
