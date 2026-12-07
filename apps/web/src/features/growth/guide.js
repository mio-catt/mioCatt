  // ── 육성 가이드 ── 원작자의 가이드 카드를 글로 옮겨 정리한 칸이에요(아카라이브 이환 채널 silly1034의 「한 눈에 보는 모든 캐릭터 육성」, 이환 인벤 Rune 의 카드 등 — 카드마다 출처가 달라요).
  // 데이터(선택): c.growthGuide = {
  //   status:'pending'|'unreleased'  — 아직 옮기지 못했거나 출시 전. 이 값만 있으면 '준비 중' 카드만 보여요(계산 결과처럼 보이지 않게 점선으로 구별).
  //   source:{ author, site (필수) · authorUrl, siteUrl(https), title, ver, date(원본에 적혀 있을 때만) }  — 칸의 맨 아래에 글자로 보여요. 원본에 없는 버전·날짜는 지어 쓰지 않아요.
  //   cardLabel(원본 카드의 표기가 다를 때), position, city:{ hl, lines[] }(없을 수 있음), cycle(없을 수 있음), skillOrder, materials[4], weapons[](추천 무기, 위가 우선),
  //   console:[ {label, set?, text?} ](카트리지·드라이브 모듈 등 — 세트 이름(set)과 추천 옵션(text) 중 있는 것만),
  //   stats:{ title, cols[], rows:[ {label, cells[]} | {label, text} ] }(없을 수 있음), awaken:[ {label, text} ], notes[],
  //   img(선택: 원본 카드 사진 — 올리면 '원본 카드 이미지 보기'로 접어서 보여줘요)
  // }  텍스트의 **강조** 는 카드의 빨간 글씨, 줄바꿈(\n)은 그대로 줄을 바꿔요. 자세한 약속은 docs/data-model.md.
  function gdT(s) { return esc(String(s == null ? '' : s)).replace(/\*\*([^*\n]+)\*\*/g, '<b class="gd-hl">$1</b>').replace(/\n/g, '<br>'); }
  function gdLink(url, text) { // 링크는 https 만 — 아니면 글자로만
    return typeof url === 'string' && /^https:\/\//.test(url) ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + text + '</a>' : null;
  }
  function gdCredit(s) { // 출처 한 줄 — 원작자·채널(링크는 https 만)·글 제목·적용 버전(있을 때만)
    s = s && typeof s === 'object' ? s : {};
    if (!s.author) return '<span class="gd-tag warn">출처</span><span>원작자 정보가 빠져 있어요</span>';
    var parts = ['원작자 ' + (gdLink(s.authorUrl, esc(s.author)) || '<b>' + esc(s.author) + '</b>')];
    if (s.site) parts.push(gdLink(s.siteUrl, esc(s.site)) || esc(s.site));
    var t = (s.title ? '「' + esc(s.title) + '」' : '') + (s.ver ? ' ' + esc(s.ver) : '') + (s.date ? ' (' + esc(s.date) + ' 수정)' : '');
    if (t.trim()) parts.push(t.trim() + ' 기준');
    return '<span class="gd-tag">출처</span><span>' + parts.join(' · ') + '</span>';
  }
  function gdKv(rows) { // [[이름, 이미 만든 HTML], …] — 값이 없는 줄은 빼요
    var r = rows.filter(function (x) { return x[1]; });
    return r.length ? '<dl class="gd-kv">' + r.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>' : '';
  }
  function gdStats(s) {
    s = s && typeof s === 'object' ? s : {};
    var rows = Array.isArray(s.rows) ? s.rows.filter(function (r) { return r && typeof r === 'object'; }) : [];
    if (!rows.length) return '';
    var cols = Array.isArray(s.cols) && s.cols.length ? s.cols : null, h = String(s.title || '추천 스탯'), em = '';
    var pi = h.indexOf('('); // 제목은 '추천 스탯' 만 크게, 나머지(주옵 기준 등)는 오른쪽 작은 글씨로 — 칸 이름 괄호는 표 머리글로 옮겼으니 덜어요
    if (pi > 0) { em = h.slice(pi); h = h.slice(0, pi).trim(); if (cols) em = em.replace(/^\([^)]*\)[\s,]*/, ''); }
    var span = cols ? cols.length : 1;
    var body = rows.map(function (r) {
      var cells = Array.isArray(r.cells) ? r.cells : null, td;
      if (cells && cols) td = cols.map(function (_, i) { return '<td>' + (cells[i] == null ? '—' : esc(String(cells[i]))) + '</td>'; }).join('');
      else td = '<td class="t"' + (span > 1 ? ' colspan="' + span + '"' : '') + '>' + (cells ? esc(cells.join(' / ')) : gdT(r.text)) + '</td>';
      return '<tr><th scope="row">' + esc(String(r.label || '')) + '</th>' + td + '</tr>';
    }).join('');
    var head = cols ? '<thead><tr><td><span class="gd-sr">구분</span></td>' + cols.map(function (x) { return '<th scope="col">' + esc(String(x)) + '</th>'; }).join('') + '</tr></thead>' : '';
    return '<div class="gw-card"><h4>' + esc(h) + (em ? '<em>' + esc(em) + '</em>' : '') + '</h4><div class="gd-scroll"><table class="gd-tb">' + head + '<tbody>' + body + '</tbody></table></div></div>';
  }
  function gdConsole(rows) { // 콘솔 세팅: 카트리지·드라이브 모듈 — 세트 이름과 추천 옵션
    var r = Array.isArray(rows) ? rows.filter(function (x) { return x && typeof x === 'object' && (x.set || x.text); }) : [];
    if (!r.length) return '';
    return '<div class="gw-card"><h4>콘솔 세팅</h4><div class="gd-scroll"><table class="gd-tb gd-cn"><tbody>' + r.map(function (x) { // 세트 이름·옵션 중 하나만 있으면 두 칸을 합쳐요
      var both = x.set && x.text;
      return '<tr><th scope="row">' + esc(String(x.label || '')) + '</th>' + (x.set ? '<td class="s"' + (both ? '' : ' colspan="2"') + '>' + gdT(x.set) + '</td>' : '') + (x.text ? '<td class="t"' + (both ? '' : ' colspan="2"') + '>' + gdT(x.text) + '</td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div></div>';
  }
  function gdHtml(c) {
    var g = c && c.growthGuide;
    if (!g || typeof g !== 'object') return '';
    if (g.status === 'pending' || g.status === 'unreleased') { // 값이 없는 상태 — 빈 표 대신 이유를 알려요
      var un = g.status === 'unreleased';
      return '<div class="gd"><div class="gw-card gd-wait" role="status"><h4>육성 가이드<em>' + (un ? '출시 전' : '준비 중') + '</em></h4><p>' +
        (un ? '아직 출시되지 않은 캐릭터예요. 출시된 뒤 원작 가이드 카드가 나오면 옮겨 정리할게요.' : '이 캐릭터의 가이드 카드는 아직 옮겨 적지 못했어요. 정리되는 대로 채울게요.') + '</p></div></div>';
    }
    var cy = g.city && typeof g.city === 'object' ? g.city : {}, lines = Array.isArray(cy.lines) ? cy.lines : [];
    var city = (cy.hl ? '<b class="gd-hl">' + esc(String(cy.hl)) + '</b>' : '') + (cy.hl && lines.length ? '<br>' : '') + lines.map(function (x) { return esc(String(x)); }).join('<br>');
    var info = gdKv([['포지션', gdT(g.position)], ['도시 일상', city], ['사이클 패시브', gdT(g.cycle)], ['스킬 육성', gdT(g.skillOrder)]]);
    var mats = Array.isArray(g.materials) && g.materials.length ? '<div class="gw-card"><h4>육성 소재</h4><ul class="gw-st">' + g.materials.map(function (t) { return '<li><i aria-hidden="true"></i>' + esc(String(t)) + '</li>'; }).join('') + '</ul></div>' : '';
    var wp = Array.isArray(g.weapons) && g.weapons.length ? '<div class="gw-card"><h4>추천 무기</h4><ul class="gw-st">' + g.weapons.map(function (t) { return '<li><i aria-hidden="true"></i><span>' + gdT(t) + '</span></li>'; }).join('') + '</ul></div>' : '';
    var aw = Array.isArray(g.awaken) ? gdKv(g.awaken.filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return [String(x.label || ''), gdT(x.text)]; })) : '';
    var nt = Array.isArray(g.notes) && g.notes.length ? '<div class="gw-card"><h4>참고사항</h4><ul class="gw-st gd-nt">' + g.notes.map(function (t) { return '<li><i aria-hidden="true"></i><span>' + gdT(t) + '</span></li>'; }).join('') + '</ul></div>' : '';
    var im = typeof g.img === 'string' ? safeUrl(g.img) : '', who = g.source && g.source.author ? ' (원작자 ' + String(g.source.author) + ')' : '';
    var fig = im ? '<details class="gd-img"><summary>원본 카드 이미지 보기</summary><figure><img src="' + esc(im) + '" alt="' + esc(String(c.name || '') + ' 육성 가이드 카드' + who) + '" loading="lazy" decoding="async"><figcaption>' + gdCredit(g.source) + '</figcaption></figure></details>' : '';
    var fine = '표는 원작자의 가이드 카드를 글로 옮겨 정리한 것이에요. 내용의 권리는 원작자에게 있고, 옮겨 적다 생긴 오류는 이 사이트의 몫이에요.' +
      (g.cardLabel ? ' 원본 카드에는 「' + esc(String(g.cardLabel)) + '」로 적혀 있어요.' : '') + ' 파티 추천은 추천 조합 칸에서 볼 수 있어 여기에는 옮기지 않았어요.';
    return '<div class="gd"><div class="gw-two">' + (info ? '<div class="gw-card"><h4>기본 정보</h4>' + info + '</div>' : '') + mats + '</div>' +
      wp + gdConsole(g.console) + gdStats(g.stats) + (aw ? '<div class="gw-card"><h4>각성</h4>' + aw + '</div>' : '') + nt + fig +
      '<div class="gd-foot"><p class="gd-credit">' + gdCredit(g.source) + '</p><p class="gw-note gd-fine">' + fine + '</p></div></div>'; // 출처는 이 칸의 맨 아래(테두리·배경 없이 글자로)
  }
