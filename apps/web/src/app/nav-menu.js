(function () {
  var b = document.body, nav = document.getElementById('site-nav');
  // 드롭다운 메뉴(.has-menu)는 여러 개예요(유틸리티·사이트맵). 한 번에 하나만 열리고, 각각 같은 접근성 규칙을 따릅니다.
  var mq = window.matchMedia('(max-width: 800px)'), menus = [].slice.call(nav.querySelectorAll('.has-menu')), burger = document.getElementById('nav-open'), closeBtn = document.getElementById('nav-close');
  var behind = [document.getElementById('site-main'), document.getElementById('site-footer'), document.getElementById('home-view')];
  function btnOf(hm) { return hm.querySelector('.menu-btn'); }
  function setSub(hm, on) { hm.classList.toggle('open', on); btnOf(hm).setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) hm.classList.remove('esc'); }
  function closeOthers(keep) { menus.forEach(function (m) { if (m !== keep && m.classList.contains('open')) setSub(m, false); }); }
  function closeAll() { menus.forEach(function (m) { setSub(m, false); m.classList.remove('esc'); }); }
  function setNav(on, back) { // back=false: 링크 이동·화면 크기 변화처럼 초점을 옮기지 않아야 할 때
    var was = b.classList.contains('nav-open'); b.classList.toggle('nav-open', on);
    if (burger) burger.setAttribute('aria-expanded', on ? 'true' : 'false');
    behind.forEach(function (el) { if (el) el.inert = !!(on && mq.matches); }); // 드로어가 열려 있는 동안 뒤 화면으로 Tab 이동 금지
    if (on && !was && closeBtn) closeBtn.focus();
    if (!on && was && back !== false && burger) burger.focus();
  }
  burger.addEventListener('click', function () { setNav(true); });
  closeBtn.addEventListener('click', function () { setNav(false); });
  document.getElementById('nav-scrim').addEventListener('click', function () { setNav(false); });
  menus.forEach(function (hm) {
    var mb = btnOf(hm);
    mb.addEventListener('click', function () { var on = !hm.classList.contains('open'); if (on) closeOthers(hm); setSub(hm, on); });
    hm.addEventListener('mouseenter', function () { if (!mq.matches) closeOthers(hm); }); // 데스크톱: 다른 메뉴로 마우스를 옮기면 먼저 연 메뉴는 접음
    hm.addEventListener('mouseleave', function () { hm.classList.remove('esc'); });
    hm.addEventListener('focusout', function (e) { if (!mq.matches && !hm.contains(e.relatedTarget)) setSub(hm, false); }); // 데스크톱: 초점이 메뉴 밖으로 나가면 닫기
  });
  document.addEventListener('click', function (e) { if (mq.matches) return; menus.forEach(function (hm) { if (hm.classList.contains('open') && !hm.contains(e.target)) setSub(hm, false); }); });
  nav.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a'); if (a) { setNav(false, false); if (!mq.matches) menus.forEach(function (hm) { setSub(hm, false); if (hm.contains(a)) hm.classList.add('esc'); }); } }); // 이동한 뒤에는 마우스가 올라와 있어도 메뉴를 접음
  window.addEventListener('hashchange', function () { setNav(false, false); });
  var onMq = function () { setNav(false, false); closeAll(); }; // 화면 크기 구간이 바뀌면 열린 메뉴 상태를 모두 초기화
  if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (b.classList.contains('nav-open')) { setNav(false); return; }
    menus.forEach(function (hm) {
      if (hm.classList.contains('open') || hm.matches(':hover')) { var had = hm.contains(document.activeElement); setSub(hm, false); hm.classList.add('esc'); if (had) btnOf(hm).focus(); }
    });
  });
})();
