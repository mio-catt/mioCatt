  // 부제 한 줄: 일정 텍스트는 일반 글씨, D-day만 모든 배너 공통 칩 형태(종료 임박·당일은 붉은색)로 분리
  function bnSubHtml(x) {
    var w = String(x.when || ''), dd = '', m = /<b>(D-\d+(?:\s*종료)?|오늘(?:\s*종료)?)<\/b>/.exec(w);
    if (m) { dd = m[1]; w = w.replace(m[0], '').replace(/\s*·\s*$/, '').replace(/\s*·\s*·/, ' ·'); }
    w = w.replace(/<\/?b>/g, '');
    var days = dd === '' ? 99 : (/오늘/.test(dd) ? 0 : +(/D-(\d+)/.exec(dd) || [0, 99])[1]);
    var meta = [x.sub ? esc(x.sub) : '', w.trim()].filter(Boolean).join(' · ');
    meta = meta.replace(/\d{4}-\d{2}-\d{2}/g, '<span class="bn-date">$&</span>');
    return meta + (dd ? '<span class="bn-d' + (days <= 5 ? ' soon' : '') + '">' + esc(dd) + '</span>' : '');
  }
