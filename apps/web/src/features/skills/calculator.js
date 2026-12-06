  // ── 스킬 수치 계산(순수 함수) ── 배열이면 레벨 칸, {base, step, dec, unit} 이면 레벨에 따른 값. DOM 을 모르고 문자열만 돌려줘요.
  function skVal(v, lv) {
    var x;
    if (Array.isArray(v)) x = v[Math.min(lv, v.length) - 1];
    else if (v && typeof v === 'object') { x = (+v.base || 0) + (+v.step || 0) * (lv - 1); var d = v.dec != null ? +v.dec : ((String(v.step || '').split('.')[1] || '').length); x = x.toFixed(d); x = String(x) + (v.unit || ''); return x; }
    else x = v;
    return x == null ? '' : String(x);
  }
