  // ── 육성(레벨·아크·이능력·콘솔) ── 사진은 나중에 채울 수 있게, 값이 없으면 임시 아이콘으로 표시해요.
  // (원작자 카드를 옮긴 '육성 가이드'는 별도 필드 growthGuide — guide.js. 이 파일은 그 위에 붙여 그리기만 해요)
  // 데이터(선택): growth = {
  //   level: { min:1, max:80, rec:80, cost:[ 1→2 레벨에 드는 재료[], 2→3 …], mats:[ [ {name,img,count}, … ], … ] },
  //   ark:   { min:1, max:80, rec:80, img:'', picks:[ {name,img,tag:'시스템 추천'} ], cost:[…], mats:[…] },
  //   skill: { nodes:[ {name,img,lv:'1/10'} ], locked:'돌파 레벨 4', mats:[…] },  // nodes 를 안 적으면 그 캐릭터의 skillIcons(normal·bile·ult·support)·skills 이름으로 4칸을 원형으로 채우고, 오른쪽에는 passives 의 이름·skillIcons.ps0/ps1 아이콘을 보여줘요(passives 가 없으면 잠금 칸)
  //   console: { rec:{name, imgs:[…]}, main:['공격력%',…], sub:['치명 확률',…], mats:[…] }
  // }
  //  · cost[i] = (min+i)레벨 → (min+i+1)레벨에 드는 재료 목록 [ {id?,name,img,count,row?} ] (row 가 같으면 한 줄로 묶어 보여줘요)
//    - 같은 재료는 id(없으면 name, img)로 합쳐요. count 는 0 이상의 정수여야 하고, 아니면 합계에서 빼고 화면에 알려요.
//    - cost[i] 가 [] 이면 '재료가 안 드는 구간', 배열이 아니면(없으면) '자료 없음'으로 보고 합계가 확정값이 아니라고 알려요.
  //  · 보는 사람이 '현재 레벨'을 정하고 +1 / +10 / Max 로 목표 레벨을 올리면 그 구간의 cost 를 합산해 '필요한 재료'로 보여줘요.
  //  · level·ark 의 min·max(예: 1·80)가 있어야 현재/목표 레벨 입력·슬라이더·버튼이 켜져요(없으면 'Lv.?' 와 함께 잠겨 있어요). 목표 기본값은 rec, 없으면 max.
  //  · calc: 'char'(레벨) · 'ark-s' · 'ark-a'(아크) 를 적으면 calculator.js 의 계산 모델로 현재→목표 구간의 재료를 계산해 mats 칸(이름·아이콘·줄 배치)에 수량만 바꿔 보여줘요. 돌파 재료는 필요한 칸만 남기고,
  //    min 1 · max 80 일 때만 켜져요. def 는 목표 레벨 기본값(예: 1 — 처음엔 재료 없음, 올리면 그 구간만큼 쌓여요).
  //  · cost 없이 mats(전체 구간 합계)만 있으면 구간을 바꿔도 합계는 그대로고, 대신 '전체 구간 기준'이라는 안내(.gw-hint)가 붙어요.
  //  · cost 가 없으면 mats(고정 목록) 또는 임시 아이콘을 보여줘요. (예전 materials 필드만 있으면 예전 방식)
  //  · mats 의 칸은 {name, img, count} — 아는 칸만 채우고 모르는 칸은 {} 로 두면 그 자리에 임시 아이콘이 나와요(줄 수·칸 수는 mats 가 정해요).
  //  · basis: '필요한 재료' 개수가 어느 구간 기준인지('Lv.1 → 80' 등). 있으면 제목 오른쪽에 '… 기준'으로 작게 보여줘요. count 는 3자리마다 쉼표를 찍어요.
  var GW_TABS = [['level', '레벨'], ['ark', '아크'], ['skill', '이능력'], ['console', '콘솔']], gwTab = 'level';
  var GW_PH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500l7.500 8.500-7.500 8.500L4.500 12z"/></svg>';
  function gwIc(img, cls) { var u = img ? safeUrl(img) : ''; return u ? '<img class="gw-ic' + (cls || '') + '" src="' + esc(u) + '" alt="" loading="lazy" decoding="async">' : '<span class="gw-ic ph' + (cls || '') + '" aria-hidden="true">' + GW_PH + '</span>'; }
  function gwN(n) { return /^\d+$/.test(String(n)) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : String(n); } // 1927765 → 1,927,765
  function gwRows(rows, def, basis) { // basis: 이 개수가 어느 구간 기준인지(예: 'Lv.1 → 80') — 있으면 제목 오른쪽에 작게
    var rs = Array.isArray(rows) && rows.length ? rows : def;
    return '<div class="gw-card"><h4>필요한 재료' + (typeof basis === 'string' && basis.trim() ? '<em>' + esc(basis.trim()) + ' 기준</em>' : '') + '</h4><ul class="gw-rows">' + rs.map(function (r) {
      var its = Array.isArray(r) ? r : (r && Array.isArray(r.items) ? r.items : []);
      return '<li class="gw-row">' + its.map(function (it) { it = it || {}; return '<span class="gw-it" title="' + esc(String(it.name || '')) + '">' + gwIc(it.img) + '<small>' + (it.count != null && it.count !== '' ? '×' + esc(gwN(it.count)) : (it.name ? esc(String(it.name)) : '—')) + '</small></span>'; }).join('') + '</li>';
    }).join('') + '</ul></div>';
  }
  function gwDef(sizes) { return sizes.map(function (n) { var r = []; for (var i = 0; i < n; i++) r.push({}); return r; }); }
  function gwList(h, arr, n) {
    var a = Array.isArray(arr) && arr.length ? arr : null, items = a || (function () { var r = []; for (var i = 0; i < n; i++) r.push(''); return r; })();
    return '<div class="gw-card"><h4>' + h + '</h4><ul class="gw-st">' + items.map(function (t) { return '<li' + (t ? '' : ' class="ph"') + '><i aria-hidden="true"></i>' + (t ? esc(String(t)) : '준비 중') + '</li>'; }).join('') + '</ul></div>';
  }
  var GW = { id: null, c: null, st: {} };
  function gwState(k, g) { // 화면 상태(GW.st)를 읽고 고친 값을 되돌려 저장하는 얇은 껍데기 — 계산은 calculator.js 의 gwClamp
    var st = GW.st[k] || (GW.st[k] = {}), S = gwClamp(g, st);
    if (S.known) { st.cur = S.cur; st.tgt = S.tgt; }
    return S;
  }
  function gwFrac(S, lv) { return S.known && S.max > S.min ? ((lv - S.min) / (S.max - S.min)).toFixed(4) : '0'; } // 슬라이더 위 위치(0~1)
  function gwCtl(k, S) { // 현재·목표 레벨 입력 + 슬라이더 + 버튼 — 범위(min·max)를 모르면 모두 잠가 둬요
    var dis = S.known ? '' : ' disabled title="레벨 정보가 정리되면 쓸 수 있어요"', hi = S.known ? ' max="' + S.max + '"' : '';
    var box = function (cls, label, val, aria) { return '<label class="gw-cl"><span>' + label + '</span>Lv.<input type="number" class="' + cls + '" data-gwk="' + k + '" inputmode="numeric" min="' + S.min + '"' + hi + ' value="' + val + '"' + dis + ' aria-label="' + aria + '"></label>'; };
    var tg = S.known ? box('gw-tgt', '목표', S.tgt, '목표 레벨') : '<span class="gw-cl"><span>목표</span><b class="gw-unk" aria-label="목표 레벨">Lv.?</b></span>';
    var trk = '<div class="gw-trk" style="--a:' + gwFrac(S, S.cur) + ';--b:' + gwFrac(S, S.tgt) + '"><span class="gw-fill" aria-hidden="true"></span>' +
      '<input type="range" class="gw-rg" data-gwk="' + k + '" min="' + S.min + '" max="' + (S.known ? S.max : S.min + 1) + '" step="1" value="' + (S.known ? S.tgt : S.min) + '"' + dis + ' aria-label="목표 레벨 슬라이더"></div>';
    var scale = '<div class="gw-scale" aria-hidden="true"><span>Lv.' + S.min + '</span><span>' + (S.known ? 'Lv.' + S.max : 'Lv.?') + '</span></div>';
    return '<div class="gw-ctl"><div class="gw-lvs">' + box('gw-cur', '현재', S.cur, '현재 레벨') + '<span class="gw-arr" aria-hidden="true">→</span>' + tg + '</div>' + trk + scale +
      '<div class="gw-btns" role="group" aria-label="목표 레벨 조절">' + [['min', 'Min', ' mn'], ['-10', '−10', ''], ['-1', '−1', ''], ['1', '+1', ''], ['10', '+10', ''], ['max', 'Max', ' mx']].map(function (x) { return '<button type="button" class="gw-b' + x[2] + '" data-gwb="' + x[0] + '" data-gwk="' + k + '"' + dis + '>' + x[1] + '</button>'; }).join('') + '</div></div>';
  }
  function gwBasis(b, S) { return typeof b === 'string' && /Lv\.\s*\d+\s*→\s*\d+\s*$/.test(b) ? b.replace(/Lv\.\s*\d+\s*→\s*\d+\s*$/, 'Lv.' + S.cur + ' → ' + S.tgt) : 'Lv.' + S.cur + ' → ' + S.tgt; } // '아크 이름 Lv.1 → 80' 의 구간만 지금 고른 구간으로
  function gwCalcCost(g, S, def) { // 계산 모델(g.calc)로 현재→목표 구간 재료 카드를 만들어요 — 이름·아이콘·줄 배치는 mats, 수량은 계산값
    var r = gwCalc(g.calc, S.cur, S.tgt), tpl = Array.isArray(g.mats) && g.mats.length ? g.mats : def;
    if (S.tgt <= S.cur) return '<div class="gw-card"><h4>필요한 재료</h4><p class="gw-none">목표 레벨을 현재보다 높게 정하면 필요한 재료가 나와요.</p></div>';
    var rows = [];
    tpl.forEach(function (row, ri) {
      var its = Array.isArray(row) ? row : (row && Array.isArray(row.items) ? row.items : []), out = [];
      its.forEach(function (it, ci) {
        var n = r.rows[ri] ? r.rows[ri][ci] : undefined; if (n == null) return;
        if ((ri === 1 || ri === 2) && !n) return; // 돌파 재료는 이번 구간에서 드는 것만
        out.push({ name: (it || {}).name, img: (it || {}).img, count: n });
      });
      if (out.length) rows.push(out);
    });
    var ch = g.calc === 'char', conv = '경험치 재료는 ' + (ch ? '특급 헌터 가이드' : '혼돈 염료') + ' 하나로 올림해 보여줘요.';
    var note = r.est ? (ch ? '10레벨 단위(Lv.20·30·…·80) 사이 경험치는 추정값이라 수량이 조금 다를 수 있어요. ' : '아크 경험치는 확인된 일부 구간을 바탕으로 한 추정값이라 수량이 조금 다를 수 있어요. ') + conv : conv;
    return gwRows(rows, def, gwBasis(g.basis, S)).replace(/<\/ul><\/div>$/, '</ul><p class="gw-hint" role="status">' + esc(note) + '</p></div>');
  }
  function gwCost(g, S, def) { // 구간 합계 재료 카드
    if (gwModelOk(g.calc, S)) return gwCalcCost(g, S, def);
    if (S.known && Array.isArray(g.cost) && g.cost.length) {
      var sm = gwSum(g.cost, S), bad = sm.missing.length || sm.invalid;
      var warn = bad ? '<p class="gw-warn" role="status">⚠ 자료가 아직 다 채워지지 않아 아래 합계는 <b>확정값이 아니에요</b>.' + (sm.missing.length ? ' 빠진 구간: ' + esc(gwRuns(sm.missing)) + '.' : '') + (sm.invalid ? ' 수량이 올바르지 않은 항목 ' + sm.invalid + '개는 합계에서 뺐어요.' : '') + '</p>' : '';
      if (sm.rows.length) return gwRows(sm.rows, def).replace(/<\/ul><\/div>$/, '</ul>' + warn + '</div>');
      return '<div class="gw-card"><h4>필요한 재료</h4>' + (warn || '<p class="gw-none">' + (S.tgt > S.cur ? '이 구간에는 필요한 재료가 없어요.' : '목표 레벨을 현재보다 높게 정하면 필요한 재료가 나와요.') + '</p>') + '</div>';
    }
    // 구간별 표(cost)가 아직 없으면 전체 구간(min → max) 합계(mats)만 있어요 — 다른 구간을 골랐을 땐 그 합계가 전체 구간 기준임을 밝혀요
    var all = gwRows(g.mats, def, g.basis);
    if (S.known && typeof g.basis === 'string' && g.basis.trim() && (S.cur !== S.min || S.tgt !== S.max))
      all = all.replace(/<\/ul><\/div>$/, '</ul><p class="gw-hint" role="status">선택한 구간(Lv.' + S.cur + ' → ' + S.tgt + ')별 수량은 아직 정리 중이에요. 위 수량은 전체 구간(Lv.' + S.min + ' → ' + S.max + ') 기준이에요.</p></div>');
    return all;
  }
  function gwCw(k, g, S) { return '<div class="gw-cw">' + gwCost(g, S, gwDef(k === 'ark' ? [3, 3, 3, 1] : [3, 1, 3, 1])) + '</div>'; } // 바뀌는 재료 카드만 따로 갈아 끼울 수 있게 감싸요
  var GW_ND = [['normal', '일반 공격'], ['bile', '바이레일 스킬'], ['ult', '울티메이트'], ['support', '서포트 스킬']]; // 이능력 강화 4종 — 스킬 탭과 같은 순서
  function gwObj(o) { return o && typeof o === 'object' ? o : {}; }
  function gwSkillNodes(c) { // 이능력 4종 칸을 그 캐릭터의 스킬 아이콘·이름으로(icons: c.skillIcons, 이름: c.skills)
    var ic = gwObj(c && c.skillIcons), sk = gwObj(c && c.skills);
    return GW_ND.map(function (x) { var nm = gwObj(sk[x[0]]).name; return { name: nm ? x[1] + ' · ' + nm : x[1], img: ic[x[0]] || '' }; });
  }
  function gwPassives(c) { // 오른쪽 패시브 스킬 칸 — c.passives 의 이름과 c.skillIcons.ps0·ps1 아이콘
    var ic = gwObj(c && c.skillIcons), ps = Array.isArray(c && c.passives) ? c.passives : [];
    return ps.map(function (p, i) { return p && typeof p === 'object' ? { name: String(p.name || '패시브'), img: ic['ps' + i] || '' } : null; }).filter(Boolean);
  }
  function gwPanel(k, g, c) {
    g = g || {};
    if (k === 'level') {
      var SL = gwState(k, g);
      return '<div class="gw-card"><h4>레벨 상승' + (g.rec ? '<em>권장 레벨 ' + esc(String(g.rec)) + '</em>' : '') + '</h4>' + gwCtl(k, SL) + '</div>' + gwCw(k, g, SL);
    }
    if (k === 'ark') {
      var SA = gwState(k, g), pk = Array.isArray(g.picks) && g.picks.length ? g.picks : [{}, {}];
      return '<div class="gw-two"><div class="gw-card"><h4>아크 강화' + (g.rec ? '<em>권장 레벨 ' + esc(String(g.rec)) + '</em>' : '') + '</h4><div class="gw-ah">' + gwIc(g.img, ' lg') + gwCtl(k, SA) + '</div></div>' +
        '<div class="gw-card"><h4>아크 추천</h4><ul class="gw-pk">' + pk.map(function (x) { x = x || {}; return '<li>' + gwIc(x.img, ' lg') + '<span><b>' + esc(String(x.name || '준비 중')) + '</b>' + (x.tag ? '<em>' + esc(String(x.tag)) + '</em>' : '') + '</span></li>'; }).join('') + '</ul></div></div>' + gwCw(k, g, SA);
    }
    if (k === 'skill') {
      var nd = Array.isArray(g.nodes) && g.nodes.length ? g.nodes : gwSkillNodes(c), pv = gwPassives(c);
      return '<div class="gw-card"><h4>이능력 강화</h4><ul class="gw-nd">' + nd.map(function (x) { x = x || {}; return '<li title="' + esc(String(x.name || '')) + '">' + gwIc(x.img, ' lg') + '<small>' + esc(String(x.lv || '—/10')) + '</small></li>'; }).join('') +
        (pv.length ? pv.map(function (x, i) { return '<li class="ps' + (i ? '' : ' lk') + '" title="' + esc(x.name) + '">' + gwIc(x.img, ' lg') + '<small>' + esc(x.name) + '</small></li>'; }).join('') // 패시브 스킬(캐릭터 자료가 있을 때)
          : '<li class="lk" aria-label="잠금"><span class="gw-ic lg ph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/></svg></span><small>' + esc(String(g.locked || '돌파 레벨 ?')) + '</small></li>') + '</ul></div>' + gwRows(g.mats, gwDef([3, 1, 3, 1]), g.basis);
    }
    var rc = g.rec || {}; // 콘솔 탭은 추천 세트만 보여줘요(현재 세트 칸은 없앴어요 — 옛 데이터의 now 는 무시)
    var set = function (h, o) { var im = Array.isArray(o.imgs) && o.imgs.length ? o.imgs : [0, 0, 0, 0, 0, 0, 0]; return '<div class="gw-set"><p><span>' + h + '</span><b>' + esc(String(o.name || '준비 중')) + '</b></p><div class="gw-sic">' + im.map(function (u) { return gwIc(u || ''); }).join('') + '</div></div>'; };
    return '<div class="gw-two gw-cs"><div class="gw-card"><h4>콘솔 육성</h4>' + set('추천 세트', rc) + '</div><div class="gw-col">' + gwList('카트리지 메인 속성 스탯 추천', g.main, 4) + gwList('서브 속성 스탯 추천', g.sub, 6) + '</div></div>' +
      (Array.isArray(g.mats) && g.mats.length ? gwRows(g.mats, gwDef([3])) : ''); // 콘솔 경험치 재료(맨홀 3종)는 자료가 있을 때만 '필요한 재료' 카드로 붙여요
  }
  function matsHtml(c) {
    var g = c.growth && typeof c.growth === 'object' ? c.growth : null;
    if (!g && Array.isArray(c.materials) && c.materials.some(function (x) { return x && Array.isArray(x.items) && x.items.length; })) return matsLegacy(c);
    var out = '<h3>육성 재료</h3><div class="media-body">' + gdHtml(c) + '<div class="sk-tabs gw-tabs" role="tablist" aria-label="육성 항목">' + GW_TABS.map(function (t) { return '<button type="button" role="tab" class="' + (t[0] === gwTab ? 'on' : '') + '" data-gw="' + t[0] + '" aria-selected="' + (t[0] === gwTab) + '">' + t[1] + '</button>'; }).join('') + '</div>';
    var pans = '';
    GW_TABS.forEach(function (t) { pans += '<div class="gw-pn" data-gwp="' + t[0] + '" role="tabpanel"' + (t[0] === gwTab ? '' : ' hidden') + '>' + gwPanel(t[0], g && g[t[0]], c) + '</div>'; });
    // 안내는 실제로 임시 칸(임시 아이콘·'준비 중' 글줄)이 하나라도 그려졌을 때만 — 탭마다 일부만 채워진 growth 도 흔해서 '자료가 있나'로는 가를 수 없어요(잠금 칸 아이콘은 일부러 그린 것이라 뺀다)
    var pend = /class="gw-ic[^"]* ph"|<li class="ph"/.test(pans.replace(/<li class="lk"[\s\S]*?<\/li>/g, ''));
    return out + pans + (pend ? '<p class="gw-note">아직 정리 중인 항목은 임시 아이콘으로 표시돼요.</p>' : '') + '</div>';
  }
  function matsUpdate(c) { var b = $('mats'); if (!b) return; if (!c || GW.id !== c.id) GW.st = {}; GW.id = c ? c.id : null; GW.c = c || null; b.hidden = !c; b.innerHTML = c ? matsHtml(c) : ''; }
  function gwSync(k) { // 화면 상태(GW.st)를 입력칸·슬라이더·재료 카드에 반영 — 패널을 통째로 다시 그리지 않아 슬라이더를 끄는 중에도 포커스가 안 풀려요
    var d = $('mats').querySelector('[data-gwp="' + k + '"]'), g = GW.c && GW.c.growth && GW.c.growth[k]; if (!d || !g) return;
    var S = gwState(k, g), q = function (c) { return d.querySelector(c); }, cu = q('.gw-cur'), tg = q('.gw-tgt'), rg = q('.gw-rg'), tr = q('.gw-trk'), cw = q('.gw-cw');
    if (cu) cu.value = S.cur; if (tg) tg.value = S.tgt; if (rg) rg.value = S.tgt;
    if (tr) { tr.style.setProperty('--a', gwFrac(S, S.cur)); tr.style.setProperty('--b', gwFrac(S, S.tgt)); }
    if (cw) cw.innerHTML = gwCost(g, S, gwDef(k === 'ark' ? [3, 3, 3, 1] : [3, 1, 3, 1]));
  }
  function gwGrowth(el) { var k = el.getAttribute('data-gwk'), g = GW.c && GW.c.growth && GW.c.growth[k]; return g ? { k: k, g: g } : null; }
  $('mats').addEventListener('click', function (e) {
    var bt = e.target.closest ? e.target.closest('[data-gwb]') : null;
    if (bt) {
      var o = gwGrowth(bt); if (!o || bt.disabled) return;
      var S = gwState(o.k, o.g), st = GW.st[o.k], d = bt.getAttribute('data-gwb');
      st.tgt = d === 'max' ? S.max : d === 'min' ? S.cur : S.tgt + parseInt(d, 10); // Min = 현재 레벨까지 내림
      gwSync(o.k); return;
    }
    var t = e.target.closest ? e.target.closest('[data-gw]') : null; if (!t) return;
    gwTab = t.getAttribute('data-gw');
    Array.prototype.forEach.call($('mats').querySelectorAll('[data-gw]'), function (b) { var on = b.getAttribute('data-gw') === gwTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    Array.prototype.forEach.call($('mats').querySelectorAll('[data-gwp]'), function (d) { d.hidden = d.getAttribute('data-gwp') !== gwTab; });
  });
  $('mats').addEventListener('change', function (e) {
    var t = e.target; if (!t.classList) return;
    var cur = t.classList.contains('gw-cur'), tgt = t.classList.contains('gw-tgt'); if (!cur && !tgt) return;
    var o = gwGrowth(t); if (!o) return;
    var S = gwState(o.k, o.g), st = GW.st[o.k]; if (!S.known) return;
    if (cur) { st.cur = Math.max(S.min, Math.min(S.max, gwNum(t.value, S.cur))); st.tgt = Math.max(st.cur, S.tgt); } // 목표는 그대로 두되, 현재보다 낮아지면 현재로 맞춤
    else st.tgt = Math.max(S.cur, Math.min(S.max, gwNum(t.value, S.tgt)));
    gwSync(o.k);
  });
  $('mats').addEventListener('input', function (e) { // 슬라이더 — 끄는 동안 바로 반영(현재보다 낮게는 못 내려요)
    var t = e.target; if (!t.classList || !t.classList.contains('gw-rg')) return;
    var o = gwGrowth(t); if (!o) return;
    var S = gwState(o.k, o.g); if (!S.known) return;
    GW.st[o.k].tgt = Math.max(S.cur, Math.min(S.max, gwNum(t.value, S.tgt)));
    gwSync(o.k);
  });
