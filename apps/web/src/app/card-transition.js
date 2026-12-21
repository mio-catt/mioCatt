  // ===== 카드 클릭: 카드가 점점 확대되며 상세 페이지로 =====
  $('grid').addEventListener('click', function (e) {
    var a = e.target.closest('a.mini'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var href = a.getAttribute('href'); if (!href || href.charAt(0) !== '#') return;
    e.preventDefault();
    if (__nav.t) return;   // 이미 이동 효과가 진행 중이면 무시(타이머가 겹치지 않게)
    var r = a.getBoundingClientRect(), g = document.createElement('div');
    g.className = 'zoom-ghost'; g.setAttribute('aria-hidden', 'true');
    g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
    var dim = document.createElement('div'); dim.className = 'zoom-dim'; dim.setAttribute('aria-hidden', 'true'); document.body.appendChild(dim);
    var cl = a.cloneNode(true); cl.removeAttribute('href'); cl.tabIndex = -1; g.appendChild(cl); document.body.appendChild(g);
    __nav.els = [g, dim];
    var vw = document.documentElement.clientWidth, desktop = vw > 880;
    var sc = Math.min(desktop ? 4 : 1.9, vw * .8 / r.width, innerHeight * (desktop ? .8 : .72) / r.height);
    var tx = vw / 2 - (r.left + r.width / 2), ty = innerHeight / 2 - (r.top + r.height / 2);
    g.style.transition = 'transform .4s cubic-bezier(.22,.7,.2,1), box-shadow .4s ease, opacity .3s ease';
    requestAnimationFrame(function () { requestAnimationFrame(function () { g.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + sc + ')'; g.style.boxShadow = '0 18px 50px rgba(0,0,0,.55)'; dim.style.opacity = '1'; }); });
    __nav.t = setTimeout(function () {
      __nav.t = 0; __nav.els = [];   // 여기서부터는 취소 대상이 아님(주소를 바꾸면서 효과를 서서히 지움)
      location.hash = href.slice(1); window.scrollTo(0, 0); g.style.opacity = '0'; dim.style.opacity = '0'; setTimeout(function () { g.remove(); dim.remove(); }, 380);
    }, 380);
  });

  // 다크 모드: 상단 설정 버튼에서 켜고 끌 수 있고, 선택은 이 브라우저에 기억됩니다.
  var darkToggle = $('dark-toggle');
  function applyTheme(dark) {
    if (dark) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.setAttribute('data-theme', 'light');
    darkToggle.setAttribute('aria-pressed', dark ? 'true' : 'false');
    darkToggle.querySelector('.theme-label').textContent = dark ? 'Light' : 'Dark';
  }
  var savedTheme = null;
  try { savedTheme = localStorage.getItem('theme'); } catch (e) {}
  var sysDark = false;
  try { sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
  applyTheme(savedTheme === 'dark' || (savedTheme === null && sysDark));
  darkToggle.addEventListener('click', function () {
    var dark = darkToggle.getAttribute('aria-pressed') !== 'true';
    applyTheme(dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
  });

  // 이미지 최적화: 화면 밖 이미지는 늦게 불러오고 디코딩은 비동기로
  function tuneImgs(root) {
    var im = (root || document).querySelectorAll('img:not([loading])');
    for (var i = 0; i < im.length; i++) { im[i].loading = 'lazy'; im[i].decoding = 'async'; }
  }
  try { new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.tagName === 'IMG' && !n.loading) { n.loading = 'lazy'; n.decoding = 'async'; } else tuneImgs(n); } }); }); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}

  render();
  route();
  tuneImgs();
