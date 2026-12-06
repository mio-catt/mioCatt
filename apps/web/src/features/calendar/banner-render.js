  function bnFind(name) {
    var m = /\(([^)]+)\)\s*$/.exec(name); if (!m) return null;
    var r = store.filter(function (c) { return c.name === m[1]; }); return r[0] || null;
  }
  function bnItems() {
    var t = bnToday(), out = [], man = Array.isArray(window.NTE_BANNERS) ? window.NTE_BANNERS : [];
    man.forEach(function (b) {
      if (!b || !b.title) return; if (b.end && bnD(b.end) < t) return; if (b.start && bnD(b.start) > t + 30) return;
      var when = b.at ? (bnD(b.at) > t ? '<b>D-' + (bnD(b.at) - t) + '</b>' : '<b>오늘</b>') : (b.start && b.end ? bnWhen(b.start, b.end, t) : '');
      out.push({ k: b.hero ? -1 : 3, tag: b.tag || '소식', title: b.title, sub: b.sub || '', when: when, href: b.href || '#calendar', cta: b.cta || '', hero: !!b.hero && bnImg(b.img) !== '', img: b.hero ? bnImg(b.img) : '' });
    });
    var ver = Object.keys(CALD).sort();
    ver.forEach(function (v) {
      CALD[v].ev.forEach(function (x) {
        var st = x[2], en = x[3]; if (bnD(en) < t || bnD(st) > t + 21) return;
        if (x[0] === 'c') { var ch = bnFind(x[1]); out.push({ k: 0, tag: ch && isRerun(ch) ? '복각 캐릭터' : '신규 캐릭터', title: x[1].replace(/\s*\(.*$/, ''), sub: (ch ? ch.name : x[1].replace(/\s*\(.*$/, '')) + ' 픽업 · ' + v + ' 버전', when: bnWhen(st, en, t), href: ch ? '#character-' + ch.id : '#calendar', art: ch, bg: ch && BN_BG[ch.name] ? BN_BG[ch.name] : null });
          // 전용 아크 특간 배너(별도): 캐릭터 전용 아크 아이콘을 크게
          if (ch && BN_BG[ch.name] && BN_BG[ch.name].arc) {
            var own = ((ch.arkInfo && ch.arkInfo.items) || []).filter(function (a) { return a.own; })[0], ico = own ? (BN_ARK[own.name] || ARKI[own.name]) : '';
            if (ico) out.push({ k: 0, tag: '전용 아크', title: BN_BG[ch.name].arc, sub: ch.name + ' 전용 아크 「' + own.name + '」 · ' + v + ' 버전', when: bnWhen(st, en, t), href: '#character-' + ch.id, arkIcon: ico, theme: BN_BG[ch.name].theme || '' });
          } }
        else if (x[0] === 'e' && bnD(st) <= t) { var left = bnD(en) - t, hot = left <= 5; out.push({ k: hot ? 0.5 : 2, hot: hot, left: left, evBg: BN_EVT[x[1]] || '', tag: hot ? '이벤트 종료 임박' : '진행 중 이벤트', title: x[1], sub: v + ' 버전 이벤트', when: bnWhen(st, en, t), href: '#calendar' }); }
      });
    });
    var last = ver[ver.length - 1], D = CALD[last], end = D && D.servers && D.servers.length ? D.servers[D.servers.length - 1].end : (D ? D.period[1] : '');
    if (end && bnD(end) >= t) { var nv = (parseFloat(last) + 0.1).toFixed(1); out.push({ k: 1, tag: '업데이트 일정', title: nv + ' 버전 업데이트 예정', sub: last + ' 버전 종료일 기준 · 일정은 공지에 따라 달라질 수 있어요', when: '<b>' + end.replace('/', '.') + '</b>' + (bnD(end) > t ? ' · <b>D-' + (bnD(end) - t) + '</b>' : ' · <b>오늘</b>'), href: '#calendar' }); }
    out.sort(function (a, b) { return a.k - b.k || (a.hot ? a.left - b.left : 0); });
    return out.slice(0, 14);
  }
  // 무한 순환 캐러셀: [끝 복제][1..n][처음 복제] 구조. 복제 칸에서 멈추면 진짜 칸으로 눈에 안 띄게 순간 이동
  function bnJump(tr, left) {
    tr.style.scrollSnapType = 'none'; tr.style.scrollBehavior = 'auto'; tr.scrollLeft = left;
    requestAnimationFrame(function () { tr.style.scrollSnapType = ''; tr.style.scrollBehavior = ''; });
  }
  function bnReal(tr) { return tr.querySelectorAll('.bn-slide:not(.bn-clone)').length; }
  function bnGo(i, smooth) {
    var tr = document.querySelector('#banner .bn-track'); if (!tr) return;
    var n = bnReal(tr); if (!n) return;
    var w = Math.max(1, tr.clientWidth);
    if (n < 2) { bnIdx = 0; tr.scrollTo({ left: 0, behavior: 'auto' }); bnMark(); return; }
    bnIdx = ((i % n) + n) % n;
    if (smooth) tr.scrollTo({ left: (i + 1) * w, behavior: 'smooth' });
    else bnJump(tr, (bnIdx + 1) * w);
    bnMark();
  }
  function bnSettle(tr) {
    var n = bnReal(tr); if (n < 2) return;
    var w = Math.max(1, tr.clientWidth), raw = Math.round(tr.scrollLeft / w);
    if (raw <= 0) { bnIdx = n - 1; bnJump(tr, n * w); }
    else if (raw >= n + 1) { bnIdx = 0; bnJump(tr, w); }
    else bnIdx = raw - 1;
    bnMark();
  }
  function bnMark() {
    document.querySelectorAll('#banner .bn-dot').forEach(function (d, j) { d.classList.toggle('on', j === bnIdx); d.setAttribute('aria-current', j === bnIdx ? 'true' : 'false'); });
    var bx = $('banner'); bx.classList.remove('run'); void bx.offsetWidth; if (!bnHold && !document.hidden) bx.classList.add('run');
  }
  function bnPlay() {
    clearInterval(bnTimer);
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    bnTimer = setInterval(function () { if (!bnHold && !document.hidden && !$('list-view').hidden) bnGo(bnIdx + 1, true); }, BN_MS);
  }
  function bnRender() {
    var bx = $('banner'); if (!bx) return;
    var items = bnItems(), sig = bnToday() + '|' + store.length + '|' + items.map(function (x) { return x.title + x.when; }).join('~');
    if (sig === bnSig) return; bnSig = sig;
    if (!items.length) { bx.hidden = true; clearInterval(bnTimer); return; }
    bx.hidden = false; bx.style.setProperty('--bn-ms', BN_MS + 'ms');
    var multi = items.length > 1;
    bx.innerHTML = '<div class="bn-track" tabindex="0" aria-live="off">' + items.map(function (x, i) {
      var art = x.bg ? '<img class="bn-char bn-art2" decoding="async" src="' + esc(x.bg.src) + '" alt="" style="object-position:' + esc(x.bg.pos) + '">' : x.art ? (function () { var src = x.art.listImage || x.art.image; return /^(\/_blob\/|assets\/|data:image\/)/.test(src || '') ? '<img class="bn-char" loading="lazy" decoding="async" src="' + esc(src) + '" alt="">' : ''; })() : '';
      var evImg = x.evBg ? '<img class="bn-char bn-evbg" decoding="async" src="' + esc(x.evBg) + '" alt="" style="' + (BN_EVP[x.title] ? '--fx:' + BN_EVP[x.title].fx + ';--w:' + BN_EVP[x.title].w + (BN_EVP[x.title].xm ? ';--xtm:' + BN_EVP[x.title].xm : '') + ';object-position:50% ' + Math.round(BN_EVP[x.title].fy * 100) + '%' : '') + '">' : '', ext = /^https:\/\//.test(x.href), arkImg = x.arkIcon ? '<span class="bn-arkw" aria-hidden="true"><img class="bn-ark" src="' + esc(x.arkIcon) + '" alt="" decoding="async"></span>' : '';
      return '<a class="bn-slide bn-t' + (x.hot ? 'h' : (x.k < 0 ? 3 : x.k)) + (x.hot ? ' bn-hot' : '') + (x.hero ? ' bn-hero' : '') + (x.bg ? ' bn-bgart' : '') + (x.arkIcon ? ' bn-arkb ' + esc(x.theme || '') : '') + (x.evBg ? ' bn-evb' : '') + '" href="' + esc(x.href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + ' role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' / ' + items.length + '"><span class="bn-txt"><span class="bn-tag">' + (x.hot ? '<i class="bn-bolt" aria-hidden="true">!</i>' : '') + esc(x.tag) + '</span><h3 class="bn-title">' + esc(x.title) + '</h3><p class="bn-sub">' + bnSubHtml(x) + '</p></span>' + art + evImg + arkImg + (x.hero ? '<span class="bn-dd" aria-hidden="true">' + x.when.replace(/<[^>]+>/g, '') + '</span>' : '') + (x.cta ? '<span class="bn-cta"><svg class="bn-yt" viewBox="0 0 28 20" width="28" height="20" aria-hidden="true"><rect width="28" height="20" rx="6"></rect><path d="M11.3 5.6v8.8L19 10z"></path></svg><span>' + esc(x.cta) + '</span></span>' : '') + (x.hero ? '<img class="bn-bg" src="' + esc(x.img) + '" alt="" decoding="async">' : '') + '</a>';
    }).join('') + '</div>' + (multi ? '<button type="button" class="bn-arrow l" aria-label="이전 배너">‹</button><button type="button" class="bn-arrow r" aria-label="다음 배너">›</button><div class="bn-ctl">' + items.map(function (x, i) { return '<button type="button" class="bn-dot" aria-label="' + (i + 1) + '번 배너"></button>'; }).join('') + '</div><div class="bn-prog"><i></i></div>' : '');
    var trk = bx.querySelector('.bn-track');
    if (multi && trk) {
      var kids = [].slice.call(trk.children), cf = kids[0].cloneNode(true), cl = kids[kids.length - 1].cloneNode(true);
      [cf, cl].forEach(function (c) { c.classList.add('bn-clone'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('tabindex', '-1'); });
      trk.insertBefore(cl, kids[0]); trk.appendChild(cf);
    }
    bnIdx = 0; bnGo(0, false); if (multi) bnPlay(); else clearInterval(bnTimer);
  }
  (function () {
    var bx = $('banner'); if (!bx) return;
    bx.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('bn-arrow')) bnGo(bnIdx + (b.classList.contains('r') ? 1 : -1), true);
      else if (b.classList.contains('bn-dot')) bnGo([].indexOf.call(b.parentNode.children, b), true);
      bnPlay();
    });
    var hold = function (v) { return function () { bnHold = v; bnMark(); }; };
    bx.addEventListener('mouseenter', hold(true)); bx.addEventListener('mouseleave', hold(false));
    bx.addEventListener('focusin', hold(true)); bx.addEventListener('focusout', hold(false));
    bx.addEventListener('touchstart', hold(true), { passive: true }); bx.addEventListener('touchend', function () { setTimeout(function () { bnHold = false; bnMark(); }, 1500); }, { passive: true });
    var st = 0;
    var onScroll = function (e) { var tr = e.target; if (!tr.classList || !tr.classList.contains('bn-track')) return; clearTimeout(st); st = setTimeout(function () { bnSettle(tr); }, 90); };
    bx.addEventListener('scroll', onScroll, { capture: true, passive: true });
    bx.addEventListener('scrollend', function (e) { var tr = e.target; if (tr.classList && tr.classList.contains('bn-track')) { clearTimeout(st); bnSettle(tr); } }, { capture: true, passive: true });
    bx.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var tr = bx.querySelector('.bn-track'); if (!tr || bnReal(tr) < 2) return;
      e.preventDefault(); bnGo(bnIdx + (e.key === 'ArrowRight' ? 1 : -1), true); bnPlay();
    });
    var rz = 0; window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { bnGo(bnIdx, false); }); });
    window.__bnSync = function () { var tr = bx.querySelector('.bn-track'); if (tr && tr.clientWidth) bnGo(bnIdx, false); };
    document.addEventListener('visibilitychange', bnMark);
  })();
  window.__bn = bnRender;
  try { bnRender(); } catch (e) {}
  (function () {
    var day = bnToday();
    setInterval(function () { var d = bnToday(); if (d !== day) { day = d; if (typeof render === 'function' && store.length) { try { render(); return; } catch (e) {} } } bnRender(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { var d = bnToday(); if (d !== day) { day = d; try { render(); return; } catch (e) {} } bnRender(); } });
  })();

