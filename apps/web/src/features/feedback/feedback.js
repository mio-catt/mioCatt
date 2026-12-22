(function () {
  // 건의사항: 홈 옆 바로가기 맨 아래 칸(#feedback-open)을 누르면 작은 모달이 떠요. 여닫는 방식은 전체 메뉴 시트(nav-menu.js)와 같아요.
  // 서버 없이 메일 앱으로 바로 보내요(mailto): 제목·분류·내용을 모아 제작자 이메일로 가는 메일을 만들어 줘요.
  var EMAIL = 'swips0621@gmail.com';
  var sheet = document.getElementById('feedback-sheet'), openBtn = document.getElementById('feedback-open');
  if (!sheet || !openBtn) return;
  var closeBtn = document.getElementById('feedback-close'), cancelBtn = document.getElementById('feedback-cancel');
  var sendBtn = document.getElementById('feedback-send'), msg = document.getElementById('fb-msg');
  var tiInput = document.getElementById('fb-ti'), dsInput = document.getElementById('fb-ds'), cnt = document.getElementById('fb-cnt');
  var catGroup = document.getElementById('fb-cat'), cat = '오류 제보';
  var b = document.body;
  var behind = [document.getElementById('site-header'), document.getElementById('site-main'), document.getElementById('site-footer'), document.getElementById('home-view')];
  function setMsg(t, ok) { if (!msg) return; msg.className = 'cm-msg' + (ok ? ' ok' : ''); msg.textContent = t || ''; }
  function set(on, back) {
    var was = !sheet.hidden;
    sheet.hidden = !on; b.classList.toggle('sheet-open', on);
    openBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    behind.forEach(function (el) { if (el) el.inert = on; });
    if (on && !was) { setMsg(''); if (tiInput) tiInput.focus(); }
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
      var f = Array.prototype.slice.call(sheet.querySelectorAll('button, input, textarea')).filter(function (el) { return !el.disabled; });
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
  if (sendBtn) sendBtn.addEventListener('click', function () {
    var ti = (tiInput.value || '').trim(), ds = (dsInput.value || '').trim();
    if (!ti) { setMsg('제목을 입력해 주세요.'); tiInput.focus(); return; }
    if (!ds) { setMsg('내용을 입력해 주세요.'); dsInput.focus(); return; }
    var subject = '[건의사항] [' + cat + '] ' + ti;
    var body = '분류: ' + cat + '\n제목: ' + ti + '\n\n' + ds;
    var href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    setMsg('메일 앱이 열렸어요. 내용을 확인하고 보내기를 눌러 주세요.', true);
    location.href = href;
  });
})();
