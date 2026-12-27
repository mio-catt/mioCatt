  // ── 인연 (스킨 아래) ──
  // 캐릭터 데이터 항목(모두 선택): bondRole = '수용 행동팀 2팀 대원', bondText = '인연의 마음 글',
  // hangout = { memories: [ {title, text} ], missions: [ {title, text, extra} ], home: [ {title, text, extra: '초대 조건'} ], city: [ {title, text, extra: '데이트 장소'} ] }
  var bnState = {};
  var BNC = [['memories', '추억 상영관', ''], ['missions', '인연 임무', '해금 조건'], ['city', '도시 산책', '해금 조건']];
  var BNI = { info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1-3 9-3 10 0"/></svg>', gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>', talk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/></svg>' };
  function bnGet(id) { return bnState[id] || (bnState[id] = { tab: 'info', cat: 'memories', sel: null, rl: 1 }); }
  // 등급 색: 기어 탭의 아크 등급 칩(.gr-tier .t-S/.t-A)과 같은 색을 그대로 써요(S=금빛·A=보라), B/C/D는 그 결대로 이어서 골랐어요.
  var BN_GRADE = ['S', 'A', 'B', 'C', 'D', '미표기'];
  var BN_GRADE_COLOR = { S: '#e8892b', A: '#7a5ac8', B: '#3b82c4', C: '#3f9d6b', D: '#6b7280', '미표기': '#6b7280' };
  function bnGradeColor(g) { return BN_GRADE_COLOR[g] || '#6b7280'; }
  function bnGradeOrder(g) { var i = BN_GRADE.indexOf(g); return i === -1 ? BN_GRADE.length : i; }
  // 선물 아이콘: 도감 자료(ARC_DATA, gallery.js)에서 이름이 같은 항목을 찾아요(같은 그림을 쓰는 변형도 포함).
  // 그림은 홈페이지(정적 사이트)에만 파일로 있어서(isStaticMode), 그 밖(아티팩트)에서는 찾지 않고 자리만 비워 둬요.
  // 보상 이름에는 수량("환석 ×10")이나 종류("프로필 「니싸」")가 붙어 있어서, 그대로 없으면 떼어 낸 도감 이름으로 차례로 찾아요.
  function bnArcNames(name) {
    var base = String(name).replace(/\s*×\s*[\d,]+$/, ''), m = /^(.+?)\s*「(.+)」$/.exec(base), out = [String(name)];
    if (base !== out[0]) out.push(base);
    if (m) { if (m[1] === '프로필') out.push('프로필-' + m[2]); out.push(m[2]); }
    return out;
  }
  // 같은 이름의 재화·음식은 실제 선물/보상 ID로 구분해요.
  var bnPreferred = {"구비치 오리지널 감자칩":"Food_012","환석":"Annulith","토마토 100% 젤리":"Food_100","뒤집힌 마음":"Universal_stickers_1004","꿈꾸는 고치":"Likeprice_1023_0","불가사리":"Universal_avatar1_1070"};
  // 원본 아이콘이 없는 보상만 대표 이미지를 사용해요.
  var bnPortrait = {
    "인연의 시작: 카오스": {
      "file": "NTE_img_CharacterFace_카오스.webp",
      "n": "인연의 시작: 카오스",
      "id": "Friendship_1_1071",
      "d": "카오스의 조수석 탑승 기능이 해제된다. 카오스를 「마쨩」에 초대해 대결할 수 있다.",
      "g": "S",
      "src": "카오스 인연 Lv.2 달성"
    },
    "의기투합: 카오스": {
      "file": "NTE_img_CharacterFace_카오스.webp",
      "n": "의기투합: 카오스",
      "id": "Friendship_2_1071",
      "d": "카오스의 기본 상호작용 모션 해제, 카오스를 집으로 초대할 수 있으며, 도시 산책 이벤트가 해제된다.",
      "g": "S",
      "src": "카오스 인연 Lv.4 달성"
    },
    "깊은 우정: 카오스": {
      "file": "NTE_img_CharacterFace_카오스.webp",
      "n": "깊은 우정: 카오스",
      "id": "Friendship_3_1071",
      "d": "카오스의 특수 상호작용 모션과 도시 산책 이벤트가 해제된다.",
      "g": "S",
      "src": "카오스 인연 Lv.6 달성"
    },
    "각별한 사이: 카오스": {
      "file": "NTE_img_CharacterFace_카오스.webp",
      "n": "각별한 사이: 카오스",
      "id": "Friendship_4_1071",
      "d": "카오스의 특별 도시 산책 이벤트가 해제된다.",
      "g": "S",
      "src": "카오스 인연 Lv.8 달성"
    },
    "꿈속 물망초": {
      "file": "NTE_img_CharacterFace_앨리.webp",
      "n": "꿈속 물망초",
      "id": "Fashion_character_1044_nighty",
      "d": "「앨리」 전용 캐릭터 코스튬 「꿈속 물망초」와 「프로필-꿈속 물망초」를 획득한다.",
      "fl": "앨리의 홈웨어. 부드럽게 피부에 감기는 소재와 은은하고 우아한 디자인이 특징이다. 마치 하루의 피로를 달래주는 듯, 얇은 베일처럼 한가로운 시간을 살포시 감싸준다.\r\n「밤의 막이 내렸어요. 다시 꿈에서 만나요.」",
      "g": "S",
      "src": "앨리 인연 Lv.10 달성"
    }
  };
  function bnArcFind(name) { // 이름이 같은 항목이 여럿이면 미니게임 전용 그림(비틀 코인 등)은 뒤로 미뤄요
    if (Object.prototype.hasOwnProperty.call(bnPortrait, name)) return { portrait: bnPortrait[name].file, data: bnPortrait[name] };
    var preferred = bnPreferred[name], spare = null;
    for (var i = 0; i < ARC_DATA.length; i++) {
      var it = ARC_DATA[i], hit = (preferred ? it.id === preferred : it.n === name) ? it : null, vs = it.variants;
      if (!hit && Array.isArray(vs)) for (var j = 0; j < vs.length; j++) if (preferred ? vs[j].id === preferred : vs[j].n === name) { hit = vs[j]; break; }
      if (!hit) continue;
      if (it.cat !== 'Minigame') return { fn: it.fn, data: hit };
      if (!spare) spare = { fn: it.fn, data: hit };
    }
    return spare;
  }
  function bnGiftLookup(name) {
    if (typeof isStaticMode === 'undefined' || !isStaticMode) return null;
    if (typeof ARC_DATA === 'undefined' || !ARC_DATA) { if (typeof galArchiveLoad === 'function') galArchiveLoad(); return null; }
    var names = bnArcNames(name);
    for (var i = 0; i < names.length; i++) { var m = bnArcFind(names[i]); if (m) return m; }
    return {};
  }
  function bnGiftDataReady() { // 도감 자료가 늦게 도착하면, 지금 선물 탭을 보고 있을 때만 다시 그려요
    var id = awCur(); if (!id) return;
    var st = bnState[id]; if (!st || st.tab !== 'gift') return;
    var cur = store.filter(function (x) { return x.id === id; })[0]; if (cur) bondUpdate(cur);
  }
  function bnImage(m) {
    return m && m.fn ? 'assets/archive/' + encodeURIComponent(m.fn) : m && m.portrait ? 'assets/' + encodeURIComponent(m.portrait) : '';
  }
  function bnOpenGift(name) { // 선물 아이콘을 누르면 도감과 같은 상세창(등급·획득처·설명·소개문)을 그대로 열어요
    var m = bnGiftLookup(name); if (!bnImage(m)) return;
    openVideo('img', bnImage(m), (m.data && m.data.n) || name, null, '<div class="arc-fields">' + arcInfoHtml(m.data) + '</div>');
  }
  // 선물/보상 아이콘 한 칸: 도감에 있으면 눌러서 상세를 보고, 등급 색으로 칸 바탕을 옅게 물들여요.
  function bnTileHtml(name) {
    var m = bnGiftLookup(name), fn = bnImage(m), grade = (m && m.data && m.data.g) || '';
    var gc = bnGradeColor(grade);
    var th = '<span class="bd-gift-th" style="--gc:' + gc + '">' +
      (fn ? '<img src="' + esc(fn) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '') + '</span>';
    return '<li>' + (fn
      ? '<button type="button" class="bd-gift-it" data-bn-gift="' + esc(name) + '">' + th + '<small>' + esc(name) + '</small>' + (m.portrait ? '<small>캐릭터 대표 이미지</small>' : '') + '</button>'
      : '<div class="bd-gift-it">' + th + '<small>' + esc(name) + '</small></div>') + '</li>';
  }
  function bnGiftGrade(name) { var m = bnGiftLookup(name); return (m && m.data && m.data.g) || '미표기'; } // 정렬용으로 등급만 뽑아요(못 찾으면 맨 뒤로)
  function bondGiftsHtml(c) { // 선호 선물: 호감도(인연수치)가 같은 선물끼리 한 영역으로 묶어 오름차순으로 배치하고(기존 방식 그대로), 한 영역 안에서는 도감 등급이 높은 순서(S>A>B>C>D)로 늘어놔요
    var gifts = Array.isArray(c.bondGifts) ? c.bondGifts : [];
    if (!gifts.length) return '';
    var byAmt = {}, order = [];
    gifts.forEach(function (gift) {
      var amt = gift.amount;
      if (!byAmt[amt]) { byAmt[amt] = []; order.push(amt); }
      byAmt[amt].push(gift);
    });
    order.sort(function (a, b) { return Number(a) - Number(b); });
    var amtWord = c.id === 'p23' ? '집착도' : '호감도'; // 잔홍은 호감도 대신 집착도로 표시돼요(수치 체계는 동일)
    return '<h4 class="bd-heading">선호 선물 <small>' + amtWord + '순</small></h4><ul class="bd-list bd-gift-tiers">' +
      order.map(function (amt) {
        var items = byAmt[amt].slice().sort(function (a, b) { return bnGradeOrder(bnGiftGrade(a.name)) - bnGradeOrder(bnGiftGrade(b.name)); });
        return '<li><span class="bd-gift-amt">+' + Number(amt).toLocaleString('ko-KR') + '</span><ul class="bd-gift-grid">' +
          items.map(function (gift) { return bnTileHtml(gift.name); }).join('') + '</ul></li>';
      }).join('') + '</ul>';
  }
  function bondRewardsHtml(c, st) { // 인연 레벨별 보상: Lv 버튼을 눌러 그 레벨 하나만 보고(기존 방식), 보상 칸은 선물과 같은 아이콘 격자(등급 색·등급순)로 그려요
    var rewards = Array.isArray(c.bondRewards) ? c.bondRewards : [];
    if (!rewards.length) return '';
    var sorted = rewards.slice().sort(function (a, b) { return Number(a.level) - Number(b.level); });
    var cur = sorted.filter(function (r) { return r.level === st.rl; })[0] || sorted[0];
    var tabs = '<div class="bd-tabs bd-lv-tabs" role="tablist">' + sorted.map(function (r) {
      return '<button type="button" data-bnrl="' + esc(String(r.level)) + '" class="' + (r === cur ? 'on' : '') + '" aria-pressed="' + (r === cur) + '">Lv.' + esc(String(r.level)) + '</button>';
    }).join('') + '</div>';
    var items = (Array.isArray(cur.items) ? cur.items : []).slice().sort(function (a, b) { return bnGradeOrder(bnGiftGrade(a)) - bnGradeOrder(bnGiftGrade(b)); });
    var body = '<ul class="bd-list bd-gift-tiers"><li><ul class="bd-gift-grid">' +
      items.map(function (name) { return bnTileHtml(name); }).join('') + '</ul>' +
      (cur.unlock ? '<p class="bd-cv">해금 · ' + esc(cur.unlock) + '</p>' : '') + '</li></ul>';
    return '<h4 class="bd-heading">인연 레벨별 보상</h4>' + tabs + body;
  }
  function bondHtml(c) {
    var st = bnGet(c.id), isSelf = c.id === 'p01'; // 감정사(p01, 플레이어 자신)는 선물을 주고받는 대상이 아니라서 선물 탭 자체를 빼요
    var out = '<h3>인연</h3><div class="media-body"><div class="bd-cards">' +
      '<button type="button" class="bd-card' + (st.tab === 'info' ? ' on' : '') + '" data-bn="info"><span class="sk-ic">' + BNI.info + '</span>자료</button>' +
      (isSelf ? '' : '<button type="button" class="bd-card' + (st.tab === 'gift' ? ' on' : '') + '" data-bn="gift"><span class="sk-ic">' + BNI.gift + '</span>선물</button>') +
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
    var st = bnGet(id), a = t.closest('[data-bn]'), v = t.closest('[data-bnc]'), l = t.closest('[data-bnl]'), g = t.closest('[data-bn-gift]'), rl = t.closest('[data-bnrl]');
    if (a) { st.tab = a.getAttribute('data-bn'); st.sel = null; }
    else if (v) { st.cat = v.getAttribute('data-bnc'); st.sel = null; }
    else if (l) { var i = +l.getAttribute('data-bnl'); st.sel = st.sel === i ? null : i; }
    else if (g) { bnOpenGift(g.getAttribute('data-bn-gift')); return; }
    else if (rl) { st.rl = +rl.getAttribute('data-bnrl'); }
    else return;
    bondUpdate(cur);
  });


