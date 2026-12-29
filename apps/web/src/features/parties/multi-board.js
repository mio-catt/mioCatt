  // ── 멀티 파티 게시판 공용 틀 (궤도 너머 - 침묵의 고리(karma) · 과거의 잔상(illusion)) ──
  // 유틸리티 게시판 틀(boards/board-kit.js)을 그대로 쓰되, '파티 구성'(parties/board.js)과 같은 역할 슬롯·대체 구조를 가진
  // 파티를 글 하나에 여러 개(침묵의 고리 3개 · 과거의 잔상 5개) 한꺼번에 담아요.
  // 글 JSON: { v:1, ti, ds, y, pr:[ [ {r:'역할', o:[['캐릭터id', 최소돌파0~6], …최대 4] }, …최대 PT_SLOTS ], … (파티 수만큼, 고정) ] }
  // 같은 캐릭터(기본·대체 모두 포함)는 이 글 하나 안에서 최대 2개 파티까지만 쓸 수 있어요.
  var MP_DS = 500;
  function mpCopt(sel) { return '<option value="">캐릭터 선택</option>' + store.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join(''); }
  function mpAopt(sel) { var s = ''; for (var a = 0; a <= 6; a++) s += '<option value="' + a + '"' + (a === sel ? ' selected' : '') + '>' + ptLv(a) + '</option>'; return s; }
  function mpSlotHtml(s) {
    var alts = s.o.slice(1);
    return '<li class="pt-s">' + (s.r ? '<em class="pt-role">' + esc(s.r) + '</em>' : '<em class="pt-role">&nbsp;</em>') +
      '<div class="pt-s1">' + ptAv(s.o[0][0]) + '<b>' + esc(ptNm(s.o[0][0])) + '</b></div><small class="pt-lv">' + ptLv(s.o[0][1]) + '</small>' +
      (alts.length ? '<div class="pt-alts">대체: ' + alts.map(function (p) { return '<span>' + esc(ptNm(p[0])) + (p[1] ? ' ' + p[1] + '돌↑' : '') + '</span>'; }).join('') + '</div>' : '') + '</li>';
  }
  // 예전 공략은 저장된 파티만 표시하고, 수정할 때 mpBlank에서 새 자리를 채워요.
  function mpParse(n, legacyCount) {
    return function (o) {
      if (!Array.isArray(o.pr) || (o.pr.length !== n && o.pr.length !== legacyCount)) return null;
      var pr = [], i, j, k;
      for (i = 0; i < o.pr.length; i++) {
        var party = o.pr[i]; if (!Array.isArray(party) || party.length < 1 || party.length > PT_SLOTS) return null;
        var ps = [];
        for (j = 0; j < party.length; j++) {
          var s = party[j]; if (!s || !Array.isArray(s.o) || !s.o.length || s.o.length > 4) return null;
          var os = [];
          for (k = 0; k < s.o.length; k++) {
            var q = s.o[k]; if (!Array.isArray(q) || typeof q[0] !== 'string' || q[0].length > 40 || typeof q[1] !== 'number' || q[1] < 0 || q[1] > 6) return null;
            os.push([q[0], Math.floor(q[1])]);
          }
          if (!os.length) return null;
          ps.push({ r: typeof s.r === 'string' ? s.r.slice(0, 12) : '', o: os });
        }
        pr.push(ps);
      }
      return { pr: pr };
    };
  }
  // 입력 상태(글쓰기 폼) 초기값: 기존 글 p 가 있으면 그 내용을, 새 글이면 파티마다 기본 PT_SLOTS(4)명 자리로(파티 구성 게시판과 같음) —
  // 빈 채로 둔 자리는 올릴 때 저절로 빠지니, 2명·3명·1명만 채워도 그만큼만 저장·표시돼요.
  function mpBlank(n) {
    return function (p) {
      var pr = [];
      for (var i = 0; i < n; i++) {
        var src = p && p.pr[i];
        if (src) pr.push(src.map(function (s) { return { r: s.r, o: s.o.map(function (x) { return [x[0], x[1]]; }) }; }));
        else { var party = []; for (var j = 0; j < PT_SLOTS; j++) party.push({ r: '', o: [['', 0]] }); pr.push(party); }
      }
      return { pr: pr };
    };
  }
  // 입력 상태 → 저장할 필드(검증은 check 가 따로 함). 빈 슬롯·빈 칸은 저장되지 않음.
  function mpPack(n) {
    return function (o) {
      var pr = [];
      for (var i = 0; i < n; i++) {
        var party = o.pr[i] || [], ps = [];
        party.forEach(function (s) {
          var seen = {}, os = s.o.filter(function (p) { if (!p[0] || seen[p[0]]) return false; seen[p[0]] = 1; return true; });
          if (!os.length) return;
          ps.push({ r: s.r.trim().slice(0, 12), o: os.map(function (p) { return [p[0], p[1]]; }) });
        });
        pr.push(ps);
      }
      return { pr: pr };
    };
  }
  // 올리기 전 검증: 파티마다 캐릭터 1명 이상 · 한 파티 안에서 기본 슬롯 중복 금지 · 같은 캐릭터(기본+대체) 최대 2개 파티까지
  function mpCheck(n, labels) {
    return function (o) {
      if (!Object.keys(CAT.byId).length) return '캐릭터 목록을 아직 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.';
      var charParties = {}, i, j, k;
      for (i = 0; i < n; i++) {
        var party = o.pr[i] || [];
        var filled = party.filter(function (s) { return s.o.some(function (p) { return p[0]; }); });
        if (!filled.length) return labels[i] + ' 파티에 캐릭터를 한 명 이상 골라 주세요.';
        var seenPrimary = {};
        for (j = 0; j < party.length; j++) {
          var s = party[j], primary = '';
          for (k = 0; k < s.o.length; k++) {
            var cid = s.o[k][0]; if (!cid) continue;
            if (!ptCh(cid)) return '지금 고를 수 없는 캐릭터가 들어 있어요. 다른 캐릭터로 바꿔 주세요.';
            if (k === 0) primary = cid;
            if (!charParties[cid]) charParties[cid] = {};
            charParties[cid][i] = true;
          }
          if (primary) { if (seenPrimary[primary]) return labels[i] + ' 안에서 같은 캐릭터를 기본 슬롯에 두 번 넣을 수 없어요.'; seenPrimary[primary] = 1; }
        }
      }
      var over = Object.keys(charParties).filter(function (id) { return Object.keys(charParties[id]).length > 2; });
      if (over.length) { var id0 = over[0]; return ptNm(id0) + '이(가) ' + Object.keys(charParties[id0]).length + '개 파티에 들어 있어요. 같은 캐릭터(기본·대체 모두 포함)는 최대 2개 파티까지만 넣을 수 있어요.'; }
      return '';
    };
  }
  function mpForm(n, labels) {
    return function (o) {
      return '<p class="pt-lead mp-rule">같은 캐릭터(기본·대체 모두 포함)는 이 글 안에서 최대 <b>2개 파티</b>까지만 넣을 수 있어요.</p>' +
        o.pr.map(function (party, pi) {
          return '<fieldset class="pt-sl mp-party"><legend>' + esc(labels[pi]) + '</legend><div class="pt-fs">' + party.map(function (s, si) {
            return '<fieldset class="pt-sl"><legend>슬롯 ' + (si + 1) + '</legend>' +
              '<input class="pt-in pt-r" data-f="r" data-p="' + pi + '" data-s="' + si + '" maxlength="12" placeholder="역할 (예: 메인 딜러)" value="' + esc(s.r) + '" aria-label="' + esc(labels[pi]) + ' 슬롯 ' + (si + 1) + ' 역할">' +
              s.o.map(function (p, oi) {
                return '<div class="pt-or"><span class="pt-alt">' + (oi ? '대체' : '기본') + '</span>' +
                  '<select class="pt-sel" data-f="c" data-p="' + pi + '" data-s="' + si + '" data-o="' + oi + '" aria-label="' + esc(labels[pi]) + ' 슬롯 ' + (si + 1) + (oi ? ' 대체 ' : ' 기본 ') + '캐릭터">' + mpCopt(p[0]) + '</select>' +
                  '<select class="pt-sel" data-f="a" data-p="' + pi + '" data-s="' + si + '" data-o="' + oi + '" aria-label="필요 돌파">' + mpAopt(p[1]) + '</select>' +
                  (oi ? '<button type="button" class="pt-lk" data-act="delo" data-p="' + pi + '" data-s="' + si + '" data-o="' + oi + '">빼기</button>' : '') + '</div>';
              }).join('') +
              '<div class="pt-sa">' + (s.o.length < 4 ? '<button type="button" class="pt-lk" data-act="addo" data-p="' + pi + '" data-s="' + si + '">+ 대체 캐릭터</button>' : '') + (party.length > 1 ? '<button type="button" class="pt-lk" data-act="dels" data-p="' + pi + '" data-s="' + si + '">슬롯 지우기</button>' : '') + '</div></fieldset>';
          }).join('') + '</div>' + (party.length < PT_SLOTS ? '<button type="button" class="pt-lk" data-act="adds" data-p="' + pi + '">+ 슬롯 추가</button>' : '') + '</fieldset>';
        }).join('');
    };
  }
  function mpInput(o, t) {
    var f = t.getAttribute('data-f'); if (f !== 'r' && f !== 'c' && f !== 'a') return 0;
    var pi = +t.getAttribute('data-p'), si = +t.getAttribute('data-s'), party = o.pr[pi]; if (!party) return 0;
    var s = party[si]; if (!s) return 0;
    if (f === 'r') { s.r = t.value; return 1; }
    var oi = +t.getAttribute('data-o'), p = s.o[oi]; if (!p) return 0;
    if (f === 'c') p[0] = t.value; else p[1] = Math.max(0, Math.min(6, parseInt(t.value, 10) || 0));
    return 1;
  }
  function mpAct(o, act, a) {
    var pi = +a.getAttribute('data-p'), party = o.pr[pi]; if (!party) return false;
    var si = +a.getAttribute('data-s'), s = party[si];
    if (act === 'adds') { if (party.length < PT_SLOTS) party.push({ r: '', o: [['', 0]] }); return true; }
    if (act === 'dels') { if (party.length > 1 && s) party.splice(si, 1); return true; }
    if (act === 'addo') { if (s && s.o.length < 4) s.o.push(['', 0]); return true; }
    if (act === 'delo') { var oi = +a.getAttribute('data-o'); if (s && oi > 0) s.o.splice(oi, 1); return true; }
    return false;
  }
  function mpBadge(labels) {
    return function (p) { return '<span class="pt-st">' + esc(p.pr.map(function (party, i) { return labels[i] + ' ' + party.length + '인'; }).join(' · ')) + '</span>'; };
  }
  function mpBody(labels) {
    return function (p) {
      return p.pr.map(function (party, i) {
        return '<div class="mp-pty"><h4 class="mp-ptyh">' + esc(labels[i]) + '</h4><ul class="pt-slots">' + party.map(mpSlotHtml).join('') + '</ul></div>';
      }).join('');
    };
  }

  var KARMA_LABELS = ['상행선', '중행선', '하행선'];
  var KARMA = bdDefine({
    id: 'karma', key: 'ka', hash: 'karma', view: 'karma-view', box: 'ka-box', title: '궤도 너머 - 침묵의 고리', ds: MP_DS, catDep: true,
    lead: '「궤도 너머 - 침묵의 고리」의 <b>상행선·중행선·하행선 3개 파티</b>를 한 글에 모두 올려 공략을 공유해요. 파티마다 역할 슬롯과 대체 캐릭터를 자유롭게 짤 수 있고, 같은 캐릭터(기본·대체 모두 포함)는 글 하나 안에서 <b>최대 2개 파티</b>까지만 쓸 수 있어요. 닉네임은 <b>감정사#0000000</b>로 자동 정해지고, <b>추천</b>을 많이 받은 글이 위로 올라가요.',
    newBtn: '공략 올리기', newTitle: '침묵의 고리 공략 올리기', editTitle: '침묵의 고리 공략 수정', tiPh: '예: 상중하 안정 클리어 조합', dsLabel: '설명 · 공략', dsPh: '파티별 운용법, 진행 순서, 주의할 점을 적어 주세요.',
    jail: '추천이 낮아 가려진 글이에요. 눌러서 보기', empty: '아직 올라온 공략이 없어요. 첫 공략을 올려 보세요!', emptyFilter: '조건에 맞는 글이 없어요. 분류를 바꿔 보세요.',
    flt: [{ k: 'all', t: '전체' }, { k: 'vid', t: '영상 있음', x: true, f: function (p) { return p.y.length > 0; } }],
    parse: mpParse(3), pack: mpPack(3), check: mpCheck(3, KARMA_LABELS), blank: mpBlank(3), form: mpForm(3, KARMA_LABELS), input: mpInput, act: mpAct, badge: mpBadge(KARMA_LABELS), body: mpBody(KARMA_LABELS)
  });

  var ILLUSION_LABELS = ['1차 출전', '2차 출전', '3차 출전', '4차 출전', '5차 출전'];
  var ILLUSION_COUNT = ILLUSION_LABELS.length;
  var ILLUSION = bdDefine({
    id: 'illusion', key: 'il', hash: 'illusion', view: 'illusion-view', box: 'il-box', title: '과거의 잔상', ds: MP_DS, catDep: true,
    lead: '「과거의 잔상」은 <b>5개 파티가 차례로 출전하는 릴레이 전투</b>예요. 출전 순서대로 다섯 파티의 조합과 공략을 한 글에 공유해 주세요. 파티마다 역할과 대체 캐릭터를 정할 수 있어요. 같은 캐릭터는 기본과 대체를 합쳐 <b>최대 2개 파티</b>에 넣을 수 있어요. 닉네임은 <b>감정사#0000000</b>로 자동 정해지고, <b>추천</b>을 많이 받은 글이 위로 올라가요.',
    newBtn: '공략 올리기', newTitle: '과거의 잔상 공략 올리기', editTitle: '과거의 잔상 공략 수정', tiPh: '예: 5개 파티 릴레이 안정 클리어 조합', dsLabel: '설명 · 공략', dsPh: '출전 순서에 따라 각 파티의 운용법과 주의할 점을 적어 주세요.',
    jail: '추천이 낮아 가려진 글이에요. 눌러서 보기', empty: '아직 올라온 공략이 없어요. 첫 공략을 올려 보세요!', emptyFilter: '조건에 맞는 글이 없어요. 분류를 바꿔 보세요.',
    flt: [{ k: 'all', t: '전체' }, { k: 'vid', t: '영상 있음', x: true, f: function (p) { return p.y.length > 0; } }],
    parse: mpParse(ILLUSION_COUNT, 4), pack: mpPack(ILLUSION_COUNT), check: mpCheck(ILLUSION_COUNT, ILLUSION_LABELS),
    blank: mpBlank(ILLUSION_COUNT), form: mpForm(ILLUSION_COUNT, ILLUSION_LABELS), input: mpInput, act: mpAct, badge: mpBadge(ILLUSION_LABELS), body: mpBody(ILLUSION_LABELS)
  });
