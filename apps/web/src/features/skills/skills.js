  // ── 스킬 (각성 위) ──
  // 캐릭터 데이터 항목(모두 선택): skills = { normal / bile / ult / support / support2 / support3(서포트 최대 3개) / city / city2(도시 스킬 최대 2개): { name: '스킬명', text: '설명 {1}은 레벨에 따라 바뀝니다 {2}', vals: [ {base: 100, step: 10, unit: '%'}, [1, 2, 3, ...레벨별 배열] ], max: 10 } }
  // {1}, {2}… 자리에 vals 의 1번째, 2번째 값(현재 레벨 기준)이 들어갑니다. 기본 최고 레벨은 10(도시 스킬은 5)이고 시작은 Lv.1입니다.
  var SKG = [
    { t: '전투 스킬', items: [['normal', '일반 공격', 10], ['bile', '바이레일 스킬', 10], ['ult', '울티메이트', 10]] },
    { t: '서포트', items: [['support', '서포트 스킬 1', 10], ['support2', '서포트 스킬 2', 10], ['support3', '서포트 스킬 3', 10]] },
    { t: '도시 스킬', items: [['city', '도시 스킬 1', 5], ['city2', '도시 스킬 2', 2]] }
  ];
  var SKI = {
    normal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19L19 5M12 5h7v7M5 12v7h7"/></svg>',
    bile: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2L4.5 13.5H10L9 22l10-12.5h-6z"/></svg>',
    ult: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.3 6.4 6.7 2.6-6.7 2.6L12 20.5l-2.3-6.4L3 11.5l6.7-2.6z"/></svg>',
    support: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-8.5-5.3-8.5-11.2A4.6 4.6 0 0 1 12 7.4a4.6 4.6 0 0 1 8.5 2.4C20.5 15.7 12 21 12 21z"/></svg>',
    city2: null, support2: null, support3: null,
    city: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V9l6-3v15M10 21V4l10 4v13M2 21h20M14 11h2M14 15h2M6.5 12h1M6.5 16h1"/></svg>'
  };
  SKI.city2 = SKI.city; SKI.support2 = SKI.support; SKI.support3 = SKI.support;
  var skState = {}, skLast = '', skOpen = {};
  function skBonus(id) { return awN(awGet(id)) >= 3 ? 1 : 0; } // 공명 효과 1(각성 3개) → 전투·서포트 스킬 +1레벨, 최대 11
  function skGet(id) { return skState[id] || (skState[id] = {}); }
  // 용어가 등록된 캐릭터만 도움말을 표시한다.
  function skExplain(text, tips, highlight) {
    if (!tips && !highlight) return esc(text);
    return esc(text).replace(/「([^」]+)」/g, function (label, name) {
      if (tips && Object.prototype.hasOwnProperty.call(tips, name)) {
        return '<button type="button" class="sk-term" data-tip="' + esc(tips[name]) + '">' + label + '</button>';
      }
      return highlight ? '<span class="sk-kw">' + label + '</span>' : label;
    });
  }
  (function () {
    var tip = document.createElement('div'), active;
    tip.id = 'sk-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    document.body.appendChild(tip);
    function hide() {
      if (!active) return;
      active.removeAttribute('aria-describedby');
      active = null;
      tip.hidden = true;
    }
    function show(el) {
      if (el === active) return;
      hide();
      active = el;
      tip.textContent = el.getAttribute('data-tip');
      tip.hidden = false;
      el.setAttribute('aria-describedby', tip.id);
      var rect = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.max(12, Math.min(document.documentElement.clientWidth - w - 12, rect.left + (rect.width - w) / 2)) + 'px';
      tip.style.top = Math.max(8, rect.bottom + h + 18 <= innerHeight ? rect.bottom + 8 : rect.top - h - 8) + 'px';
    }
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'mouse' && e.target.matches('.sk-term')) show(e.target);
    });
    document.addEventListener('pointerout', function (e) {
      if (e.pointerType === 'mouse' && active === e.target && e.target !== document.activeElement) hide();
    });
    document.addEventListener('focusin', function (e) {
      if (e.target.matches('.sk-term')) show(e.target);
      else hide();
    });
    document.addEventListener('click', function (e) {
      if (e.target.matches('.sk-term')) show(e.target);
      else hide();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    document.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('hashchange', hide);
  })();
  function skFmt(t, tips) {
    var K = function (x) { return skExplain(x, tips, true); };
    return String(t).split(/\n{2,}/).map(function (blk, bi) {
      var ls = blk.split('\n').filter(function (x) { return x.trim(); });
      if (!ls.length) return '';
      if (/^스킬 계수/.test(ls[0])) return '<div class="sk-coef"><h6>' + esc(ls[0]) + '</h6>' + ls.slice(1).map(function (r) { var i = r.lastIndexOf('  '); return i < 0 ? '<div class="sk-cr"><span>' + esc(r) + '</span></div>' : '<div class="sk-cr"><span>' + K(r.slice(0, i).trim()) + '</span><b>' + esc(r.slice(i).trim()) + '</b></div>'; }).join('') + '</div>';
      var h = '', rest = ls;
      if (ls[0].indexOf('■ ') === 0) {
        var m = ls[0].slice(2).split(' — '); h = '<div class="sk-sub"><b>' + esc(m[0]) + '</b>' + (m[1] ? '<em>' + esc(m.slice(1).join(' — ')) + '</em>' : '') + '</div>'; rest = ls.slice(1);
      }
      var noKw = !h && blk.indexOf('「') < 0;
      return h + rest.map(function (l) { var q = /^「[^「」]*」$/.test(l.trim()); return '<div class="sk-ln' + (noKw || q ? ' fl' : '') + '">' + K(l) + '</div>'; }).join('');
    }).join('');
  }
  function skillsHtml(c) {
    var sk = c.skills && typeof c.skills === 'object' ? c.skills : {}, lv = skGet(c.id);
    var ski = c.skillIcons && typeof c.skillIcons === 'object' ? c.skillIcons : {};
    var skIco = function (k) { var u = safeUrl(ski[k]); return u ? '<img class="sk-img" src="' + esc(u) + '" alt="" loading="lazy" draggable="false">' : SKI[k]; };
    var out = '', colL = '', colR = '';
    SKG.forEach(function (g) {
      var rows = '';
      g.items.forEach(function (it) {
        var key = it[0], d = sk[key] && typeof sk[key] === 'object' ? sk[key] : {}, max = +d.max > 0 ? +d.max : it[2];
        if ((key === 'support2' || key === 'support3' || key === 'city2') && !(d.name || d.text || (d.vals && d.vals.length))) return; // 없는 슬롯은 숨김
        var isCity = key === 'city' || key === 'city2';
        var bn = isCity ? 0 : skBonus(c.id), cur = Math.min(max, Math.max(1, lv[key] || +d.def || 1)), eff = cur + bn, vals = Array.isArray(d.vals) ? d.vals : [];
        var coefH = Array.isArray(d.coef) && d.coef.length ? '<div class="sk-coef"><h6>스킬 수치 · Lv.' + eff + '</h6>' + d.coef.map(function (r) { var a = r && r[1] || [], v = a[Math.min(eff, a.length) - 1]; return '<div class="sk-cr"><span>' + skExplain(String(r[0]), c.skillTips) + '</span><b>' + esc(v == null ? '' : v) + '</b></div>'; }).join('') + '</div>' : '';
        var txt = d.text ? skFmt(d.text, c.skillTips).replace(/\{(\d+)\}/g, function (m, n) { var v = skVal(vals[+n - 1], eff); return v === '' ? m : '<b class="sk-v">' + esc(v) + '</b>'; }) : '';
        var cityL = isCity && vals[0] && Array.isArray(vals[0]) ? '<div class="sk-cl-list">' + vals[0].map(function (t, i) { return { t: t, l: i + 1 }; }).filter(function (x) { return String(x.t).trim(); }).map(function (x) { return '<button type="button" class="sk-cl ' + (x.l <= cur ? 'on' : 'off') + '" data-cl="' + x.l + '" aria-pressed="' + (x.l === cur) + '"><b>Lv.' + x.l + '</b><span>' + esc(x.t) + '</span></button>'; }).join('') + '</div>' : '';
        var dk = c.id + ':' + key, open = !!skOpen[dk];
        var body = cityL || (coefH + (txt ? '<button type="button" class="sk-det-btn' + (open ? ' on' : '') + '" data-det="' + dk + '" aria-expanded="' + open + '">' + (open ? '상세 설명 접기' : '상세 설명 보기') + '</button>' + (open ? '<div class="sk-det">' + txt + (d.flavor ? '<p class="sk-flv">' + esc(d.flavor) + '</p>' : '') + '</div>' : '') : (coefH ? '' : '<div class="none">아직 공개되지 않았어요.</div>')));
        rows += '<div class="sk-row' + (skLast === c.id + ':' + key ? ' bump' : '') + '" data-k="' + key + '"><div class="sk-top"><span class="sk-ic">' + skIco(key) + '</span>' +
          '<div class="sk-nm"><b>' + esc(d.name || it[1]) + '</b>' + (d.name ? '<em>' + it[1] + '</em>' : '') + '</div>' +
          (key === 'support2' || key === 'support3' || isCity ? '' : '<div class="sk-ctl"><button type="button" data-sk="-1" aria-label="' + it[1] + ' 레벨 낮추기"' + (cur <= 1 ? ' disabled' : '') + '>−</button>' +
          '<span class="sk-lv' + (bn ? ' up' : '') + '" aria-live="polite">Lv.' + eff + '<small>/' + (max + bn) + '</small></span>' +
          '<button type="button" data-sk="1" aria-label="' + it[1] + ' 레벨 올리기"' + (cur >= max ? ' disabled' : '') + '>+</button></div>') + '</div>' +
          '<div class="sk-tx' + (body.indexOf('none') === 12 ? ' none' : '') + '">' + body + '</div></div>';
      });
      if (rows) { var gi = g.t === '서포트' ? 2 : g.t === '도시 스킬' ? 4 : 1; var gh = '<div class="sk-group" style="order:' + gi + '"><h4>' + g["t"] + '</h4>' + rows + '</div>'; if (g.t === '서포트' || g.t === '도시 스킬') colR += gh; else colL += gh; }
    });
    var ps = Array.isArray(c.passives) ? c.passives : [];
    var detRow = function (dk, nm, sub, tx, ik, fl) { return '<div class="sk-row"><div class="sk-top"><span class="sk-ic">' + (ik && safeUrl(ski[ik]) ? skIco(ik) : SKI.support) + '</span><div class="sk-nm"><b>' + esc(nm) + '</b><em>' + sub + '</em></div></div>' + (tx ? '<div class="sk-tx"><div class="sk-det always">' + skFmt(tx, c.skillTips) + (fl ? '<p class="sk-flv">' + esc(fl) + '</p>' : '') + '</div></div>' : '') + '</div>'; };
    if (ps.length) { var pg = '<div class="sk-group" style="order:3"><h4>패시브</h4>'; ps.forEach(function (p, i) { if (!p) return; pg += detRow(c.id + ':ps' + i, p.name || '패시브', '패시브 스킬', p.text, 'ps' + i, p.flavor); }); colR += pg + '</div>'; }
    var tr = c.trait, tn = '', tt = '';
    if (typeof tr === 'string') tt = tr.trim(); else if (tr && typeof tr === 'object') { tn = String(tr.name || '').trim(); tt = String(tr.text || '').trim(); }
    if (tn || tt) colL += '<div class="sk-group" style="order:5"><h4>캐릭터 특성</h4>' + detRow(c.id + ':trait', tn || '캐릭터 특성', '특성', tt, 'trait', (tr && typeof tr === 'object' ? tr.flavor : '') || c.traitFlavor) + '</div>';
    if (Array.isArray(c.baseStats)) {
      var level = lv.baseLevel || 80;
      colR += '<div class="sk-group" style="order:6"><h4>기본 능력치</h4><div class="sk-coef">' +
        '<label class="sk-base-level">레벨 <input type="range" min="1" max="80" value="' + level + '" aria-label="기본 능력치 레벨"><output>Lv.' + level + '</output></label>' +
        c.baseStats.map(function (r) {
          return '<div class="sk-cr"><span>' + esc(r[0]) + '</span><b>' + esc(String(r[1][level - 1])) + (r[0].indexOf('치명') === 0 ? '%' : '') + '</b></div>';
        }).join('') + '</div></div>';
    }
    return '<h3>스킬</h3><div class="media-body"><div class="sk-col">' + colL + '</div><div class="sk-col">' + colR + '</div></div>';
  }
  $('skillbox').addEventListener('input', function (e) {
    if (!e.target.matches('.sk-base-level input')) return;
    var id = awCur(), c = store.find(function (item) { return item.id === id; });
    if (!c || !c.baseStats) return;
    var box = e.target.closest('.sk-coef'), level = Number(e.target.value);
    skGet(id).baseLevel = level;
    box.querySelector('output').textContent = 'Lv.' + level;
    box.querySelectorAll('.sk-cr b').forEach(function (el, i) {
      var r = c.baseStats[i];
      el.textContent = r[1][level - 1] + (r[0].indexOf('치명') === 0 ? '%' : '');
    });
  });
  function skUpdate(c) { $('skillbox').hidden = !c; $('skillbox').innerHTML = c ? skillsHtml(c) : ''; }
  $('skillbox').addEventListener('click', function (e) {
    var dt = e.target.closest && e.target.closest('[data-det]');
    if (dt) { var dk = dt.getAttribute('data-det'), id1 = awCur(), c1 = store.filter(function (x) { return x.id === id1; })[0]; skOpen[dk] = !skOpen[dk]; if (c1) skUpdate(c1); return; }
    var cl = e.target.closest && e.target.closest('[data-cl]');
    if (cl) { var id0 = awCur(), row0 = cl.closest('.sk-row'), cur0 = store.filter(function (x) { return x.id === id0; })[0]; if (id0 && row0 && cur0) { var lv0 = skGet(id0), k0 = row0.getAttribute('data-k'), n0 = +cl.getAttribute('data-cl'); lv0[k0] = (lv0[k0] || 1) === n0 && n0 > 1 ? n0 - 1 : n0; skLast = id0 + ':' + k0; skUpdate(cur0); skLast = ''; } return; }
    var b = e.target.closest && e.target.closest('[data-sk]'); if (!b || b.disabled) return;
    var id = awCur(), row = b.closest('.sk-row'); if (!id || !row) return;
    var cur = store.filter(function (x) { return x.id === id; })[0]; if (!cur) return;
    var key = row.getAttribute('data-k'), lv = skGet(id), sk = cur.skills && cur.skills[key] ? cur.skills[key] : {}, max = +sk.max > 0 ? +sk.max : (key === 'city' ? 5 : key === 'city2' ? 2 : 10);
    lv[key] = Math.min(max, Math.max(1, (lv[key] || +sk.def || 1) + (+b.getAttribute('data-sk'))));
    skLast = id + ':' + key; skUpdate(cur); skLast = '';
  });
