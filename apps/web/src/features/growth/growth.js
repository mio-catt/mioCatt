  // ── 육성(레벨·아크·이능력·콘솔) ── 사진은 나중에 채울 수 있게, 값이 없으면 임시 아이콘으로 표시해요.
  // (원작자 카드를 옮긴 '육성 가이드'는 별도 필드 growthGuide — guide.js. 이 파일은 그 위에 붙여 그리기만 해요)
  // 데이터(선택): growth = {
  //   level: { min:1, max:80, calc:'char', cost:[ 1→2 레벨에 드는 재료[], 2→3 …], mats:[ [ {name,img,count}, … ], … ] },
  //   ark:   { min:1, max:80, calc:'ark-s', picks:[ {name,img,tag} ], cost:[…], mats:[…] },  // picks 를 안 적으면 아크 추천 2칸은 그 캐릭터의 arkInfo 에서 — 전용 아크(own)·대체 아크, 전용이 없으면 추천 1·2순위 — 이름으로 찾은 아크 그림(ARKI)과 함께 보여줘요
  //   skill: { nodes:[ {name,img,lv:'1/10'} ], locked:'돌파 레벨 4', mats:[…] },  // 아이콘 아래 글은 lv(있으면) → 스킬 이름. nodes 를 안 적으면 그 캐릭터의 skillIcons(normal·bile·ult·support)·skills 이름으로 4칸을 원형으로 채우고, 오른쪽에는 passives 의 이름·skillIcons.ps0/ps1 아이콘을 보여줘요(passives 가 없으면 잠금 칸)
  //   console: { rec:{name, imgs:[…]}, main:['공격력%',…], sub:['치명 확률',…], mats:[…] }
  // }
  //  · 레벨·아크 탭의 '필요한 재료'는 **최대 레벨(min → max, 보통 Lv.1 → 80)까지 드는 재료**만 보여줘요 — 레벨을 고르는 버튼·입력·슬라이더는 없어요.
  //  · 재료는 한 줄에 칸마다 [그림 · ×개수 · 작은 이름]으로 보여주고, 개수가 0 인 칸은 안 드는 재료라 숨겨요(묶음마다 작은 타일, 한 줄에 들어가면 한 줄·모자라면 타일 단위로 자동 줄바꿈 — 가로 스크롤 없음). 모르는 칸 {} 은 임시 아이콘이에요.
  //  · 레벨·아크 탭은 묶음마다 색으로 '레벨업'(경험치 재료)·'돌파'(드롭·돌파 재료)·'코인'을 구분하고 카드 위에 색 설명 한 줄을 달아요. 이능력·콘솔 탭은 어느 재료가 돌파용인지 자료가 없어서 색 구분 없이 그대로예요.
  //  · calc: 'char'(레벨) · 'ark-s' · 'ark-a'(아크) 를 적으면(min 1 · max 80 일 때만) calculator.js 의 계산 모델로 수량을 만들고, 이름·아이콘·칸 배치는 mats 를 그대로 써요.
  //    계산 모델은 구간(현재→목표)도 계산할 수 있지만 화면은 min→max 하나만 써요. 추정값이 섞인 합계(S급 아크 등)에는 .gw-hint 안내가 붙어요.
  //  · cost[i] = (min+i)레벨 → (min+i+1)레벨에 드는 재료 목록 [ {id?,name,img,count,row?} ] — calc 가 없고 cost 가 있으면 min→max 구간을 합산해 보여줘요.
  //    같은 재료는 id(없으면 name, img)로 합치고, count 는 0 이상의 정수여야 해요(아니면 합계에서 빼고 알려요). cost[i] 가 [] 이면 '재료가 안 드는 구간', 배열이 아니면 '자료 없음'(합계가 확정값이 아니라고 안내).
  //  · calc·cost 가 없으면 mats(고정 목록) 또는 임시 아이콘을 보여줘요. (예전 materials 필드만 있으면 예전 방식)
  //  · mats 의 칸은 {name, img, count} — 아는 칸만 채우고 모르는 칸은 {} 로 두면 그 자리에 임시 아이콘이 나와요(줄 수·칸 수는 mats 가 정해요).
  //  · basis: '필요한 재료' 개수가 어느 구간 기준인지('Lv.1 → 80' 등). 있으면 제목 오른쪽에 '… 기준'으로 작게 보여줘요. count 는 3자리마다 쉼표를 찍어요.
  var GW_TABS = [['level', '레벨'], ['ark', '아크'], ['skill', '이능력'], ['console', '콘솔']], gwTab = 'level';
  var GW_PH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500l7.500 8.500-7.500 8.500L4.500 12z"/></svg>';
  function gwIc(img, cls) { var u = img ? safeUrl(img) : ''; return u ? '<img class="gw-ic' + (cls || '') + '" src="' + esc(u) + '" alt="" loading="lazy" decoding="async">' : '<span class="gw-ic ph' + (cls || '') + '" aria-hidden="true">' + GW_PH + '</span>'; }
  function gwN(n) { return /^\d+$/.test(String(n)) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : String(n); } // 1927765 → 1,927,765
  var GW_KIND = { lv: '레벨업', up: '돌파', cn: '코인' }, GW_K4 = ['lv', 'up', 'up', 'cn']; // 묶음 종류(레벨 올리는 경험치 재료 · 돌파 재료 · 코인)
  function gwRows(rows, def, basis) { // basis: 이 개수가 어느 구간 기준인지(예: 'Lv.1 → 80') — 있으면 제목 오른쪽에 작게
    var rs = Array.isArray(rows) && rows.length ? rows : def;
    var kd = !!(def && def.kinds); // 레벨·아크 탭: 4묶음의 순서가 [경험치 · 드롭 · 돌파 · 코인] 이라 묶음마다 '레벨업/돌파/코인' 색을 입혀요
    var groups = rs.map(function (r, i) {
      var its = Array.isArray(r) ? r : (r && Array.isArray(r.items) ? r.items : []);
      var k = r && !Array.isArray(r) && GW_KIND[r.k] ? r.k : (kd && rs.length === 4 ? GW_K4[i] : ''); // 0 을 걸러내기 전의 순서로 정해요
      its = its.filter(function (it) { return !(it && it.count != null && String(it.count).replace(/,/g, '') === '0'); }); // 개수가 0 인 칸은 안 드는 재료라 숨겨요
      its.k = k; return its;
    }).filter(function (its) { return its.length; });
    var ks = []; groups.forEach(function (its) { if (its.k && ks.indexOf(its.k) < 0) ks.push(its.k); });
    var lg = ks.length > 1 ? '<p class="gw-lg" aria-label="색 설명">' + ['lv', 'up', 'cn'].filter(function (k) { return ks.indexOf(k) >= 0; }).map(function (k) { return '<span class="' + k + '"><i aria-hidden="true"></i>' + GW_KIND[k] + '</span>'; }).join('') + '</p>' : ''; // 색 설명(범례) — 두 가지 이상 나올 때만
    return '<div class="gw-card"><h4>필요한 재료' + (typeof basis === 'string' && basis.trim() ? '<em>' + esc(basis.trim()) + ' 기준</em>' : '') + '</h4>' + lg + '<ul class="gw-rows">' + groups.map(function (its) { // 묶음(경험치·드롭·돌파·코인)마다 작은 타일 — 한 줄에 다 들어가면 한 줄, 모자라면 타일 단위로 줄바꿈
      return '<li class="gw-row' + (its.k ? ' k-' + its.k : '') + '"' + (its.k ? ' aria-label="' + GW_KIND[its.k] + ' 재료"' : '') + ' style="--n:' + its.length + '">' + its.map(function (it) { it = it || {}; var nm = String(it.name || ''), has = it.count != null && it.count !== '';
        return '<span class="gw-it" title="' + esc(nm) + '">' + gwIc(it.img) + (has ? '<b>×' + esc(gwN(it.count)) + '</b>' : '') + '<small>' + (nm ? esc(nm) : '—') + '</small></span>'; }).join('') + '</li>';
    }).join('') + '</ul></div>';
  }
  function gwDef(sizes, kinds) { var d = sizes.map(function (n) { var r = []; for (var i = 0; i < n; i++) r.push({}); return r; }); if (kinds) d.kinds = true; return d; } // kinds: 묶음마다 레벨업/돌파/코인 색을 입혀요(레벨·아크 탭)
  // 스탯 추천 줄 앞 라벨: 아이콘이 있는 줄은 검은 동그라미 안에 아이콘, 없는 줄은 같은 크기 동그라미 안에 작은 마름모(shared/stat-icons.js · stat-icons.css)
  function gwList(h, arr, n) {
    var a = Array.isArray(arr) && arr.length ? arr : null, items = a || (function () { var r = []; for (var i = 0; i < n; i++) r.push(''); return r; })();
    return '<div class="gw-card"><h4>' + h + '</h4><ul class="gw-st">' + items.map(function (t) { var ic = t && typeof statIcHtml === 'function' ? statIcHtml(t) : ''; return '<li' + (t ? '' : ' class="ph"') + '>' + (ic ? '<span class="st-b" aria-hidden="true">' + ic + '</span>' : '<i aria-hidden="true"></i>') + (t ? esc(String(t)) : '준비 중') + '</li>'; }).join('') + '</ul></div>';
  }
  var GW = { id: null, c: null };
  function gwFull(g) { return gwClamp(g, { cur: g.min, tgt: g.max }); } // 레벨·아크 탭은 최대 레벨까지(min → max) 드는 재료만 보여줘요 — 레벨을 고르는 버튼·입력·슬라이더는 없어요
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
      if (out.length) rows.push(def && def.kinds && tpl.length === 4 ? { items: out, k: GW_K4[ri] } : out);
    });
    var note = r.est ? (g.calc === 'char' ? '10레벨 단위(Lv.20·30·…·80) 사이 경험치는 추정값이라 수량이 조금 다를 수 있어요. 경험치 재료는 특급 헌터 가이드 하나로 올림해 보여줘요.' : '아크 염료·코인은 게임 화면으로 확인한 구간을 바탕으로 계산한 추정값이라 수량이 조금 다를 수 있어요.') : '';
    var card = gwRows(rows, def, gwBasis(g.basis, S));
    return note ? card.replace(/<\/ul><\/div>$/, '</ul><p class="gw-hint" role="status">' + esc(note) + '</p></div>') : card;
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
  function gwCw(k, g) { return gwCost(g, gwFull(g), gwDef(k === 'ark' ? [3, 3, 3, 1] : [3, 1, 3, 1], true)); } // 최대 레벨까지의 '필요한 재료' 카드
  var GW_ND = [['normal', '일반 공격', '평타'], ['bile', '바이레일 스킬', 'E'], ['ult', '울티메이트', 'Q'], ['support', '서포트 스킬', '서포트']]; // 이능력 강화 4종 — 스킬 탭과 같은 순서
  function gwObj(o) { return o && typeof o === 'object' ? o : {}; }
  function gwSkillNodes(c) { // 이능력 4종 칸을 그 캐릭터의 스킬 아이콘·이름으로(icons: c.skillIcons, 이름: c.skills)
    var ic = gwObj(c && c.skillIcons), sk = gwObj(c && c.skills);
    return GW_ND.map(function (x) { var nm = gwObj(sk[x[0]]).name; return { name: nm ? x[1] + ' · ' + nm : x[1], img: ic[x[0]] || '', text: nm || x[1], slot: x[2] }; }); // text = 아이콘 아래에 보일 글(스킬 이름, 이름이 없으면 일반 공격 같은 종류)
  }
  function gwPassives(c) { // 오른쪽 패시브 스킬 칸 — c.passives 의 이름과 c.skillIcons.ps0·ps1 아이콘
    var ic = gwObj(c && c.skillIcons), ps = Array.isArray(c && c.passives) ? c.passives : [];
    return ps.map(function (p, i) { return p && typeof p === 'object' ? { name: String(p.name || '패시브'), img: ic['ps' + i] || '' } : null; }).filter(Boolean);
  }
  function gwArkPicks(c) { // 아크 추천 2칸 — 그 캐릭터의 arkInfo.items(추천 순위순)에서: 전용 아크(own)가 있으면 [전용 아크 · 대체 아크(전용 다음 첫 아크)], 없으면 [추천 1순위 · 추천 2순위]. 자료가 없는 칸은 {} (임시 아이콘 · '준비 중')
    var it = c && c.arkInfo && Array.isArray(c.arkInfo.items) ? c.arkInfo.items.filter(function (x) { return x && typeof x === 'object' && x.name; }) : [];
    var own = it.filter(function (x) { return x.own; })[0], rest = it.filter(function (x) { return x !== own; });
    var two = own ? [[own, '전용 아크', 'own'], [rest[0], '대체 아크', 'alt']] : [[rest[0], '추천 1순위'], [rest[1], '추천 2순위']];
    return two.map(function (a) { var x = a[0]; return x ? { name: String(x.name), tag: a[1] + (a[2] === 'alt' && x.pct ? ' · 전용 대비 ' + x.pct : ''), k: a[2] || '' } : {}; }); // k: 라벨 색(own 주황 · alt 푸른 회색 · 없으면 기본)
  }
  function gwArkIc(x) { // 아크 그림: 칸에 img 가 있으면 그것, 없으면 아크 이름으로 찾은 번들 아이콘(ARKI), 그것도 없으면 임시 아이콘
    var u = x.img ? safeUrl(x.img) : '', k = String(x.name || '').replace(/[「」]/g, '').trim(), b = !u && typeof ARKI !== 'undefined' && ARKI && Object.prototype.hasOwnProperty.call(ARKI, k) ? ARKI[k] : '';
    return b ? '<img class="gw-ic lg ark" src="' + esc(b) + '" alt="" loading="lazy" decoding="async">' : gwIc(x.img, ' lg');
  }
  function gwPanel(k, g, c) {
    g = g || {};
    if (k === 'level') return gwCw(k, g);
    if (k === 'ark') {
      var pk = Array.isArray(g.picks) && g.picks.length ? g.picks : gwArkPicks(c);
      var pkReal = pk.filter(function (x) { return x && x.name; }); if (pkReal.length) pk = pkReal; // 추천 아크가 하나라도 있으면 빈 칸('준비 중')은 숨김 — 하나도 없을 때만 임시 칸 2개를 그대로 둠
      return '<div class="gw-card"><h4>아크 추천</h4><ul class="gw-pk">' + pk.map(function (x) { x = x || {}; return '<li>' + gwArkIc(x) + '<span><b>' + esc(String(x.name || '준비 중')) + '</b>' + (x.tag ? '<em' + (x.k === 'own' || x.k === 'alt' ? ' class="' + x.k + '"' : '') + '>' + esc(String(x.tag)) + '</em>' : '') + '</span></li>'; }).join('') + '</ul></div>' + gwCw(k, g);
    }
    if (k === 'skill') {
      var nd = Array.isArray(g.nodes) && g.nodes.length ? g.nodes : gwSkillNodes(c), pv = gwPassives(c);
      return '<div class="gw-card"><h4>이능력 강화</h4><ul class="gw-nd">' + nd.map(function (x) { x = x || {}; return '<li title="' + esc(String(x.name || '')) + '">' + gwIc(x.img, ' lg') + (x.slot ? '<b class="gw-sl">' + esc(String(x.slot)) + '</b>' : '') + '<small>' + esc(String(x.lv || x.text || x.name || '—')) + '</small></li>'; }).join('') +
        (pv.length ? pv.map(function (x, i) { return '<li class="ps' + (i ? '' : ' lk') + '" title="' + esc(x.name) + '">' + gwIc(x.img, ' lg') + '<b class="gw-sl">패시브</b><small>' + esc(x.name) + '</small></li>'; }).join('') // 패시브 스킬(캐릭터 자료가 있을 때)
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
  function matsUpdate(c) { var b = $('mats'); if (!b) return; GW.id = c ? c.id : null; GW.c = c || null; b.hidden = !c; b.innerHTML = c ? matsHtml(c) : ''; }
  $('mats').addEventListener('click', function (e) { // 육성 탭 전환
    var t = e.target.closest ? e.target.closest('[data-gw]') : null; if (!t) return;
    gwTab = t.getAttribute('data-gw');
    Array.prototype.forEach.call($('mats').querySelectorAll('[data-gw]'), function (b) { var on = b.getAttribute('data-gw') === gwTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    Array.prototype.forEach.call($('mats').querySelectorAll('[data-gwp]'), function (d) { d.hidden = d.getAttribute('data-gwp') !== gwTab; });
  });
