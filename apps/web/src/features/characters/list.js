  function iconSvg(el) { return EMIMG[el] ? '<img loading="lazy" decoding="async" src="' + EMIMG[el] + '" alt="" draggable="false">' : (ELEMENT_ICONS[el] || ''); }

  // 캐릭터별 일러스트 위치 보정(선택): cardZoom/cardX/cardY = 목록 카드의 상반신 확대·위치, zoom/zoomX/zoomY = 상세 페이지의 확대·위치(%)
  function artStyle(c) {
    var map = [['cardZoom', '--cz', ''], ['cardX', '--cx', '%'], ['cardY', '--cy', '%'], ['zoom', '--dz', ''], ['zoomX', '--dx', '%'], ['zoomY', '--dy', '%']], out = '';
    map.forEach(function (r) { var n = parseFloat(c[r[0]]); if (isFinite(n)) out += r[1] + ':' + n + r[2] + ';'; });
    return out ? ' style="' + out + '"' : '';
  }
  // 공식 그림이 없는 동안 화면의 표시용 사본에만 적용합니다(사이트·아티팩트 모두). 원본 데이터는 변경하지 않습니다.
  var PREVIEW_ART = {
    '네모': { full: '89463d6ea4263ec160d7e0f5d6c36acf', card: 'e3c116210e412913c7802daddea30261', face: 'b9cc8bff578e1a2d20bbfcb41503b280' },
    '도요': { full: '19776382bc1cad59831615a3dd87ddb0', card: '47ed21cc5522f19a3d5df7afc20b6222', face: '72f152b692c594008c28c1f20b4ce44c' }
  };
  function applyPreviewArt(c) {
    if (!Object.prototype.hasOwnProperty.call(PREVIEW_ART, c.name) || c.image) return;
    var art = PREVIEW_ART[c.name];
    if (c.listImage || c.detailimagefh) {
      c.image = c.detailimagefh || c.listImage;
      return;
    }
    c.image = assetPath(art.full);
    CARD_TH[art.full] = [art.card, 2.2, 56, 9];
    FACE_TH[art.full] = art.face;
  }
  // 작은 그림(tools/deploy/make_card_thumbs.py): 원본(2160×2560, 0.2~1.5MB) 대신 화면에 실제로 보이는 부분만 잘라 만든 작은 파일을 써서 전송량을 줄여요(이슈 #2 WEB-14).
  //   카드: 지금 데이터의 cardZoom·cardX·cardY 가 만들 때(CARD_TH 의 값)와 같을 때만 써요 — 값을 고쳤거나 원본을 바꿨으면 원래 그림 + 확대로 돌아가서 낡은 그림이 보이지 않아요
  //   파티 아바타: 확대가 CSS 에 고정(scale 2.4)이라 원본 id 만 맞으면 돼요(FACE_TH)
  function thumbNum(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  function cardThumb(c, src) {
    var id = typeof assetId === 'function' ? assetId(src) : '', t = id && typeof CARD_TH !== 'undefined' && Object.prototype.hasOwnProperty.call(CARD_TH, id) ? CARD_TH[id] : null;
    if (!t) return '';
    return Math.abs(t[1] - thumbNum(c.cardZoom, 2.2)) < 1e-9 && Math.abs(t[2] - thumbNum(c.cardX, 56)) < 1e-9 && Math.abs(t[3] - thumbNum(c.cardY, 9)) < 1e-9 ? assetUrl(t[0]) : '';
  }
  function faceThumb(src) {
    var id = typeof assetId === 'function' ? assetId(src) : '';
    return id && typeof FACE_TH !== 'undefined' && Object.prototype.hasOwnProperty.call(FACE_TH, id) ? assetUrl(FACE_TH[id]) : '';
  }
  // 원형 아이콘 전용. 가로 180 기준 얼굴 중심 x, y, 우미츠키와 맞춘 배율.
  var AVATAR_FIT = {
    'Exe': [70, 80, 1.28],
    '네모': [89, 54, 1.39],
    '도요': [96, 75, 1.29],
    '감정사': [45, 75, 1.37],
    '구원': [113, 77, 1.25],
    '나나리': [97, 95, 1.29],
    '니샤': [103, 95, 1.19],
    '다포딜': [105, 80, 1.54],
    '라크리모사': [78, 80, 1.14],
    '레이븐': [80, 80, 1.22],
    '링코': [55, 84, 1.17],
    '민트': [90, 70, 1.4],
    '백장': [100, 73, 1.36],
    '사키리': [95, 83, 1.18],
    '스키아': [96, 69, 1.21],
    '신쿠': [82, 73, 1.29],
    '아들러': [98, 77, 1.11],
    '아카네 린': [80, 82, 1.26],
    '앨리': [86, 95, 1.25],
    '에드가': [87, 87, 1.31],
    '엘림': [91, 89, 1.21],
    '우미츠키': [91, 89, 1.24],
    '일로이': [88, 79, 1.31],
    '잔홍': [84, 79, 1.15],
    '치즈': [90, 90, 1.29],
    '카오스': [89, 84, 1.08],
    '파디아': [83, 65, 1.26],
    '하니엘': [80, 86, 1.22],
    '하토르': [101, 76, 1.3],
    '호토리': [112, 87, 1.4]
  };
  function avatarImg(c) {
    var name = c && c.name, src = c && (c.listImage || c.image);
    if (!src || !Object.prototype.hasOwnProperty.call(AVATAR_FIT, name)) return '';
    // 144px 얼굴 그림은 링코의 왼쪽이 잘려 있어 여백이 있는 3:4 카드 그림을 사용해요.
    var thumb = cardThumb(c, src), fit = AVATAR_FIT[name];
    if (!thumb) return '';
    var style = '--ax:' + (-fit[0] / 1.8).toFixed(2) + '%;--ay:' + (-fit[1] / 1.8).toFixed(2) + '%;--az:' + fit[2];
    return '<img class="nte-avatar" data-portrait="' + esc(name) + '" style="' + style + '" src="' + esc(thumb) + '" alt="" loading="lazy" decoding="async" draggable="false">';
  }
  //   상세: 자르지 않고 가로 1152px 로 줄인 그림(DETAIL_TH). 상세 확대(zoom)가 1 보다 크면 해상도가 모자라니 원본을 써요
  function detailThumb(c, src) {
    var id = typeof assetId === 'function' ? assetId(src) : '';
    return id && thumbNum(c.zoom, 1) <= 1 && typeof DETAIL_TH !== 'undefined' && Object.prototype.hasOwnProperty.call(DETAIL_TH, id) ? assetUrl(DETAIL_TH[id]) : '';
  }
  function artHtml(c, card) {
    // 일반 캐릭터는 image(파일명 *_image), 제로처럼 목록/상세가 다른 경우는 listImage(*_listImage) / detailimagefh(*_detailimagefh)를 사용
    var src = card ? (c.listImage || c.image) : (c.detailimagefh || c.image);
    var ok = typeof src === 'string' && /^(\/_blob\/|assets\/|data:image\/)/.test(src), th = ok && card ? cardThumb(c, src) : '', dt = ok && !card ? detailThumb(c, src) : '';
    return '<div class="art' + (th ? ' th' : '') + '"' + artStyle(c) + '>' + (ok ? '<img loading="lazy" decoding="async" src="' + esc(th || dt || src) + '" alt="' + esc(c.name) + '">' : '') + '</div>';
  }
  function nameHtml(c) { return c.name ? esc(c.name) : '<span class="ph"></span>'; }
  // 현재 진행 중인 버전(캘린더에서 시작일이 지난 가장 최근 버전)에 출시된 캐릭터에 New! 태그
  function curVer() {
    var t = calPhaseDay(), best = '';
    Object.keys(CALD).sort().forEach(function (v) { if (calDay(cY(CALD[v].period[0])) <= t) best = v; });
    return best;
  }
  var CUR_VER = '', CUR_DAY = 0, RERUN = {}, PHASE = {}, ALLC = {}, CUR_PHASE = 0;
  // 한 버전은 전반(첫 픽업 시작일)·후반(두 번째 픽업 시작일)으로 나뉜다. 현재 기간(전반/후반)의 픽업만 New!/복각 표시
  function curSync() {
    var d = calPhaseDay(); if (d === CUR_DAY) return; CUR_DAY = d; CUR_VER = curVer(); RERUN = {}; PHASE = {}; ALLC = {}; CUR_PHASE = 0;
    var ev = (CUR_VER && CALD[CUR_VER] ? CALD[CUR_VER].ev : []).filter(function (x) { return x[0] === 'c'; });
    var starts = [];
    ev.forEach(function (x) { var k = calDay(cY(x[2])); if (starts.indexOf(k) < 0) starts.push(k); });
    starts.sort(function (a, b) { return a - b; });
    var cur = starts.length ? starts[0] : 0, idx = 0;
    starts.forEach(function (k, i) { if (k <= d) { cur = k; idx = i; } });
    CUR_PHASE = starts.length ? idx + 1 : 0;
    ev.forEach(function (x) {
      var m = /\(([^)]+)\)\s*$/.exec(x[1]); if (!m) return;
      ALLC[m[1]] = 1; if (calDay(cY(x[2])) === cur && cur <= d && d < calDay(cY(x[3]))) PHASE[m[1]] = 1;
    });
  }
  function isNewChar(c) { curSync(); return !!CUR_VER && String(c.version || '').trim() === CUR_VER && (!!PHASE[c.name] || !ALLC[c.name]); }
  // 이전 버전에 나온 캐릭터가 현재 기간(전반/후반) 픽업에 다시 나오면 복각
  function isRerun(c) { curSync(); return !isNewChar(c) && !!c.name && !!PHASE[c.name]; }
  function cardHtml(c) {
    var nw = isNewChar(c), rr = !nw && isRerun(c);
    return '<a class="mini' + (fresh[c.id] ? ' new' : '') + (nw ? ' is-new' : '') + (rr ? ' is-rerun' : '') + '" href="' + esc(charHash(c)) + '" aria-label="' +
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
      (altNames(c) ? '<p class="ib-sub">' + altNamesHtml(c) + '</p>' : '') + '</div>' + (Array.isArray(c.positions) && c.positions.length ? '<span class="b-role">'+esc(c.positions.join(' · '))+'</span>' : '') + '</div>' +
      '<div class="ib-body"><div class="b-about"><div class="banner">이능력: ' + (c.ability ? '「' + esc(c.ability) + '」' : '—') + '</div>' +
      '<p class="tags">' + val(c.summary) + '</p></div>' +
      '<div class="pills">' + pill('소속', c.affiliation || ((c.affiliationPath || []).slice(-1)[0] || '').replace(/\//g, ' / '), true) + pill('생일', c.birthday) + pill('이능력 속성', c.element) +
      pill('아크', c.ark) + pill('전투 포지션', c.positionText || c.positions, true) + (c.realName ? realPill(c) : '') + '</div>' +
      '<div class="voice"><h3>성우 정보</h3><div class="voice-grid">' +
      (function (vs) { var L = vs.label || ''; return voice('한국어', c.voiceKr, vs.kr, L) + voice('영어', c.voiceEn, vs.en, L) + voice('중국어', c.voiceCn, vs.cn, L) + voice('일본어', c.voiceJp, vs.jp, L); })(c.voiceSub && typeof c.voiceSub === 'object' ? c.voiceSub : {}) +
      '</div></div></div>';
  }

  // 정렬: 출시순(기본 — 먼저 나온 캐릭터부터) / 출시 역순(가장 최근 캐릭터부터). 고른 값은 이 브라우저에만 기억해요(못 기억해도 그냥 출시순).
  var listRev = false; try { listRev = localStorage.getItem('nte.listRev') === '1'; } catch (e) {}
  function listOrder(arr, rev) { return rev ? arr.slice().reverse() : arr; }
  function render() {
    var shown = [];
    store.forEach(function (c, i) { if (matches(c, i)) shown.push(c); });
    shown = listOrder(shown, listRev);
    Array.prototype.forEach.call(document.querySelectorAll('#list-sort [data-rev]'), function (b) { b.setAttribute('aria-pressed', (b.getAttribute('data-rev') === '1') === listRev ? 'true' : 'false'); });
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
    if (window.__pickup) window.__pickup();
    if (rtInner(location.hash) === 'gallery' && typeof galRender === 'function') { galSig = ''; galRender(); }
  }

  // 렌더로 버튼이 새로 만들어져도 키보드 초점이 사라지지 않게, 누른 버튼과 같은 것을 찾아 초점을 돌려줘요
  function refocus(sig) {
    if (!sig) return;
    var els = document.querySelectorAll('#filters button'), i;
    for (i = 0; i < els.length; i++) {
      var d = els[i].dataset;
      if ((d.toggle !== undefined ? 't' + d.toggle : d.reset ? 'r' : d.allclear !== undefined ? 'a' + d.allclear : 'k' + d.g + '|' + d.key) === sig) { els[i].focus(); return; }
    }
    var first = document.querySelector('#filters button'); if (first) first.focus();   // 눌렀던 버튼이 사라졌다면(초기화 등) 첫 버튼
  }
  if ($('list-sort')) $('list-sort').addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-rev]') : null; if (!b) return;
    var r = b.getAttribute('data-rev') === '1'; if (r === listRev) return;
    listRev = r; try { localStorage.setItem('nte.listRev', r ? '1' : '0'); } catch (x) {}
    render();
  });
  $('filters').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var d = b.dataset, sig = d.toggle !== undefined ? 't' + d.toggle : d.reset ? 'r' : d.allclear !== undefined ? 'a' + d.allclear : 'k' + d.g + '|' + d.key;
    if (d.reset) {
      sel = GROUPS.map(function () { return []; });
    } else if (d.allclear !== undefined) {
      // 이 분류(그룹)만 골라둔 걸 지워요(다른 분류의 선택은 그대로)
      sel[+d.allclear] = [];
    } else if (d.toggle !== undefined) {
      // 펼침과 선택은 따로 둬요: 분류를 펼치고 접는 것은 선택을 바꾸지 않아서 속성+포지션처럼 여러 분류를 함께 고를 수 있어요(분류끼리는 모두 맞아야 표시)
      var t = +d.toggle, was = open[t];
      open = GROUPS.map(function () { return false; });
      open[t] = !was;
    } else {
      var g = +d.g, key = d.key;
      // 항목을 눌렀을 때는 그 항목만 켜고 끈다(다른 선택은 그대로). 상위 항목을 끄면 그 아래 선택도 함께 해제된다.
      sel[g] = sel[g].indexOf(key) >= 0 ?
        sel[g].filter(function (x) { return x !== key && x.indexOf(key + '>') !== 0; }) : sel[g].concat(key);
      // 대분류를 전부 선택하면 '전체'와 같으므로 선택을 모두 초기화합니다.
      if (GROUPS[g].tree.every(function (nd) { return nd.hidden || sel[g].indexOf(nd.n) >= 0; })) sel[g] = [];
    }
    render(); refocus(sig);
  });

  // 캐릭터 이름 검색(SearchField): 입력할 때마다 바로 걸러요. X 는 입력이 있을 때만 보여요.
  (function () {
    var input = $('char-search-input'), clearBtn = $('char-search-clear');
    if (!input) return;
    function sync() { query = input.value; if (clearBtn) clearBtn.hidden = !query; render(); }
    input.addEventListener('input', sync);
    if (clearBtn) clearBtn.addEventListener('click', function () { input.value = ''; sync(); input.focus(); });
  })();

  // 분류 영역 밖을 누르거나 Esc를 누르면 열려 있는 분류를 닫아요(선택은 그대로 유지)
  function closeGroups(toFocus) { if (open.some(Boolean)) { var t = open.indexOf(true); open = GROUPS.map(function () { return false; }); render(); if (toFocus) refocus('t' + t); } }
  document.addEventListener('click', function (e) { if (document.body.classList.contains('dim') && e.composedPath().indexOf($('filters')) < 0) closeGroups(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeGroups(true); });
  // 관리자가 「점검 관리」에서 "그 시각이라고 치기"를 바꾸면, New!/Comeback! 태그·배너·픽업 일정도 그 시각 기준으로 다시 그려요
  document.addEventListener('nte-maint-change', function () { if (loaded) render(); });

