(function () {
  var b = document.body, nav = document.getElementById('site-nav');
  var mq = window.matchMedia('(max-width: 800px)'), hm = nav.querySelector('.has-menu'), mb = hm.querySelector('.menu-btn'), burger = document.getElementById('nav-open'), closeBtn = document.getElementById('nav-close');
  var behind = [document.getElementById('site-main'), document.getElementById('home-view')];
  function setSub(on) { hm.classList.toggle('open', on); mb.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) hm.classList.remove('esc'); }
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
  mb.addEventListener('click', function () { setSub(!hm.classList.contains('open')); });
  hm.addEventListener('mouseleave', function () { hm.classList.remove('esc'); });
  hm.addEventListener('focusout', function (e) { if (!mq.matches && !hm.contains(e.relatedTarget)) setSub(false); }); // 데스크톱: 초점이 메뉴 밖으로 나가면 닫기
  document.addEventListener('click', function (e) { if (!mq.matches && hm.classList.contains('open') && !hm.contains(e.target)) setSub(false); });
  nav.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a'); if (a) { setNav(false, false); if (!mq.matches) { setSub(false); hm.classList.add('esc'); } } }); // 이동한 뒤에는 마우스가 올라와 있어도 메뉴를 접음
  window.addEventListener('hashchange', function () { setNav(false, false); });
  var onMq = function () { setNav(false, false); setSub(false); hm.classList.remove('esc'); }; // 화면 크기 구간이 바뀌면 열린 메뉴 상태를 모두 초기화
  if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (b.classList.contains('nav-open')) { setNav(false); return; }
    if (hm.classList.contains('open') || hm.matches(':hover')) { var had = hm.contains(document.activeElement); setSub(false); hm.classList.add('esc'); if (had) mb.focus(); }
  });
})();
