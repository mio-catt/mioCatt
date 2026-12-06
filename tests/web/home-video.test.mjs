// 홈 배경 영상(app/home-video.js) 시험 — 화면 없이 가짜 문서·타이머로 코드만 실행해요.
// 사용자 요청: 메인 화면에서 유튜브 영상이 배경으로 재생되게(소리 없이). 지켜야 할 것: 소리를 켜는 명령을 절대 보내지 않음 ·
// 재생이 확인되기 전에는 보이지 않음 · 막히거나 오류면 기존 배경 유지 · 동작 줄이기/데이터 절약에서는 불러오지 않음 · 다른 화면으로 가도 계속 재생(감추기만 하고 돌아오면 이어서 보임).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SRC = readFileSync(new URL('../../apps/web/src/app/home-video.js', import.meta.url), 'utf8');
const ORIGIN = 'https://www.youtube-nocookie.com';

function cls() { const s = new Set(); return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c), s }; }
function setup({ protocol = 'https:', reduced = false, conn = null, hidden = false } = {}) {
  const timers = [], intervals = [], posts = [], listeners = {}, T = { now: 1000000 };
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
    window: win, MutationObserver: win.MutationObserver, Date: { now: () => T.now }, JSON, Object, Math, encodeURIComponent, console,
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
  const adv = ms => { T.now += ms; };
  return { ctx, hv, bg, frames, posts, timers, intervals, listeners, win, msg, T, adv };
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

test('홈 배경 영상: 재생 중이고 시작 직후(재생·일시정지 표시)가 지나야 보이고, 이때 보내는 명령에는 소리 켜기가 없다', () => {
  const t = setup(); t.ctx.hvStart(); const f = t.frames[0], on = () => t.bg.classList.contains('on');
  f.on.load(); assert.equal(t.posts.at(-1)[0].event, 'listening'); assert.equal(t.posts.at(-1)[1], ORIGIN, '대상 주소를 지정해서만 보냄');
  t.msg({ event: 'onReady' }); const cmds = t.posts.map(p => p[0].func).filter(Boolean); assert.deepEqual(cmds, ['mute', 'unloadModule', 'unloadModule', 'playVideo']); assert.deepEqual(t.posts.filter(p => p[0].func === 'unloadModule').map(p => p[0].args[0]), ['captions', 'cc'], '유튜브 자막 끄기'); assert.equal(on(), false, 'ready 만으로는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 3 }); assert.equal(on(), false, '버퍼링 중에는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 1 }); assert.equal(on(), false, '재생이 시작돼도 바로 보이지 않음');
  t.adv(1000); t.msg({ event: 'infoDelivery', info: { currentTime: 1, duration: 165, playerState: 1 } }); assert.equal(on(), false, '시작 1초: 아직(맨 앞 로고·플레이어 표시)');
  t.adv(3000); t.msg({ event: 'infoDelivery', info: { currentTime: 4.0 } }); assert.equal(on(), false, '4초: 영상 위치가 4.5초 전이면 아직');
  t.adv(700); t.msg({ event: 'infoDelivery', info: { currentTime: 4.7 } }); assert.equal(on(), true, '4.7초: 시작 후 4.5초·영상 위치 4.5초를 모두 넘으면 보임'); assert.equal(t.hv.classList.contains('vid'), true);
  assert.ok(t.posts.filter(p => p[0].func === 'unloadModule').length >= 4, '재생이 시작될 때도 자막을 다시 끔'); assert.ok(t.posts.every(p => !/unmute/i.test(JSON.stringify(p[0]))), '소리를 켜는 명령은 한 번도 보내지 않음');
  assert.equal(t.timers.filter(x => x.ms === 15000).every(x => !x.on), true, '재생 확인되면 15초 대기 취소');
  // 영상 위치 보고가 없어도 시간이 흐르는 만큼 계산해서 판단(보고가 뜸해도 어긋나지 않음), 0.5초마다 확인
  const u = setup(); u.ctx.hvStart(); u.msg({ event: 'infoDelivery', info: { playerState: 1, currentTime: 0.2, duration: 165 } }); u.adv(2000); u.ctx.hvTick(); assert.equal(u.bg.classList.contains('on'), false); u.adv(2600); u.ctx.hvTick(); assert.equal(u.bg.classList.contains('on'), false, '마지막 보고가 2.5초보다 묵으면 위치를 알 수 없어 보여 주지 않음');
  u.msg({ event: 'infoDelivery', info: { currentTime: 5 } }); assert.equal(u.bg.classList.contains('on'), true); assert.ok(u.intervals.some(x => x.ms === 500 && x.on), '0.5초마다 확인하는 타이머가 있음');
  // 재생 상태 알림이 아니면(일시정지 등) 보이지 않고, 숨겨져 있던 것도 다시 숨김
  const w = setup(); w.ctx.hvStart(); w.msg({ event: 'infoDelivery', info: { playerState: 2 } }); assert.equal(w.bg.classList.contains('on'), false);
  u.msg({ event: 'onStateChange', info: 2 }); assert.equal(u.bg.classList.contains('on'), false, '멈추면 바로 숨김(정지 화면·재생 표시가 비치지 않게)');
  const n = u.posts.length; u.adv(3100); u.ctx.hvTick(); assert.deepEqual(u.posts.slice(n).map(p => p[0].func), ['playVideo'], '브라우저가 멈춰 둔 영상은 다시 재생 요청'); u.adv(500); u.ctx.hvTick(); assert.equal(u.posts.length, n + 1, '3초에 한 번만');
  u.msg({ event: 'onStateChange', info: 1 }); assert.equal(u.bg.classList.contains('on'), false, '멈췄다 다시 재생되면 처음처럼 4.5초 기다림'); u.adv(4600); u.msg({ event: 'infoDelivery', info: { currentTime: 60 } }); assert.equal(u.bg.classList.contains('on'), true);
  u.msg({ event: 'onStateChange', info: 3 }); assert.equal(u.bg.classList.contains('on'), false, '버퍼링 중에는 숨김'); u.msg({ event: 'onStateChange', info: 1 }); u.msg({ event: 'infoDelivery', info: { currentTime: 61 } }); assert.equal(u.bg.classList.contains('on'), true, '버퍼링 뒤 재생이 이어지면 곧바로 다시 보임(처음처럼 기다리지 않음)');
});

test('홈 배경 영상: 다른 화면으로 가도 영상은 계속 재생되고(지우지 않음), 돌아오면 다시 불러오거나 기다리지 않고 이어서 보인다', () => {
  const t = setup(); t.ctx.hvStart(); const on = () => t.bg.classList.contains('on');
  t.msg({ event: 'onStateChange', info: 1 }); t.adv(6000); t.msg({ event: 'infoDelivery', info: { currentTime: 6, duration: 165 } }); assert.equal(on(), true);
  const nposts = t.posts.length;
  t.hv.hidden = true; t.win.mo(); assert.equal(t.frames[0].removed, undefined, '영상(iframe)을 치우지 않음'); assert.equal(on(), false, '화면에서만 감춤'); assert.equal(t.hv.classList.contains('vid'), false);
  assert.equal((t.listeners.message || []).length, 1, '재생 상태 감시도 계속'); assert.ok(t.intervals.some(x => x.ms === 500 && x.on), '확인 타이머도 계속'); assert.equal(t.posts.slice(nposts).some(p => /pauseVideo|stopVideo/.test(JSON.stringify(p[0]))), false, '멈추라는 명령은 보내지 않음');
  t.adv(1000); t.msg({ event: 'infoDelivery', info: { currentTime: 7 } }); assert.equal(on(), false, '다른 화면에 있는 동안은 보이지 않음');
  t.adv(20000); t.msg({ event: 'infoDelivery', info: { currentTime: 27 } }); t.ctx.hvTick(); assert.equal(on(), false);
  t.hv.hidden = false; t.win.mo(); assert.equal(t.frames.length, 1, '돌아와도 다시 불러오지 않음'); assert.equal(t.timers.filter(x => x.ms === 600 && x.on).length, 0); assert.equal(on(), true, '돌아오면 4.5초를 다시 기다리지 않고 이어서 보임'); assert.equal(t.hv.classList.contains('vid'), true);
  // 오래 떠나 있어서 보고가 묵었다면: 새 보고가 올 때까지 보이지 않다가, 새 보고(위치 확인)가 오면 보임
  t.hv.hidden = true; t.win.mo(); t.adv(60000); t.hv.hidden = false; t.win.mo(); assert.equal(on(), false, '위치를 모르면 보여 주지 않음'); t.msg({ event: 'infoDelivery', info: { currentTime: 90 } }); assert.equal(on(), true);
  // 떠나 있는 동안 끝 구간에 도달했다면 돌아왔을 때 끝 구간을 보이지 않고 처음부터 다시 재생
  t.hv.hidden = true; t.win.mo(); t.adv(100); t.msg({ event: 'infoDelivery', info: { currentTime: 157.2 } }); assert.equal(t.posts.slice(-2).map(p => p[0].func).join(), 'seekTo,playVideo', '보이지 않는 동안에도 2분 37초에 처음으로 되감음');
  t.hv.hidden = false; t.win.mo(); assert.equal(on(), false, '되감은 직후 시작 부분은 보이지 않음');
  // 영상이 아직 준비되지 않은 채 떠났다 돌아오면 같은 영상을 그대로 기다림(새로 만들지 않음)
  const u = setup(); u.ctx.hvStart(); u.hv.hidden = true; u.win.mo(); u.hv.hidden = false; u.win.mo(); assert.equal(u.frames.length, 1); assert.equal(u.timers.filter(x => x.ms === 600 && x.on).length, 0);
});

test('홈 배경 영상: 처음 홈을 열 때만 불러오고, 홈을 한 번도 안 열었다면(다른 화면으로 바로 접속) 불러오지 않는다', () => {
  const t = setup({ hidden: true }); t.win.mo(); assert.equal(t.timers.filter(x => x.ms === 600 && x.on).length, 0); assert.equal(t.frames.length, 0, '홈이 숨겨져 있으면 시작하지 않음');
  t.hv.hidden = false; t.win.mo(); const w = t.timers.filter(x => x.ms === 600 && x.on); assert.equal(w.length, 1, '홈이 보이면 0.6초 뒤 시도'); w[0].fn(); assert.equal(t.frames.length, 1);
});

test('홈 배경 영상: 2분 37초부터 끝(2분 45초)까지는 보여 주지 않고, 그 직전에 숨긴 뒤 처음부터 다시 재생한다', () => {
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onStateChange', info: 1 }); t.adv(5000); const on = () => t.bg.classList.contains('on');
  const D = 165, info = (ct, extra = {}) => ({ event: 'infoDelivery', info: { currentTime: ct, duration: D, ...extra } });
  t.msg(info(50, { playerState: 1 })); assert.equal(on(), true, '중간에는 계속 보임');
  t.msg(info(155.4)); assert.equal(on(), true, '2분 35.5초 전까지는 보임');
  t.msg(info(155.6)); assert.equal(on(), false, '2분 37초 1.5초 전부터 숨김(서서히 사라져 2분 37초에는 이미 안 보임)'); assert.equal(t.hv.classList.contains('vid'), false);
  const n = t.posts.length; t.msg(info(156.9)); assert.equal(t.posts.length, n, '아직 되감지 않음');
  t.msg(info(157.0)); const added = t.posts.slice(n).map(p => [p[0].func, p[0].args]); assert.deepEqual(added, [['seekTo', [0, true]], ['playVideo', []]], '2분 37초에 도달하면 처음으로 되감아 재생');
  t.msg(info(157.3)); t.msg({ event: 'onStateChange', info: 0 }); assert.equal(t.posts.length, n + 2, '겹쳐 와도 한 번만 되감음'); assert.equal(on(), false);
  t.adv(300); t.msg({ event: 'onStateChange', info: 1 }); assert.equal(on(), false); t.adv(1000); t.msg(info(1.2)); assert.equal(on(), false, '다시 시작한 직후(맨 앞 로고)는 보이지 않음');
  t.adv(3500); t.msg(info(4.9)); assert.equal(on(), true, '다시 재생돼 4.5초가 지나면 처음 때처럼 보여 줌');
  assert.ok(t.posts.every(p => !/unmute/i.test(JSON.stringify(p[0]))));
  // 보고가 뜸해도 시간 흐름으로 2분 37초를 놓치지 않음
  const u = setup(); u.ctx.hvStart(); u.msg({ event: 'onStateChange', info: 1 }); u.adv(5000); u.msg(info(155.9)); const m = u.posts.length; u.adv(1200); u.ctx.hvTick(); assert.deepEqual(u.posts.slice(m).map(p => p[0].func), ['seekTo', 'playVideo'], '1.2초 동안 보고가 없어도 계산상 2분 37초를 넘으면 되감음'); assert.equal(u.bg.classList.contains('on'), false);
  // 짧은 영상이면 그 길이에 맞춰 끝나기 전에 처리
  const s = setup(); s.ctx.hvStart(); s.msg({ event: 'onStateChange', info: 1 }); s.adv(5000); s.msg({ event: 'infoDelivery', info: { currentTime: 10, duration: 20 } }); assert.equal(s.bg.classList.contains('on'), true);
  s.msg({ event: 'infoDelivery', info: { currentTime: 17.2, duration: 20 } }); assert.equal(s.bg.classList.contains('on'), false); const k = s.posts.length; s.msg({ event: 'infoDelivery', info: { currentTime: 18.6, duration: 20 } }); assert.deepEqual(s.posts.slice(k).map(p => p[0].func), ['seekTo', 'playVideo']);
});
test('홈 배경 영상: 다른 출처·다른 창·깨진 메시지는 무시한다', () => {
  const t = setup(); t.ctx.hvStart();
  t.msg({ event: 'onStateChange', info: 1 }, { origin: 'https://evil.example' }); t.msg({ event: 'onStateChange', info: 1 }, { source: {} }); t.msg('not json'); t.msg('null'); t.msg('42'); t.msg({ event: 'onError' }, { origin: 'https://evil.example' });
  assert.equal(t.bg.classList.contains('on'), false); assert.equal(t.frames[0].removed, undefined, '남의 메시지로 지워지지도 않음');
});

test('홈 배경 영상: 삽입 불가(onError)·15초 무응답이면 영상을 치우고 기존 배경을 그대로 둔다', () => {
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onError', info: 101 });
  assert.equal(t.frames[0].removed, true); assert.equal(t.bg.classList.contains('on'), false); assert.equal((t.listeners.message || []).length, 0, '메시지 구독도 해제'); assert.equal(t.intervals.every(x => !x.on), true, '확인 타이머도 멈춤');
  const u = setup(); u.ctx.hvStart(); const tm = u.timers.find(x => x.ms === 15000 && x.on); assert.ok(tm, '15초 대기가 걸려 있음'); tm.fn();
  assert.equal(u.frames[0].removed, true); assert.equal(u.bg.classList.contains('on'), false);
  // 치운 뒤에는 홈이 다시 보일 때 새로 시도할 수 있음
  u.ctx.hvStart(); assert.equal(u.frames.length, 2);
});

test('홈 배경 영상: 재생이 확인된 뒤에는 15초 대기가 영상을 치우지 못한다', () => {
  const t = setup(); t.ctx.hvStart(); const tm = t.timers.find(x => x.ms === 15000); t.msg({ event: 'onStateChange', info: 1 }); tm.on = true; tm.fn(); assert.equal(t.frames[0].removed, undefined);
});
