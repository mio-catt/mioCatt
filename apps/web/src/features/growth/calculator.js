  // ── 육성 계산(순수 함수) ── 구간 검증과 재료 id별 합계. DOM·화면 상태를 모르고 입력만으로 결과를 돌려줘요.
  function gwNum(v, d) { v = Number(v); return isFinite(v) ? Math.floor(v) : d; }
  // 현재/목표 레벨을 범위 안으로 맞춰요(입력 g = { min, max, rec }, st = 보는 사람이 정한 { cur, tgt }). st 를 바꾸지 않아요.
  function gwClamp(g, st) {
    var min = gwNum(g.min, 1), max = gwNum(g.max, NaN), known = isFinite(max);
    if (!known) return { known: false, min: min, max: null, cur: min, tgt: null };
    var cur = Math.max(min, Math.min(max, gwNum(st.cur, min))), tgt = st.tgt == null ? Math.min(max, gwNum(g.rec, max)) : gwNum(st.tgt, max);
    tgt = Math.max(cur, Math.min(max, tgt));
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
  // ── 레벨·아크 '구간별 필요 재료' 모델 ── 자료(growth.level.calc / growth.ark.calc)에는 모델 이름('char' · 'ark-s' · 'ark-a')만 적고, 표는 이 한 곳에 둬요.
  //  · 캐릭터 경험치: Lv.20·30·40·50·60·70·80 까지의 누적은 구간 합계(ntebuild.com 의 캐릭터 레벨 구간표, 게임 육성 화면으로 확인)라 정확해요.
  //    그 사이 레벨은 구간 안에서 해마다 같은 비율로 늘어난다고 보고 나눈 추정값이에요(Lv.30 이상은 레벨당 ×1.05 로 구간 합계가 모두 맞아떨어져요).
  //    Lv.1→20 은 게임 화면의 'Lv.10 까지 베테랑 가이드 3개'(1만 초과 ~ 1.5만 이하)에 맞춰 ×1.21 로 잡았어요.
  //  · 경험치 재료는 가장 높은 등급 하나(캐릭터 = 특급 헌터 가이드 20,000 EXP · 코인 5,000 / 아크 = 혼돈 염료 10,000 EXP · 코인 3,000)로 올림해 보여줘요.
  //    (게임 화면은 가진 재료부터 쓰고 모자라면 가장 높은 등급 하나로 바꿔 보여주는데, Lv.80 까지는 이 계산과 같은 ×325 · 코인 2,150,000 이에요.)
  //  · 돌파(Lv.20·30·40·50·60·70 에서 한 번씩)는 현재 ≤ 그 레벨 < 목표 일 때만 들어가요.
  //  · 아크 경험치는 캐릭터 곡선에 비례(S급 ×0.5681 = 게임 화면 Lv.70→80 혼돈 염료 149개, A급 ×0.5614 = Lv.1→80 혼돈 염료 365개)한 추정값이에요. Lv.1→80 전체는 A급만 화면으로 확인(v80)했고 S급은 계산값이에요.
  var GW_BR = [[1, 20, 100790, 1.21], [20, 30, 212450, 1.0575], [30, 40, 371340, 1.05], [40, 50, 604740, 1.05], [50, 60, 985040, 1.05], [60, 70, 1604650, 1.05], [70, 80, 2613830, 1.05]];
  var GW_CK = [1, 20, 30, 40, 50, 60, 70, 80], gwCumMemo = null;
  function gwCharCum() { // cum[L] = Lv.1 에서 Lv.L 까지 누적 경험치(인덱스 1~80)
    if (gwCumMemo) return gwCumMemo;
    var cum = [0, 0], base = 0;
    GW_BR.forEach(function (b) {
      var n = b[1] - b[0], den = Math.pow(b[3], n) - 1;
      for (var L = b[0] + 1; L <= b[1]; L++) cum[L] = Math.round(base + b[2] * (Math.pow(b[3], L - b[0]) - 1) / den);
      base += b[2];
    });
    return (gwCumMemo = cum);
  }
  function gwAsc(stages) { return stages; } // 돌파 6단계(Lv.20·30·40·50·60·70) — { coin, rows: {줄 번호: [칸별 수량]} }
  function gwArcAsc(coin, n) { // 통조림·계열은 같은 수량씩 — 1·2단계 = 1등급, 3·4단계 = 2등급, 5·6단계 = 3등급
    return coin.map(function (c, i) { var t = [0, 0, 0]; t[Math.floor(i / 2)] = n[i]; return { coin: c, rows: { 1: t, 2: t } }; });
  }
  var GW_MODELS = {
    'char': { k: 1, unit: 20000, per: 5000, exact: true, v80: true, asc: gwAsc([
      { coin: 25000, rows: { 1: [0], 2: [5, 0, 0] } }, { coin: 50000, rows: { 1: [2], 2: [12, 0, 0] } }, { coin: 75000, rows: { 1: [8], 2: [0, 6, 0] } },
      { coin: 100000, rows: { 1: [16], 2: [0, 12, 0] } }, { coin: 125000, rows: { 1: [24], 2: [0, 0, 6] } }, { coin: 150000, rows: { 1: [36], 2: [0, 0, 9] } }]) },
    'ark-s': { k: 0.5681, unit: 10000, per: 3000, exact: false, v80: false, asc: gwArcAsc([20000, 40000, 60000, 80000, 100000, 120000], [4, 10, 6, 12, 6, 12]) },
    'ark-a': { k: 0.5614, unit: 10000, per: 3000, exact: false, v80: true, asc: gwArcAsc([16000, 32000, 48000, 64000, 80000, 96000], [3, 8, 5, 10, 5, 10]) }
  };
  function gwModelOk(id, S) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(GW_MODELS, id) && !!S && S.known && S.min === 1 && S.max === 80; }
  // cur→tgt 구간에 필요한 재료 수량을 mats 칸 배치(줄×칸) 그대로 돌려줘요: { rows:[[…],[…],[…],[코인]], exp, est }
  //   rows[0] = 경험치 재료(앞 두 칸은 0, 마지막 칸이 가장 높은 등급), rows[1]·rows[2] = 돌파 재료, rows[3] = [코인]
  function gwCalc(id, cur, tgt) {
    var m = Object.prototype.hasOwnProperty.call(GW_MODELS, id) ? GW_MODELS[id] : null; if (!m) return null;
    var cum = gwCharCum(), a = Math.max(1, Math.min(80, gwNum(cur, 1))), b = Math.max(a, Math.min(80, gwNum(tgt, a)));
    var exp = Math.round(m.k * cum[b]) - Math.round(m.k * cum[a]), top = exp > 0 ? Math.ceil(exp / m.unit) : 0, coin = top * m.per;
    var r1 = [], r2 = [];
    m.asc.forEach(function (st, i) {
      var lv = 20 + 10 * i; if (!(a <= lv && lv < b)) return;
      coin += st.coin;
      [[1, r1], [2, r2]].forEach(function (p) { st.rows[p[0]].forEach(function (n, j) { p[1][j] = (p[1][j] || 0) + n; }); });
    });
    var fill = function (r, n) { for (var j = 0; j < n; j++) r[j] = r[j] || 0; return r; };
    var est = a === 1 && b === 80 ? !m.v80 : !m.exact || GW_CK.indexOf(a) < 0 || GW_CK.indexOf(b) < 0; // Lv.1→80 은 모델마다 화면으로 확인됐는지(v80), 그 밖은 확인된 단위끼리일 때만 정확
    return { rows: [[0, 0, top], fill(r1, id === 'char' ? 1 : 3), fill(r2, 3), [coin]], exp: exp, est: est && b > a };
  }
