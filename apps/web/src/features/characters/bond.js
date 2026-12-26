  // ── 인연 (스킨 아래) ──
  // 캐릭터 데이터 항목(모두 선택): bondRole = '수용 행동팀 2팀 대원', bondText = '인연의 마음 글',
  // hangout = { memories: [ {title, text} ], missions: [ {title, text, extra} ], home: [ {title, text, extra: '초대 조건'} ], city: [ {title, text, extra: '데이트 장소'} ] }
  var bnState = {};
  var BNC = [['memories', '추억 상영관', ''], ['missions', '인연 임무', '해금 조건'], ['city', '도시 산책', '해금 조건']];
  var BNI = { info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1-3 9-3 10 0"/></svg>', gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>', talk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/></svg>' };
  function bnGet(id) { return bnState[id] || (bnState[id] = { tab: 'info', cat: 'memories', sel: null, rl: 1 }); }
  function bondGiftsHtml(c) { // 선호 선물: 호감도(인연수치)가 같은 선물끼리 한 영역으로 묶고, 그 영역을 낮은 수치부터 순서대로 배열해요
    var gifts = Array.isArray(c.bondGifts) ? c.bondGifts : [];
    if (!gifts.length) return '';
    var byAmt = {}, order = [];
    gifts.forEach(function (gift) {
      var amt = Number(gift.amount);
      if (!byAmt[amt]) { byAmt[amt] = []; order.push(amt); }
      byAmt[amt].push(gift.name);
    });
    order.sort(function (a, b) { return a - b; });
    return '<h4 class="bd-heading">선호 선물 <small>호감도</small></h4><ul class="bd-list bd-gifts">' +
      order.map(function (amt) {
        return '<li><strong>+' + amt.toLocaleString('ko-KR') + '</strong><p>' + byAmt[amt].map(esc).join(' · ') + '</p></li>';
      }).join('') + '</ul>';
  }
  function bondRewardsHtml(c, st) { // 인연 레벨별 보상: 아크 랭크 버튼처럼 Lv.1~N 버튼을 누르면 그 레벨 보상만 아래에 나와요
    var rewards = Array.isArray(c.bondRewards) ? c.bondRewards : [];
    if (!rewards.length) return '';
    var sorted = rewards.slice().sort(function (a, b) { return Number(a.level) - Number(b.level); });
    var has = sorted.some(function (r) { return r.level === st.rl; });
    var lv = has ? st.rl : sorted[0].level;
    var cur = sorted.filter(function (r) { return r.level === lv; })[0];
    return '<h4 class="bd-heading">인연 레벨별 보상</h4><div class="bd-tabs bd-lv-tabs" role="tablist">' +
      sorted.map(function (r) {
        return '<button type="button" class="' + (r.level === lv ? 'on' : '') + '" data-bnrl="' + esc(String(r.level)) + '" aria-pressed="' + (r.level === lv) + '">Lv.' + esc(String(r.level)) + '</button>';
      }).join('') + '</div>' +
      (cur ? '<div class="bd-say"><p>' + esc(cur.items.join(' · ')) + '</p>' + (cur.unlock ? '<p class="bd-cv">해금 · ' + esc(cur.unlock) + '</p>' : '') + '</div>' : '');
  }
  function bondHtml(c) {
    var st = bnGet(c.id), out = '<h3>인연</h3><div class="media-body"><div class="bd-cards">' +
      '<button type="button" class="bd-card' + (st.tab === 'info' ? ' on' : '') + '" data-bn="info"><span class="sk-ic">' + BNI.info + '</span>자료</button>' +
      '<button type="button" class="bd-card' + (st.tab === 'gift' ? ' on' : '') + '" data-bn="gift"><span class="sk-ic">' + BNI.gift + '</span>선물</button>' +
      '<button type="button" class="bd-card' + (st.tab === 'talk' ? ' on' : '') + '" data-bn="talk"><span class="sk-ic">' + BNI.talk + '</span>교류</button></div>';
    if (st.tab === 'info') {
      var role = (c.bondRole || '').trim(), tx = (c.bondText || '').trim();
      if (role || tx) { var pc = (typeof EMV !== 'undefined' && EMV[c.element]) || '#6a7080'; out += '<div class="bd-say bd-pc" style="margin-top:12px;--pc:' + pc + '">' + (tx ? '<p>' + esc(tx) + '</p>' : '') + (role ? '<p class="bd-role">' + esc(role) + '</p>' : '') + '</div>'; }
      else out += '<p class="bd-none">아직 공개되지 않았어요.</p>';
    } else if (st.tab === 'gift') {
      var gifts = bondGiftsHtml(c), rewards = bondRewardsHtml(c, st);
      out += (gifts + rewards) || '<p class="bd-none">아직 공개되지 않았어요.</p>';
    } else {
      var hg = c.hangout && typeof c.hangout === 'object' ? c.hangout : {}, cat = BNC.filter(function (x) { return x[0] === st.cat; })[0] || BNC[0], arr = Array.isArray(hg[cat[0]]) ? hg[cat[0]] : [];
      out += '<div class="bd-tabs bn-tabs" role="tablist">' + BNC.map(function (x) { return '<button type="button" data-bnc="' + x[0] + '" class="' + (x[0] === cat[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
      if (arr.length && cat[0] === 'missions') out += '<ul class="bd-list">' + arr.map(function (l) {
        return '<li class="bd-mis"><span class="bd-mt">' + esc(l && l.title ? l.title : '') + '</span>' + (l && l.extra ? '<small class="bd-ml">' + esc(l.extra) + '</small>' : '') + '</li>';
      }).join('') + '</ul>';
      else if (arr.length) out += '<ul class="bd-list">' + arr.map(function (l, i) {
        var open = st.sel === i, t = l && l.title ? l.title : '항목 ' + (i + 1);
        return '<li style="padding:0;border:0;background:none"><button type="button" class="bd-line' + (open ? ' on' : '') + '" data-bnl="' + i + '">' + esc(t) + '</button>' +
          (open && l && (l.text || l.extra) ? '<div class="bd-say" style="margin-top:6px">' + (l.text ? '<p>' + esc(l.text) + '</p>' : '') + (l.extra ? '<p class="bd-cv" style="margin-top:8px"><b style="all:unset;font-weight:700">' + (cat[2] ? esc(cat[2]) + ': ' : '') + '</b>' + esc(l.extra) + '</p>' : '') + '</div>' : '') + '</li>';
      }).join('') + '</ul>';
      else out += '<p class="bd-none">아직 공개되지 않았어요.</p>';
    }
    return out + '</div>';
  }
  function bondUpdate(c) { $('bond').hidden = !c; $('bond').innerHTML = c ? bondHtml(c) : ''; }
  $('bond').addEventListener('click', function (e) {
    var id = awCur(), t = e.target.closest ? e.target : null; if (!id || !t) return;
    var cur = store.filter(function (x) { return x.id === id; })[0]; if (!cur) return;
    var st = bnGet(id), a = t.closest('[data-bn]'), v = t.closest('[data-bnc]'), l = t.closest('[data-bnl]'), rl = t.closest('[data-bnrl]');
    if (a) { st.tab = a.getAttribute('data-bn'); st.sel = null; }
    else if (v) { st.cat = v.getAttribute('data-bnc'); st.sel = null; }
    else if (l) { var i = +l.getAttribute('data-bnl'); st.sel = st.sel === i ? null : i; }
    else if (rl) { st.rl = +rl.getAttribute('data-bnrl'); }
    else return;
    bondUpdate(cur);
  });


