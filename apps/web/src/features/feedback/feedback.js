(function () {
  // 건의사항: 홈 옆 바로가기 맨 아래 칸(#feedback-open)을 누르면 작은 모달이 떠요. 여닫는 방식은 전체 메뉴 시트(nav-menu.js)와 같아요.
  // 서버가 따로 없어서, 메일 앱으로 바로 연결하는 mailto 는 보조 수단으로만 써요(아티팩트 미리보기 등 일부 화면에서는
  // 페이지가 깨질 수 있어 믿을 수 없어요 — board-kit.js 의 '복사' 버튼과 같은 방식으로, 클립보드 복사를 기본으로 해요).
  var EMAIL = 'swips0621@gmail.com';
  var sheet = document.getElementById('feedback-sheet'), openBtn = document.getElementById('feedback-open');
  if (!sheet || !openBtn) return;
  var closeBtn = document.getElementById('feedback-close'), cancelBtn = document.getElementById('feedback-cancel');
  var sendBtn = document.getElementById('feedback-send'), mailtoBtn = document.getElementById('feedback-mailto');
  var copyEmailBtn = document.getElementById('feedback-copy-email'), msg = document.getElementById('fb-msg');
  var tiInput = document.getElementById('fb-ti'), dsInput = document.getElementById('fb-ds'), cnt = document.getElementById('fb-cnt');
  var fallback = document.getElementById('fb-fallback'), catGroup = document.getElementById('fb-cat'), cat = '오류 제보';
  var b = document.body;
  var behind = [document.getElementById('site-header'), document.getElementById('site-main'), document.getElementById('site-footer'), document.getElementById('home-view')];
  function setMsg(t, ok) { if (!msg) return; msg.className = 'cm-msg' + (ok ? ' ok' : ''); msg.textContent = t || ''; }
  function showFallback(text) {
    if (!fallback) return; fallback.value = text; fallback.hidden = false;
    fallback.focus(); fallback.select();
  }
  function copy(text, onOk, onFail) {
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject(0)).then(onOk, onFail);
  }
  function set(on, back) {
    var was = !sheet.hidden;
    sheet.hidden = !on; b.classList.toggle('sheet-open', on);
    openBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    behind.forEach(function (el) { if (el) el.inert = on; });
    if (on && !was) { setMsg(''); if (fallback) fallback.hidden = true; if (tiInput) tiInput.focus(); }
    if (!on && was && back !== false) openBtn.focus();
  }
  openBtn.addEventListener('click', function (ev) { ev.preventDefault(); set(true); });
  if (closeBtn) closeBtn.addEventListener('click', function () { set(false); });
  if (cancelBtn) cancelBtn.addEventListener('click', function () { set(false); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) set(false); });
  window.addEventListener('hashchange', function () { if (!sheet.hidden) set(false, false); });
  document.addEventListener('keydown', function (e) {
    if (sheet.hidden) return;
    if (e.key === 'Escape') { set(false); return; }
    if (e.key === 'Tab') {
      var f = Array.prototype.slice.call(sheet.querySelectorAll('button, input, textarea')).filter(function (el) { return !el.disabled && !el.hidden; });
      if (!f.length) return;
      var i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });
  if (catGroup) catGroup.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.gal-chip'); if (!btn) return;
    cat = btn.getAttribute('data-cat') || cat;
    Array.prototype.forEach.call(catGroup.children, function (c) { var on = c === btn; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  });
  if (dsInput && cnt) dsInput.addEventListener('input', function () {
    var n = dsInput.value.length; cnt.textContent = n + ' / 300'; cnt.classList.toggle('over', n >= 300);
  });
  if (copyEmailBtn) copyEmailBtn.addEventListener('click', function () {
    copy(EMAIL, function () { setMsg('이메일 주소를 복사했어요.', true); }, function () { showFallback(EMAIL); setMsg('자동 복사에 실패했어요. 아래 선택된 주소를 직접 복사해 주세요.'); });
  });
  // 제목·내용을 확인하고, 보낼 글(수신 주소·분류·제목·내용)을 한 덩어리로 만들어요. 모자라면 null.
  function compose() {
    var ti = (tiInput.value || '').trim(), ds = (dsInput.value || '').trim();
    if (!ti) { setMsg('제목을 입력해 주세요.'); tiInput.focus(); return null; }
    if (!ds) { setMsg('내용을 입력해 주세요.'); dsInput.focus(); return null; }
    return {
      ti: ti, ds: ds,
      subject: '[건의사항] [' + cat + '] ' + ti,
      text: '받는 사람: ' + EMAIL + '\n분류: ' + cat + '\n제목: ' + ti + '\n\n' + ds
    };
  }
  if (sendBtn) sendBtn.addEventListener('click', function () {
    var o = compose(); if (!o) return;
    copy(o.text, function () { setMsg('복사했어요. 이메일 앱을 열어 ' + EMAIL + ' 앞으로 붙여넣어 보내 주세요.', true); },
      function () { showFallback(o.text); setMsg('자동 복사에 실패했어요. 아래 내용을 직접 선택해 복사해 주세요.'); });
  });
  if (mailtoBtn) mailtoBtn.addEventListener('click', function () {
    var o = compose(); if (!o) return;
    var href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(o.subject) + '&body=' + encodeURIComponent('분류: ' + cat + '\n제목: ' + o.ti + '\n\n' + o.ds);
    try {
      var a = document.createElement('a'); a.href = href; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {}
    setMsg('메일 앱이 열렸다면 내용을 확인하고 보내 주세요. 열리지 않으면 복사하기를 눌러 주세요.');
  });
})();
