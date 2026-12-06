  function iconSvg(el) { return EMIMG[el] ? '<img loading="lazy" decoding="async" src="' + EMIMG[el] + '" alt="" draggable="false">' : (ELEMENT_ICONS[el] || ''); }

  // 캐릭터별 일러스트 위치 보정(선택): cardZoom/cardX/cardY = 목록 카드의 상반신 확대·위치, zoom/zoomX/zoomY = 상세 페이지의 확대·위치(%)
  function artStyle(c) {
    var map = [['cardZoom', '--cz', ''], ['cardX', '--cx', '%'], ['cardY', '--cy', '%'], ['zoom', '--dz', ''], ['zoomX', '--dx', '%'], ['zoomY', '--dy', '%']], out = '';
    map.forEach(function (r) { var n = parseFloat(c[r[0]]); if (isFinite(n)) out += r[1] + ':' + n + r[2] + ';'; });
    return out ? ' style="' + out + '"' : '';
  }
  function artHtml(c, card) {
    // 일반 캐릭터는 image(파일명 *_image), 제로처럼 목록/상세가 다른 경우는 listImage(*_listImage) / detailimagefh(*_detailimagefh)를 사용
    var src = card ? (c.listImage || c.image) : (c.detailimagefh || c.image);
    var ok = typeof src === 'string' && /^(\/_blob\/|assets\/|data:image\/)/.test(src);
    return '<div class="art"' + artStyle(c) + '>' + (ok ? '<img loading="lazy" decoding="async" src="' + esc(src) + '" alt="' + esc(c.name) + '">' : '') + '</div>';
  }
  function nameHtml(c) { return c.name ? esc(c.name) : '<span class="ph"></span>'; }
  // 현재 진행 중인 버전(캘린더에서 시작일이 지난 가장 최근 버전)에 출시된 캐릭터에 New! 태그
  function curVer() {
    var t = bnToday(), best = '';
    Object.keys(CALD).sort().forEach(function (v) { if (calDay(cY(CALD[v].period[0])) <= t) best = v; });
    return best;
  }
  var CUR_VER = '', CUR_DAY = 0, RERUN = {}, PHASE = {}, ALLC = {}, CUR_PHASE = 0;
  // 한 버전은 전반(첫 픽업 시작일)·후반(두 번째 픽업 시작일)으로 나뉜다. 현재 기간(전반/후반)의 픽업만 New!/복각 표시
  function curSync() {
    var d = bnToday(); if (d === CUR_DAY) return; CUR_DAY = d; CUR_VER = curVer(); RERUN = {}; PHASE = {}; ALLC = {}; CUR_PHASE = 0;
    var ev = (CUR_VER && CALD[CUR_VER] ? CALD[CUR_VER].ev : []).filter(function (x) { return x[0] === 'c'; });
    var starts = [];
    ev.forEach(function (x) { var k = calDay(cY(x[2])); if (starts.indexOf(k) < 0) starts.push(k); });
    starts.sort(function (a, b) { return a - b; });
    var cur = starts.length ? starts[0] : 0, idx = 0;
    starts.forEach(function (k, i) { if (k <= d) { cur = k; idx = i; } });
    CUR_PHASE = starts.length ? idx + 1 : 0;
    ev.forEach(function (x) {
      var m = /\(([^)]+)\)\s*$/.exec(x[1]); if (!m) return;
      ALLC[m[1]] = 1; if (calDay(cY(x[2])) === cur) PHASE[m[1]] = 1;
    });
  }
  function isNewChar(c) { curSync(); return !!CUR_VER && String(c.version || '').trim() === CUR_VER && (!!PHASE[c.name] || !ALLC[c.name]); }
  // 이전 버전에 나온 캐릭터가 현재 기간(전반/후반) 픽업에 다시 나오면 복각
  function isRerun(c) { curSync(); return !isNewChar(c) && !!c.name && !!PHASE[c.name]; }
  function cardHtml(c) {
    var nw = isNewChar(c), rr = !nw && isRerun(c);
    return '<a class="mini' + (fresh[c.id] ? ' new' : '') + (nw ? ' is-new' : '') + (rr ? ' is-rerun' : '') + '" href="#character-' + esc(c.id) + '" aria-label="' +
      esc(c.name || '캐릭터') + (nw ? ' (신규 캐릭터)' : rr ? ' (복각 캐릭터)' : '') + ' 상세 보기">' + (nw ? '<span class="new-tag" aria-hidden="true">New!</span>' : rr ? '<span class="new-tag rerun-tag" aria-hidden="true">Comeback!</span>' : '') + artHtml(c, true) +
      '<div class="mini-head"><span class="avatar">' + iconSvg(c.element) + '</span><div class="mini-txt"><div class="nm">' + nameHtml(c) + '</div>' +
      (c.nameAlt ? '<div class="sub">' + esc(c.nameAlt) + '</div>' : '') + '</div></div></a>';
  }

  function val(x) { var t = Array.isArray(x) ? x.join(' | ') : x; return t ? esc(t) : '—'; }
  function pill(name, x, wide) { return '<div class="pill' + (wide ? ' wide' : '') + '"><span><b>' + name + '</b>: ' + val(x) + '</span></div>'; }
  function realPill(c) {
    var rows = [['한국어', c.realName], ['영어', c.realNameEn], ['중국어', c.realNameCn], ['일본어', c.realNameJp]].filter(function (r) { return r[1]; }).map(function (r) {
      return '<span class="rl"><em class="lg">' + r[0] + '</em>' + esc(r[1]) + '</span>';
    }).join('');
    return '<div class="pill wide real" tabindex="0" role="button" aria-label="본명 (스포일러: 누르거나 마우스를 올리면 표시)" onclick="this.classList.toggle(\'on\')"><span><b>본명</b><i class="rv">' + rows + '</i></span></div>';
  }
  function voice(lang, x, sub, subLabel) { return '<div><span class="lang">' + lang + '</span>' + val(x) + (sub ? '<span class="vsub">' + esc(subLabel || '') + ' · <b>' + esc(sub) + '</b></span>' : '') + '</div>'; }
  // 중국어 이름: nameCnPy(한자 글자 수와 같은 개수의 한어병음, 공백 구분) / 일본어 이름: nameJpRb(후리가나, 공백 구분 이름 단위)
  function rubyCn(c) {
    var n = c.nameCn || '', py = String(c.nameCnPy || '').trim().split(/\s+/).filter(Boolean), ch = Array.from(n);
    if (!n) return '';
    if (py.length && py.length === ch.length) return ch.map(function (x, i) { return '<ruby>' + esc(x) + '<rp>(</rp><rt>' + esc(py[i]) + '</rt><rp>)</rp></ruby>'; }).join('');
    return esc(n);
  }
  function rubyJp(c) {
    var n = c.nameJp || '', rb = String(c.nameJpRb || '').trim();
    if (!n) return '';
    if (!rb) return esc(n);
    var a = n.split(/\s+/), b = rb.split(/\s+/);
    if (a.length !== b.length) { a = [n]; b = [rb.replace(/\s+/g, '')]; }
    return a.map(function (x, i) { return '<ruby>' + esc(x) + '<rp>(</rp><rt>' + esc(b[i]) + '</rt><rp>)</rp></ruby>'; }).join(' ');
  }
  function altNamesHtml(c) { return [c.nameAlt ? esc(c.nameAlt) : '', rubyCn(c), rubyJp(c)].filter(Boolean).join(' / '); }
  function altNames(c) { return [c.nameAlt, c.nameCn, c.nameJp].filter(Boolean).join(' / '); }
  function detailHtml(c) {
    return artHtml(c) +
      '<div class="ib-head"><span class="ib-avatar">' + iconSvg(c.element) + '</span><div><h2 class="ib-name">' + nameHtml(c) + '</h2>' +
      (altNames(c) ? '<p class="ib-sub">' + altNamesHtml(c) + '</p>' : '') + '</div></div>' +
      '<div class="ib-body"><div class="banner">이능력: ' + (c.ability ? '「' + esc(c.ability) + '」' : '—') + '</div>' +
      '<p class="tags">' + val(c.summary) + '</p>' +
      '<div class="pills">' + pill('소속', c.affiliation || ((c.affiliationPath || []).slice(-1)[0] || '').replace(/\//g, ' / '), true) + pill('생일', c.birthday) + pill('이능력 속성', c.element) +
      pill('아크', c.ark) + pill('전투 포지션', c.positionText || c.positions, true) + (c.realName ? realPill(c) : '') + '</div>' +
      '<div class="voice"><h3>성우 정보</h3><div class="voice-grid">' +
      (function (vs) { var L = vs.label || ''; return voice('한국어', c.voiceKr, vs.kr, L) + voice('영어', c.voiceEn, vs.en, L) + voice('중국어', c.voiceCn, vs.cn, L) + voice('일본어', c.voiceJp, vs.jp, L); })(c.voiceSub && typeof c.voiceSub === 'object' ? c.voiceSub : {}) +
      '</div></div></div>';
  }

  function render() {
    var shown = [];
    store.forEach(function (c, i) { if (matches(c, i)) shown.push(c); });
    $('count').textContent = loaded ? '총 ' + shown.length + '명' : (failed ? '저장소에 연결하지 못해 임시 목록을 보여줘요.' : '불러오는 중…');
    $('grid').innerHTML = shown.length ? shown.map(cardHtml).join('') :
      (loaded ? '<p class="empty">' + (store.length ? '선택한 분류에 해당하는 캐릭터가 없어요.' : '아직 등록된 캐릭터가 없어요.') + '</p>' : '');
    if (window.applyStag) window.applyStag();

    var any = false;
    $('groups').innerHTML = GROUPS.map(function (grp, g) {
      var s = sel[g];
      if (s.length) any = true;
      var out = '<div class="col' + (open[g] ? ' open' : '') + '"><button type="button" class="chip' + (s.length ? ' has-sel' : '') +
        '" data-toggle="' + g + '" aria-expanded="' + open[g] + '">' + esc(grp.name) + '</button>';
      if (open[g]) out += levelHtml(g, GROUPS[g].tree, '', s);
      return out + '</div>';
    }).join('');
    $('reset-row').innerHTML = any ? '<button type="button" class="chip reset" data-reset="1">분류 초기화</button>' : '';
    document.body.classList.toggle('dim', open.some(Boolean));
    if (window.__bn) window.__bn();
    if (location.hash === '#gallery' && typeof galRender === 'function') { galSig = ''; galRender(); }
  }

  $('filters').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.reset) {
      sel = GROUPS.map(function () { return []; });
    } else if (b.dataset.toggle !== undefined) {
      var t = +b.dataset.toggle;
      var was = open[t];
      open = GROUPS.map(function () { return false; });
      if (was) {
        // 열려 있는 분류 버튼(속성, 아크, 포지션, 소속)을 다시(두 번째) 누르면 분류 초기화
        sel = GROUPS.map(function () { return []; });
      } else {
        sel = GROUPS.map(function (n, i) { return i === t ? sel[i] : []; });
      }
      open[t] = !was;
    } else {
      var g = +b.dataset.g, key = b.dataset.key;
      // 항목을 눌렀을 때는 그 항목만 켜고 끈다(다른 선택은 그대로). 상위 항목을 끄면 그 아래 선택도 함께 해제된다.
      sel[g] = sel[g].indexOf(key) >= 0 ?
        sel[g].filter(function (x) { return x !== key && x.indexOf(key + '>') !== 0; }) : sel[g].concat(key);
      // 대분류를 전부 선택하면 '전체'와 같으므로 선택을 모두 초기화합니다.
      if (GROUPS[g].tree.every(function (nd) { return nd.hidden || sel[g].indexOf(nd.n) >= 0; })) sel[g] = [];
    }
    render();
  });

  // 분류 영역 밖을 누르거나 Esc를 누르면 열려 있는 분류를 닫아요(선택은 그대로 유지)
  function closeGroups() { if (open.some(Boolean)) { open = GROUPS.map(function () { return false; }); render(); } }
  document.addEventListener('click', function (e) { if (document.body.classList.contains('dim') && e.composedPath().indexOf($('filters')) < 0) closeGroups(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeGroups(); });

