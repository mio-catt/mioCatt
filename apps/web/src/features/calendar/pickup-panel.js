  // ===== 픽업 일정 (홈 사이드 패널): 캘린더 데이터(CALD)에서 "아직 끝나지 않은" 캐릭터 픽업만 모아 시작일순으로 보여줘요 =====
  // 캐릭터를 못 찾아도(예고만 있고 아직 등록 전) 제목·이름은 그대로 보여 줘요. bnFind/bnWhen/bnD/bnToday 는 banner-render.js·banner-today.js 의 전역 함수를 그대로 써요.
  function pickupItems(max) {
    var t = bnToday(), out = [];
    Object.keys(CALD).sort().forEach(function (v) {
      (CALD[v].ev || []).forEach(function (x) {
        if (x[0] !== 'c') return;
        var st = x[2], en = x[3];
        if (bnD(en) < t) return; // 이미 끝난 픽업은 빼요
        var ch = typeof bnFind === 'function' ? bnFind(x[1]) : null;
        var m = /\(([^)]+)\)\s*$/.exec(x[1]);
        out.push({ ver: v, startDay: bnD(st), title: x[1].replace(/\s*\(.*$/, ''), name: ch ? ch.name : (m ? m[1] : x[1]), ch: ch, when: bnWhen(st, en, t) });
      });
    });
    out.sort(function (a, b) { return a.startDay - b.startDay; });
    return out.slice(0, max || 4);
  }
  function pickupRow(it) {
    // 디자인 시스템의 ScheduleRow: 원형 아바타, 속성 색(--tone) 바탕 위에 얼굴만 자른 작은 그림(없으면 전체 그림이라도, 그것도 없으면 색만).
    // 얼굴 그림은 목록 카드와 같은 FACE_TH 미리 자른 파일을 그대로 써요(characters/list.js 의 faceThumb).
    var c = it.ch, el = c && c.element, tone = (typeof EMV !== 'undefined' && el && EMV[el]) || '#6a7080';
    var src = c ? (c.listImage || c.image) : '', ok = /^(\/_blob\/|assets\/|data:image\/)/.test(src || '');
    var face = ok && typeof faceThumb === 'function' ? faceThumb(src) : '', img = face || (ok ? src : '');
    var art = '<span class="pu-art" style="--tone:' + esc(tone) + '">' + (img ? '<img loading="lazy" decoding="async" src="' + esc(img) + '" alt="">' : '') + '</span>';
    var href = it.ch ? charHash(it.ch) : rtHash('calendar');
    return '<a class="pu-row" href="' + esc(href) + '">' + art +
      '<span class="pu-txt"><b class="pu-title">' + esc(it.title) + '</b><span class="pu-name">' + esc(it.name) + '</span></span>' +
      '<span class="pu-when">' + it.when + '</span></a>';
  }
  function renderPickup() {
    var box = document.getElementById('pickup-panel'); if (!box) return;
    var items = pickupItems(4);
    if (!items.length) { box.hidden = true; return; }
    var ver = items[items.length - 1].ver;
    box.hidden = false;
    box.innerHTML = '<div class="pu-head"><h3><i class="pu-mark" aria-hidden="true"></i>픽업 일정<em class="pu-ver">VER. ' + esc(ver) + '</em></h3>' +
      '<a class="pu-all" href="' + rtHash('calendar') + '">전체보기 →</a></div>' +
      '<div class="pu-list">' + items.map(pickupRow).join('') + '</div>';
  }
  window.__pickup = renderPickup;
