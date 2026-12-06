  // ── 홈 배경 영상 (YouTube, 소리 없음) ──
  // 홈 화면을 처음 열 때 영상을 불러오고, 그 뒤로는 다른 화면으로 가도 지우지 않고 소리 없이 계속 재생해요(돌아오면 이어서 보여 줘요: 다시 불러오지도, 재생 표시가 뜨지도 않아요).
  // 영상이 정말 재생되는 것을 YouTube 플레이어의 메시지로 확인한 뒤에만 보여 줘요. 막힌 환경(아티팩트 등)·삽입이 허용되지 않은 영상·느린 연결이면 아무것도 바꾸지 않고 기존 배경 그대로예요.
  // 동작 줄이기 설정·데이터 절약 모드·느린 연결(2g)에서는 아예 불러오지 않아요.
  // 보여 주는 조건(hvTick 이 0.5초마다·메시지가 올 때마다 확인): 홈이 보임 · 재생 중 · 재생을 시작한 지 rvMs 가 지나고 영상 위치가 safe 초를 넘음(시작 직후 플레이어가 잠깐 띄우는 재생·일시정지 표시와 맨 앞 로고가 사라진 뒤) · 끝 구간 전.
  // 원본 영상의 2분 37초(cut=157초)부터 끝(2분 45초)까지는 보여 주지 않아요: 그 pre 초 전부터 숨기고 처음부터 다시 재생해요.
  var HV = { id: 'AVC0Xtpglh4', host: 'https://www.youtube-nocookie.com', fr: null, tm: 0, tl: 0, wait: 0, iv: 0, lp: 0, ps: -1, ct: -1, cts: 0, dur: 0, t0: 0, ok: false, shown: false, rvMs: 4500, safe: 4.5, cut: 157, pre: 1.5, rs: 0 };
  function hvAllowed() {
    if (!/^https?:$/.test(location.protocol)) return false;
    try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) {}
    try { var cn = navigator.connection; if (cn && (cn.saveData || /(^|-)2g$/.test(cn.effectiveType || ''))) return false; } catch (e) {}
    return true;
  }
  function hvCmd(fn, args) { try { if (HV.fr && HV.fr.contentWindow) HV.fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args: args || [] }), HV.host); } catch (e) {} }
  function hvNoCc() { hvCmd('unloadModule', ['captions']); hvCmd('unloadModule', ['cc']); } // 유튜브 자막은 항상 끔(계정·언어 설정으로 자막이 켜져 있어도 배경에는 띄우지 않음)
  function hvHide() { var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg'); if (bg) bg.classList.remove('on'); if (hv) hv.classList.remove('vid'); HV.shown = false; }
  function hvShow() {
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (bg && HV.fr && !hv.hidden) { bg.classList.add('on'); hv.classList.add('vid'); HV.shown = true; }
  }
  function hvStop() { // 영상을 완전히 치움(오류·15초 무응답일 때만. 다른 화면으로 가는 것만으로는 치우지 않아요)
    clearTimeout(HV.tm); clearInterval(HV.tl); clearInterval(HV.iv); clearTimeout(HV.lp);
    HV.tm = 0; HV.tl = 0; HV.iv = 0; HV.lp = 0; HV.ps = -1; HV.ct = -1; HV.cts = 0; HV.dur = 0; HV.t0 = 0; HV.ok = false; window.removeEventListener('message', hvMsg);
    if (HV.fr) { HV.fr.remove(); HV.fr = null; }
    hvHide();
  }
  function hvPos() { // 지금 영상 위치(초). 마지막 보고가 2.5초 넘게 묵었으면 알 수 없음(-1)
    if (HV.ct < 0) return -1; var a = (Date.now() - HV.cts) / 1000; if (a > 2.5) return -1;
    return HV.ct + (HV.ps === 1 ? a : 0);
  }
  function hvEnd() { return HV.dur > 6 && HV.dur - HV.pre < HV.cut ? HV.dur - HV.pre : HV.cut; }   // 영상이 더 짧아도 끝나기 전에 처리
  function hvLoop() { // 구간 끝(2분 37초)이나 영상 끝에서 처음부터 다시: 먼저 숨겨 끝 로고·시작 때 표시가 보이지 않게 하고, 다시 재생되면 같은 조건으로 보여 줘요
    if (HV.lp) return; hvHide(); HV.lp = setTimeout(function () { HV.lp = 0; }, 3000);
    HV.t0 = Date.now(); HV.ct = 0; HV.cts = Date.now(); hvCmd('seekTo', [0, true]); hvCmd('playVideo');
  }
  function hvTick() {
    var hv = document.getElementById('home-view'); if (!HV.fr || !hv) return;
    var p = hvPos(), e = hvEnd(), now = Date.now();
    if (HV.ps === 1 && p >= e) { hvLoop(); return; }
    if (HV.ok && (HV.ps === 2 || HV.ps === 5) && !hv.hidden && now - HV.rs > 3000) { HV.rs = now; hvCmd('playVideo'); }   // 브라우저가 멈춰 둔 영상은 다시 재생
    var ok = !hv.hidden && HV.ps === 1 && p >= HV.safe && p < e - HV.pre && now - HV.t0 >= HV.rvMs;
    if (ok) { if (!HV.shown) hvShow(); } else if (HV.shown) hvHide();
  }
  function hvSet(n) {
    if ((n === 1 || n === 3) && HV.ps !== 1 && HV.ps !== 3) HV.t0 = Date.now();   // 멈춤·끝·처음 상태에서 재생이 시작됨: 이때부터 플레이어 표시가 사라질 때까지 기다림
    HV.ps = n;
    if (n === 1) { HV.ok = true; clearTimeout(HV.tm); HV.tm = 0; hvCmd('mute'); hvNoCc(); }
    if (n === 0) hvLoop();
  }
  function hvMsg(e) {
    if (!HV.fr || e.origin !== HV.host || e.source !== HV.fr.contentWindow) return;
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!d || typeof d !== 'object') return;
    if (HV.tl) { clearInterval(HV.tl); HV.tl = 0; }          // 플레이어가 답했으니 더 부르지 않음
    if (d.event === 'onReady') { hvCmd('mute'); hvNoCc(); hvCmd('playVideo'); return; }
    if (d.event === 'onError') { hvStop(); return; }          // 이 영상은 삽입할 수 없어요(비공개·삽입 금지 등)
    if (d.event === 'onStateChange') { if (typeof d.info !== 'number') return; hvSet(d.info); }
    else if (d.event === 'infoDelivery' && d.info && typeof d.info === 'object') {
      var i = d.info;
      if (typeof i.duration === 'number') HV.dur = i.duration;
      if (typeof i.currentTime === 'number') { HV.ct = i.currentTime; HV.cts = Date.now(); }
      if (typeof i.playerState === 'number') hvSet(i.playerState);
    } else return;
    hvTick();
  }
  function hvStart() {
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (HV.fr || !bg || hv.hidden || !hvAllowed()) return;
    var q = 'autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0&enablejsapi=1';
    try { if (/^https?:/.test(location.origin)) q += '&origin=' + encodeURIComponent(location.origin); } catch (e) {}
    var fr = document.createElement('iframe');
    fr.title = '배경 영상(소리 없음)'; fr.tabIndex = -1; fr.setAttribute('aria-hidden', 'true'); fr.setAttribute('inert', ''); fr.setAttribute('allow', 'autoplay; encrypted-media'); fr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); fr.setAttribute('loading', 'eager');
    fr.src = HV.host + '/embed/' + HV.id + '?' + q;
    HV.fr = fr; HV.ps = -1; HV.ct = -1; HV.ok = false; window.addEventListener('message', hvMsg); bg.appendChild(fr);
    var ping = function () { try { fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), HV.host); } catch (e) {} };
    fr.addEventListener('load', function () { ping(); var n = 0; HV.tl = setInterval(function () { if (++n > 20 || HV.fr !== fr) { clearInterval(HV.tl); HV.tl = 0; return; } ping(); }, 500); });
    HV.iv = setInterval(hvTick, 500);
    HV.tm = setTimeout(function () { if (HV.fr === fr && !HV.ok) hvStop(); }, 15000);                  // 15초 안에 재생이 확인되지 않으면 치움
  }
  function hvSync() { // 홈이 보이면: 아직 없으면 불러오고, 이미 있으면 이어서 보여 줌 / 다른 화면이면: 영상은 계속 재생하고 화면에서만 감춤
    var hv = document.getElementById('home-view'); if (!hv) return;
    if (hv.hidden) { hvHide(); return; }
    if (HV.fr) { hvTick(); return; }
    if (!HV.wait) { HV.wait = setTimeout(function () { HV.wait = 0; hvStart(); }, 600); }
  }
  (function () {
    var hv = document.getElementById('home-view'); if (!hv || !window.MutationObserver) return;
    new MutationObserver(function () { hvSync(); }).observe(hv, { attributes: true, attributeFilter: ['hidden'] });
    var go = function () { setTimeout(hvSync, 400); };   // 페이지(카탈로그)가 먼저 자리를 잡은 뒤에 불러와요
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  })();
