  // ===== NAPS 지도(#NAPS) =====
  // 자료는 content/map/map.js(window.NTE_MAP), 그림은 shared/assets/map-art.js(NM_ART: 지도 id → webp)에 있고, 여기서는 그려 주고 움직이기만 해요.
  // 끌어서 이동 · 휠/핀치 확대 · 더블클릭 확대 · 키보드(방향키 · + · − · 0) · 핀(분류 단추 · 검색 · 목록) · 크게 보기, 관리자(?admin)에게는 핀 좌표를 알아내는 「좌표 찍기」.
  // 핀 좌표는 그림 왼쪽 위 = 0, 오른쪽 아래 = 100 인 퍼센트라서 그림 크기를 바꿔도 자리가 그대로예요. 모든 글자는 esc()를 거쳐요.
  (function () {
    // ---------- 보기 계산(화면과 상관없는 순수 함수; 시험 tests/web/map.test.mjs) ----------
    // 보기 v = { s: 배율(그림 한 픽셀이 화면 몇 픽셀인지), x · y: 그림 왼쪽 위 모서리가 무대(W×H) 안 어디에 놓이는지(px) }
    function num(n) { return typeof n === 'number' && isFinite(n); }
    function r2(n) { return Math.round(n * 100) / 100; }
    function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
    function fitScale(W, H, iw, ih) { return (W > 0 && H > 0 && iw > 0 && ih > 0) ? Math.min(W / iw, H / ih) : 1; }
    // 벡터 그림을 다시 그릴 자리: 지금 보이는 곳 + 사방 margin 만큼(그림 좌표), 화면 해상도(dpr)로. 픽셀 수가 cap 을 넘으면 줄여요.
    function hiRegion(v, W, H, iw, ih, dpr, cap, margin) {
      if (!v || !(v.s > 0) || !(W > 0) || !(H > 0) || !(iw > 0) || !(ih > 0)) return null;
      var mx = W / v.s * margin, my = H / v.s * margin;
      var x0 = Math.max(0, -v.x / v.s - mx), y0 = Math.max(0, -v.y / v.s - my), x1 = Math.min(iw, (W - v.x) / v.s + mx), y1 = Math.min(ih, (H - v.y) / v.s + my);
      var w = x1 - x0, h = y1 - y0; if (!(w >= 1) || !(h >= 1)) return null;
      var pw = w * v.s * dpr, ph = h * v.s * dpr, k = Math.min(1, Math.sqrt(cap / (pw * ph)));
      return { x: x0, y: y0, w: w, h: h, pw: Math.max(1, Math.round(pw * k)), ph: Math.max(1, Math.round(ph * k)) };
    }
    var BASE_PX = 2048, HI_CAP = 12e6;   // 벡터를 한 번에 그려 두는 가로 픽셀 · 다시 그릴 때 최대 픽셀 수
    function limits(W, H, iw, ih) { var f = fitScale(W, H, iw, ih); return { min: f, max: Math.max(f * 4, 4) }; }   // 가장 작게 = 그림 전체가 보일 때, 가장 크게 = 전체의 4배(그림이 커서 전체 배율이 작으면 원본 크기의 4배까지 — 가장 자세한 조각(확대 단계 6)이 화면 픽셀 1:1 로 보여요)
    function clampView(v, W, H, iw, ih) {   // 배율을 한계 안으로, 그림이 무대 밖으로 다 나가 빈 칸만 보이지 않게(그림이 무대보다 작은 쪽은 가운데)
      var lim = limits(W, H, iw, ih), s = clamp(v.s, lim.min, lim.max), w = iw * s, h = ih * s;
      return { s: s, x: w <= W ? (W - w) / 2 : clamp(v.x, W - w, 0), y: h <= H ? (H - h) / 2 : clamp(v.y, H - h, 0) };
    }
    function fitView(W, H, iw, ih) { return clampView({ s: fitScale(W, H, iw, ih), x: 0, y: 0 }, W, H, iw, ih); }
    function zoomAt(v, want, px, py, W, H, iw, ih) {   // 화면 점 (px, py) 아래의 그림 자리는 그대로 두고 배율만 바꿔요
      var lim = limits(W, H, iw, ih), s = clamp(want, lim.min, lim.max), k = s / v.s;
      return clampView({ s: s, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, W, H, iw, ih);
    }
    function toPct(v, px, py, iw, ih) {   // 화면 점 → 그림 위 퍼센트 좌표(0~100, 소수 둘째 자리까지)
      if (!(v.s > 0 && iw > 0 && ih > 0)) return { x: 0, y: 0 };
      return { x: r2(clamp((px - v.x) / (v.s * iw) * 100, 0, 100)), y: r2(clamp((py - v.y) / (v.s * ih) * 100, 0, 100)) };
    }
    function focusView(v, p, W, H, iw, ih) {   // 핀 p(x%, y%)를 무대 가운데에 놓고, 너무 멀리서 보고 있으면 전체의 3배까지 확대해요
      var lim = limits(W, H, iw, ih), s = clamp(Math.max(v.s, lim.min * 3), lim.min, lim.max);
      return clampView({ s: s, x: W / 2 - p.x / 100 * iw * s, y: H / 2 - p.y / 100 * ih * s }, W, H, iw, ih);
    }

    // ---------- 자료 ----------
    function data() { var d = window.NTE_MAP; return d && typeof d === 'object' ? d : {}; }
    function colorOk(c) { return typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c); }
    function catsAll() {
      var a = Array.isArray(data().cats) ? data().cats : [];
      return a.filter(function (c) { return c && typeof c.id === 'string' && c.id && c.n; }).map(function (c) { return { id: c.id, n: String(c.n), c: colorOk(c.c) ? c.c : '' }; });
    }
    function mapsAll() { var a = Array.isArray(data().maps) ? data().maps : []; return a.filter(function (m) { return m && typeof m.id === 'string' && m.id; }); }
    function pinsOf(m) {   // 쓸 수 있는 핀만(좌표가 0~100 · 이름 있음 · id 안 겹침; id 가 없으면 번호로)
      var seen = {}, out = [];
      (m && Array.isArray(m.pins) ? m.pins : []).forEach(function (p, i) {
        if (!p || !num(p.x) || !num(p.y) || p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100 || !p.n) return;
        var id = typeof p.id === 'string' && p.id ? p.id : 'p' + i; if (seen[id]) return; seen[id] = 1;
        out.push({ id: id, x: p.x, y: p.y, c: typeof p.c === 'string' ? p.c : '', n: String(p.n), d: p.d == null ? '' : String(p.d) });
      });
      return out;
    }
    function visibleOf(pins, on, q) {   // 끈 분류(on[id] === false)와 검색어에 안 맞는 핀은 빼요
      q = String(q || '').trim().toLowerCase();
      return pins.filter(function (p) { return on[p.c] !== false && (!q || (p.n + ' ' + p.d).toLowerCase().indexOf(q) >= 0); });
    }
    function catOf(id) { var a = catsAll(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
    function artOf(m) {   // 그림 주소(페이지 안 data 주소, 또는 사이트에서 빼낸 assets/inline/ 파일). 그 밖의 값은 쓰지 않아요
      var a = (typeof NM_ART !== 'undefined' && NM_ART) || {}, s = m ? a[m.art] : '';
      // 아티팩트(한 파일)는 용량을 아끼려고 큰 SVG 를 base64 대신 %XX 로 적은 글자로 넣어요(tools/deploy/compact_artifact.mjs). < " # 같은 글자는 %XX 로만 있어야 해요.
      return typeof s === 'string' && /^(data:image\/(webp|png|jpeg|svg\+xml);base64,|data:image\/svg\+xml;charset=utf-8,[A-Za-z0-9\-_.~!*()+\/=:;,%]+$|assets\/inline\/)/.test(s) ? s : '';
    }

    // ---------- 화면 ----------
    var NM = { map: '', built: '', v: null, fit: 0, size: null, iw: 0, ih: 0, loaded: false, on: {}, q: '', sel: '', big: false, pick: false, last: null, drag: 0, bound: false };
    var PIN_SVG = '<svg viewBox="0 0 26 34" width="26" height="34" aria-hidden="true"><path d="M13 33S2 21 2 12.5a11 11 0 0 1 22 0C24 21 13 33 13 33z" fill="currentColor" stroke="#fff" stroke-width="2"/><circle cx="13" cy="12.5" r="4.2" fill="#fff"/></svg>';
    var MAP_SVG = '<svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l13-5 14 5 13-5v31l-13 5-14-5-13 5z"/><path d="M17 6v31M31 11v31"/></svg>';
    function $n(id) { return document.getElementById(id); }
    function admin() { try { return !!(window.NTE_MAINT_API && window.NTE_MAINT_API.admin && window.NTE_MAINT_API.admin()); } catch (e) { return false; } }
    function cur() { var a = mapsAll(); for (var i = 0; i < a.length; i++) if (a[i].id === NM.map) return a[i]; return a[0] || null; }
    function pcStyle(p) { var c = catOf(p.c); return c && c.c ? '--pc:' + c.c + ';' : ''; }

    function tabsHtml(all, m) {
      if (all.length < 2) return '';
      return '<div class="nm-tabs" role="tablist" aria-label="지도">' + all.map(function (x) {
        return '<button type="button" class="chip" role="tab" data-map="' + esc(x.id) + '" aria-selected="' + (x.id === m.id ? 'true' : 'false') + '" aria-pressed="' + (x.id === m.id ? 'true' : 'false') + '">' + esc(x.name || x.id) + '</button>';
      }).join('') + '</div>';
    }
    function barHtml(pins) {
      var q = pins.length ? '<input type="search" class="pt-in nm-q" placeholder="장소 찾기" aria-label="장소 찾기" autocomplete="off" value="' + esc(NM.q) + '">' : '';
      return '<div class="nm-bar">' + q + '<div class="nm-cats" id="nm-cats" role="group" aria-label="분류"></div><div class="nm-tools">' +
        '<button type="button" class="nm-tb" data-nm="pick" hidden>좌표 찍기</button>' +
        '<button type="button" class="nm-tb" data-nm="big" aria-pressed="false">크게 보기</button></div></div>';
    }
    function emptyHtml() { return '<div class="nm-empty" role="status">' + MAP_SVG + '<b>지도 이미지를 준비하고 있어요</b><span>곧 이곳에서 게임 속 지도를 볼 수 있어요.</span></div>'; }
    function stageHtml(vec) {
      return '<div class="nm-stage" id="nm-stage" tabindex="0" role="application" aria-label="지도 — 끌어서 이동, 마우스 휠이나 두 손가락으로 확대·축소, 방향키로 이동, 플러스·마이너스 키로 확대·축소">' +
        '<div class="nm-world" id="nm-world">' + (vec ? '<canvas class="nm-cv" id="nm-base"></canvas><canvas class="nm-cv" id="nm-hi"></canvas>' : '<img class="nm-img" id="nm-img" alt="" draggable="false">') + '<div class="nm-pins" id="nm-pins"></div><i class="nm-dot" id="nm-dot" hidden></i></div>' +
        '<p class="nm-msg" id="nm-msg" role="status">지도를 불러오고 있어요…</p>' +
        '<div class="nm-zoom" role="group" aria-label="확대·축소">' +
        '<button type="button" class="nm-zb" data-nm="in" aria-label="확대">＋</button><button type="button" class="nm-zb" data-nm="out" aria-label="축소">－</button>' +
        '<button type="button" class="nm-zb nm-zf" data-nm="fit" aria-label="전체 보기" title="전체 보기">⤢</button></div>' +
        '<div class="nm-card" id="nm-card" hidden></div></div>';
    }
    function build(m) {
      var box = $n('nm-box'); if (!box) return;
      var art = artOf(m), pins = pinsOf(m);
      clearTimeout(NM.ht); NM.vec = isVec(art); NM.map = m.id; NM.built = m.id + '|' + (art ? 1 : 0); NM.v = null; NM.fit = 0; NM.size = null; NM.loaded = false; NM.sel = ''; NM.last = null;
      if (NM.ro) { try { NM.ro.disconnect(); } catch (e) {} NM.ro = null; }
      if (!art) { box.innerHTML = '<div class="nm-box" id="nm-root">' + tabsHtml(mapsAll(), m) + emptyHtml() + '</div>'; if (NM.big) setBig(false); return; }
      box.innerHTML = '<div class="nm-box' + (NM.big ? ' big' : '') + '" id="nm-root">' + tabsHtml(mapsAll(), m) + barHtml(pins) + stageHtml(NM.vec) +
        '<p class="nm-adm" id="nm-adm" hidden></p>' +
        '<p class="nm-hint">끌어서 이동 · 마우스 휠이나 두 손가락으로 확대·축소 · 두 번 누르면 확대</p>' +
        '<details class="nm-list" id="nm-list" hidden></details></div>';
      var st = $n('nm-stage'), img = NM.vec ? new Image() : $n('nm-img'); NM.src = NM.vec ? img : null;   // 벡터는 화면에 안 붙이고 그림 객체로만 들고 있어요(그리는 건 canvas)
      bindStage(st);
      img.onload = function () {
        NM.iw = img.naturalWidth || 0; NM.ih = img.naturalHeight || 0; if (!NM.iw || !NM.ih) return img.onerror();
        var w = $n('nm-world'); w.style.width = NM.iw + 'px'; w.style.height = NM.ih + 'px';
        NM.loaded = true; layout();
        if (NM.vec) setTimeout(function () { drawBase(); drawHi(); var g = $n('nm-msg'); if (g && NM.loaded) g.hidden = true; }, 30);   // 먼저 화면을 한 번 그린 뒤 벡터를 그려요
        else $n('nm-msg').hidden = true;
      };
      img.onerror = function () { var g = $n('nm-msg'); if (g) { g.hidden = false; g.innerHTML = '지도 그림을 불러오지 못했어요. <button type="button" class="nm-retry" data-nm="retry">다시 시도</button>'; } };
      img.src = art;
      if (typeof ResizeObserver !== 'undefined') { NM.ro = new ResizeObserver(function () { layout(); }); NM.ro.observe(st); }
      drawAll(); setBig(NM.big); showAdmin();
    }

    // ---------- 보기 적용 ----------
    function size() { var s = $n('nm-stage'); return s ? { W: s.clientWidth, H: s.clientHeight } : { W: 0, H: 0 }; }
    function isVec(a) { return /^data:image\/svg\+xml;(base64|charset=utf-8),|^assets\/inline\/.*\.svg$/.test(a || ''); }
    // 벡터(svg) 그림: 큰 svg 를 끌 때마다 그리면 버벅여서, 전체를 작게 한 번 그려 둔 그림(nm-base)을 움직이고,
    // 멈추면 보이는 자리만 화면 해상도로 다시 그려(nm-hi) 얼마나 확대해도 또렷하게 해요.
    function drawBase() {
      var c = $n('nm-base'), img = NM.src; if (!c || !img || !NM.iw) return;
      var bw = Math.min(BASE_PX, NM.iw), bh = Math.max(1, Math.round(bw * NM.ih / NM.iw));
      try { c.width = bw; c.height = bh; c.getContext('2d').drawImage(img, 0, 0, bw, bh); } catch (e) { var g = $n('nm-msg'); if (g) { g.hidden = false; g.textContent = '지도 그림을 그리지 못했어요.'; } }
    }
    function drawHi() {
      var c = $n('nm-hi'), img = NM.src, z = size(); if (!NM.vec || !c || !img || !NM.loaded || !NM.v || !z.W) return;
      var r = hiRegion(NM.v, z.W, z.H, NM.iw, NM.ih, Math.min(window.devicePixelRatio || 1, 2), HI_CAP, 0.25); if (!r) return;
      try {
        c.width = r.pw; c.height = r.ph; c.style.left = r.x + 'px'; c.style.top = r.y + 'px'; c.style.width = r.w + 'px'; c.style.height = r.h + 'px';
        c.getContext('2d').drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.pw, r.ph); NM.hi = r;
      } catch (e) {}
    }
    function apply() {
      var w = $n('nm-world'), s = $n('nm-stage'); if (!w || !s || !NM.v) return;
      w.style.transform = 'translate(' + NM.v.x.toFixed(2) + 'px,' + NM.v.y.toFixed(2) + 'px) scale(' + NM.v.s.toFixed(5) + ')';
      s.style.setProperty('--nm-inv', (1 / NM.v.s).toFixed(5));
      if (NM.vec) { clearTimeout(NM.ht); NM.ht = setTimeout(drawHi, s.classList.contains('anim') ? 380 : 180); }   // 움직임이 멈추면 또렷하게 다시 그려요
      var fl = s.querySelector('.nm-zf'); if (fl) fl.classList.toggle('on', NM.v.s > NM.fit * 1.02);   // 확대해 둔 동안만 「전체 보기」 단추를 도드라지게
    }
    function layout() {   // 처음 · 화면 크기가 바뀔 때(크게 보기 · 회전 포함): 보던 가운데와 확대 정도를 지켜요
      var z = size(); if (!NM.loaded || !z.W || !z.H) return;
      var f = fitScale(z.W, z.H, NM.iw, NM.ih), o = NM.size;
      if (!NM.v) NM.v = fitView(z.W, z.H, NM.iw, NM.ih);
      else if (o && (o.W !== z.W || o.H !== z.H) && o.W && o.H) {
        var cx = (o.W / 2 - NM.v.x) / NM.v.s, cy = (o.H / 2 - NM.v.y) / NM.v.s, s = NM.v.s / (NM.fit || f) * f;
        NM.v = clampView({ s: s, x: z.W / 2 - cx * s, y: z.H / 2 - cy * s }, z.W, z.H, NM.iw, NM.ih);
      } else NM.v = clampView(NM.v, z.W, z.H, NM.iw, NM.ih);
      NM.fit = f; NM.size = z; apply();
    }
    function glide() { var s = $n('nm-stage'); if (!s) return; s.classList.add('anim'); clearTimeout(NM.gt); NM.gt = setTimeout(function () { s.classList.remove('anim'); }, 320); }
    function zoomTo(want, px, py, smooth) {
      var z = size(); if (!NM.loaded || !NM.v || !z.W) return;
      if (px == null) { px = z.W / 2; py = z.H / 2; }
      if (smooth) glide(); NM.v = zoomAt(NM.v, want, px, py, z.W, z.H, NM.iw, NM.ih); apply();
    }
    function panBy(dx, dy, smooth) { var z = size(); if (!NM.loaded || !NM.v) return; if (smooth) glide(); NM.v = clampView({ s: NM.v.s, x: NM.v.x + dx, y: NM.v.y + dy }, z.W, z.H, NM.iw, NM.ih); apply(); }
    function fitAll() { var z = size(); if (!NM.loaded || !z.W) return; glide(); NM.v = fitView(z.W, z.H, NM.iw, NM.ih); apply(); }
    function focusPin(p) { var z = size(); if (!NM.loaded || !NM.v || !z.W) return; glide(); NM.v = focusView(NM.v, p, z.W, z.H, NM.iw, NM.ih); apply(); }

    // ---------- 핀 · 분류 · 목록 · 카드 ----------
    function allPins() { return pinsOf(cur()); }
    function pinById(id) { var a = allPins(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
    function drawAll() { drawCats(); drawPins(); drawList(); drawCard(); }
    function drawCats() {
      var el = $n('nm-cats'); if (!el) return; var pins = allPins(), cs = catsAll().filter(function (c) { return pins.some(function (p) { return p.c === c.id; }); });
      el.hidden = !cs.length;
      el.innerHTML = cs.map(function (c) {
        var n = pins.filter(function (p) { return p.c === c.id; }).length, on = NM.on[c.id] !== false;
        return '<button type="button" class="chip nm-chip" data-nc="' + esc(c.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i class="nm-cd" style="' + (c.c ? '--pc:' + c.c : '') + '"></i>' + esc(c.n) + ' <small>' + n + '</small></button>';
      }).join('');
    }
    function drawPins() {
      var el = $n('nm-pins'); if (!el) return; var pins = allPins(), vis = visibleOf(pins, NM.on, NM.q);
      if (NM.sel && !vis.some(function (p) { return p.id === NM.sel; })) NM.sel = '';
      el.innerHTML = vis.map(function (p) {
        return '<button type="button" class="nm-pin' + (NM.sel === p.id ? ' on' : '') + '" data-id="' + esc(p.id) + '" style="left:' + p.x + '%;top:' + p.y + '%;' + pcStyle(p) + '" aria-label="' + esc(p.n) + '">' + PIN_SVG + '<span class="nm-tip">' + esc(p.n) + '</span></button>';
      }).join('');
    }
    function drawList() {
      var el = $n('nm-list'); if (!el) return; var pins = allPins(), vis = visibleOf(pins, NM.on, NM.q), cs = catsAll();
      el.hidden = !pins.length; if (!pins.length) return;
      var rank = function (p) { for (var i = 0; i < cs.length; i++) if (cs[i].id === p.c) return i; return cs.length; };
      var ls = vis.slice().sort(function (a, b) { return rank(a) - rank(b) || a.n.localeCompare(b.n, 'ko'); });
      var open = el.open; el.innerHTML = '<summary>장소 목록 <small>' + vis.length + '</small></summary>' + (ls.length ? '<ul class="nm-ul">' + ls.map(function (p) {
        var c = catOf(p.c);
        return '<li><button type="button" class="nm-it' + (NM.sel === p.id ? ' on' : '') + '" data-id="' + esc(p.id) + '"><i class="nm-cd" style="' + pcStyle(p) + '"></i><span><b>' + esc(p.n) + '</b>' + (c ? '<em>' + esc(c.n) + '</em>' : '') + (p.d ? '<small>' + esc(p.d) + '</small>' : '') + '</span></button></li>';
      }).join('') + '</ul>' : '<p class="nm-none">조건에 맞는 장소가 없어요.</p>');
      el.open = open;
    }
    function drawCard() {
      var el = $n('nm-card'); if (!el) return; var p = NM.sel ? pinById(NM.sel) : null;
      el.hidden = !p; if (!p) { el.innerHTML = ''; return; }
      var c = catOf(p.c);
      el.innerHTML = '<button type="button" class="nm-x" data-nm="x" aria-label="닫기">×</button>' + (c ? '<span class="nm-cc"><i class="nm-cd" style="' + pcStyle(p) + '"></i>' + esc(c.n) + '</span>' : '') +
        '<b class="nm-cn">' + esc(p.n) + '</b>' + (p.d ? '<p>' + esc(p.d) + '</p>' : '') + '<button type="button" class="nm-go" data-nm="go">가운데로 보기</button>';
    }
    function select(id, focus) {
      NM.sel = id || ''; var p = NM.sel ? pinById(NM.sel) : null; if (!p) NM.sel = '';
      drawPins(); drawList(); drawCard(); if (p && focus) focusPin(p);
    }

    // ---------- 크게 보기 · 관리자 좌표 ----------
    function setBig(b) {
      NM.big = !!b; var r = $n('nm-root'); if (r) r.classList.toggle('big', NM.big);
      document.documentElement.classList.toggle('nm-lock', NM.big);
      var bt = r && r.querySelector('[data-nm="big"]'); if (bt) { bt.setAttribute('aria-pressed', NM.big ? 'true' : 'false'); bt.textContent = NM.big ? '닫기' : '크게 보기'; }
      setTimeout(layout, 0);
    }
    function showAdmin() {
      var r = $n('nm-root'); if (!r) return; var on = admin(), bt = r.querySelector('[data-nm="pick"]');
      if (bt) bt.hidden = !on;
      if (!on && NM.pick) setPick(false);
    }
    function setPick(b) {
      NM.pick = !!b; var r = $n('nm-root'), st = $n('nm-stage'), bt = r && r.querySelector('[data-nm="pick"]'), bar = $n('nm-adm'), dot = $n('nm-dot');
      if (st) st.classList.toggle('pick', NM.pick);
      if (bt) { bt.setAttribute('aria-pressed', NM.pick ? 'true' : 'false'); bt.textContent = NM.pick ? '좌표 찍기 끄기' : '좌표 찍기'; }
      if (bar) { bar.hidden = !NM.pick; bar.textContent = NM.pick ? '지도를 눌러 보세요. 누른 자리의 좌표(%)가 나와요.' : ''; }
      if (dot && !NM.pick) dot.hidden = true;
    }
    function snippet(c) { return '{ id: \'\', x: ' + c.x + ', y: ' + c.y + ', c: \'\', n: \'\', d: \'\' }'; }
    function picked(c) {
      var bar = $n('nm-adm'), dot = $n('nm-dot'); if (!bar) return; NM.last = c;
      if (dot) { dot.hidden = false; dot.style.left = c.x + '%'; dot.style.top = c.y + '%'; }
      bar.innerHTML = '좌표 <b>x ' + c.x + '</b> · <b>y ' + c.y + '</b> <code>' + esc(snippet(c)) + '</code> <button type="button" class="nm-tb" data-nm="cp">복사</button> <span class="nm-ok" role="status"></span>';
    }
    function copyLast() {
      if (!NM.last) return; var t = snippet(NM.last), ok = function (m) { var s = document.querySelector('#nm-adm .nm-ok'); if (s) s.textContent = m; };
      try { navigator.clipboard.writeText(t).then(function () { ok('복사했어요'); }, function () { ok('복사하지 못했어요 — 글자를 직접 선택해 주세요'); }); } catch (e) { ok('복사하지 못했어요 — 글자를 직접 선택해 주세요'); }
    }

    // ---------- 손 · 마우스 · 키보드 ----------
    function bindStage(st) {
      var ptr = {}, g = null, moved = false, endAt = 0;
      function rel(e) { var r = st.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      function ids() { return Object.keys(ptr); }
      st.addEventListener('pointerdown', function (e) {
        if (!NM.loaded || (e.pointerType === 'mouse' && e.button !== 0)) return;
        if (e.target.closest && e.target.closest('.nm-card, .nm-zoom, .nm-msg')) { moved = false; return; }   // 단추·카드를 누르는 건 끌기가 아니에요
        if (e.isPrimary) { ptr = {}; g = null; }   // 새 손짓(첫 손가락 · 마우스)이면 남아 있던 상태는 버려요
        var c = rel(e); ptr[e.pointerId] = { x: c.x, y: c.y, sx: c.x, sy: c.y, m: false };
        if (ids().length === 1) moved = false;
        if (ids().length === 2) { var a = ptr[ids()[0]], b = ptr[ids()[1]]; g = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; moved = true; }
      });
      st.addEventListener('pointermove', function (e) {
        var q = ptr[e.pointerId]; if (!q || !NM.v) return; var c = rel(e), z = size(), k = ids();
        if (k.length >= 2 && g) {
          q.x = c.x; q.y = c.y; var a = ptr[k[0]], b = ptr[k[1]], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          if (g.d > 0 && d > 0) NM.v = zoomAt(NM.v, NM.v.s * d / g.d, mx, my, z.W, z.H, NM.iw, NM.ih);
          NM.v = clampView({ s: NM.v.s, x: NM.v.x + (mx - g.mx), y: NM.v.y + (my - g.my) }, z.W, z.H, NM.iw, NM.ih);
          g = { d: d, mx: mx, my: my }; apply(); return;
        }
        if (!q.m) { if (Math.hypot(c.x - q.sx, c.y - q.sy) < 5) return; q.m = true; moved = true; st.classList.add('drag'); try { st.setPointerCapture(e.pointerId); } catch (x) {} }
        NM.v = clampView({ s: NM.v.s, x: NM.v.x + (c.x - q.x), y: NM.v.y + (c.y - q.y) }, z.W, z.H, NM.iw, NM.ih); q.x = c.x; q.y = c.y; apply();
      });
      function up(e) {
        if (!ptr[e.pointerId]) return; delete ptr[e.pointerId]; var k = ids();
        if (k.length < 2) g = null;
        if (k.length === 1) { var c = rel(e), r = ptr[k[0]]; r.m = true; r.x = r.sx = c.x; r.y = r.sy = c.y; }   // 두 손가락 중 하나를 떼면 남은 손가락으로 이어서 끌어요(튀지 않게)
        if (!k.length) { st.classList.remove('drag'); if (moved) endAt = Date.now(); }
      }
      st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);   // lostpointercapture 는 쓰지 않아요: 끌기를 시작하며 캡처를 옮길 때도 불려서 끌기가 끊겨요
      st.addEventListener('click', function (e) {   // 끌고 난 뒤의 클릭(핀이 눌리는 일)은 없던 일로
        if (e.target.closest && e.target.closest('.nm-card, .nm-zoom')) return;
        if (moved && Date.now() - endAt < 350) { e.stopPropagation(); e.preventDefault(); moved = false; return; }
        if (!NM.pick || !NM.loaded || !NM.v) return;
        if (e.target.closest && e.target.closest('.nm-card, .nm-zoom, .nm-pin')) return;
        var c = rel(e); picked(toPct(NM.v, c.x, c.y, NM.iw, NM.ih));
      }, true);
      st.addEventListener('wheel', function (e) {
        if (!NM.loaded || !NM.v) return; e.preventDefault();
        var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), c = rel(e);
        zoomTo(NM.v.s * Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0016)), c.x, c.y, false);
      }, { passive: false });
      st.addEventListener('dblclick', function (e) {
        if (!NM.loaded || !NM.v || (e.target.closest && e.target.closest('.nm-card, .nm-zoom, .nm-pin'))) return;
        var c = rel(e); zoomTo(NM.v.s * 2, c.x, c.y, true);
      });
      st.addEventListener('keydown', function (e) {
        if (!NM.loaded || !NM.v || e.altKey || e.ctrlKey || e.metaKey) return; var z = size(), k = e.key, stp = 0.15, h = true;
        if (k === 'ArrowLeft') panBy(z.W * stp, 0, true); else if (k === 'ArrowRight') panBy(-z.W * stp, 0, true);
        else if (k === 'ArrowUp') panBy(0, z.H * stp, true); else if (k === 'ArrowDown') panBy(0, -z.H * stp, true);
        else if (k === '+' || k === '=') zoomTo(NM.v.s * 1.4, null, null, true); else if (k === '-' || k === '_') zoomTo(NM.v.s / 1.4, null, null, true);
        else if (k === '0') fitAll(); else if (k === 'Escape' && NM.sel) { select('', false); e.stopPropagation(); } else h = false;   // 카드가 열려 있으면 Esc 는 카드만 닫아요(크게 보기는 그대로)
        if (h) e.preventDefault();
      });
    }

    function onClick(e) {
      var t = e.target; if (!t || !t.closest) return;
      var b = t.closest('[data-nm]'), n = b && b.getAttribute('data-nm');
      if (n === 'in') return zoomTo(NM.v && NM.v.s * 1.5, null, null, true);
      if (n === 'out') return zoomTo(NM.v && NM.v.s / 1.5, null, null, true);
      if (n === 'fit') return fitAll();
      if (n === 'big') return setBig(!NM.big);
      if (n === 'pick') return setPick(!NM.pick);
      if (n === 'cp') return copyLast();
      if (n === 'x') return select('', false);
      if (n === 'go') { var p = NM.sel && pinById(NM.sel); if (p) focusPin(p); return; }
      if (n === 'retry') { NM.built = ''; return window.napsRender(); }
      var tab = t.closest('[data-map]'); if (tab) { var id = tab.getAttribute('data-map'); if (id && id !== NM.map) { NM.map = id; NM.on = {}; NM.q = ''; NM.built = ''; window.napsRender(); } return; }
      var ch = t.closest('[data-nc]'); if (ch) { var cid = ch.getAttribute('data-nc'); NM.on[cid] = NM.on[cid] === false; drawCats(); drawPins(); drawList(); drawCard(); return; }
      var pin = t.closest('.nm-pin'); if (pin) { var pid = pin.getAttribute('data-id'); return select(NM.sel === pid ? '' : pid, false); }
      var it = t.closest('.nm-it'); if (it) return select(it.getAttribute('data-id'), true);
    }

    window.napsRender = function () {
      var box = $n('nm-box'); if (!box) return;
      if (!NM.bound) {
        NM.bound = true; box.addEventListener('click', onClick);
        box.addEventListener('input', function (e) { if (e.target && e.target.classList && e.target.classList.contains('nm-q')) { NM.q = e.target.value; drawPins(); drawList(); drawCard(); } });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && NM.big) setBig(false); });
        document.addEventListener('nte-maint-change', function () { showAdmin(); });
        window.addEventListener('resize', function () { layout(); });
      }
      var m = cur();
      if (!m) { box.innerHTML = '<p class="nm-none">등록된 지도가 없어요.</p>'; NM.built = ''; return; }
      if (NM.built !== m.id + '|' + (artOf(m) ? 1 : 0) || !$n('nm-root')) build(m); else { showAdmin(); layout(); }
    };
    window.napsLeave = function () { clearTimeout(NM.ht); if (NM.big) setBig(false); };   // 다른 화면으로 가면 크게 보기를 풀어 스크롤이 잠기지 않게
    window.NM_TEST = {
      fitScale: fitScale, limits: limits, hiRegion: hiRegion, isVec: isVec, clampView: clampView, fitView: fitView, zoomAt: zoomAt, toPct: toPct, focusView: focusView,
      pinsOf: pinsOf, visibleOf: visibleOf, artOf: artOf, catsAll: catsAll, colorOk: colorOk, state: NM, snippet: snippet,
      setArt: function (id, src) { if (typeof NM_ART !== 'undefined') NM_ART[id] = src; NM.built = ''; if ($n('nm-box') && $n('nm-box').offsetParent) window.napsRender(); }
    };
  })();
