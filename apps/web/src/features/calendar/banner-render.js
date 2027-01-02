  function bnFind(name) {
    var m = /\(([^)]+)\)\s*$/.exec(name); if (!m) return null;
    var r = store.filter(function (c) { return c.name === m[1]; }); return r[0] || null;
  }
  // 이벤트 배너 그림: 배너 전용 그림(BN_EVT)이 먼저이고, 없으면 캘린더 그림(BN_CAL, 버전별 그림이 있으면 그것)을 그대로 써요. 캘린더에서 그림을 빌려 쓰는 이벤트(BN_CALS)는 배너도 같이 빌려요
  function bnEvArt(name, v) { return BN_EVT[name] || BN_CAL[name + '@' + v] || BN_CAL[name] || BN_EVT[BN_CALS[name]] || ''; }
  function bnItems() {
    var t = bnToday(), out = [], man = Array.isArray(window.NTE_BANNERS) ? window.NTE_BANNERS : [];
    man.forEach(function (b) {
      if (!b || !b.title) return; if (b.end && bnD(b.end) < t) return; if (b.start && bnD(b.start) > t + 30) return;
      var when = b.at ? (bnD(b.at) > t ? '<b>D-' + (bnD(b.at) - t) + '</b>' : '<b>오늘</b>') : (b.start && b.end ? bnWhen(b.start, b.end, t) : '');
      // 방송 배너: 당일(today) 강조 → 방송 중(live) On Air → 종료(ended) 다시보기. 링크는 그대로(유튜브는 방송이 끝나면 같은 주소가 다시보기), b.replay 가 있으면 그쪽으로
      var air = b.hero ? bnAir(b) : null, ph = air ? air.ph : 'pre', tag = b.tag || '소식', cta = b.cta || '', href = b.href || rtHash('calendar');
      if (ph === 'today') { when = '<b>오늘 ' + b.time + '</b>'; tag = '오늘 방송 · ' + tag; }
      else if (ph === 'live') { when = '<b>ON AIR</b>'; tag = 'ON AIR · ' + tag; cta = b.ctaLive || '지금 시청하기'; }
      else if (ph === 'ended') { when = '<b>다시보기</b>'; tag = '다시보기 · ' + tag; cta = b.ctaReplay || '다시보기'; if (b.replay) href = b.replay; }
      out.push({ k: b.hero ? -1 : 3, tag: tag, title: b.title, sub: b.sub || '', when: when, href: href, cta: cta, hero: !!b.hero && bnImg(b.img) !== '', img: b.hero ? bnImg(b.img) : '', ph: ph, st: air ? air.st : 0, time: b.time || '' });
    });
    // 공식 방송 우선순위를 유지하고, 일반 일정 앞에서 대회로 바로 이동한다.
    out.push({ k: -0.5, contest: true, title: '나만의 조합 SEASON2', href: rtHash('customParty') });
    var ver = Object.keys(CALD).sort();
    ver.forEach(function (v) {
      CALD[v].ev.forEach(function (x) {
        var st = x[2], en = x[3], note = (CALD[v].estimates || {})[x[1]]; if (calEnded(en, x[0], x[1]) || bnD(st) > t + 21) return;
        // 신규/복각은 '그 캐릭터가 처음 나온 버전(ch.version)이 이 일정의 버전(v)과 같은지'로 가려요(일로이 1.2 → 1.6 일정은 복각). 지금 기간 기준(isRerun)으로 가리면 아직 시작 안 한 일정이 전부 신규로 나와요.
        if (x[0] === 'c') { var ch = bnFind(x[1]), rr = ch ? String(ch.version || '').trim() !== v : false; out.push({ k: 0, tag: note || (rr ? '복각 캐릭터' : '신규 캐릭터'), title: x[1].replace(/\s*\(.*$/, ''), sub: (ch ? ch.name : x[1].replace(/\s*\(.*$/, '')) + ' 픽업 · ' + v + ' 버전', when: bnWhen(st, en, t), href: ch ? charHash(ch) : rtHash('calendar'), art: ch, bg: ch && BN_BG[ch.name] && BN_BG[ch.name].src ? BN_BG[ch.name] : BN_CALH[x[1]] ? { src: BN_CALH[x[1]], pos: '50% 42%' } : null });
          // 전용 아크 특간 배너(별도): 캐릭터 전용 아크 아이콘을 크게
          if (ch && BN_BG[ch.name] && BN_BG[ch.name].arc) {
            var own = ((ch.arkInfo && ch.arkInfo.items) || []).filter(function (a) { return a.own; })[0], ico = own ? (BN_ARK[own.name] || ARKI[own.name] || BN_ARK_NONE) : '';
            if (ico) out.push({ k: 0, tag: '전용 아크', title: BN_BG[ch.name].arc, sub: ch.name + ' 전용 아크 「' + own.name + '」 · ' + v + ' 버전', when: bnWhen(st, en, t), href: charHash(ch), arkIcon: ico, theme: BN_BG[ch.name].theme || '' });
          } }
        // 궤도 너머(p)는 고리가 바뀌는 시각(시작일·종료일 한국 시간 오전 5시)이 같아서, 앞 고리가 내려가는 순간 다음 고리로 이어져요. 그림은 고리마다 같은 것을 써요
        else if (x[0] === 'e' ? bnD(st) <= t : x[0] === 'p' && calEnded(st, 'p')) {
          var left = bnD(en) - t, hot = left <= 5, rail = x[0] === 'p', key = rail ? '궤도 너머' : x[1];
          out.push({ k: hot ? 0.5 : 2, hot: hot, left: left, evBg: bnEvArt(key, v), evKey: BN_EVP[key] ? key : BN_CALS[key] || key, tag: hot ? '이벤트 종료 임박' : '진행 중 이벤트', title: rail ? key + ' - ' + x[1] : x[1], calTarget: new Date(t * 86400000).toISOString().slice(0, 10), sub: rail ? '상시 이벤트' : v + ' 버전 이벤트', when: bnWhen(st, en, t), href: rtHash('calendar') });
        }
      });
    });
    // 업데이트 일정: 아직 시작 안 한 가장 가까운 버전(지금은 1.6)이 있으면 그 버전 시작일 기준 '1.6 버전 업데이트 예정'.
    // 없으면(일정이 있는 마지막 버전이 이미 시작했으면) 그 버전 종료일 기준 '다음 버전 업데이트 예정' — 2.0 같은 다음 번호는 일정 자료가 생기기 전에는 적지 않아요.
    var last = ver[ver.length - 1], D = CALD[last], end = D && D.servers && D.servers.length ? D.servers[D.servers.length - 1].end : (D ? D.period[1] : '');
    var upc = ver.filter(function (v) { var P = CALD[v].period; return P && P[0] && bnD(P[0]) > t; })[0], upAt = upc ? CALD[upc].period[0] : end;
    if (upAt && bnD(upAt) >= t) out.push({ k: 1, calTarget: cY(upAt), tag: (!upc && D.estimatedEnd ? '예상 일정' : '업데이트 일정'), title: (upc || '다음') + ' 버전 업데이트 예정', sub: (upc ? upc + ' 버전 시작일' : last + ' 버전 종료일') + ' 기준 · 일정은 공지에 따라 달라질 수 있어요', when: '<b>' + upAt.replace('/', '.') + '</b>' + (bnD(upAt) > t ? ' · <b>D-' + (bnD(upAt) - t) + '</b>' : ' · <b>오늘</b>'), href: rtHash('calendar') });
    out.sort(function (a, b) { return a.k - b.k || (a.hot ? a.left - b.left : 0); });
    return out;   // 개수를 자르지 않아요: 이벤트가 많은 날 뒤쪽 배너가 조용히 빠지던 문제가 있었어요
  }
  // 무한 순환 캐러셀: [끝 복제][1..n][처음 복제] 구조. 트랙 좌표로 0=끝 복제, 1..n=진짜 칸, n+1=처음 복제.
  // 칸 이동은 브라우저 기본 부드러운 스크롤(scroll-snap 과 서로 방해해 되감김·튐이 생김) 대신 직접 움직여요:
  //  · 연타해도 '목표 칸' 하나만 바꾸고 지금 위치에서 이어서 움직임(되감기 없음)
  //  · 위치를 '끝없이 이어지는 값(u)'으로 계산하고 그릴 때만 한 바퀴 안으로 접어요(banner-motion.js) → 끝↔처음도 가던 방향으로 계속
  //  · 움직이는 동안에는 '멈춘 위치 보정(bnSettle)'이 중간 위치를 읽지 않음
  var bnAnim = null; // 진행 중인 이동 {tr, u(지금 위치), to(목표), t0, from, dur, raf} — 위치는 모두 '끝없이 이어지는 u'
  function bnW(tr) { return Math.max(1, tr.getBoundingClientRect().width || tr.clientWidth); }
  function bnReal(tr) { return tr.querySelectorAll('.bn-slide:not(.bn-clone)').length; }
  function bnReduced() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function bnJump(tr, left) {
    tr.style.scrollSnapType = 'none'; tr.style.scrollBehavior = 'auto'; tr.scrollLeft = left;
    requestAnimationFrame(function () { if (!bnAnim) { tr.style.scrollSnapType = ''; tr.style.scrollBehavior = ''; } });
  }
  function bnStop(tr) {
    if (!bnAnim) return;
    cancelAnimationFrame(bnAnim.raf); bnAnim = null;
    if (tr) { tr.style.scrollSnapType = ''; tr.style.scrollBehavior = ''; }
  }
  function bnTick(a, now) {
    if (bnAnim !== a) return;
    var tr = a.tr; if (!tr.isConnected) { bnAnim = null; return; }
    if (!a.t0) a.t0 = now;
    var k = Math.min(1, (now - a.t0) / a.dur), e = 1 - Math.pow(1 - k, 3), n = bnReal(tr);
    a.u = a.from + (a.to - a.from) * e;
    tr.scrollLeft = bnPhys(a.u, n) * bnW(tr);
    if (k < 1) { a.raf = requestAnimationFrame(function (t) { bnTick(a, t); }); return; }
    bnAnim = null; bnSettle(tr);
  }
  // 목표 u(끝없이 이어지는 위치)로 이동. 연타하면 가는 중에 목표만 바꾸고 지금 위치에서 이어서 가요
  function bnTo(tr, to) {
    var n = bnReal(tr); if (n < 2) return;
    bnIdx = bnIdxOf(to, n);
    if (bnReduced()) { bnStop(tr); bnJump(tr, (bnIdx + 1) * bnW(tr)); bnMark(); return; }
    var u = bnAnim && bnAnim.tr === tr ? bnAnim.u : tr.scrollLeft / bnW(tr);
    if (bnAnim) cancelAnimationFrame(bnAnim.raf);
    tr.style.scrollSnapType = 'none'; tr.style.scrollBehavior = 'auto';
    var a = bnAnim = { tr: tr, u: u, from: u, to: to, t0: 0, dur: Math.min(720, 380 + 70 * Math.abs(to - u)), raf: 0 };
    a.raf = requestAnimationFrame(function (t) { bnTick(a, t); });
    bnMark();
  }
  // i: 보이고 싶은 진짜 칸 번호(점 클릭·처음 표시·크기 변경). smooth=false 면 애니메이션 없이 바로
  function bnGo(i, smooth) {
    var tr = document.querySelector('#banner .bn-track'); if (!tr) return;
    var n = bnReal(tr); if (!n) return;
    if (n < 2) { bnStop(tr); bnIdx = 0; tr.scrollTo({ left: 0, behavior: 'auto' }); bnMark(); return; }
    var j = ((i % n) + n) % n;
    if (smooth) { bnTo(tr, bnAim(bnAnim && bnAnim.tr === tr ? bnAnim.to : tr.scrollLeft / bnW(tr), j, n)); return; }
    bnStop(tr); bnIdx = j; bnJump(tr, (j + 1) * bnW(tr)); bnMark();
  }
  // 이전/다음: 지금 가는 중인 목표에서 한 칸 더(연타 대응)
  function bnStep(d) {
    var tr = document.querySelector('#banner .bn-track'); if (!tr || bnReal(tr) < 2) return;
    bnTo(tr, (bnAnim && bnAnim.tr === tr ? bnAnim.to : Math.round(tr.scrollLeft / bnW(tr))) + d);
  }
  // 손가락·트랙패드로 직접 넘기기 시작하면 내 애니메이션을 멈추고 맡겨요. 멈춘 뒤 현재 칸 확정
  function bnSettle(tr) {
    if (bnAnim) return;
    var n = bnReal(tr); if (n < 2) return;
    var w = bnW(tr), raw = Math.round(tr.scrollLeft / w), prev = bnIdx;
    if (raw <= 0) { bnIdx = n - 1; bnJump(tr, n * w); }
    else if (raw >= n + 1) { bnIdx = 0; bnJump(tr, w); }
    else { bnIdx = raw - 1; if (tr.style.scrollSnapType) { tr.style.scrollSnapType = ''; tr.style.scrollBehavior = ''; } }
    if (bnIdx !== prev) bnMark();
  }
  // 일시 정지 신호: 마우스 올림·초점·터치는 각자 따로 켜고 끄고(하나가 끝나도 다른 신호가 남아 있으면 계속 멈춤), 사용자가 누른 일시 정지는 항상 우선
  var bnHolds = { hover: false, focus: false, touch: false }, bnUserPause = false, bnTouchT = 0;
  function bnHoldSet(k, v) {
    bnHolds[k] = v; bnHold = bnHolds.hover || bnHolds.focus || bnHolds.touch || bnUserPause; bnMark();
  }
  function bnKey(v) { v = String(v || ''); var h = v.length | 0, i; for (i = 0; i < v.length; i += 211) h = (h * 31 + v.charCodeAt(i)) | 0; return h; }
  // 방송 당일·방송 중에는 방송 배너(맨 앞 칸)에 두 배로 머물러요(진행 막대도 두 배 길이)
  var bnDwell = false;
  function bnSpot() { var bx = $('banner'); return !!bx && bx.classList.contains('bn-spot'); }
  function bnMark() {
    document.querySelectorAll('#banner .bn-dot').forEach(function (d, j) { d.classList.toggle('on', j === bnIdx); d.setAttribute('aria-current', j === bnIdx ? 'true' : 'false'); });
    var bx = $('banner'); bx.style.setProperty('--bn-ms', (bnIdx === 0 && bnSpot() ? BN_MS * 2 : BN_MS) + 'ms');
    var run = !bnHold && !document.hidden && !bnUserPause, bar = bx.querySelector('.bn-prog i');
    // 마우스를 올려 멈출 때는 진행 막대가 0으로 튀지 않고 지금 채워진 자리에서 멈춰요(호버 중 "다시 처음부터"로 보이는 문제 방지)
    if (!run && bar && bx.classList.contains('run')) bar.style.width = getComputedStyle(bar).width;
    bx.classList.remove('run'); void bx.offsetWidth;
    if (run) { if (bar) bar.style.width = ''; bx.classList.add('run'); }
  }
  function bnPlay() {
    clearInterval(bnTimer); bnDwell = false;
    if (bnReduced()) return;
    bnTimer = setInterval(function () {
      if (bnHold || document.hidden || $('list-view').hidden) return;
      if (bnIdx === 0 && bnSpot() && (bnDwell = !bnDwell)) return;
      bnDwell = false; bnStep(1);
    }, BN_MS);
  }
  // 방송 상태가 바뀌는 시각(시작·종료)에 맞춰 배너를 다시 그려요(1분 점검보다 빨리). 시작까지 남은 시간 글자는 칸을 다시 그리지 않고 글자만 바꿔요
  var bnAirT = 0;
  function bnAirSched() {
    clearTimeout(bnAirT);
    var man = Array.isArray(window.NTE_BANNERS) ? window.NTE_BANNERS : [], now = Date.now(), nx = 0;
    man.forEach(function (b) { if (!b || !b.hero) return; var x = bnAirNext(b, now); if (x > now && (!nx || x < nx)) nx = x; });
    if (nx) bnAirT = setTimeout(function () { try { bnRender(); } catch (e) {} }, Math.min(nx - now + 800, 2000000000));
  }
  function bnAirTick() {
    var now = Date.now();
    document.querySelectorAll('#banner .bn-cd').forEach(function (e) { var s = bnCount((+e.getAttribute('data-st') || 0) - now); if (e.textContent !== s) e.textContent = s; });
  }
  // 방송 배너 오른쪽 위 칩: 방송 중 ON AIR(깜빡이는 램프) · 당일 시각 + 남은 시간 · 종료 다시보기 · 그 외 D-n
  function bnChip(x) {
    if (x.ph === 'live') return '<span class="bn-dd bn-onair" aria-hidden="true"><i class="bn-lamp"></i>ON AIR</span>';
    if (x.ph === 'ended') return '';   // 종료 후엔 위쪽 칩 없이 아래 「다시보기」 버튼만 (같은 글을 두 번 띄우지 않아요)
    if (x.ph === 'today') return '<span class="bn-dd bn-today" aria-hidden="true">오늘 ' + esc(x.time) + '</span><span class="bn-cd" data-st="' + (+x.st || 0) + '" aria-hidden="true">' + esc(bnCount((+x.st || 0) - Date.now())) + '</span>';
    return '<span class="bn-dd" aria-hidden="true">' + esc(String(x.when).replace(/<[^>]+>/g, '')) + '</span>';
  }
  function bnContestSlide(x) {
    return '<a class="bn-slide bn-contest" href="' + esc(x.href) + '" aria-label="' + esc(x.title) + ' 대회 바로가기">' +
      '<span class="bn-duo" aria-hidden="true"></span>' +
      '<span class="bn-invite"><span class="bn-cup"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10"/></svg>PARTY SHOWCASE</span>' +
      '<strong>나만의 조합 <em>SEASON2</em></strong>' +
      '<span class="bn-join">대회 바로가기 <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 10h15m-6-6 6 6-6 6"/></svg></span></span></a>';
  }
  function bnRender() {
    var bx = $('banner'); if (!bx) return;
    var items = bnItems(), sig = bnToday() + '|' + store.length + '|' + items.map(function (x) { return [x.title, x.when, x.tag, x.sub, x.href, x.cta, x.ph, bnKey(x.img), bnKey(x.evBg), bnKey(x.bg && x.bg.src), bnKey(x.art && (x.art.listImage || x.art.image)), bnKey(x.arkIcon)].join('\u0001'); }).join('~');
    if (sig === bnSig) return; bnSig = sig; bnStop();
    if (!items.length) { bx.hidden = true; bx.classList.remove('bn-spot', 'bn-live'); clearInterval(bnTimer); return; }
    var air = items.filter(function (x) { return x.hero; })[0], ph = air ? air.ph : 'pre';
    bx.classList.toggle('bn-spot', ph === 'today' || ph === 'live'); bx.classList.toggle('bn-live', ph === 'live');   // 당일: 금빛 테두리 · 방송 중: 붉은 테두리
    bx.hidden = false; bx.style.setProperty('--bn-ms', BN_MS + 'ms');
    bx.setAttribute('role', 'region'); bx.setAttribute('aria-roledescription', '캐러셀'); bx.setAttribute('aria-label', '소식 배너'); bx.classList.toggle('paused', bnUserPause);
    var multi = items.length > 1;
    bx.innerHTML = '<div class="bn-track" tabindex="0" aria-live="off">' + items.map(function (x, i) {
      if (x.contest) return bnContestSlide(x);
      var art = x.bg ? '<img class="bn-char bn-art2' + (x.bg.whole ? ' bn-whole' : '') + '" decoding="async" src="' + esc(x.bg.src) + '" alt="" style="object-position:' + esc(x.bg.pos) + '">' : x.art ? (function () { var src = x.art.listImage || x.art.image; return /^(\/_blob\/|assets\/|data:image\/)/.test(src || '') ? '<img class="bn-char" decoding="async" src="' + esc(src) + '" alt="">' : ''; })() : '';
      var evImg = x.evBg ? '<img class="bn-char bn-evbg' + (BN_EVP[x.evKey] && BN_EVP[x.evKey].whole ? ' bn-evw' : '') + '" decoding="async" src="' + esc(x.evBg) + '" alt="" style="' + (BN_EVP[x.evKey] ? '--fx:' + BN_EVP[x.evKey].fx + ';--w:' + BN_EVP[x.evKey].w + (BN_EVP[x.evKey].xm ? ';--xtm:' + BN_EVP[x.evKey].xm : '') + (BN_EVP[x.evKey].mk ? ';--mk:' + BN_EVP[x.evKey].mk + '%' : '') + (BN_EVP[x.evKey].mt ? ';--mt:' + BN_EVP[x.evKey].mt + '%' : '') + (BN_EVP[x.evKey].dm ? ';--dm:' + BN_EVP[x.evKey].dm : '') + ';object-position:50% ' + Math.round(BN_EVP[x.evKey].fy * 100) + '%' : '') + '">' : '', ext = /^https:\/\//.test(x.href), arkImg = x.arkIcon ? '<span class="bn-arkw" aria-hidden="true"><img class="bn-ark" src="' + esc(x.arkIcon) + '" alt="" decoding="async"></span>' : '';
      return '<a class="bn-slide bn-t' + (x.hot ? 'h' : (x.k < 0 ? 3 : x.k)) + (x.hot ? ' bn-hot' : '') + (x.hero ? ' bn-hero' + (x.ph && x.ph !== 'pre' ? ' bn-ph-' + x.ph : '') : '') + (x.bg ? ' bn-bgart' : '') + (x.arkIcon ? ' bn-arkb ' + esc(x.theme || '') : '') + (x.evBg ? ' bn-evb' : '') + '" href="' + esc(x.href) + '"' + (x.calTarget ? ' data-cal-target="' + x.calTarget + '"' : '') + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '><span class="bn-txt"><span class="bn-tag">' + (x.hot ? '<i class="bn-bolt" aria-hidden="true">!</i>' : '') + esc(x.tag) + '</span><h3 class="bn-title">' + esc(x.title) + '</h3><p class="bn-sub">' + bnSubHtml(x) + '</p></span>' + art + evImg + arkImg + (x.hero ? bnChip(x) : '') + (x.cta ? '<span class="bn-cta"><svg class="bn-yt" viewBox="0 0 28 20" width="28" height="20" aria-hidden="true"><rect width="28" height="20" rx="6"></rect><path d="M11.3 5.6v8.8L19 10z"></path></svg><span>' + esc(x.cta) + '</span></span>' : '') + (x.hero ? '<img class="bn-bg" src="' + esc(x.img) + '" alt="" decoding="async">' : '') + '</a>';
    }).join('') + '</div>' + (multi ? '<button type="button" class="bn-arrow l" aria-label="이전 배너">‹</button><button type="button" class="bn-arrow r" aria-label="다음 배너">›</button><div class="bn-ctl' + (items.length > 14 ? ' many' : '') + '">' + items.map(function (x, i) { return '<button type="button" class="bn-dot" aria-label="' + (i + 1) + '번 배너: ' + esc(x.title) + '"></button>'; }).join('') + '</div><button type="button" class="bn-pause" aria-pressed="' + (bnUserPause ? 'true' : 'false') + '" aria-label="' + (bnUserPause ? '배너 자동 넘김 다시 시작' : '배너 자동 넘김 일시 정지') + '"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path class="bn-ic-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/><path class="bn-ic-play" d="M8 5l11 7-11 7z"/></svg></button><div class="bn-prog"><i></i></div>' : '');
    var trk = bx.querySelector('.bn-track');
    if (multi && trk) {
      var kids = [].slice.call(trk.children), cf = kids[0].cloneNode(true), cl = kids[kids.length - 1].cloneNode(true);
      [cf, cl].forEach(function (c) { c.classList.add('bn-clone'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('tabindex', '-1'); });
      trk.insertBefore(cl, kids[0]); trk.appendChild(cf);
    }
    bnIdx = 0; bnGo(0, false); if (multi) bnPlay(); else clearInterval(bnTimer);
    bnAirSched();
  }
  (function () {
    var bx = $('banner'); if (!bx) return;
    bx.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('bn-pause')) {
        bnUserPause = !bnUserPause; b.setAttribute('aria-pressed', bnUserPause ? 'true' : 'false'); b.setAttribute('aria-label', bnUserPause ? '배너 자동 넘김 다시 시작' : '배너 자동 넘김 일시 정지');
        bx.classList.toggle('paused', bnUserPause); bnHoldSet('hover', bnHolds.hover); return;
      }
      if (b.classList.contains('bn-arrow')) bnStep(b.classList.contains('r') ? 1 : -1);
      else if (b.classList.contains('bn-dot')) bnGo([].indexOf.call(b.parentNode.children, b), true);
      bnPlay();
    });
    bx.addEventListener('mouseenter', function () { bnHoldSet('hover', true); }); bx.addEventListener('mouseleave', function () { bnHoldSet('hover', false); });
    bx.addEventListener('focusin', function () { bnHoldSet('focus', true); });
    bx.addEventListener('focusout', function (e) { if (!e.relatedTarget || !bx.contains(e.relatedTarget)) bnHoldSet('focus', false); });
    bx.addEventListener('touchstart', function () { clearTimeout(bnTouchT); bnHoldSet('touch', true); }, { passive: true });
    bx.addEventListener('touchend', function () { clearTimeout(bnTouchT); bnTouchT = setTimeout(function () { bnHoldSet('touch', false); }, 1500); }, { passive: true });
    bx.addEventListener('touchcancel', function () { clearTimeout(bnTouchT); bnTouchT = setTimeout(function () { bnHoldSet('touch', false); }, 1500); }, { passive: true });
    var st = 0;
    var onScroll = function (e) { var tr = e.target; if (!tr.classList || !tr.classList.contains('bn-track') || bnAnim) return; clearTimeout(st); st = setTimeout(function () { bnSettle(tr); }, 90); };
    bx.addEventListener('scroll', onScroll, { capture: true, passive: true });
    bx.addEventListener('scrollend', function (e) { var tr = e.target; if (tr.classList && tr.classList.contains('bn-track') && !bnAnim) { clearTimeout(st); bnSettle(tr); } }, { capture: true, passive: true });
    // 손가락/트랙패드로 직접 넘기면 내 애니메이션은 멈춰요(브라우저 스냅이 이어받음)
    bx.addEventListener('touchstart', function (e) { var tr = e.target.closest && e.target.closest('.bn-track'); if (tr) bnStop(tr); }, { passive: true });
    // 가로 스크롤 전용 칸이라, 마우스 휠처럼 세로로만 돌리는 입력을 브라우저가 옆으로 바꿔치기할 수 있어요 → 세로 휠은 막고 페이지를 그대로 스크롤해요(옆으로 트랙패드로 미는 건 그대로 둠)
    bx.addEventListener('wheel', function (e) {
      var tr = e.target.closest && e.target.closest('.bn-track'); if (!tr) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { if (bnAnim) bnStop(tr); return; }
      e.preventDefault(); window.scrollBy(0, e.deltaY);
    }, { passive: false });
    bx.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var tr = bx.querySelector('.bn-track'); if (!tr || bnReal(tr) < 2) return;
      e.preventDefault(); bnStep(e.key === 'ArrowRight' ? 1 : -1); bnPlay();
    });
    var rz = 0; window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { bnGo(bnIdx, false); }); });
    window.__bnSync = function () { var tr = bx.querySelector('.bn-track'); if (tr && tr.clientWidth) bnGo(bnIdx, false); };
    document.addEventListener('visibilitychange', bnMark);
  })();
  window.__bn = bnRender;
  setInterval(bnAirTick, 15000);
  try { bnRender(); } catch (e) {}
  (function () {
    var key = function () { return bnToday() + '|' + calPhaseDay(); }, day = key();   // 하루가 바뀔 때와 픽업이 끝나는 시각에 목록까지 다시 그려요
    function refresh() {
      var d = key();
      if (d !== day) {
        day = d;
        if (typeof render === 'function' && store.length) render();
        else { bnRender(); if (window.__pickup) window.__pickup(); }
        if (!$('calendar-view').hidden) calRender();
      } else bnRender();
    }
    function scheduleReset() {
      var delay = (bnToday() + 1) * 86400000 + 5 * 3600000 - bnWall();
      setTimeout(function () { refresh(); scheduleReset(); }, Math.max(1000, delay));
    }
    scheduleReset();
    setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  })();
