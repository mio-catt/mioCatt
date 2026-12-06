  // ── 홈 배경 영상 (YouTube, 소리 없음) ──
  // 홈 화면이 보일 때만 영상을 불러오고(다른 화면으로 가면 바로 치워 데이터·배터리를 아껴요), 소리는 처음부터 끄고 켜지 않아요.
  // 영상이 정말 재생되는 것을 YouTube 플레이어의 메시지로 확인한 뒤에만 보여 줘요. 막힌 환경(아티팩트 등)·삽입이 허용되지 않은 영상·느린 연결이면 아무것도 바꾸지 않고 기존 배경 그대로예요.
  // 동작 줄이기 설정·데이터 절약 모드·느린 연결(2g)에서는 아예 불러오지 않아요.
  var HV = { id: 'AVC0Xtpglh4', host: 'https://www.youtube-nocookie.com', fr: null, tm: 0, tl: 0, wait: 0, rv: 0, lp: 0, cw: 0, ps: -1, shown: false, rvMs: 4500, cut: 157, pre: 1.5 };
  // 원본 영상의 2분 37초(157초)부터 끝(2분 45초)까지는 보여 주지 않아요: 그 앞에서 숨기고(pre초 전부터 서서히) 처음부터 다시 재생해요.
  function hvAllowed() {
    if (!/^https?:$/.test(location.protocol)) return false;
    try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) {}
    try { var cn = navigator.connection; if (cn && (cn.saveData || /(^|-)2g$/.test(cn.effectiveType || ''))) return false; } catch (e) {}
    return true;
  }
  function hvCmd(fn, args) { try { if (HV.fr && HV.fr.contentWindow) HV.fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args: args || [] }), HV.host); } catch (e) {} }
  function hvNoCc() { hvCmd('unloadModule', ['captions']); hvCmd('unloadModule', ['cc']); } // 유튜브 자막은 항상 끔(계정·언어 설정으로 자막이 켜져 있어도 배경에는 띄우지 않음)
  function hvStop() {
    clearTimeout(HV.tm); clearInterval(HV.tl); clearTimeout(HV.rv); clearTimeout(HV.lp); clearTimeout(HV.cw); HV.tm = 0; HV.tl = 0; HV.rv = 0; HV.lp = 0; HV.cw = 0; HV.ps = -1; HV.shown = false; window.removeEventListener('message', hvMsg);
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (HV.fr) { HV.fr.remove(); HV.fr = null; }
    if (bg) bg.classList.remove('on'); if (hv) hv.classList.remove('vid');
  }
  function hvShow() {
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (bg && HV.fr) { bg.classList.add('on'); hv.classList.add('vid'); HV.shown = true; }
  }
  function hvHide() { var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg'); if (bg) bg.classList.remove('on'); if (hv) hv.classList.remove('vid'); HV.shown = false; }
  function hvArm() { // 재생이 확인돼도 바로 보여 주지 않아요: 시작 직후 플레이어가 잠깐 띄우는 일시정지·이전/다음 버튼이 사라진 뒤(약 4.5초)에 서서히 보여 줘요
    clearTimeout(HV.tm); HV.tm = 0; clearInterval(HV.tl); HV.tl = 0;
    if (HV.rv || HV.shown) return;
    HV.rv = setTimeout(function () { HV.rv = 0; hvShow(); }, HV.rvMs);
  }
  function hvLoop() { // 구간 끝(2분 37초)이나 영상 끝에서 처음부터 다시: 먼저 숨겨 끝 로고·시작 때 버튼 표시가 보이지 않게 하고, 다시 재생이 확인되면 같은 방식으로 보여 줘요
    if (HV.lp) return; hvHide(); clearTimeout(HV.rv); HV.rv = 0; clearTimeout(HV.cw); HV.cw = 0;
    HV.lp = setTimeout(function () { HV.lp = 0; }, 3000); hvCmd('seekTo', [0, true]); hvCmd('playVideo');
  }
  function hvMsg(e) {
    if (!HV.fr || e.origin !== HV.host || e.source !== HV.fr.contentWindow) return;
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!d || typeof d !== 'object') return;
    if (HV.tl) { clearInterval(HV.tl); HV.tl = 0; }          // 플레이어가 답했으니 더 부르지 않음
    if (d.event === 'onReady') { hvCmd('mute'); hvNoCc(); hvCmd('playVideo'); return; }
    if (d.event === 'onError') { hvStop(); return; }          // 이 영상은 삽입할 수 없어요(비공개·삽입 금지 등)
    if (d.event === 'onStateChange' && typeof d.info === 'number') { HV.ps = d.info; if (d.info !== 1) { clearTimeout(HV.cw); HV.cw = 0; } }   // 재생이 멈추거나 버퍼링 중이면 안전장치도 멈춤
    if (d.event === 'onStateChange' && d.info === 1) { hvCmd('mute'); hvNoCc(); hvArm(); return; }
    if (d.event === 'onStateChange' && d.info === 0) { hvLoop(); return; }
    var i = d.event === 'infoDelivery' ? d.info : null; if (!i) return;
    if (typeof i.playerState === 'number') { HV.ps = i.playerState; if (i.playerState !== 1) { clearTimeout(HV.cw); HV.cw = 0; } }
    if (i.playerState === 0) { hvLoop(); return; }
    var ct = i.currentTime, end = HV.cut; if (i.duration > 6 && i.duration - HV.pre < end) end = i.duration - HV.pre;   // 영상이 더 짧아도 끝나기 전에 처리
    if (typeof ct === 'number') {
      if (ct >= end) { hvLoop(); return; }                                         // 2분 37초 도달: 처음부터 다시
      if (ct >= end - HV.pre) {                                                    // 곧 도달: 미리 숨김(끝 로고·버튼 표시가 비치지 않게)
        if (HV.shown) hvHide(); clearTimeout(HV.rv); HV.rv = 0;
        if (HV.ps === 1) { clearTimeout(HV.cw); HV.cw = setTimeout(function () { HV.cw = 0; hvLoop(); }, Math.max(0, end - ct) * 1000 + 250); }   // 상태 보고가 뜸해도 놓치지 않게 안전장치
        return;
      }
      if (HV.ps === 1) { clearTimeout(HV.cw); HV.cw = setTimeout(function () { HV.cw = 0; hvLoop(); }, Math.max(0, end - ct) * 1000 + 250); }   // 보고가 끊겨도 그 시각에 처음으로
      else { clearTimeout(HV.cw); HV.cw = 0; }
    }
    if (i.playerState === 1) { hvCmd('mute'); hvNoCc(); hvArm(); }
  }
  function hvStart() {
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (HV.fr || !bg || hv.hidden || !hvAllowed()) return;
    var q = 'autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0&enablejsapi=1';
    try { if (/^https?:/.test(location.origin)) q += '&origin=' + encodeURIComponent(location.origin); } catch (e) {}
    var fr = document.createElement('iframe');
    fr.title = '배경 영상(소리 없음)'; fr.tabIndex = -1; fr.setAttribute('aria-hidden', 'true'); fr.setAttribute('inert', ''); fr.setAttribute('allow', 'autoplay; encrypted-media'); fr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); fr.setAttribute('loading', 'eager');
    fr.src = HV.host + '/embed/' + HV.id + '?' + q;
    HV.fr = fr; window.addEventListener('message', hvMsg); bg.appendChild(fr);
    var ping = function () { try { fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), HV.host); } catch (e) {} };
    fr.addEventListener('load', function () { ping(); var n = 0; HV.tl = setInterval(function () { if (++n > 20 || HV.fr !== fr) { clearInterval(HV.tl); HV.tl = 0; return; } ping(); }, 500); });
    HV.tm = setTimeout(function () { if (HV.fr === fr) hvStop(); }, 15000);                  // 15초 안에 재생이 확인되지 않으면 치움
  }
  function hvSync() { var hv = document.getElementById('home-view'); if (!hv) return; if (hv.hidden) hvStop(); else if (!HV.fr && !HV.wait) { HV.wait = setTimeout(function () { HV.wait = 0; hvStart(); }, 600); } }
  (function () {
    var hv = document.getElementById('home-view'); if (!hv || !window.MutationObserver) return;
    new MutationObserver(function () { hvSync(); }).observe(hv, { attributes: true, attributeFilter: ['hidden'] });
    var go = function () { setTimeout(hvSync, 400); };   // 페이지(카탈로그)가 먼저 자리를 잡은 뒤에 불러와요
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  })();
