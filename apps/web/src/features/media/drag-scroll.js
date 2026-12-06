
  // PC: 영상 모음 · 스킨 목록을 마우스로 끌어서 좌우로 이동
  (function () {
    var el = null, sx = 0, sl = 0, moved = false, lastList = null, until = 0;   // until: 끌기가 끝난 직후 한 번 따라오는 클릭만 막는 시한
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      var l = e.target.closest && e.target.closest('.media-list'); if (!l) return;
      el = l; sx = e.clientX; sl = l.scrollLeft; moved = false;
    });
    document.addEventListener('pointermove', function (e) {
      if (!el) return;
      var dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add('dragging'); }
      if (moved) { el.scrollLeft = sl - dx; e.preventDefault(); }
    });
    function end() {
      if (!el) return; var l = el; el = null;
      if (moved) {
        lastList = l; until = Date.now() + 300; moved = false;
        var cur = l.scrollLeft; l.classList.remove('dragging');
        // 가장 가까운 칸으로 부드럽게 맞춤
        var best = null, bd = 1e9;
        Array.prototype.forEach.call(l.children, function (ch) { var d = Math.abs(ch.offsetLeft - l.offsetLeft - cur); if (d < bd) { bd = d; best = ch; } });
        if (best) l.scrollTo({ left: best.offsetLeft - l.offsetLeft, behavior: 'smooth' });
      }
    }
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', function () { end(); until = 0; });   // 입력이 취소되면 따라오는 클릭이 없으니 억제도 없음
    // 끌고 난 직후(같은 제스처의 클릭)에만 영상 재생/크게 보기를 막고, 그 뒤의 다른 클릭은 그대로 둠
    document.addEventListener('click', function (e) {
      var hit = until && Date.now() < until && lastList && e.target.closest && lastList.contains(e.target); until = 0;
      if (hit) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  })();

  // 유튜브 링크 복사 (새 탭 열기가 막히는 환경 대비)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.vcopy'); if (!b) return;
    var u = b.getAttribute('data-copy'), done = function () { var o = b.textContent; b.textContent = '복사됨!'; setTimeout(function () { b.textContent = o; }, 1500); };
    var fail = function () { // 복사가 안 된 환경: 성공이라고 알리지 않고, 직접 복사할 수 있게 주소를 선택된 상태로 보여 줌
      var o = b.textContent; b.textContent = '복사 안 됨'; setTimeout(function () { b.textContent = o; }, 2200);
      if (b.nextElementSibling && b.nextElementSibling.classList.contains('vcopy-url')) return;
      var i = document.createElement('input'); i.type = 'text'; i.readOnly = true; i.value = u; i.className = 'vcopy-url'; i.setAttribute('aria-label', '영상 주소(직접 복사)'); i.style.cssText = 'width:100%;margin-top:6px;font:inherit;font-size:.8rem;padding:4px 6px;box-sizing:border-box';
      b.insertAdjacentElement('afterend', i); i.focus(); i.select();
    };
    var fb = function () { var t = document.createElement('textarea'), ok = false; t.value = u; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) {} t.remove(); if (ok) done(); else fail(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, fb); else fb();
  });

  // 영상 모음 필터: 전체 / 롱폼 / 숏츠
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.mv-tabs button'); if (!b) return;
    var box = b.closest('.media-body'), f = b.getAttribute('data-vf'), n = 0;
    Array.prototype.forEach.call(box.querySelectorAll('.mv-tabs button'), function (x) { x.classList.toggle('on', x === b); });
    var list = box.querySelector('.media-list'), items = list.querySelectorAll('.mv[data-kind]');
    Array.prototype.forEach.call(items, function (m) { var show = f === 'all' || m.getAttribute('data-kind') === f; m.hidden = !show; if (show) n++; });
    var emp = list.querySelector('.mv:not([data-kind])');
    box.querySelector('.mv-none').hidden = !(items.length && n === 0);
    list.hidden = items.length > 0 && n === 0; box.querySelector('.m-arrow.prev').hidden = box.querySelector('.m-arrow.next').hidden = list.hidden;
    list.classList.toggle('fixh', f === 'all');
    list.scrollLeft = 0;
  });
  // 스킨 성별 필터: 여성 / 남성
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.sk-tabs button[data-sg]'); if (!b) return; // 스킨 성별 탭만(육성 탭은 data-gw 로 따로 처리)
    var box = b.closest('.media-body'), g = b.getAttribute('data-sg'); if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('.sk-tabs button[data-sg]'), function (x) { x.classList.toggle('on', x === b); });
    Array.prototype.forEach.call(box.querySelectorAll('.mv[data-sg]'), function (m) { m.hidden = m.getAttribute('data-sg') !== g; });
    var ml = box.querySelector('.media-list'); if (ml) ml.scrollLeft = 0;
  });
