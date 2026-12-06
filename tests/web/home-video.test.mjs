// 홈 배경 영상(app/home-video.js) 시험 — 화면 없이 가짜 문서·타이머·시계로 코드만 실행해요.
// 사용자 요청: 메인 화면에서 유튜브 영상이 배경으로 재생되게(소리 없이). 지켜야 할 것: 소리를 켜는 명령을 절대 보내지 않음 ·
// 재생이 확인되기 전에는 보이지 않음 · 막히거나 오류면 기존 배경 유지 · 동작 줄이기/데이터 절약에서는 불러오지 않음 · 다른 화면으로 가도 계속 재생(감추기만 하고 돌아오면 이어서 보임) ·
// 원본의 2분 37초~끝은 보이지 않음 · 영상이 끊긴 것처럼 보이지 않게: 끝나기 전에 같은 영상을 처음부터 하나 더 틀어 두었다가 겹쳐서(크로스페이드) 바꿈.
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
      createElement: tag => { const idx = frames.length, f = { tag, idx, attrs: {}, classList: cls(), setAttribute(k, v) { f.attrs[k] = v; }, addEventListener(t, fn) { f.on = f.on || {}; f.on[t] = fn; }, remove() { f.removed = true; if (f.parent) f.parent.kids = f.parent.kids.filter(x => x !== f); },
        contentWindow: { postMessage: (m, o) => posts.push([JSON.parse(m), o, idx]) } }; frames.push(f); return f; },
    },
    setTimeout: (fn, ms) => { const r = { ms, on: true }; r.fn = () => { r.on = false; fn(); }; timers.push(r); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].on = false; },
    setInterval: (fn, ms) => { intervals.push({ fn, ms, on: true }); return intervals.length; }, clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].on = false; },
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const msg = (data, over = {}) => (listeners.message || []).forEach(f => f({ origin: ORIGIN, source: frames[0] && frames[0].contentWindow, data: typeof data === 'string' ? data : JSON.stringify(data), ...over }));
  const msgN = (n, data) => msg(data, { source: frames[n] && frames[n].contentWindow });
  const adv = ms => { T.now += ms; };
  const on = () => bg.classList.contains('on');
  const cmds = (from, n) => posts.slice(from).filter(p => n === undefined || p[2] === n).map(p => p[0].func).filter(Boolean);
  return { ctx, hv, bg, frames, posts, timers, intervals, listeners, win, msg, msgN, T, adv, on, cmds };
}
// 첫 영상을 재생 중·보이는 상태로 만들고 위치를 ct 초로 맞춤
function playing(t, ct = 10) { t.ctx.hvStart(); t.msg({ event: 'onStateChange', info: 1 }); t.adv(5000); t.msg({ event: 'infoDelivery', info: { currentTime: ct, duration: 165, playerState: 1 } }); }
const D = 165, info = (ct, extra = {}) => ({ event: 'infoDelivery', info: { currentTime: ct, duration: D, ...extra } });
// 대기 플레이어(frames[1])를 재생 중으로 만들고 5.x초까지 흐르게 함
function readyStandby(t) { t.msgN(1, { event: 'onStateChange', info: 1 }); t.adv(4700); t.msgN(1, info(5.2, { playerState: 1 })); }

test('홈 배경 영상: 사용 조건 — http(s)·동작 줄이기·데이터 절약·2g', () => {
  assert.equal(setup().ctx.hvAllowed(), true);
  assert.equal(setup({ protocol: 'file:' }).ctx.hvAllowed(), false, 'file:// 에서는 유튜브가 막혀요');
  assert.equal(setup({ reduced: true }).ctx.hvAllowed(), false, '동작 줄이기');
  assert.equal(setup({ conn: { saveData: true } }).ctx.hvAllowed(), false, '데이터 절약');
  assert.equal(setup({ conn: { effectiveType: '2g' } }).ctx.hvAllowed(), false); assert.equal(setup({ conn: { effectiveType: 'slow-2g' } }).ctx.hvAllowed(), false);
  assert.equal(setup({ conn: { effectiveType: '4g' } }).ctx.hvAllowed(), true);
});

test('홈 배경 영상: 소리 끄고 직접 반복하는 주소로 삽입하고, 사용 불가 환경이면 아무것도 만들지 않는다', () => {
  const t = setup(); t.ctx.hvStart();
  assert.equal(t.frames.length, 1); const f = t.frames[0], u = new URL(f.src);
  assert.equal(u.origin, ORIGIN); assert.equal(u.pathname, '/embed/AVC0Xtpglh4'); const q = u.searchParams;
  assert.equal(q.get('mute'), '1'); assert.equal(q.get('autoplay'), '1'); assert.equal(q.get('controls'), '0'); assert.equal(q.get('loop'), null, 'loop·playlist 를 쓰면 플레이어에 이전/다음 버튼이 떠서 직접 반복해요'); assert.equal(q.get('playlist'), null); assert.equal(q.get('enablejsapi'), '1');
  assert.match(f.attrs.allow, /autoplay/); assert.equal(f.attrs.inert, '', '포커스·조작을 받지 않음'); assert.equal(f.attrs['aria-hidden'], 'true'); assert.equal(f.tabIndex, -1); assert.equal(String(f.title).includes('소리 없음'), true);
  assert.equal(t.on(), false, '재생이 확인되기 전에는 보이지 않음'); assert.equal(f.classList.contains('on'), true, '맨 앞 영상이 보이는 쪽');
  for (const o of [{ reduced: true }, { protocol: 'file:' }, { conn: { saveData: true } }, { hidden: true }]) { const x = setup(o); x.ctx.hvStart(); assert.equal(x.frames.length, 0, JSON.stringify(o)); }
  t.ctx.hvStart(); assert.equal(t.frames.length, 1, '이미 있으면 또 만들지 않음');
});

test('홈 배경 영상: 재생 중이고 시작 직후(재생·일시정지 표시)가 지나야 보이고, 이때 보내는 명령에는 소리 켜기가 없다', () => {
  const t = setup(); t.ctx.hvStart(); const f = t.frames[0];
  f.on.load(); assert.equal(t.posts.at(-1)[0].event, 'listening'); assert.equal(t.posts.at(-1)[1], ORIGIN, '대상 주소를 지정해서만 보냄');
  t.msg({ event: 'onReady' }); assert.deepEqual(t.cmds(0), ['mute', 'unloadModule', 'unloadModule', 'playVideo']); assert.deepEqual(t.posts.filter(p => p[0].func === 'unloadModule').map(p => p[0].args[0]), ['captions', 'cc'], '유튜브 자막 끄기'); assert.equal(t.on(), false, 'ready 만으로는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 3 }); assert.equal(t.on(), false, '버퍼링 중에는 보이지 않음');
  t.msg({ event: 'onStateChange', info: 1 }); assert.equal(t.on(), false, '재생이 시작돼도 바로 보이지 않음');
  t.adv(1000); t.msg(info(1, { playerState: 1 })); assert.equal(t.on(), false, '시작 1초: 아직(맨 앞 로고·플레이어 표시)');
  t.adv(3000); t.msg(info(4.0)); assert.equal(t.on(), false, '4초: 영상 위치가 4.5초 전이면 아직');
  t.adv(700); t.msg(info(4.7)); assert.equal(t.on(), true, '4.7초: 시작 후 4.5초·영상 위치 4.5초를 모두 넘으면 보임'); assert.equal(t.hv.classList.contains('vid'), true);
  assert.ok(t.posts.filter(p => p[0].func === 'unloadModule').length >= 4, '재생이 시작될 때도 자막을 다시 끔'); assert.ok(t.posts.every(p => !/unmute/i.test(JSON.stringify(p[0]))), '소리를 켜는 명령은 한 번도 보내지 않음');
  assert.equal(t.timers.filter(x => x.ms === 15000).every(x => !x.on), true, '재생 확인되면 15초 대기 취소');
  // 보고가 뜸해도 시간이 흐르는 만큼 계산해서 판단, 2.5초 넘게 묵으면 위치를 알 수 없어 보여 주지 않음, 0.5초마다 확인
  const u = setup(); u.ctx.hvStart(); u.msg({ event: 'infoDelivery', info: { playerState: 1, currentTime: 0.2, duration: 165 } }); u.adv(2000); u.ctx.hvTick(); assert.equal(u.on(), false); u.adv(2600); u.ctx.hvTick(); assert.equal(u.on(), false);
  u.msg({ event: 'infoDelivery', info: { currentTime: 5 } }); assert.equal(u.on(), true); assert.ok(u.intervals.some(x => x.ms === 500 && x.on), '0.5초마다 확인하는 타이머가 있음');
  // 멈추면 바로 숨기고 다시 재생 요청, 다시 시작되면 처음처럼 기다림, 버퍼링 뒤 이어지면 바로 보임
  const w = setup(); w.ctx.hvStart(); w.msg({ event: 'infoDelivery', info: { playerState: 2 } }); assert.equal(w.on(), false);
  u.msg({ event: 'onStateChange', info: 2 }); assert.equal(u.on(), false, '멈추면 바로 숨김');
  const n = u.posts.length; u.adv(3100); u.ctx.hvTick(); assert.deepEqual(u.cmds(n), ['playVideo'], '브라우저가 멈춰 둔 영상은 다시 재생 요청'); u.adv(500); u.ctx.hvTick(); assert.equal(u.cmds(n).length, 1, '3초에 한 번만');
  u.msg({ event: 'onStateChange', info: 1 }); assert.equal(u.on(), false, '멈췄다 다시 재생되면 처음처럼 4.5초 기다림'); u.adv(4600); u.msg(info(60)); assert.equal(u.on(), true);
  u.msg({ event: 'onStateChange', info: 3 }); assert.equal(u.on(), false, '버퍼링 중에는 숨김'); u.msg({ event: 'onStateChange', info: 1 }); u.msg(info(61)); assert.equal(u.on(), true, '버퍼링 뒤 재생이 이어지면 곧바로 다시 보임');
});

test('홈 배경 영상: 다른 출처·다른 창·깨진 메시지는 무시한다', () => {
  const t = setup(); t.ctx.hvStart();
  t.msg({ event: 'onStateChange', info: 1 }, { origin: 'https://evil.example' }); t.msg({ event: 'onStateChange', info: 1 }, { source: {} }); t.msg('not json'); t.msg('null'); t.msg('42'); t.msg({ event: 'onError' }, { origin: 'https://evil.example' });
  assert.equal(t.on(), false); assert.equal(t.frames[0].removed, undefined, '남의 메시지로 지워지지도 않음');
});

test('홈 배경 영상: 삽입 불가(onError)·15초 무응답이면 영상을 치우고 기존 배경을 그대로 둔다', () => {
  const t = setup(); t.ctx.hvStart(); t.msg({ event: 'onError', info: 101 });
  assert.equal(t.frames[0].removed, true); assert.equal(t.on(), false); assert.equal((t.listeners.message || []).length, 0, '메시지 구독도 해제'); assert.equal(t.intervals.every(x => !x.on), true, '확인 타이머도 멈춤');
  const u = setup(); u.ctx.hvStart(); const tm = u.timers.find(x => x.ms === 15000 && x.on); assert.ok(tm, '15초 대기가 걸려 있음'); tm.fn();
  assert.equal(u.frames[0].removed, true); assert.equal(u.on(), false);
  u.ctx.hvStart(); assert.equal(u.frames.length, 2, '치운 뒤에는 홈이 다시 보일 때 새로 시도할 수 있음');
  const v = setup(); v.ctx.hvStart(); const tm2 = v.timers.find(x => x.ms === 15000); v.msg({ event: 'onStateChange', info: 1 }); tm2.on = true; tm2.fn(); assert.equal(v.frames[0].removed, undefined, '재생이 확인된 뒤에는 15초 대기가 영상을 치우지 못함');
});

test('홈 배경 영상: 다른 화면으로 가도 영상은 계속 재생되고(지우지 않음), 돌아오면 다시 불러오거나 기다리지 않고 이어서 보인다', () => {
  const t = setup(); playing(t, 6); assert.equal(t.on(), true);
  const nposts = t.posts.length;
  t.hv.hidden = true; t.win.mo(); assert.equal(t.frames[0].removed, undefined, '영상(iframe)을 치우지 않음'); assert.equal(t.on(), false, '화면에서만 감춤'); assert.equal(t.hv.classList.contains('vid'), false);
  assert.equal((t.listeners.message || []).length, 1, '재생 상태 감시도 계속'); assert.ok(t.intervals.some(x => x.ms === 500 && x.on), '확인 타이머도 계속'); assert.equal(t.posts.slice(nposts).some(p => /pauseVideo|stopVideo/.test(JSON.stringify(p[0]))), false, '멈추라는 명령은 보내지 않음');
  t.adv(1000); t.msg(info(7)); assert.equal(t.on(), false, '다른 화면에 있는 동안은 보이지 않음');
  t.adv(20000); t.msg(info(27)); t.ctx.hvTick(); assert.equal(t.on(), false);
  t.hv.hidden = false; t.win.mo(); assert.equal(t.frames.length, 1, '돌아와도 다시 불러오지 않음'); assert.equal(t.timers.filter(x => x.ms === 600 && x.on).length, 0); assert.equal(t.on(), true, '돌아오면 4.5초를 다시 기다리지 않고 이어서 보임'); assert.equal(t.hv.classList.contains('vid'), true);
  t.hv.hidden = true; t.win.mo(); t.adv(60000); t.hv.hidden = false; t.win.mo(); assert.equal(t.on(), false, '위치를 모르면 보여 주지 않음'); t.msg(info(90)); assert.equal(t.on(), true, '새 보고(위치 확인)가 오면 보임');
  const u = setup(); u.ctx.hvStart(); u.hv.hidden = true; u.win.mo(); u.hv.hidden = false; u.win.mo(); assert.equal(u.frames.length, 1); assert.equal(u.timers.filter(x => x.ms === 600 && x.on).length, 0);
  const s = setup({ hidden: true }); s.win.mo(); assert.equal(s.timers.filter(x => x.ms === 600 && x.on).length, 0); assert.equal(s.frames.length, 0, '홈이 숨겨져 있으면 시작하지 않음');
  s.hv.hidden = false; s.win.mo(); const w = s.timers.filter(x => x.ms === 600 && x.on); assert.equal(w.length, 1, '홈이 보이면 0.6초 뒤 시도'); w[0].fn(); assert.equal(s.frames.length, 1);
});

test('끊김 없이 이어지기: 끝 구간 전에 같은 영상을 처음부터 보이지 않게 틀어 두고, 준비되면 겹쳐서 바꾼다(화면은 한 번도 비지 않음)', () => {
  const t = setup(); playing(t, 100); assert.equal(t.on(), true);
  t.msg(info(137.5)); assert.equal(t.frames.length, 1, '아직 대기 플레이어를 만들지 않음');
  t.msg(info(138.5)); assert.equal(t.frames.length, 2, '끝 구간(2분 32초) 14초 전에 같은 영상을 하나 더 만듦'); const s = t.frames[1];
  assert.equal(new URL(s.src).pathname, '/embed/AVC0Xtpglh4'); assert.equal(new URL(s.src).searchParams.get('mute'), '1'); assert.equal(s.classList.contains('on'), false, '대기 영상은 투명(보이지 않음)'); assert.equal(t.frames[0].classList.contains('on'), true); assert.equal(t.on(), true, '보이는 영상은 그대로');
  t.msg(info(139)); assert.equal(t.frames.length, 2, '중복해서 만들지 않음');
  t.msgN(1, { event: 'onReady' }); assert.deepEqual(t.cmds(0, 1), ['mute', 'unloadModule', 'unloadModule', 'playVideo'], '대기 영상도 소리 끄고 자막 끄고 재생');
  t.msgN(1, { event: 'onStateChange', info: 1 }); t.adv(1000); t.msgN(1, info(1.2, { playerState: 1 })); t.msg(info(145)); assert.equal(t.frames[0].classList.contains('on'), true, '대기 영상이 준비되기 전에는 바꾸지 않음');
  t.adv(3700); t.msgN(1, info(5.0)); t.msg(info(150)); assert.equal(t.frames[0].classList.contains('on'), true, '준비됐어도 보이는 영상이 2분 32초에 닿기 전에는 그대로 둠');
  const n = t.posts.length; t.msg(info(152.1));
  assert.equal(s.classList.contains('on'), true, '2분 32초에 대기 영상을 보이게'); assert.equal(t.frames[0].classList.contains('on'), false, '지난 영상은 투명하게(서서히 바뀜)');
  assert.equal(t.on(), true, '바꾸는 동안 화면은 한 번도 숨겨지지 않음'); assert.equal(t.hv.classList.contains('vid'), true); assert.equal(t.cmds(n).includes('seekTo'), false, '되감지 않음(끊기지 않음)');
  assert.equal(t.frames[0].removed, undefined, '전환이 끝나기 전에는 지난 영상을 치우지 않음'); const rm = t.timers.find(x => x.on && x.ms === 1800); assert.ok(rm, '전환(1.8초)이 끝나면 치우는 타이머'); rm.fn(); assert.equal(t.frames[0].removed, true);
  // 바뀐 뒤에는 새 영상이 기준: 예전 영상의 메시지는 무시하고, 새 영상은 계속 보임
  t.adv(300); t.msg(info(160)); assert.equal(t.on(), true, '치운 영상의 메시지는 무시'); t.msgN(1, info(8, { playerState: 1 })); assert.equal(t.on(), true);
  // 새 영상이 다시 끝 구간 앞에 가면 또 하나 더 만들고 같은 방식으로 이어감
  t.adv(130000); t.msgN(1, info(138.6)); assert.equal(t.frames.length, 3, '다음 주기에도 대기 영상을 만듦'); assert.equal(t.frames[2].classList.contains('on'), false);
  t.msgN(2, { event: 'onStateChange', info: 1 }); t.adv(4800); t.msgN(2, info(5.1, { playerState: 1 })); t.msgN(1, info(152.2)); assert.equal(t.frames[2].classList.contains('on'), true); assert.equal(t.frames[1].classList.contains('on'), false); assert.equal(t.on(), true);
  assert.ok(t.posts.every(p => !/unmute|seekTo/i.test(JSON.stringify(p[0]))), '소리를 켜지도, 되감지도 않음');
});

test('끊김 없이 이어지기: 대기 영상이 늦거나 실패하면 예전 방식(숨겼다가 처음부터)으로 안전하게 되돌아간다', () => {
  // ① 제때 준비되지 않음: 2분 35.5초에 숨기고 2분 37초에 되감고 대기 영상은 치움
  const t = setup(); playing(t, 100); t.msg(info(138.5)); assert.equal(t.frames.length, 2);
  t.msg(info(155.4)); assert.equal(t.on(), true, '2분 35.5초 전까지는 보임'); t.msg(info(155.6)); assert.equal(t.on(), false, '대기 영상이 없으면 2분 35.5초에 숨김'); assert.equal(t.hv.classList.contains('vid'), false);
  const n = t.posts.length; t.msg(info(156.9)); assert.equal(t.cmds(n).length, 0, '아직 되감지 않음');
  t.msg(info(157.0)); assert.deepEqual(t.cmds(n, 0), ['seekTo', 'playVideo'], '2분 37초에 처음으로 되감음'); assert.deepEqual(t.posts.slice(n).find(p => p[0].func === 'seekTo')[0].args, [0, true]); assert.equal(t.frames[1].removed, true, '준비 안 된 대기 영상은 치움');
  t.msg(info(157.3)); t.msg({ event: 'onStateChange', info: 0 }); assert.equal(t.cmds(n, 0).length, 2, '겹쳐 와도 한 번만 되감음');
  t.adv(300); t.msg({ event: 'onStateChange', info: 1 }); t.adv(1000); t.msg(info(1.2)); assert.equal(t.on(), false, '다시 시작한 직후(맨 앞 로고)는 보이지 않음'); t.adv(3500); t.msg(info(4.9)); assert.equal(t.on(), true, '4.5초가 지나면 다시 보임');
  // ② 대기 영상 오류 / 15초 무응답: 치우고 이번 주기는 다시 만들지 않음(예전 방식으로 진행)
  const u = setup(); playing(u, 100); u.msg(info(138.5)); u.msgN(1, { event: 'onError', info: 150 }); assert.equal(u.frames[1].removed, true); assert.equal(u.frames[0].removed, undefined, '맨 앞 영상은 그대로'); assert.equal(u.on(), true);
  u.msg(info(140)); assert.equal(u.frames.length, 2, '실패한 주기에는 다시 만들지 않음');
  const v = setup(); playing(v, 100); v.msg(info(138.5)); const tm = v.timers.filter(x => x.ms === 15000 && x.on).at(-1); tm.fn(); assert.equal(v.frames[1].removed, true); assert.equal(v.frames[0].removed, undefined);
  // ③ 다른 화면에 있는 동안에도 같은 방식으로 이어감(돌아왔을 때 끊긴 모습이 없게)
  const w = setup(); playing(w, 100); w.hv.hidden = true; w.win.mo(); w.msg(info(139)); assert.equal(w.frames.length, 2); w.msgN(1, { event: 'onStateChange', info: 1 }); w.adv(4700); w.msgN(1, info(5.2, { playerState: 1 })); w.msg(info(152.2)); assert.equal(w.frames[1].classList.contains('on'), true);
  w.hv.hidden = false; w.win.mo(); w.msgN(1, info(9)); assert.equal(w.on(), true, '돌아오면 바뀐 영상이 이어서 보임');
  // ④ 완전히 멈추면 둘 다 치움
  const x = setup(); playing(x, 100); x.msg(info(138.5)); x.msg({ event: 'onError' }); assert.equal(x.frames[0].removed, true); assert.equal(x.frames[1].removed, true); assert.equal((x.listeners.message || []).length, 0);
});

test('홈 배경 영상: 짧은 영상이면 그 길이에 맞춰 끝나기 전에 처리하고, 보고가 뜸해도 시간 흐름으로 끝 구간을 놓치지 않는다', () => {
  const s = setup(); s.ctx.hvStart(); s.msg({ event: 'onStateChange', info: 1 }); s.adv(5000); s.msg({ event: 'infoDelivery', info: { currentTime: 10, duration: 20, playerState: 1 } }); assert.equal(s.on(), true);
  assert.equal(s.frames.length, 2, '짧은 영상이면 일찍 대기 영상을 만듦'); s.msg({ event: 'infoDelivery', info: { currentTime: 17.2, duration: 20 } }); assert.equal(s.on(), false); const k = s.posts.length; s.msg({ event: 'infoDelivery', info: { currentTime: 18.6, duration: 20 } }); assert.deepEqual(s.cmds(k, 0), ['seekTo', 'playVideo']);
  const u = setup(); playing(u, 100); u.msg(info(155.9)); const m = u.posts.length; u.adv(1200); u.ctx.hvTick(); assert.deepEqual(u.cmds(m, 0), ['seekTo', 'playVideo'], '1.2초 동안 보고가 없어도 계산상 2분 37초를 넘으면 되감음'); assert.equal(u.on(), false);
});
