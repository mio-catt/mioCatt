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
    setTimeout: (fn, ms) => { const r = { ms, on: true }; r.fn = () => { r.on = false; fn(); }; timers.push(r); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].on = false; },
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
  assert.equal(q.get('mute'), '1'); assert.equal(q.get('autoplay'), '1'); assert.equal(q.get('controls'), '0'); assert.equal(q.get('loop'), null, 'loop·playlist 를 쓰면 플레이어에 이전/다음 버튼이 떠서 직접 반복해요'); assert.equal(q.get('playlist'), null); assert.equal(q.get('enablejsapi'), '1');
  assert.match(f.attrs.allow, /autoplay/); assert.equal(f.attrs.inert, '', '포커스·조작을 받지 않음'); assert.equal(f.attrs['aria-hidden'], 'true'); assert.equal(f.tabIndex, -1); assert.equal(String(f.title).includes('소리 없음'), true);
  assert.equal(t.bg.classList.contains('on'), false, '재생이 확인되기 전에는 보이지 않음');
  for (const o of [{ reduced: true }, { protocol: 'file:' }, { conn: { saveData: true } }, { hidden: true }]) { const x = setup(o); x.ctx.hvStart(); assert.equal(x.frames.length, 0, JSON.stringify(o)); }
  t.ctx.hvStart(); assert.equal(t.frames.length, 1, '이미 있으면 또 만들지 않음');
});

test('홈 배경 영상: 플레이어가 재생 중이라고 답해야 보이고, 이때 보내는 명령에는 소리 켜기가 없다', () => {
  const t = setup(); t.ctx.hvStart(); const f = t.frames[0];
  f.on.load(); assert.equal(t.posts.at(-1)[0].event, 'listening'); assert.equal(t.posts.at(-1)[1], ORIGIN, '대상 주소를 지정해서만 보냄');
  t.msg({ event: 'onReady' }); const cmds = t.posts.map(p => p[0].func).filter(Boolean); assert.deepEqual(cmds, ['mute', 'unloadModule', 'unloadModule', 'playVideo']); assert.deepEqual(t.posts.filter(p => p[0].func === 'unloadModule').map(p => p[0].args[0]), ['captions', 'cc'], '유튜브 자막 끄기'); assert.equal(t.bg.classList.contains('on'), false, 'ready 만으로는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 3 }); assert.equal(t.bg.classList.contains('on'), false, '버퍼링 중에는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 1 }); assert.equal(t.bg.classList.contains('on'), false, '재생이 시작돼도 바로 보이지 않음(시작 직후 플레이어 버튼 표시가 사라질 때까지)');
  const rv = t.timers.find(x => x.ms === 4500 && x.on); assert.ok(rv, '4.5초 뒤 보여 주는 타이머'); t.msg({ event: 'onStateChange', info: 1 }); assert.equal(t.timers.filter(x => x.ms === 4500).length, 1, '재생 알림이 또 와도 타이머를 새로 걸지 않음');
  rv.fn(); assert.equal(t.bg.classList.contains('on'), true); assert.equal(t.hv.classList.contains('vid'), true); assert.ok(t.posts.filter(p => p[0].func === 'unloadModule').length >= 4, '재생이 시작될 때도 자막을 다시 끔');
  assert.ok(t.posts.every(p => !/unmute/i.test(JSON.stringify(p[0]))), '소리를 켜는 명령은 한 번도 보내지 않음');
  assert.equal(t.timers.filter(x => x.ms === 15000).every(x => !x.on), true, '재생 확인되면 15초 대기 취소');
  // infoDelivery(상태 보고)로도 확인
  const u = setup(); u.ctx.hvStart(); u.msg({ event: 'infoDelivery', info: { playerState: 1 } }); u.timers.find(x => x.ms === 4500 && x.on).fn(); assert.equal(u.bg.classList.contains('on'), true);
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
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onStateChange', info: 1 }); t.timers.find(x => x.ms === 4500 && x.on).fn(); assert.equal(t.bg.classList.contains('on'), true);
  t.hv.hidden = true; t.win.mo(); assert.equal(t.frames[0].removed, true); assert.equal(t.bg.classList.contains('on'), false); assert.equal(t.hv.classList.contains('vid'), false);
  t.hv.hidden = false; t.win.mo(); const w = t.timers.filter(x => x.ms === 600 && x.on); assert.equal(w.length, 1, '돌아오면 0.6초 뒤 시도'); w[0].fn(); assert.equal(t.frames.length, 2);
});

test('홈 배경 영상: 2분 37초부터 끝(2분 45초)까지는 보여 주지 않고, 그 직전에 숨긴 뒤 처음부터 다시 재생한다', () => {
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onStateChange', info: 1 }); t.timers.find(x => x.ms === 4500 && x.on).fn(); assert.equal(t.bg.classList.contains('on'), true);
  const D = 165, info = (ct, extra = {}) => ({ event: 'infoDelivery', info: { currentTime: ct, duration: D, ...extra } });
  t.msg(info(50, { playerState: 1 })); assert.equal(t.bg.classList.contains('on'), true, '중간에는 계속 보임');
  t.msg(info(155.4)); assert.equal(t.bg.classList.contains('on'), true, '2분 35.5초 전까지는 보임');
  t.msg(info(155.6)); assert.equal(t.bg.classList.contains('on'), false, '2분 37초 1.5초 전부터 숨김(서서히 사라져 2분 37초에는 이미 안 보임)'); assert.equal(t.hv.classList.contains('vid'), false);
  const n = t.posts.length; t.msg(info(156.9)); assert.equal(t.posts.length, n, '아직 되감지 않음'); assert.equal(t.timers.filter(x => x.ms === 4500 && x.on).length, 0, '이 구간에서는 다시 보여 주려는 타이머를 걸지 않음');
  t.msg(info(157.0)); const added = t.posts.slice(n).map(p => [p[0].func, p[0].args]); assert.deepEqual(added, [['seekTo', [0, true]], ['playVideo', []]], '2분 37초에 도달하면 처음으로 되감아 재생');
  t.msg(info(157.3)); t.msg({ event: 'onStateChange', info: 0 }); assert.equal(t.posts.length, n + 2, '겹쳐 와도 한 번만 되감음');
  assert.equal(t.bg.classList.contains('on'), false);
  t.msg({ event: 'onStateChange', info: 1 }); assert.equal(t.bg.classList.contains('on'), false); t.timers.filter(x => x.ms === 4500 && x.on).at(-1).fn(); assert.equal(t.bg.classList.contains('on'), true, '다시 재생되면 처음 때처럼 4.5초 뒤 보여 줌');
  assert.ok(t.posts.every(p => !/unmute/i.test(JSON.stringify(p[0]))));
  t.hv.hidden = true; t.win.mo(); assert.equal(t.timers.filter(x => (x.ms === 4500 || x.ms > 100000) && x.on).length, 0, '홈을 떠나면 대기 중인 타이머도 취소');
});

test('홈 배경 영상: 상태 보고가 뜸해도 2분 37초에 되감는 안전장치가 있고, 멈춤·버퍼링 중에는 멈춘다', () => {
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onStateChange', info: 1 });
  t.msg({ event: 'infoDelivery', info: { currentTime: 100, duration: 165 } });
  const w = t.timers.find(x => x.on && Math.abs(x.ms - ((157 - 100) * 1000 + 250)) < 1); assert.ok(w, '남은 시간만큼 뒤에 되감는 타이머');
  t.msg({ event: 'infoDelivery', info: { currentTime: 101, duration: 165 } }); assert.equal(w.on, false, '새 보고가 오면 이전 타이머는 취소하고 다시 계산'); assert.equal(t.timers.filter(x => x.on && x.ms > 50000).length, 1);
  t.msg({ event: 'onStateChange', info: 3 }); assert.equal(t.timers.filter(x => x.on && x.ms > 50000).length, 0, '버퍼링 중에는 타이머 없음');
  t.msg({ event: 'infoDelivery', info: { currentTime: 150, duration: 165 } }); assert.equal(t.timers.filter(x => x.on && x.ms > 5000).length, 0, '재생 중이 아니면 걸지 않음');
  t.msg({ event: 'onStateChange', info: 1 }); t.msg({ event: 'infoDelivery', info: { currentTime: 150 } });
  const w2 = t.timers.filter(x => x.on && x.ms > 5000 && x.ms < 10000).at(-1); assert.ok(w2); const n = t.posts.length; w2.fn(); assert.deepEqual(t.posts.slice(n).map(p => p[0].func), ['seekTo', 'playVideo']);
  const u = setup(); u.ctx.hvStart(); u.msg({ event: 'onStateChange', info: 1 }); u.timers.find(x => x.ms === 4500 && x.on).fn();   // 짧은 영상이면 그 길이에 맞춰 끝나기 전에 처리
  u.msg({ event: 'infoDelivery', info: { currentTime: 17, duration: 20 } }); assert.equal(u.bg.classList.contains('on'), false); const m = u.posts.length; u.msg({ event: 'infoDelivery', info: { currentTime: 18.6, duration: 20 } }); assert.deepEqual(u.posts.slice(m).map(p => p[0].func), ['seekTo', 'playVideo']);
});
