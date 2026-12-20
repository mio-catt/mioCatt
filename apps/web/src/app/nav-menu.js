(function () {
  // 상단 바(디자인 시스템 "NTE WORLD" Header) + 전체 메뉴 시트.
  // 오른쪽 둥근 버튼(#nav-open)을 누르면 화면이 흐려지고 시안 메뉴 시트가 떠요. 닫기: ×, 바깥 클릭, Esc, 링크 이동.
  var b = document.body, sheet = document.getElementById('nt-sheet'), open = document.getElementById('nav-open'), close = document.getElementById('nav-close');
  var behind = [document.getElementById('site-header'), document.getElementById('site-main'), document.getElementById('site-footer'), document.getElementById('home-view')];
  function first() { return sheet.querySelector('a'); }
  function set(on, back) {
    var was = !sheet.hidden;
    sheet.hidden = !on; b.classList.toggle('sheet-open', on);
    open.setAttribute('aria-expanded', on ? 'true' : 'false');
    behind.forEach(function (el) { if (el) el.inert = on; });
    if (on && !was) { var f = first(); if (f) f.focus(); }
    if (!on && was && back !== false) open.focus();
  }
  open.addEventListener('click', function () { set(true); });
  close.addEventListener('click', function () { set(false); });
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet) { set(false); return; }
    var a = e.target.closest && e.target.closest('a'); if (a) set(false, false);
  });
  window.addEventListener('hashchange', function () { if (!sheet.hidden) set(false, false); });

  // 돋보기(검색) 아이콘: 캐릭터 목록 화면으로 이동한 뒤(이미 그 화면이면 바로) 이름 검색창으로 스크롤 + 초점
  var searchIcon = document.getElementById('nav-search');
  if (searchIcon) {
    function focusCharSearch() {
      var inp = document.getElementById('char-search-input');
      if (!inp) return;
      inp.scrollIntoView({ block: 'center', behavior: 'smooth' });
      inp.focus({ preventScroll: true });
    }
    searchIcon.addEventListener('click', function (e) {
      if (typeof rtInner === 'function' && rtInner(location.hash) === 'list') { e.preventDefault(); focusCharSearch(); }
      else setTimeout(focusCharSearch, 80);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (sheet.hidden) return;
    if (e.key === 'Escape') { set(false); return; }
    if (e.key === 'Tab') { // 시트 안에서만 초점이 돌아요
      var f = [close].concat([].slice.call(sheet.querySelectorAll('.nt-sheet a'))), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });
})();
