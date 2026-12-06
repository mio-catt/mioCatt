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
