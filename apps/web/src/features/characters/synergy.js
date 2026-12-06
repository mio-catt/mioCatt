  // ── 시너지 (에스퍼 사이클: 이 캐릭터가 있어야만 가능한 것) ──
  // 캐릭터 데이터(선택): synergy = [ {type:'레모라', text:'설명'}, … ]  (type 은 아래 8가지 중 하나, 문자열만 써도 됩니다)
  var SYT = ['레모라', '블라썸', '헥스', '노바', '스코치', '스테인', '차지', '디스코드'];
  // role: '영향'(기본) 또는 '강화' — 강화 캐릭터는 이음줄과 칩이 금색으로 표시됩니다. 예) 엘림: [{type:'레모라',role:'강화'},{type:'블라썸'},{type:'차지',role:'강화'}]
  function synMap(c) {
    var m = {};
    (Array.isArray(c.synergy) ? c.synergy : []).forEach(function (x) {
      var t = typeof x === 'string' ? x : x && x.type; if (SYT.indexOf(t) < 0) return;
      m[t] = x && typeof x === 'object' && x.role === '강화' ? '강화' : (m[t] || '영향');
    });
    return m;
  }
  function synListHtml(c) {
    var raw = Array.isArray(c.synergy) ? c.synergy : [], on = synMap(c), rows = '';
    SYT.forEach(function (t) {
      raw.forEach(function (x) {
        if (!x || typeof x !== 'object' || x.type !== t) return;
        rows += '<li class="sk-row"><b class="sy-t' + (on[t] === '강화' ? ' up' : '') + '">' + esc(t) + '</b>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') + '</li>';
      });
    });
    return rows ? '<ul class="sy-list em-sylist">' + rows + '</ul>' : '';
  }
  function synergyHtml(c) {
    var raw = Array.isArray(c.synergy) ? c.synergy : [], on = synMap(c), rows = '';
    raw.forEach(function (x) {
      var t = typeof x === 'string' ? x : x && x.type, tx = x && typeof x === 'object' ? (x.text || '') : '';
      if (SYT.indexOf(t) < 0) return;
      rows += '<li class="sk-row"><b class="sy-t">' + esc(t) + (on[t] === '강화' ? ' · 강화' : '') + '</b>' + (tx ? '<p>' + esc(tx) + '</p>' : '') + '</li>';
    });
    var chips = SYT.map(function (t) { return '<span class="sy-chip' + (on[t] ? ' on' : '') + (on[t] === '강화' ? ' up' : '') + '">' + t + (on[t] === '강화' ? ' ▲' : '') + '</span>'; }).join('');
    return '<h3>시너지</h3><div class="media-body"><div class="sy-chips" role="list" aria-label="에스퍼 사이클 종류">' + chips + '</div>' +
      (rows ? '<ul class="sy-list">' + rows + '</ul>' : '<p class="sy-note">이 캐릭터가 있어야만 가능한 시너지는 아직 공개되지 않았어요.</p>') + '</div>';
  }
  function synUpdate(c) { $('synbox').hidden = true; $('synbox').innerHTML = ''; }
