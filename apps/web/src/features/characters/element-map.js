  // ── 속성 도표 (영상 모음 위): 캐릭터 속성 칸만 색, 나머지는 무채색 ──
  var EMK = [['빛', 50.0, 17.0, '#dee9de', 50.0, 36.8], ['령', 78.6, 33.5, '#9ae7cc', 61.4, 43.4], ['주', 78.6, 66.5, '#d8576b', 61.4, 56.6], ['암', 50.0, 83.0, '#bdb9ed', 50.0, 63.2], ['혼', 21.4, 66.5, '#9bcfe9', 38.6, 56.6], ['상', 21.4, 33.5, '#ede983', 38.6, 43.4]];
  // 이음줄: 도표의 인접한 두 속성 사이가 에스퍼 사이클 하나입니다(빛-령 블라썸, 령-주 헥스, 주-암 스코치, 암-혼 노바, 혼-상 스테인, 상-빛 레모라).
  // 차지 = 레모라+블라썸(빛 칸), 디스코드 = 노바+스코치(암 칸).
  var EMV = { '빛': '#6a6fd0', '령': '#1fa27a', '주': '#d8576b', '암': '#8a84d8', '혼': '#3a9ad0', '상': '#c9a000' };
  var SYC = { '레모라': '#c28a1e', '블라썸': '#d8688a', '헥스': '#7a5ac8', '노바': '#4a7fd8', '스코치': '#d8742b', '스테인': '#2f9ca6', '차지': '#3f8f4a', '디스코드': '#8a5a9a' };
  var SYE = { '레모라': ['상', '빛'], '블라썸': ['빛', '령'], '헥스': ['령', '주'], '노바': ['암', '혼'], '스코치': ['주', '암'], '스테인': ['혼', '상'], '차지': ['상', '빛', '령'], '디스코드': ['혼', '암', '주'] };
  function syGrad(t) { return 'linear-gradient(90deg,' + SYE[t].map(function (e) { return EMV[e]; }).join(',') + ')'; }
  function syVars(t) { return '--cc:' + SYC[t] + ';--cg:' + syGrad(t) + ';--pc:' + (EMV[curEl] || SYC[t]); }
  var EME = [[0, 1, '블라썸'], [1, 2, '헥스'], [2, 3, '스코치'], [3, 4, '노바'], [4, 5, '스테인'], [5, 0, '레모라']];
  var curEl = '';
  function emEdges(sm) {
    var edgesSvg = '';
    var svg = '<svg class="em-edges" viewBox="0 0 100 102" preserveAspectRatio="none" aria-hidden="true"><defs>', lab = '';
    function pt(i) { return [EMK[i][1], EMK[i][2]]; }
    function lb(x, y, t, role, tri) { return '<span class="em-elb' + (role ? '' : ' dim') + (tri ? ' tri' : '') + (role === '강화' ? ' up' : '') + '" style="' + syVars(t) + ';left:' + x.toFixed(1) + '%;top:' + (y / 1.02).toFixed(1) + '%">' + t + (role === '강화' ? ' ▲' : '') + '</span>'; }
    EME.forEach(function (e) {
      var a = pt(e[0]), b = pt(e[1]), role = sm[e[2]];
      svg += '<linearGradient id="emg-' + e[2] + '" gradientUnits="userSpaceOnUse" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"><stop offset="0" stop-color="' + EMV[EMK[e[0]][0]] + '"/><stop offset="1" stop-color="' + EMV[EMK[e[1]][0]] + '"/></linearGradient>';
      edgesSvg += '<path class="em-edge' + (role ? ' on' : '') + (role === '강화' ? ' up' : '') + '" style="' + syVars(e[2]) + (role ? ';stroke:' + (EMV[curEl] ? 'color-mix(in srgb,' + EMV[curEl] + ' 42%,#fff)' : 'url(#emg-' + e[2] + ')') : '') + '" d="M' + a[0] + ' ' + a[1] + ' L' + b[0] + ' ' + b[1] + '"/>';
      lab += lb((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, e[2], role, false);
    });
    // 차지(상-빛-령) · 디스코드(혼-암-주): 이음줄 대신 해당 영역 전체에 적용된다는 은은한 띠로 표시
    var band = '';
    [['차지', [5, 0, 1], 2], ['디스코드', [4, 3, 2], 98]].forEach(function (k) {
      var role = sm[k[0]], p = k[1].map(pt);
      lab += '<div class="em-rule' + (role ? ' on' : '') + '" style="' + syVars(k[0]) + ';top:' + (k[2] / 1.02).toFixed(1) + '%"><span class="em-elb' + (role ? '' : ' dim') + (role === '강화' ? ' up' : '') + '">' + k[0] + (role === '강화' ? ' ▲' : '') + '</span></div>';
    });
    // 차지·디스코드: 세 칸을 감싸는 둥근 호(원을 덮는 형태)
    [['차지', 'M8.4 26 A48 48 0 0 1 91.6 26'], ['디스코드', 'M8.4 74 A48 48 0 0 0 91.6 74']].forEach(function (k) {
      var role = sm[k[0]];
      svg += '<linearGradient id="emg-' + k[0] + '" gradientUnits="userSpaceOnUse" x1="8.4" y1="0" x2="91.6" y2="0">' + SYE[k[0]].map(function (e, i, a) { return '<stop offset="' + (i / (a.length - 1)) + '" stop-color="' + EMV[e] + '"/>'; }).join('') + '</linearGradient>';
      band += '<path class="em-arc' + (role ? ' on' : '') + (role === '강화' ? ' up' : '') + '" style="' + syVars(k[0]) + (role ? ';stroke:' + (EMV[curEl] ? 'color-mix(in srgb,' + EMV[curEl] + ' 42%,#fff)' : 'url(#emg-' + k[0] + ')') : '') + '" d="' + k[1] + '"/>';
    });
    svg += '</defs>' + edgesSvg + band;
    return svg + '</svg>' + lab;
  }
  function elemapHtml(c) {
    var el = c.element, sm = synMap(c), vc = (curEl = el, EMV[el]) || '#6a7080', img = safeUrl(c.listImage || c.image), out = '<h3>에스퍼 사이클</h3><div class="media-body em-light-body">';
    out += '<div class="em-head"><div><p class="em-kick">에스퍼 사이클</p><h4 class="em-title">캐릭터 속성 : <span style="--vc:' + vc + '">' + esc(el || '—') + '</span></h4></div>' +
      '</div>';
    var ups = SYT.filter(function (t) { return sm[t] === '강화'; }), eff = SYT.filter(function (t) { return sm[t] === '영향'; });
    var chip = function (t) { return '<span class="em-chip' + (sm[t] === '강화' ? ' up' : '') + '" style="' + syVars(t) + '">' + t + '</span>'; };
    out += '<div class="em-bar">' + (ups.length ? '<b>' + esc(c.name || '') + ' 패시브로 강화되는 사이클</b>' + ups.map(chip).join('') : eff.length ? '<b>' + esc(c.name || '') + josa(c.name, '이/가') + ' 영향을 주는 사이클</b>' + eff.map(chip).join('') : '<b>시너지 정보가 아직 공개되지 않았어요.</b>') + '</div>';
    out += '<div class="em-map em-light" role="img" aria-label="속성 도표' + (el ? ': ' + esc(el) + ' 속성' : '') + '">' + emEdges(sm);
    EMK.forEach(function (k) {
      var on = k[0] === el, lk = SYT.some(function (t) { return sm[t] && SYE[t].indexOf(k[0]) >= 0; }), st = (lk ? '--lc:color-mix(in srgb,' + EMV[k[0]] + ' 45%,#fff);' : '') + 'left:' + k[1] + '%;top:' + k[2] + '%;--emc:' + EMV[k[0]];
      out += '<span class="em-ic' + (on ? ' on' : '') + (lk ? ' lk' : '') + '" style="' + st + '"><img loading="lazy" decoding="async" src="' + EMIMG[k[0]] + '" alt="" draggable="false"></span>';
    });
    EMK.forEach(function (k) { out += '<span class="em-lb' + (k[0] === el ? ' on' : '') + '" style="left:' + k[4] + '%;top:' + k[5] + '%;--emc:' + EMV[k[0]] + '">' + k[0] + '</span>'; });
    return out + '</div>' + synListHtml(c) + '</div>';
  }
  function elemapUpdate(c) { $('elemap').hidden = !c; $('elemap').innerHTML = c ? elemapHtml(c) : ''; }
