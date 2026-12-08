  // ── 캐릭터 상세 · 추천 조합(이 캐릭터가 들어간 파티 중 추천 상위 3개) ──
  var PS = { tok: 0 };
  function ptsumUpdate(c) {
    var b = $('ptsum'); if (!b) return; b.hidden = !c;
    if (!c) { b.innerHTML = ''; b.removeAttribute('data-cid'); return; }
    b.setAttribute('data-cid', c.id); b.innerHTML = '<h3>추천 조합</h3><div class="media-body"><p class="ps-none">불러오는 중…</p></div>';
    ptSumRefresh(); ptFetch(false);
  }
  function ptSumRefresh() {
    var b = $('ptsum'), cid = b && !b.hidden ? b.getAttribute('data-cid') : ''; if (!cid) return;
    var more = function (n) { return '<a class="ps-more ps-go" href="' + rtHash('party') + '" data-c="' + esc(cid) + '">' + (n ? '파티 구성에서 ' + n + '개 모두 보기 →' : '파티 구성에서 더 보기 →') + '</a>'; };
    var put = function (inner) { if (b.getAttribute('data-cid') === cid) b.innerHTML = '<h3>추천 조합</h3><div class="media-body">' + inner + '</div>'; };
    if (!ptReady()) { put('<p class="ps-none">' + (PT.failed || CM.failed ? '추천 조합을 불러오지 못했어요.' : '불러오는 중…') + '</p>' + more(0)); return; }
    var rows = ptRows().filter(function (r) { return !r.it.p && !r.it.g; }), tok = ++PS.tok;
    Promise.all(rows.map(function (r) { return cmOpen(r.it); })).then(function (tx) {
      if (tok !== PS.tok) return;
      var list = [];
      rows.forEach(function (r, i) {
        var p = ptParse(tx[i]); if (!p || (r.it.dn || []).length >= 10) return;
        if (p.m.some(function (sl) { return sl.o.some(function (q) { return q[0] === cid; }); })) list.push({ r: r, p: p });
      });
      list.sort(function (a, b2) { return ((b2.r.it.up || []).length - (a.r.it.up || []).length) || (b2.r.it.t - a.r.it.t); });
      var tot = list.length; list = list.slice(0, 3);
      if (!list.length) { put('<p class="ps-none">아직 이 캐릭터가 들어간 추천 조합이 없어요. 첫 조합을 올려 보세요!</p>' + more(0)); return; }
      put('<ol class="ps-l">' + list.map(function (x, i) {
        var mt = ptMatch(x.p.m, PT.owned), st = ptStat(x.p, mt), n = (x.r.it.up || []).length;
        return '<li><a class="ps-it ps-go" href="' + esc(rtHash('party', x.r.it.i)) + '" data-c="' + esc(cid) + '"><span class="ps-rk">' + (i + 1) + '</span><span class="ps-bd"><b class="ps-t">' + esc(x.p.ti) + '</b><span class="ps-ms">' +
          x.p.m.map(function (sl, si) { var fi = -1; x.p.m.some(function (t, j) { if (t.o.some(function (z) { return z[0] === cid; })) { fi = j; return true; } return false; }); var me = si === fi, q = me ? [cid] : sl.o[0]; return '<span class="ps-m' + (me ? ' me' : '') + '">' + ptAv(q[0]) + '<em>' + esc(ptNm(q[0])) + '</em></span>'; }).join('') +
          '</span></span><span class="ps-rt">' + (st.k === 'ok' ? '<i class="ps-ok">구성 가능</i>' : '') + '<span class="ps-up">' + vtIc('up') + '<b>' + n + '</b></span></span></a></li>';
      }).join('') + '</ol>' + more(tot));
    });
  }
  $('ptsum').addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('.ps-go') : null; if (!a) return;
    PT.cf = a.getAttribute('data-c') || ''; PT.sort = 'up'; PT.flt = 'all'; PT.shown = 15; // 이 캐릭터가 들어간 파티를 추천순으로
  });
