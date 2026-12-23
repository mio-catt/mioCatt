(function () {
  // 건의사항: 홈 옆 바로가기 맨 아래 칸(#feedback-open)을 누르면 작은 모달이 떠요. 여닫는 방식은 전체 메뉴 시트(nav-menu.js)와 같아요.
  // 서버가 따로 없는 정적 사이트라, Web3Forms(무료 폼 전송 서비스)로 바로 보내요. access_key 는 공개용 키라
  // 코드에 있어도 안전하고(받는 이메일은 Web3Forms 쪽 설정에만 있어서 이 코드에는 전혀 나오지 않아요), 누가 보내든
  // 받는 주소는 Web3Forms 대시보드에 설정해 둔 이메일 하나로만 가요.
  var ACCESS_KEY = '00affc36-0864-4a50-aa24-9438f01b4270';
  // 백업 저장: Web3Forms 가 스팸으로 조용히 거르는 경우(2026-12-23~)를 대비해, 같은 내용을 중계 Worker 에도
  // 동시에 보내 둬요(실패해도 화면엔 영향 없음 — Web3Forms 결과만으로 성공/실패를 판단해요). 댓글 시스템과 같은 주소.
  var CM_API = 'https://nte-comments.sinjehin.workers.dev';
  var sheet = document.getElementById('feedback-sheet'), openBtn = document.getElementById('feedback-open');
  if (!sheet || !openBtn) return;
  var closeBtn = document.getElementById('feedback-close'), cancelBtn = document.getElementById('feedback-cancel');
  var sendBtn = document.getElementById('feedback-send'), msg = document.getElementById('fb-msg');
  var copyBtn = document.getElementById('fb-copy'), copyResetTimer;
  var tiInput = document.getElementById('fb-ti'), dsInput = document.getElementById('fb-ds'), cnt = document.getElementById('fb-cnt');
  var catGroup = document.getElementById('fb-cat'), cat = '오류 제보';
  var form = document.getElementById('fb-form'), received = document.getElementById('fb-received');
  var thanks = document.getElementById('fb-thanks'), closeTimer;
  var b = document.body, sending = false;
  var behind = [document.getElementById('site-header'), document.getElementById('site-main'), document.getElementById('site-footer'), document.getElementById('home-view')];
  function setMsg(t) { if (msg) msg.textContent = t || ''; }
  function setSending(on) {
    sending = on;
    sendBtn.disabled = tiInput.readOnly = dsInput.readOnly = on;
    catGroup.closest('fieldset').disabled = on;
    setMsg(on ? '보내는 중…' : '');
    if (on && copyBtn) { copyBtn.hidden = true; copyBtn.textContent = '건의 내용 복사하기'; }
  }
  function showReceipt() {
    if (copyBtn) copyBtn.hidden = true;
    tiInput.value = dsInput.value = '';
    cnt.textContent = '0 / 300';
    cnt.classList.remove('over');
    catGroup.querySelector('button').click();
    if (sheet.hidden) return;
    form.hidden = true;
    received.hidden = false;
    sheet.setAttribute('aria-describedby', 'fb-thanks');
    thanks.focus();
    closeTimer = window.setTimeout(function () { set(false); }, 2500);
  }
  function set(on, back) {
    var was = !sheet.hidden;
    sheet.hidden = !on; b.classList.toggle('sheet-open', on);
    openBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    behind.forEach(function (el) { if (el) el.inert = on; });
    if (!on) {
      window.clearTimeout(closeTimer);
      form.hidden = false;
      received.hidden = true;
      sheet.setAttribute('aria-describedby', 'fb-lead');
    } else if (!was) {
      if (!sending) setMsg('');
      if (copyBtn) copyBtn.hidden = true;
      form.scrollTop = 0;
      tiInput.focus();
    }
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
      var f = Array.prototype.slice.call(sheet.querySelectorAll('button, input, textarea')).filter(function (el) { return !el.matches(':disabled') && !el.closest('[hidden]'); });
      if (!f.length) return;
      var i = f.indexOf(document.activeElement);
      if (f.length === 1) { f[0].focus(); e.preventDefault(); return; }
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
    if (sending || form.hidden || sheet.hidden) return;
    var ti = (tiInput.value || '').trim(), ds = (dsInput.value || '').trim();
    if (!ti) { setMsg('제목을 입력해 주세요.'); tiInput.focus(); return; }
    if (!ds) { setMsg('내용을 입력해 주세요.'); dsInput.focus(); return; }
    setSending(true);
    if (CM_API) {
      try {
        fetch(CM_API + '/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ti: ti, cat: cat, ds: ds })
        }).catch(function () {});
      } catch (e) {}
    }
    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: ACCESS_KEY,
        subject: '[NTE World 건의사항] [' + cat + '] ' + ti,
        from_name: 'NTE World 건의사항',
        botcheck: false,
        '제목': ti, '분류': cat, '내용': ds
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, json: j }; });
    }).then(function (res) {
      setSending(false);
      if (res.ok && res.json && res.json.success === true) {
        showReceipt();
      } else {
        setMsg('전송에 실패했어요. 잠시 후 다시 시도해 주세요.');
        if (copyBtn) copyBtn.hidden = false;
      }
    }, function () {
      setSending(false);
      setMsg('전송에 실패했어요(네트워크 문제일 수 있어요). 잠시 후 다시 시도해 주세요.');
      if (copyBtn) copyBtn.hidden = false;
    });
  });
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var text = '[' + cat + '] ' + (tiInput.value || '').trim() + '\n\n' + (dsInput.value || '').trim();
    function ok() {
      copyBtn.textContent = '복사했어요!';
      window.clearTimeout(copyResetTimer);
      copyResetTimer = window.setTimeout(function () { copyBtn.textContent = '건의 내용 복사하기'; }, 2000);
    }
    function fail() { setMsg('복사에 실패했어요. 직접 선택해서 복사해 주세요.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fail);
    } else {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        var done = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        done ? ok() : fail();
      } catch (e) { fail(); }
    }
  });
})();
