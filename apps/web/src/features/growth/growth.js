  // ── 육성(레벨·아크·이능력·콘솔) ── 사진은 나중에 채울 수 있게, 값이 없으면 임시 아이콘으로 표시해요.
  // 데이터(선택): growth = {
  //   level: { min:1, max:80, rec:80, cost:[ 1→2 레벨에 드는 재료[], 2→3 …], mats:[ [ {name,img,count}, … ], … ] },
  //   ark:   { min:1, max:80, rec:80, img:'', picks:[ {name,img,tag:'시스템 추천'} ], cost:[…], mats:[…] },
  //   skill: { nodes:[ {name,img,lv:'1/10'} ], locked:'돌파 레벨 4', mats:[…] },
  //   console: { now:{name, imgs:[…]}, rec:{name, imgs:[…]}, main:['공격력%',…], sub:['치명 확률',…] }
  // }
  //  · cost[i] = (min+i)레벨 → (min+i+1)레벨에 드는 재료 목록 [ {id?,name,img,count,row?} ] (row 가 같으면 한 줄로 묶어 보여줘요)
//    - 같은 재료는 id(없으면 name, img)로 합쳐요. count 는 0 이상의 정수여야 하고, 아니면 합계에서 빼고 화면에 알려요.
//    - cost[i] 가 [] 이면 '재료가 안 드는 구간', 배열이 아니면(없으면) '자료 없음'으로 보고 합계가 확정값이 아니라고 알려요.
  //  · 보는 사람이 '현재 레벨'을 정하고 +1 / +10 / Max 로 목표 레벨을 올리면 그 구간의 cost 를 합산해 '필요한 재료'로 보여줘요.
  //  · cost 가 없으면 mats(고정 목록) 또는 임시 아이콘을 보여줘요. (예전 materials 필드만 있으면 예전 방식)
  var GW_TABS = [['level', '레벨'], ['ark', '아크'], ['skill', '이능력'], ['console', '콘솔']], gwTab = 'level';
  var GW_PH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500l7.500 8.500-7.500 8.500L4.500 12z"/></svg>';
  function gwIc(img, cls) { var u = img ? safeUrl(img) : ''; return u ? '<img class="gw-ic' + (cls || '') + '" src="' + esc(u) + '" alt="" loading="lazy" decoding="async">' : '<span class="gw-ic ph' + (cls || '') + '" aria-hidden="true">' + GW_PH + '</span>'; }
  function gwRows(rows, def) {
    var rs = Array.isArray(rows) && rows.length ? rows : def;
    return '<div class="gw-card"><h4>필요한 재료</h4><ul class="gw-rows">' + rs.map(function (r) {
      var its = Array.isArray(r) ? r : (r && Array.isArray(r.items) ? r.items : []);
      return '<li class="gw-row">' + its.map(function (it) { it = it || {}; return '<span class="gw-it" title="' + esc(String(it.name || '')) + '">' + gwIc(it.img) + '<small>' + (it.count != null && it.count !== '' ? '×' + esc(String(it.count)) : (it.name ? esc(String(it.name)) : '—')) + '</small></span>'; }).join('') + '</li>';
    }).join('') + '</ul></div>';
  }
  function gwDef(sizes) { return sizes.map(function (n) { var r = []; for (var i = 0; i < n; i++) r.push({}); return r; }); }
  function gwList(h, arr, n) {
    var a = Array.isArray(arr) && arr.length ? arr : null, items = a || (function () { var r = []; for (var i = 0; i < n; i++) r.push(''); return r; })();
    return '<div class="gw-card"><h4>' + h + '</h4><ul class="gw-st">' + items.map(function (t) { return '<li' + (t ? '' : ' class="ph"') + '><i aria-hidden="true"></i>' + (t ? esc(String(t)) : '준비 중') + '</li>'; }).join('') + '</ul></div>';
  }
  var GW = { id: null, c: null, st: {} };
  function gwNum(v, d) { v = Number(v); return isFinite(v) ? Math.floor(v) : d; }
  function gwState(k, g) { // 현재/목표 레벨(보는 사람이 바꿈)
    var min = gwNum(g.min, 1), max = gwNum(g.max, NaN), known = isFinite(max), st = GW.st[k] || (GW.st[k] = {});
    if (!known) return { known: false, min: min, max: null, cur: min, tgt: null };
    var cur = Math.max(min, Math.min(max, gwNum(st.cur, min))), tgt = st.tgt == null ? Math.min(max, gwNum(g.rec, max)) : gwNum(st.tgt, max);
    tgt = Math.max(cur, Math.min(max, tgt)); st.cur = cur; st.tgt = tgt;
    return { known: true, min: min, max: max, cur: cur, tgt: tgt };
  }
  function gwSum(cost, S) { // cur→tgt 구간의 재료 합계. 재료 id(없으면 이름·이미지)로 묶고, 빠진 구간·잘못된 수량은 숨기지 않고 알려 줌
    var map = {}, order = [], missing = [], invalid = 0;
    for (var lv = S.cur; lv < S.tgt; lv++) {
      var step = cost[lv - S.min]; if (!Array.isArray(step)) { missing.push(lv); continue; } // [] 는 '실제로 재료가 안 드는 구간', 배열이 아니면 '자료 없음'
      step.forEach(function (it) {
        if (!it || typeof it !== 'object') { invalid++; return; }
        var n = Number(it.count); if (!isFinite(n) || n < 0 || Math.floor(n) !== n) { invalid++; return; }
        var key = it.id != null ? 'id:' + it.id : it.name ? 'n:' + it.name : it.img ? 'i:' + it.img : 'x' + order.length;
        if (!map[key]) { map[key] = { name: it.name, img: it.img, count: 0, row: gwNum(it.row, 0) }; order.push(key); } map[key].count += n;
      });
    }
    var rows = {}, keys = [];
    order.forEach(function (k2) { var r = map[k2].row; if (!rows[r]) { rows[r] = []; keys.push(r); } rows[r].push({ name: map[k2].name, img: map[k2].img, count: map[k2].count.toLocaleString('ko-KR') }); });
    keys.sort(function (a, b) { return a - b; });
    return { rows: keys.map(function (r) { return rows[r]; }), missing: missing, invalid: invalid };
  }
  function gwRuns(lvs) { // [5,6,7,9] → 'Lv.5→8, Lv.9→10'
    var out = [], i = 0; while (i < lvs.length) { var j = i; while (j + 1 < lvs.length && lvs[j + 1] === lvs[j] + 1) j++; out.push('Lv.' + lvs[i] + '→' + (lvs[j] + 1)); i = j + 1; }
    return out.length > 4 ? out.slice(0, 4).join(', ') + ' 외 ' + (out.length - 4) + '곳' : out.join(', ');
  }
  function gwCtl(k, S) { // 현재 레벨 입력 + 목표 레벨 + 버튼
    var dis = S.known ? '' : ' disabled title="레벨 정보가 정리되면 쓸 수 있어요"', pre = k === 'level' ? 'Lv.' : '';
    return '<div class="gw-ctl"><label class="gw-cl"><span>현재</span>' + pre + '<input type="number" class="gw-cur" data-gwk="' + k + '" inputmode="numeric" min="' + S.min + '"' + (S.known ? ' max="' + S.max + '"' : '') + ' value="' + S.cur + '"' + dis + ' aria-label="현재 레벨"></label>' +
      '<span class="gw-arr" aria-hidden="true">→</span><b class="gw-tg' + (S.known ? '' : ' ph') + '" aria-label="목표 레벨">' + pre + (S.known ? S.tgt : '?') + '</b>' +
      '<span class="gw-btns" role="group" aria-label="목표 레벨 조절">' + [['min', 'Min', ' mn'], ['-10', '−10', ''], ['-1', '−1', ''], ['1', '+1', ''], ['10', '+10', ''], ['max', 'Max', ' mx']].map(function (x) { return '<button type="button" class="gw-b' + x[2] + '" data-gwb="' + x[0] + '" data-gwk="' + k + '"' + dis + '>' + x[1] + '</button>'; }).join('') + '</span></div>';
  }
  function gwCost(g, S, def) { // 구간 합계 재료 카드
    if (S.known && Array.isArray(g.cost) && g.cost.length) {
      var sm = gwSum(g.cost, S), bad = sm.missing.length || sm.invalid;
      var warn = bad ? '<p class="gw-warn" role="status">⚠ 자료가 아직 다 채워지지 않아 아래 합계는 <b>확정값이 아니에요</b>.' + (sm.missing.length ? ' 빠진 구간: ' + esc(gwRuns(sm.missing)) + '.' : '') + (sm.invalid ? ' 수량이 올바르지 않은 항목 ' + sm.invalid + '개는 합계에서 뺐어요.' : '') + '</p>' : '';
      if (sm.rows.length) return gwRows(sm.rows, def).replace(/<\/ul><\/div>$/, '</ul>' + warn + '</div>');
      return '<div class="gw-card"><h4>필요한 재료</h4>' + (warn || '<p class="gw-none">' + (S.tgt > S.cur ? '이 구간에는 필요한 재료가 없어요.' : '목표 레벨을 현재보다 높게 정하면 필요한 재료가 나와요.') + '</p>') + '</div>';
    }
    return gwRows(g.mats, def);
  }
  function gwPanel(k, g) {
    g = g || {};
    if (k === 'level') {
      var SL = gwState(k, g);
      return '<div class="gw-card"><h4>레벨 상승' + (g.rec ? '<em>권장 레벨 ' + esc(String(g.rec)) + '</em>' : '') + '</h4>' + gwCtl(k, SL) + '</div>' + gwCost(g, SL, gwDef([3, 1, 3, 1]));
    }
    if (k === 'ark') {
      var SA = gwState(k, g), pk = Array.isArray(g.picks) && g.picks.length ? g.picks : [{}, {}];
      return '<div class="gw-two"><div class="gw-card"><h4>아크 강화' + (g.rec ? '<em>권장 레벨 ' + esc(String(g.rec)) + '</em>' : '') + '</h4><div class="gw-ah">' + gwIc(g.img, ' lg') + gwCtl(k, SA) + '</div></div>' +
        '<div class="gw-card"><h4>아크 추천</h4><ul class="gw-pk">' + pk.map(function (x) { x = x || {}; return '<li>' + gwIc(x.img, ' lg') + '<span><b>' + esc(String(x.name || '준비 중')) + '</b>' + (x.tag ? '<em>' + esc(String(x.tag)) + '</em>' : '') + '</span></li>'; }).join('') + '</ul></div></div>' + gwCost(g, SA, gwDef([3, 1, 1, 1]));
    }
    if (k === 'skill') {
      var nd = Array.isArray(g.nodes) && g.nodes.length ? g.nodes : [{}, {}, {}, {}];
      return '<div class="gw-card"><h4>이능력 강화</h4><ul class="gw-nd">' + nd.map(function (x) { x = x || {}; return '<li title="' + esc(String(x.name || '')) + '">' + gwIc(x.img, ' lg') + '<small>' + esc(String(x.lv || '—/10')) + '</small></li>'; }).join('') +
        '<li class="lk" aria-label="잠금"><span class="gw-ic lg ph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/></svg></span><small>' + esc(String(g.locked || '돌파 레벨 ?')) + '</small></li></ul></div>' + gwRows(g.mats, gwDef([3, 1, 3, 1]));
    }
    var cn = g.now || {}, rc = g.rec || {};
    var set = function (h, o) { var im = Array.isArray(o.imgs) && o.imgs.length ? o.imgs : [0, 0, 0, 0, 0, 0, 0]; return '<div class="gw-set"><p><span>' + h + '</span><b>' + esc(String(o.name || '준비 중')) + '</b></p><div class="gw-sic">' + im.map(function (u) { return gwIc(u || ''); }).join('') + '</div></div>'; };
    return '<div class="gw-two gw-cs"><div class="gw-card"><h4>콘솔 육성</h4>' + set('현재 세트', cn) + set('추천 세트', rc) + '</div><div class="gw-col">' + gwList('카트리지 메인 속성 스탯 추천', g.main, 4) + gwList('서브 속성 스탯 추천', g.sub, 6) + '</div></div>';
  }
  function matsHtml(c) {
    var g = c.growth && typeof c.growth === 'object' ? c.growth : null;
    if (!g && Array.isArray(c.materials) && c.materials.some(function (x) { return x && Array.isArray(x.items) && x.items.length; })) return matsLegacy(c);
    var out = '<h3>육성 재료</h3><div class="media-body"><div class="sk-tabs gw-tabs" role="tablist" aria-label="육성 항목">' + GW_TABS.map(function (t) { return '<button type="button" role="tab" class="' + (t[0] === gwTab ? 'on' : '') + '" data-gw="' + t[0] + '" aria-selected="' + (t[0] === gwTab) + '">' + t[1] + '</button>'; }).join('') + '</div>';
    GW_TABS.forEach(function (t) { out += '<div class="gw-pn" data-gwp="' + t[0] + '" role="tabpanel"' + (t[0] === gwTab ? '' : ' hidden') + '>' + gwPanel(t[0], g && g[t[0]]) + '</div>'; });
    return out + (g ? '' : '<p class="gw-note">아직 정리 중인 항목은 임시 아이콘으로 표시돼요.</p>') + '</div>';
  }
  function matsUpdate(c) { var b = $('mats'); if (!b) return; if (!c || GW.id !== c.id) GW.st = {}; GW.id = c ? c.id : null; GW.c = c || null; b.hidden = !c; b.innerHTML = c ? matsHtml(c) : ''; }
  function gwRedraw(k) { var d = $('mats').querySelector('[data-gwp="' + k + '"]'), g = GW.c && GW.c.growth; if (d && g) d.innerHTML = gwPanel(k, g[k]); }
  $('mats').addEventListener('click', function (e) {
    var bt = e.target.closest ? e.target.closest('[data-gwb]') : null;
    if (bt) {
      var k = bt.getAttribute('data-gwk'), g = GW.c && GW.c.growth && GW.c.growth[k]; if (!g || bt.disabled) return;
      var S = gwState(k, g), st = GW.st[k], d = bt.getAttribute('data-gwb');
      st.tgt = d === 'max' ? S.max : d === 'min' ? S.cur : S.tgt + parseInt(d, 10); // Min = 현재 레벨까지 내림
      gwRedraw(k); var nb = $('mats').querySelector('[data-gwk="' + k + '"][data-gwb="' + d + '"]'); if (nb) nb.focus(); return;
    }
    var t = e.target.closest ? e.target.closest('[data-gw]') : null; if (!t) return;
    gwTab = t.getAttribute('data-gw');
    Array.prototype.forEach.call($('mats').querySelectorAll('[data-gw]'), function (b) { var on = b.getAttribute('data-gw') === gwTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    Array.prototype.forEach.call($('mats').querySelectorAll('[data-gwp]'), function (d) { d.hidden = d.getAttribute('data-gwp') !== gwTab; });
  });
  $('mats').addEventListener('change', function (e) {
    var t = e.target; if (!t.classList || !t.classList.contains('gw-cur')) return;
    var k = t.getAttribute('data-gwk'), g = GW.c && GW.c.growth && GW.c.growth[k]; if (!g) return;
    var S = gwState(k, g), st = GW.st[k]; // 목표는 그대로 두되, 현재보다 낮아지면 현재로 맞춤
    st.cur = Math.max(S.min, Math.min(S.max, gwNum(t.value, S.cur))); st.tgt = Math.max(st.cur, S.tgt);
    gwRedraw(k);
  });
