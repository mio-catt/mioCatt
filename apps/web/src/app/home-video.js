  // ── 홈 배경 영상 (YouTube, 소리 없음) ──
  // 홈 화면이 보일 때만 영상을 불러오고(다른 화면으로 가면 바로 치워 데이터·배터리를 아껴요), 소리는 처음부터 끄고 켜지 않아요.
  // 영상이 정말 재생되는 것을 YouTube 플레이어의 메시지로 확인한 뒤에만 보여 줘요. 막힌 환경(아티팩트 등)·삽입이 허용되지 않은 영상·느린 연결이면 아무것도 바꾸지 않고 기존 배경 그대로예요.
  // 동작 줄이기 설정·데이터 절약 모드·느린 연결(2g)에서는 아예 불러오지 않아요.
  var HV = { id: 'AVC0Xtpglh4', host: 'https://www.youtube-nocookie.com', fr: null, tm: 0, tl: 0, wait: 0 };
  function hvAllowed() {
    if (!/^https?:$/.test(location.protocol)) return false;
    try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) {}
    try { var cn = navigator.connection; if (cn && (cn.saveData || /(^|-)2g$/.test(cn.effectiveType || ''))) return false; } catch (e) {}
    return true;
  }
  function hvCmd(fn, args) { try { if (HV.fr && HV.fr.contentWindow) HV.fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args: args || [] }), HV.host); } catch (e) {} }
  function hvNoCc() { hvCmd('unloadModule', ['captions']); hvCmd('unloadModule', ['cc']); } // 유튜브 자막은 항상 끔(계정·언어 설정으로 자막이 켜져 있어도 배경에는 띄우지 않음)
  function hvStop() {
    clearTimeout(HV.tm); clearInterval(HV.tl); HV.tm = 0; HV.tl = 0; window.removeEventListener('message', hvMsg);
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (HV.fr) { HV.fr.remove(); HV.fr = null; }
    if (bg) bg.classList.remove('on'); if (hv) hv.classList.remove('vid');
  }
  function hvShow() {
    clearTimeout(HV.tm); HV.tm = 0; clearInterval(HV.tl); HV.tl = 0;
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (bg && HV.fr) { bg.classList.add('on'); hv.classList.add('vid'); }
  }
  function hvMsg(e) {
    if (!HV.fr || e.origin !== HV.host || e.source !== HV.fr.contentWindow) return;
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!d || typeof d !== 'object') return;
    if (HV.tl) { clearInterval(HV.tl); HV.tl = 0; }          // 플레이어가 답했으니 더 부르지 않음
    if (d.event === 'onReady') { hvCmd('mute'); hvNoCc(); hvCmd('playVideo'); return; }
    if (d.event === 'onError') { hvStop(); return; }          // 이 영상은 삽입할 수 없어요(비공개·삽입 금지 등)
    if (d.event === 'onStateChange' && d.info === 1) { hvCmd('mute'); hvNoCc(); hvShow(); return; }
    if (d.event === 'infoDelivery' && d.info && d.info.playerState === 1) { hvCmd('mute'); hvNoCc(); hvShow(); }
  }
  function hvStart() {
    var hv = document.getElementById('home-view'), bg = hv && hv.querySelector('.home-bg');
    if (HV.fr || !bg || hv.hidden || !hvAllowed()) return;
    var q = 'autoplay=1&mute=1&controls=0&loop=1&playlist=' + HV.id + '&playsinline=1&rel=0&modestbranding=1&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0&enablejsapi=1';
    try { if (/^https?:/.test(location.origin)) q += '&origin=' + encodeURIComponent(location.origin); } catch (e) {}
    var fr = document.createElement('iframe');
    fr.title = '배경 영상(소리 없음)'; fr.tabIndex = -1; fr.setAttribute('aria-hidden', 'true'); fr.setAttribute('allow', 'autoplay; encrypted-media'); fr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); fr.setAttribute('loading', 'eager');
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
