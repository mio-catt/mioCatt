  // 각성 데이터 항목: awakenImage = '이미지 주소', awakenAnim = '6돌 영상 주소' (감정사는 { male, female }), resonance1 / resonance2 = 공명 효과 설명
  // 자물쇠 6개를 눌러 해금합니다: 3개 해금 → 첫 번째 공명 효과, 6개 모두 해금 → 두 번째 공명 효과 (해금 상태는 이 화면에서만 유지)
  var LOCK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>';
  var awTips, awState = {}, awEffects = [], awRes = [], awTimer = null, awVariant = {};
  // 각성 데이터 항목(모두 선택): awakenImage = 일러스트 주소,
  //   awakenEffects = [ '1번 아이콘 효과 설명' 또는 { title: '효과 이름', text: '설명' }, ... 최대 6개 ] (3×2 아이콘 순서),
  //   resonance1 / resonance2 = 첫 번째 / 두 번째 공명 효과 설명
  // 작동 방식: 자물쇠(위→아래 순서)를 누르면 'Lv.N 각성' 패널이 열리고, 아이콘(효과)을 고른 뒤 [활성화] → 자물쇠에 아이콘이 적용됩니다.
  //   활성화한 단계는 [변경](다른 효과로 교체), 마지막 단계는 [해제]할 수 있어요. 3개 활성화 시 첫 번째, 6개 시 두 번째 공명 효과가 열립니다.
  // 각성 버튼/자물쇠가 공유하는 아이콘(순서대로 1~6)
  var AWI = [
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.3 6.4 6.7 2.6-6.7 2.6L12 20.5l-2.3-6.4L3 11.5l6.7-2.6z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l8 3v6.2c0 4.6-3.2 8-8 9.8-4.8-1.8-8-5.2-8-9.8V5.5z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2L4.5 13.5H10L9 22l10-12.5h-6z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-8.5-5.3-8.5-11.2A4.6 4.6 0 0 1 12 7.4a4.6 4.6 0 0 1 8.5 2.4C20.5 15.7 12 21 12 21z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.8 4 5.5 5.6 5.5 10.3A5.5 5.5 0 0 1 12 18a5.5 5.5 0 0 1-5.5-5.7c0-2.3 1.1-3.6 2.4-4.8.1 1.9.9 3 2 3.4C10.4 7.6 10.6 4.8 12 2zM12 22a3.2 3.2 0 0 1-3.2-3.2h6.4A3.2 3.2 0 0 1 12 22z"/></svg>'
  ];
  var awIcons = [];
  var isStaticMode = false, AW_RES_ID = '72c31ba2a4f79655e085f8bdecbfbd5c';
  var AW_RES = '/_blob/' + AW_RES_ID;
  function awIco(k) { var u = safeUrl(awIcons[k]); return u ? '<img class="aw-img" src="' + esc(u) + '" alt="" loading="lazy" draggable="false">' : (AWI[k] || ''); }
  function awCur() { return charIdFromHash(location.hash); }
  function awakenHtml(c) {
    var img = safeUrl(c.awakenImage);
    var anims = Array.isArray(c.awakenAnim) ? c.awakenAnim.map(safeUrl).filter(Boolean) :
      (c.awakenAnim && typeof c.awakenAnim === 'object' ? [safeUrl(c.awakenAnim.male), safeUrl(c.awakenAnim.female)].filter(Boolean) : [safeUrl(c.awakenAnim)].filter(Boolean));
    var isZero = c.id === 'p01', variant = awVariant[c.id] || 'male';
    var animAttrs = isZero && c.awakenAnim && typeof c.awakenAnim === 'object' ?
      ' data-src-male="' + esc(safeUrl(c.awakenAnim.male)) + '" data-src-female="' + esc(safeUrl(c.awakenAnim.female)) + '"' :
      ' data-sources="' + esc(anims.join('|')) + '"';
    awTips = c.skillTips;
    awEffects = Array.isArray(c.awakenEffects) ? c.awakenEffects : [];
    awRes = [c.resonance1, c.resonance2];
    awIcons = (Array.isArray(c.awakenIcons) ? c.awakenIcons : []).slice(0, 6);
    while (awIcons.length < 6) awIcons.push('');
    awIcons.push(AW_RES, AW_RES); // 공명 효과(각성 3·6단계 보너스) 아이콘은 모든 캐릭터 공통
    var W = 1240, H = 795, cx = 412, cy = 397, r = 290, ang = [250, 222, 194, 166, 138, 110], dots = '';
    for (var i = 0; i < 6; i++) {
      var px = cx + r * Math.cos(ang[i] * Math.PI / 180), py = cy + r * Math.sin(ang[i] * Math.PI / 180);
      dots += '<button type="button" class="aw-node" data-aw="' + i + '" style="left:' + (px / W * 100).toFixed(2) + '%;top:' + (py / H * 100).toFixed(2) + '%"></button>';
    }
    var pts = ang.map(function (a) { return [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)]; });
    // 속성별 색(속성 아이콘 색과 같은 계열)을 각성 디자인의 그라데이션과 강조색에 반영합니다.
    var EC = { '빛': '#dee9de', '령': '#9ae7cc', '주': '#d8576b', '암': '#bdb9ed', '혼': '#9bcfe9', '상': '#ede983' };
    var ec = EC[c.element] || '', dk = '';
    if (ec) { var rgb = [1, 3, 5].map(function (k) { return parseInt(ec.substr(k, 2), 16); }), base = [34, 34, 42];
      dk = '#' + rgb.map(function (v, k) { return ('0' + Math.round(v * 0.5 + base[k] * 0.5).toString(16)).slice(-2); }).join(''); }
    return '<h3>각성</h3><div class="media-body"' + (ec ? ' style="--awc:' + ec + ';--awd:' + dk + '"' : '') + '><div class="aw-stage" id="aw-stage">' +
      '<div class="aw-frame"><div class="aw-pic">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(c.name || '') + ' 각성" loading="lazy">' : '') + (anims.length ? '<video class="aw-anim"' + animAttrs + ' aria-label="' + esc(c.name || '') + ' 6돌 각성 영상" muted playsinline preload="none" hidden></video>' : '') + '</div>' +
      '<span class="aw-cap tl">AWAKEN</span><span class="aw-cap bl">' + esc(c.nameAlt || c.name || '') + '</span><span class="aw-cap bc">SPECIAL FILE</span></div>' +
      '<svg class="aw-arc" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1) + ' A' + r + ' ' + r + ' 0 0 0 ' + pts[5][0].toFixed(1) + ' ' + pts[5][1].toFixed(1) + '" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/></svg>' +
      dots + '</div>' +
      (isZero ? '<div class="aw-variant" role="group" aria-label="감정사 성별 선택"><button type="button" data-aw-variant="male" class="' + (variant === 'male' ? 'on' : '') + '" aria-pressed="' + (variant === 'male') + '">남캐</button><button type="button" data-aw-variant="female" class="' + (variant === 'female' ? 'on' : '') + '" aria-pressed="' + (variant === 'female') + '">여캐</button></div>' : '') +
      '<p class="aw-hint"><span>자물쇠를 위에서부터 눌러 각성을 시작하세요</span> · 활성화 <b id="aw-cnt">0 / 6</b></p>' +
      '<div class="aw-panel" id="aw-panel" hidden></div></div>';
  }
  function awGet(id) { return awState[id] || (awState[id] = { icons: [null, null, null, null, null, null], sel: null, choice: null, tab: 'eff' }); }
  function awN(st) { return st.icons.filter(function (x) { return x !== null; }).length; }
  function awEff(k) {
    var e = awEffects[k];
    if (e && typeof e === 'object') return { t: e.title || ('효과 ' + (k + 1)), x: e.text || '' };
    return { t: '효과 ' + (k + 1), x: typeof e === 'string' ? e : '' };
  }
  function awToast(msg) {
    var t = $('aw-toast');
    if (!t) { t = document.createElement('div'); t.id = 'aw-toast'; t.className = 'aw-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(awTimer); awTimer = setTimeout(function () { t.classList.remove('show'); }, 1700);
  }
  function awPanel(st, n) {
    var i = st.sel, ic = st.icons, cur = ic[i], on = cur !== null, c = st.choice, j;
    var h = '<div class="aw-ph"><b>Lv.' + (i + 1) + ' 각성</b><span class="aw-badge' + (on ? ' on' : '') + '">' + (on ? '활성화 중' : '비활성화') + '</span></div>' +
      '<div class="aw-tabs" role="tablist"><button type="button" role="tab" class="' + (st.tab === 'eff' ? 'on' : '') + '" data-tab="eff">각성 효과</button><button type="button" role="tab" class="' + (st.tab === 'res' ? 'on' : '') + '" data-tab="res">공명 효과</button></div>';
    if (st.tab === 'res') {
      var need = [3, 6];
      h += '<div class="aw-pbody">';
      for (j = 0; j < 2; j++) {
        var open = n >= need[j], rr = String(awRes[j] || ''), k = rr.indexOf(' — '), rn = k > 0 ? rr.slice(0, k) : (j ? '두 번째 공명 효과' : '첫 번째 공명 효과'), rt = k > 0 ? rr.slice(k + 3) : rr;
        h += '<div class="aw-r' + (open ? '' : ' lock') + '"><span class="aw-rn' + (safeUrl(awIcons[6 + j]) ? ' img' : '') + '">' + (safeUrl(awIcons[6 + j]) ? awIco(6 + j) : (j + 1)) + '</span><div><b>' + esc(rn) + '<small class="aw-need">' + (open ? '활성화' : need[j] + '단계 활성화 시 (' + n + ' / ' + need[j] + ')') + '</small></b><p>' + (rt ? skExplain(rt, awTips) : '아직 공개되지 않았어요.') + '</p></div></div>';
      }
      return h + '</div>';
    }
    h += '<div class="aw-pbody"><div class="aw-btns" role="group" aria-label="각성 효과 선택">';
    for (j = 0; j < 6; j++) {
      var usedOther = on && false || (!on && ic.indexOf(j) >= 0 && ic.indexOf(j) !== i);
      h += '<button type="button" class="aw-btn' + (c === j ? ' sel' : '') + (cur === j ? ' cur' : '') + (usedOther ? ' used' : '') + '" data-awb="' + j + '" aria-pressed="' + (c === j) + '" aria-label="효과 ' + (j + 1) + (cur === j ? ' (현재)' : '') + (ic.indexOf(j) >= 0 ? ' (' + (ic.indexOf(j) + 1) + '번 각성)' : '') + '">' + awIco(j) + (ic.indexOf(j) >= 0 ? '<i class="aw-ck">' + (ic.indexOf(j) + 1) + '</i>' : '') + '</button>';
    }
    h += '</div><p class="aw-note">활성화 후 다른 효과로 자유롭게 변경할 수 있어요</p>';
    if (c !== null) {
      var e = awEff(c);
      h += '<div class="aw-detail"><h5><span class="aw-ei">' + awIco(c) + '</span>' + esc(e.t) + (cur === c ? '<em class="aw-curtag">현재</em>' : '') + '</h5><p>' + (e.x ? skExplain(e.x, awTips) : '아직 공개되지 않았어요.') + '</p></div>';
    } else h += '<div class="aw-detail"><p class="aw-none">효과를 선택해 주세요.</p></div>';
    var label = !on ? '활성화' : (c === cur ? '해제' : (ic.indexOf(c) >= 0 ? '교체' : '변경'));
    h += '<button type="button" class="aw-act' + (label === '변경' || label === '교체' ? ' pink' : '') + '" data-act="1"' + (c === null ? ' disabled' : '') + '>' + label + '</button></div>';
    return h;
  }
  // 데스크톱: 자물쇠를 누르지 않아도 효과 패널이 오른쪽에 항상 보입니다(기본: 다음으로 열 단계 선택)
  var awWide = window.matchMedia ? window.matchMedia('(min-width: 1000px)') : { matches: false };
  function awEnsure(st) {
    if (!awWide.matches || st.sel !== null) return;
    var n = awN(st); st.sel = Math.min(n, 5); st.tab = 'eff'; st.choice = st.icons[st.sel];
    if (st.choice === null) { for (var k = 0; k < 6; k++) if (st.icons.indexOf(k) < 0) { st.choice = k; break; } }
  }
  if (awWide.addEventListener) awWide.addEventListener('change', function () { if (awCur()) awSync(); });
  function awSync() {
    var id = awCur(), st = awGet(id), ic = st.icons, n = awN(st), i;
    awEnsure(st);
    var nodes = document.querySelectorAll('#awaken .aw-node');
    for (i = 0; i < nodes.length; i++) {
      var on = ic[i] !== null;
      nodes[i].classList.toggle('on', on);
      nodes[i].classList.toggle('pend', st.sel === i);
      nodes[i].classList.toggle('next', !on && i === n);
      nodes[i].setAttribute('aria-label', '각성 ' + (i + 1) + (on ? ' (활성화됨)' : ' (잠김)'));
      nodes[i].innerHTML = '<span class="aw-no">' + (i + 1) + '</span>' + (on ? awIco(ic[i]) : LOCK);
    }
    var stage = $('aw-stage'); if (stage) { stage.classList.toggle('act', n > 0); var pn = +stage.getAttribute('data-n'); if (stage.hasAttribute('data-n') && n > pn) { var pic = stage.querySelector('.aw-pic'); if (pic) { pic.classList.remove('flash'); void pic.offsetWidth; pic.classList.add('flash'); setTimeout(function () { pic.classList.remove('flash'); }, 1000); } } stage.setAttribute('data-n', n); }
    var an = document.querySelector('#aw-stage .aw-anim'); // 각성 6개를 모두 열어 공명 2단계가 되면 연출 재생
    if (an) {
      var full = n >= 6, variantSrc = an.getAttribute('data-src-' + (awVariant[id] || 'male'));
      var sources = variantSrc ? [variantSrc] : (an.getAttribute('data-sources') || '').split('|').filter(Boolean);
      var desired = sources[(+an.getAttribute('data-index') || 0) % Math.max(sources.length, 1)] || '';
      if (full && sources.length && (an.hidden || an.getAttribute('data-current-src') !== desired)) {
        an.pause(); an.currentTime = 0;
        an.hidden = false;
        an.setAttribute('data-index', '0');
        an.loop = sources.length === 1;
        an.setAttribute('data-current-src', desired); an.src = desired;
        an.play().catch(function () {});
      } else if (!full && !an.hidden) {
        an.pause(); an.currentTime = 0; an.hidden = true; an.removeAttribute('src'); an.removeAttribute('data-current-src'); an.load(); an.setAttribute('data-index', '0'); an.loop = false;
      }
    }
    var variantButtons = document.querySelectorAll('#awaken [data-aw-variant]');
    for (i = 0; i < variantButtons.length; i++) {
      var selectedVariant = (variantButtons[i].getAttribute('data-aw-variant') === (awVariant[id] || 'male'));
      variantButtons[i].classList.toggle('on', selectedVariant);
      variantButtons[i].setAttribute('aria-pressed', String(selectedVariant));
    }
    var cnt = $('aw-cnt'); if (cnt) cnt.textContent = n + ' / 6';
    var p = $('aw-panel');
    if (p) { p.hidden = st.sel === null; if (st.sel !== null) p.innerHTML = awPanel(st, n); }
  }
  function awakenClick(e) {
    var t = e.target, q = function (s) { return t.closest && t.closest(s); };
    var nd = q('.aw-node'), bt = q('.aw-btn'), tab = q('[data-tab]'), act = q('.aw-act'), variant = q('[data-aw-variant]');
    if (!nd && !bt && !tab && !act && !variant) return;
    var id = awCur(); if (!id) return;
    var st = awGet(id), n = awN(st), animIdx = -1, animCls = '';
    if (variant) {
      awVariant[id] = variant.getAttribute('data-aw-variant');
    } else if (nd) {
      var i = +nd.getAttribute('data-aw');
      if (i > n) { awToast((n + 1) + '번 각성부터 위에서 아래로 차례로 열어 주세요'); nd.classList.remove('shake'); void nd.offsetWidth; nd.classList.add('shake'); return; }
      animIdx = i; animCls = 'pop';
      if (st.sel === i) { if (!awWide.matches) st.sel = null; }
      else { st.sel = i; st.tab = 'eff'; st.choice = st.icons[i]; if (st.choice === null) { for (var k = 0; k < 6; k++) if (st.icons.indexOf(k) < 0) { st.choice = k; break; } } }
    } else if (tab) {
      st.tab = tab.getAttribute('data-tab');
    } else if (bt) {
      var j = +bt.getAttribute('data-awb');
      if (st.icons.indexOf(j) >= 0 && st.icons.indexOf(j) !== st.sel && st.icons[st.sel] === null) { awToast('다른 단계에서 사용 중인 효과예요'); return; }
      st.choice = j;
    } else if (act) {
      var s = st.sel, ch = st.choice, curIc = st.icons[s];
      if (s === null || ch === null) return;
      animIdx = s; animCls = 'unlock';
      if (curIc === null) { st.icons[s] = ch; awToast('각성이 활성화되었습니다.'); }
      else if (ch === curIc) {
        if (s !== n - 1) { awToast('마지막으로 활성화한 단계만 해제할 수 있어요'); return; }
        st.icons[s] = null; awToast('각성이 해제되었습니다.');
      } else {
        var oth = st.icons.indexOf(ch);
        if (oth >= 0 && oth !== s) { st.icons[oth] = curIc; st.icons[s] = ch; awToast('효과가 서로 교체되었습니다.'); }
        else { st.icons[s] = ch; awToast('효과가 변경되었습니다.'); }
      }
    }
    awSync();
    if (animIdx >= 0) {
      var an = document.querySelectorAll('#awaken .aw-node')[animIdx];
      if (an) { an.classList.remove('pop', 'shake', 'unlock'); void an.offsetWidth; an.classList.add(animCls); an.addEventListener('animationend', function f() { an.classList.remove('pop', 'shake', 'unlock'); an.removeEventListener('animationend', f); }); }
    }
    var skc = store.filter(function (x) { return x.id === awCur(); })[0]; if (skc) skUpdate(skc);
  }
