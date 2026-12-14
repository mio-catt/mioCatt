  // ── 나만의 조합 게시판 (#나만의-조합, 메뉴 "대회" 들머리 아래) — 대회에서 쓰는 내 조합(캐릭터 4명) 공유 ──
  // 글 JSON: { v:1, ti, ds, m:[ ['캐릭터id','역할(선택)'], … 정확히 4개, 중복 캐릭터 불가 }
  // 공용 엔진(board-kit.js) 위에 설정 하나로 만든 게시판이에요(연주·핑크퍼스와 같은 방식). 파티 구성 게시판과 달리 대체 캐릭터·보유 캐릭터 매칭은 없고,
  // 「지금 쓰는 조합 그대로」 정확히 4명을 보여 주는 게 목적이라 칸을 늘리거나 줄일 수 없어요.
  // "대회" 메뉴는 들머리(pcontest, 파티 편성·유틸리티와 같은 방식)이고, 이 게시판은 그 아래 첫 카드예요. 나중에 대회가 늘어나면 들머리에 카드를 더 추가해요.
  var CP_SLOTS = 4, CP_RN = 12, CP_DS = 600;
  function cpCopt(sel) { return '<option value="">캐릭터 선택</option>' + store.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join(''); }
  function cpParse(o) {
    if (!Array.isArray(o.m) || o.m.length !== CP_SLOTS) return null;
    var m = [], used = {}, i, s;
    for (i = 0; i < o.m.length; i++) {
      s = o.m[i]; if (!Array.isArray(s) || typeof s[0] !== 'string' || !s[0] || s[0].length > 40) return null;
      if (used[s[0]]) return null; used[s[0]] = 1;
      if (s[1] !== undefined && typeof s[1] !== 'string') return null;
      m.push([s[0], typeof s[1] === 'string' ? s[1].slice(0, CP_RN) : '']);
    }
    return { m: m };
  }
  // 입력하는 동안(아직 다 채우지 않았거나 중복이 있어도) 용량 표시가 깨지지 않도록 빈 칸·중복 캐릭터는 조용히 빼고 계산해요(실제 저장은 check 가 막음).
  function cpPack(o) {
    var used = {}, m = [];
    o.m.forEach(function (s) {
      if (!s[0] || used[s[0]]) return; used[s[0]] = 1;
      var r = s[1].trim(); m.push(r ? [s[0], r.slice(0, CP_RN)] : [s[0]]);
    });
    return { m: m };
  }
  function cpBlank(p) {
    var m = [], i;
    if (p) p.m.forEach(function (s) { m.push([s[0], s[1]]); });
    else for (i = 0; i < CP_SLOTS; i++) m.push(['', '']);
    return { m: m };
  }
  function cpCheck(o) {
    var used = {}, i, c;
    for (i = 0; i < o.m.length; i++) {
      c = o.m[i][0];
      if (!c) return (i + 1) + '번째 칸의 캐릭터를 골라 주세요.';
      if (!CAT.byId[c]) return '지금 고를 수 없는 캐릭터가 들어 있어요. 캐릭터 목록을 다시 불러온 뒤 시도해 주세요.';
      if (used[c]) return '같은 캐릭터를 두 번 넣을 수 없어요.';
      used[c] = 1;
    }
    return '';
  }
  function cpForm(o) {
    return '<div class="pt-fs">' + o.m.map(function (s, i) {
      return '<fieldset class="pt-sl"><legend>' + (i + 1) + '번째 캐릭터</legend>' +
        '<select class="pt-sel" data-f="c" data-s="' + i + '" aria-label="' + (i + 1) + '번째 캐릭터">' + cpCopt(s[0]) + '</select>' +
        '<input class="pt-in" data-f="r" data-s="' + i + '" maxlength="' + CP_RN + '" placeholder="역할 (선택, 예: 메인 딜러)" value="' + esc(s[1]) + '" aria-label="' + (i + 1) + '번째 역할"></fieldset>';
    }).join('') + '</div>';
  }
  function cpInput(o, t) {
    var f = t.getAttribute('data-f'), s = o.m[+t.getAttribute('data-s')]; if (!s) return 0;
    if (f === 'c') { s[0] = t.value; return 1; }
    if (f === 'r') { s[1] = t.value; return 1; }
    return 0;
  }
  function cpBody(p) {
    return '<ul class="pt-slots cp-team">' + p.m.map(function (s) {
      return '<li class="pt-s"><div class="pt-s1">' + ptAv(s[0]) + '<b>' + esc(ptNm(s[0])) + '</b></div>' + (s[1] ? '<small class="pt-lv">' + esc(s[1]) + '</small>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  var CUSTOMPARTY = bdDefine({
    id: 'customParty', key: 'cp', hash: 'customParty', view: 'customParty-view', box: 'cp-box', title: '나만의 조합', ds: CP_DS, catDep: true,
    lead: '대회에서 쓰는 <b>나만의 조합</b>(캐릭터 4명)을 공유해 보세요. <b>추천</b>을 많이 받은 글이 위로 올라가요.',
    newBtn: '조합 올리기', newTitle: '내 조합 올리기', editTitle: '내 조합 수정', tiPh: '예: 전속성 밸런스 조합', dsLabel: '설명 · 운용법', dsPh: '어떤 상황에 쓰는 조합인지, 운용 순서나 콤보, 주의할 점을 적어 주세요.',
    jail: '추천이 낮아 가려진 조합이에요. 눌러서 보기', empty: '아직 올라온 조합이 없어요. 첫 조합을 올려 보세요!', emptyFilter: '조건에 맞는 조합이 없어요.',
    flt: [{ k: 'all', t: '전체' }],
    parse: cpParse, pack: cpPack, check: cpCheck, blank: cpBlank, form: cpForm, input: cpInput, body: cpBody
  });
