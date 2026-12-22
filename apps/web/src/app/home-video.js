  // ── 홈 배경 영상 (YouTube, 소리 없음) ──
  // 홈 화면을 처음 열 때 영상을 불러오고, 그 뒤로는 다른 화면으로 가도 지우지 않고 소리 없이 계속 재생해요(돌아오면 이어서 보여 줘요: 다시 불러오지도, 재생 표시가 뜨지도 않아요).
  // 영상이 정말 재생되는 것을 YouTube 플레이어의 메시지로 확인한 뒤에만 보여 줘요. 막힌 환경(아티팩트 등)·삽입이 허용되지 않은 영상·느린 연결이면 아무것도 바꾸지 않고 기존 배경 그대로예요.
  // 동작 줄이기 설정·데이터 절약 모드·느린 연결(2g)에서는 아예 불러오지 않아요.
  // 보여 주는 조건(hvTick 이 0.5초마다·메시지가 올 때마다 확인): 홈이 보임 · 재생 중 · 재생을 시작한 지 rvMs 가 지나고 영상 위치가 safe 초를 넘음(시작 직후 플레이어가 잠깐 띄우는 재생·일시정지 표시와 맨 앞 로고가 사라진 뒤).
  // 끊김 없이 이어지기: 원본 영상의 1분 44초(cut=104초)부터 끝(1분 50초)까지(검은 화면과 끝 로고)는 보여 주지 않아요. 그래서 끝 구간에 닿기 전에(xb 초 전) 같은 영상을 처음부터 하나 더 보이지 않게 틀어 두고(대기 플레이어 s),
  // 그 영상이 '보여도 되는 상태'(재생 중·4.5초 경과)가 되면 두 영상을 겹쳐서 서서히 바꿔요(크로스페이드). 지난 영상은 치워요. 대기 플레이어가 제때 준비되지 않으면(느린 연결 등) 예전처럼 숨겼다가 처음부터 다시 재생해요.
// 두 번째 반복부터도 첫 재생과 같은 장면(맨 앞 로고 뒤, 약 4.6초)에서 시작하게: 대기 영상은 미리 틀어 두느라 이미 10초 넘게 흘러 있으므로, 바꾸기 lead 초 전에 보이지 않는 상태로 (4.6−남은 시간)초 지점으로 되감아 두어요 — 바뀌는 순간 4.6초가 되도록.
  var HV = { id: 'sAkOKhmkwww', host: 'https://www.youtube-nocookie.com', m: null, s: null, o: null, iv: 0, wait: 0, lp: 0, sx: false, shown: false, rvMs: 4500, safe: 4.5, cut: 104, pre: 1.5, xb: 5, wl: 14, fade: 1800, rs: 0, st: 4.6, lead: 3 };
  function hvAllowed() {
    if (!/^https?:$/.test(location.protocol)) return false;
    try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) {}
    try { var cn = navigator.connection; if (cn && (cn.saveData || /(^|-)2g$/.test(cn.effectiveType || ''))) return false; } catch (e) {}
    return true;
  }
  function hvCmd(p, fn, args) { try { if (p && p.fr && p.fr.contentWindow) p.fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args: args || [] }), HV.host); } catch (e) {} }
  function hvNoCc(p) { hvCmd(p, 'unloadModule', ['captions']); hvCmd(p, 'unloadModule', ['cc']); } // 유튜브 자막은 항상 끔(계정·언어 설정으로 자막이 켜져 있어도 배경에는 띄우지 않음)
  function hvOn(p, v) { try { if (p && p.fr && p.fr.classList) p.fr.classList[v ? 'add' : 'remove']('on'); } catch (e) {} }
  function hvHide() { var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg'); if (bg) bg.classList.remove('on'); if (hv) hv.classList.remove('vid'); HV.shown = false; }
  function hvShow() {
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (bg && HV.m && HV.m.fr && !hv.hidden) { bg.classList.add('on'); hv.classList.add('vid'); HV.shown = true; }
  }
  function hvKill(p) { if (!p) return; clearTimeout(p.tm); clearInterval(p.tl); p.tm = 0; p.tl = 0; if (p.fr) { p.fr.remove(); p.fr = null; } }
  function hvStop() { // 영상을 완전히 치움(오류·15초 무응답일 때만. 다른 화면으로 가는 것만으로는 치우지 않아요)
    clearInterval(HV.iv); clearTimeout(HV.lp); HV.iv = 0; HV.lp = 0; HV.sx = false; window.removeEventListener('message', hvMsg);
    hvKill(HV.m); hvKill(HV.s); hvKill(HV.o); HV.m = HV.s = HV.o = null;
    hvHide();
  }
  function hvPos(p) { // 지금 영상 위치(초). 마지막 보고가 2.5초 넘게 묵었으면 알 수 없음(-1)
    if (!p || p.ct < 0) return -1; var a = (Date.now() - p.cts) / 1000; if (a > 2.5) return -1;
    return p.ct + (p.ps === 1 ? a : 0);
  }
  function hvEnd(p) { return p && p.dur > 6 && p.dur - HV.pre < HV.cut ? p.dur - HV.pre : HV.cut; }   // 영상이 더 짧아도 끝나기 전에 처리
  function hvReady(p) { return !!(p && p.fr && p.ok && p.ps === 1 && hvPos(p) >= HV.safe && Date.now() - p.t0 >= HV.rvMs); }   // 시작 직후 표시(로고·재생 아이콘)가 지나 보여도 되는 상태
  function hvSet(p, n) {
    if ((n === 1 || n === 3) && p.ps !== 1 && p.ps !== 3) p.t0 = Date.now();   // 멈춤·끝·처음 상태에서 재생이 시작됨: 이때부터 플레이어 표시가 사라질 때까지 기다림
    p.ps = n;
    if (n === 1) { p.ok = true; clearTimeout(p.tm); p.tm = 0; hvCmd(p, 'mute'); hvNoCc(p); hvCmd(p, 'setPlaybackQuality', ['hd1080']); }
    if (n === 0 && p === HV.m) hvLoop();
  }
  function hvLoop() { // (대기 플레이어가 없을 때의 예비 방법) 구간 끝에서 숨기고 처음부터 다시: 끝 로고·시작 때 표시가 보이지 않게 하고, 다시 재생되면 같은 조건으로 보여 줘요
    var m = HV.m; if (!m || HV.lp) return; hvHide(); HV.lp = setTimeout(function () { HV.lp = 0; }, 3000);
    hvKill(HV.s); HV.s = null; HV.sx = false;
    m.t0 = Date.now(); m.ct = 0; m.cts = m.t0; hvCmd(m, 'seekTo', [0, true]); hvCmd(m, 'playVideo');
  }
  function hvAlign(s, p, xf) { // 대기 영상(안 보이는 상태)을 되감아 두기: 바뀌는 순간(주 영상이 xf 초에 닿을 때) 첫 재생과 같은 st 초 지점이 되도록
    var tg = Math.max(0, HV.st - (xf - p)); s.sk = Date.now(); s.skT = tg; s.ct = tg; s.cts = s.sk; hvCmd(s, 'seekTo', [tg, true]);
  }
  function hvSwap() { // 대기 플레이어를 앞으로: 두 영상을 겹쳐 서서히 바꾸고(CSS 투명도 전환) 지난 영상은 전환이 끝난 뒤 치움
    var o = HV.m, n = HV.s; if (!o || !n) return;
    HV.m = n; HV.s = null; HV.sx = false; hvKill(HV.o); HV.o = o; hvOn(n, true); hvOn(o, false);
    setTimeout(function () { if (HV.o === o) HV.o = null; hvKill(o); }, HV.fade);
  }
  function hvTick() {
    var hv = document.getElementById('home-view'), m = HV.m; if (!m || !m.fr || !hv) return;
    var p = hvPos(m), e = hvEnd(m), xf = e - HV.xb, now = Date.now();
    if (p >= 0 && p < xf - HV.wl - 3) HV.sx = false;                                                       // 새 주기가 시작되면 대기 플레이어를 다시 시도할 수 있음
    if (m.ps === 1 && p >= xf - HV.wl && !HV.s && !HV.sx) hvWarm();                                        // 끝 구간에 닿기 전에 같은 영상을 처음부터 보이지 않게 틀어 둠
    if (HV.s && !HV.s.sk && m.ps === 1 && p >= xf - HV.lead && p < xf && hvReady(HV.s)) hvAlign(HV.s, p, xf);   // 이미 흘러간 대기 영상을 바꾸기 직전에 4.6초 지점으로 맞춤(두 번째 반복부터도 처음과 같은 장면에서 시작)
    if (HV.s && m.ps === 1 && p >= xf && p < e && hvReady(HV.s)) { hvSwap(); m = HV.m; p = hvPos(m); e = hvEnd(m); }   // 준비됐으면 겹쳐서 바꿈 — 화면은 한 번도 비지 않음
    if (m.ps === 1 && p >= e) { hvLoop(); return; }
    if (m.ok && (m.ps === 2 || m.ps === 5) && !hv.hidden && now - HV.rs > 3000) { HV.rs = now; hvCmd(m, 'playVideo'); }   // 브라우저가 멈춰 둔 영상은 다시 재생
    var ok = !hv.hidden && m.ps === 1 && p >= HV.safe && p < e - HV.pre && now - m.t0 >= HV.rvMs;
    if (ok) { if (!HV.shown) hvShow(); } else if (HV.shown) hvHide();
  }
  function hvPlayer(src) { return HV.m && HV.m.fr && HV.m.fr.contentWindow === src ? HV.m : (HV.s && HV.s.fr && HV.s.fr.contentWindow === src ? HV.s : null); }
  function hvMsg(e) {
    if (e.origin !== HV.host) return; var p = hvPlayer(e.source); if (!p) return;
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!d || typeof d !== 'object') return;
    if (p.tl) { clearInterval(p.tl); p.tl = 0; }              // 플레이어가 답했으니 더 부르지 않음
    if (d.event === 'onReady') { hvCmd(p, 'mute'); hvNoCc(p); hvCmd(p, 'setPlaybackQuality', ['hd1080']); hvCmd(p, 'playVideo'); return; }
    if (d.event === 'onError') { if (p === HV.m) hvStop(); else { hvKill(p); HV.s = null; HV.sx = true; } return; }   // 이 영상은 삽입할 수 없어요(비공개·삽입 금지 등) / 대기 플레이어면 이번 주기는 포기
    if (d.event === 'onStateChange') { if (typeof d.info !== 'number') return; hvSet(p, d.info); }
    else if (d.event === 'infoDelivery' && d.info && typeof d.info === 'object') {
      var i = d.info;
      if (typeof i.duration === 'number') p.dur = i.duration;
      if (typeof i.currentTime === 'number' && !(p.sk && Date.now() - p.sk < 800 && i.currentTime > p.skT + 2.5)) { p.ct = i.currentTime; p.cts = Date.now(); }   // 되감은 직후에 도착한 옛 위치 보고는 무시
      if (typeof i.playerState === 'number') hvSet(p, i.playerState);
    } else return;
    hvTick();
  }
  function hvMake(bg, main) {
    var q = 'autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0&enablejsapi=1';
    try { if (/^https?:/.test(location.origin)) q += '&origin=' + encodeURIComponent(location.origin); } catch (e) {}
    var fr = document.createElement('iframe'), p = { fr: fr, ps: -1, ct: -1, cts: 0, dur: 0, t0: 0, ok: false, tm: 0, tl: 0 };
    fr.title = '배경 영상(소리 없음)'; fr.tabIndex = -1; fr.setAttribute('aria-hidden', 'true'); fr.setAttribute('inert', ''); fr.setAttribute('allow', 'autoplay; encrypted-media'); fr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); fr.setAttribute('loading', 'eager');
    fr.width = 1920; fr.height = 1080;   // CSS 가 화면 전체로 늘려 그리는 것과 별개로, 유튜브가 처음 품질을 고를 때 보는 실제 크기 속성도 크게 줘서 작은 해상도로 붙잡히지 않게(화면 가득 늘리면 또렷하지 않고 흐려 보이던 문제)
    fr.src = HV.host + '/embed/' + HV.id + '?' + q; if (main) hvOn(p, true);   // 맨 앞 영상만 보이는 쪽(.on), 대기 중인 영상은 투명
    bg.appendChild(fr);
    var ping = function () { try { fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), HV.host); } catch (e) {} };
    fr.addEventListener('load', function () { ping(); var n = 0; p.tl = setInterval(function () { if (++n > 20 || !p.fr) { clearInterval(p.tl); p.tl = 0; return; } ping(); }, 500); });
    p.tm = setTimeout(function () { if (p.fr && !p.ok) { if (p === HV.m) hvStop(); else { hvKill(p); if (HV.s === p) HV.s = null; HV.sx = true; } } }, 15000);   // 15초 안에 재생이 확인되지 않으면 치움
    return p;
  }
  function hvWarm() { var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg'); if (bg && HV.m && !HV.s && hvAllowed()) HV.s = hvMake(bg, false); }
  function hvStart() {
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (HV.m || !bg || hv.hidden || !hvAllowed()) return;
    window.addEventListener('message', hvMsg); HV.m = hvMake(bg, true); HV.iv = setInterval(hvTick, 500);
  }
  function hvSync() { // 홈이 보이면: 아직 없으면 불러오고, 이미 있으면 이어서 보여 줌 / 다른 화면이면: 영상은 계속 재생하고 화면에서만 감춤
    var hv = document.getElementById('home-view'); if (!hv) return;
    if (hv.hidden) { hvHide(); return; }
    if (HV.m) { hvTick(); return; }
    if (!HV.wait) { HV.wait = setTimeout(function () { HV.wait = 0; hvStart(); }, 600); }
  }
  (function () {
    var hv = document.getElementById('home-view'); if (!hv || !window.MutationObserver) return;
    new MutationObserver(function () { hvSync(); }).observe(hv, { attributes: true, attributeFilter: ['hidden'] });
    var go = function () { setTimeout(hvSync, 400); };   // 페이지(카탈로그)가 먼저 자리를 잡은 뒤에 불러와요
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  })();
