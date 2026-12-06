  // ── 핑크퍼스 게시판 (#pinkpus) — 「핑크퍼스를 털어라」 파밍 루트 공유 ──
  // 글 JSON: { v:1, ti, ds, y, mn:한 판 분(0=모름), fz:예상 폰즈, pc:예상 발바닥 코인, pt:[[캐릭터 id, 역할]…≤4](파티 구성), st:[[장소, 메모]…≤10], es:탈출·마무리 지점, cn:주의할 점 }
  // 핑크퍼스는 최대 4명으로 파티를 짜서 들어가요. 예전 글의 ch:[캐릭터 id…](추천 캐릭터)는 파티로 읽어 줘요.
  // 결산 보상 이름(폰즈·발바닥 코인)은 게임 안 표기를 따랐어요. 수치는 올린 사람이 직접 적는 '예상'이라 정확도는 보장하지 않아요.
  var PP_ST = 10, PP_DS = 500, PP_CN = 200, PP_CH = 4, PP_RL = 10;
  function ppNum(v, lo, hi) { v = String(v == null ? '' : v).replace(/[,\s]/g, ''); if (v === '') return 0; return /^\d{1,9}$/.test(v) && +v >= lo && +v <= hi ? +v : null; } // '' → 0(비움), 범위 밖·숫자 아님 → null
  function ppFmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function ppRate(p) { return p.mn > 0 && p.fz > 0 ? Math.round(p.fz / p.mn) : 0; }
  function ppParse(o) {
    var mn = o.mn === undefined ? 0 : o.mn, fz = o.fz === undefined ? 0 : o.fz, pc = o.pc === undefined ? 0 : o.pc;
    if (!bdInt(mn, 0, 180) || !bdInt(fz, 0, 999999999) || !bdInt(pc, 0, 9999999)) return null;
    if ((o.es !== undefined && !bdStr(o.es, 40)) || (o.cn !== undefined && !bdStr(o.cn, PP_CN))) return null;
    var pt = [], st = [], i, q, seen = {};
    if (o.pt !== undefined) {
      if (!Array.isArray(o.pt) || o.pt.length > PP_CH) return null;
      for (i = 0; i < o.pt.length; i++) { q = o.pt[i]; if (!Array.isArray(q) || typeof q[0] !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(q[0]) || seen[q[0]] || (q[1] !== undefined && !bdStr(q[1], PP_RL))) return null; seen[q[0]] = 1; pt.push([q[0], q[1] || '']); }
    } else if (o.ch !== undefined) { // 예전 글(추천 캐릭터 목록)
      if (!Array.isArray(o.ch) || o.ch.length > PP_CH) return null;
      for (i = 0; i < o.ch.length; i++) { if (typeof o.ch[i] !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(o.ch[i]) || seen[o.ch[i]]) return null; seen[o.ch[i]] = 1; pt.push([o.ch[i], '']); }
    }
    if (!Array.isArray(o.st) || o.st.length < 1 || o.st.length > PP_ST) return null;
    for (i = 0; i < o.st.length; i++) { q = o.st[i]; if (!Array.isArray(q) || !bdStr(q[0], 16) || !q[0] || (q[1] !== undefined && !bdStr(q[1], 40))) return null; st.push([q[0], q[1] || '']); }
    return { mn: mn, fz: fz, pc: pc, pt: pt, st: st, es: o.es || '', cn: o.cn || '' };
  }
  function ppBlank(p) {
    var o = { mn: '', fz: '', pc: '', pt: [0, 1, 2, 3].map(function () { return { c: '', r: '' }; }), st: [{ p: '', m: '' }], es: '', cn: '' };
    if (p) { o.mn = p.mn ? String(p.mn) : ''; o.fz = p.fz ? String(p.fz) : ''; o.pc = p.pc ? String(p.pc) : ''; p.pt.forEach(function (m, i) { o.pt[i] = { c: m[0], r: m[1] }; }); o.st = p.st.map(function (s) { return { p: s[0], m: s[1] }; }); o.es = p.es; o.cn = p.cn; }
    return o;
  }
  function ppPack(o) {
    var x = {}, mn = ppNum(o.mn, 1, 180), fz = ppNum(o.fz, 0, 999999999), pc = ppNum(o.pc, 0, 9999999);
    if (mn) x.mn = mn; if (fz) x.fz = fz; if (pc) x.pc = pc;
    var pt = [], seen = {}; o.pt.forEach(function (m) { if (!m.c || seen[m.c]) return; seen[m.c] = 1; var r = m.r.trim().slice(0, PP_RL); pt.push(r ? [m.c, r] : [m.c]); }); if (pt.length) x.pt = pt;
    x.st = o.st.filter(function (s) { return s.p.trim(); }).map(function (s) { var m = s.m.trim().slice(0, 40); return m ? [s.p.trim().slice(0, 16), m] : [s.p.trim().slice(0, 16)]; });
    var es = o.es.trim(); if (es) x.es = es.slice(0, 40); var cn = o.cn.replace(/\r\n/g, '\n').trim(); if (cn) x.cn = cn.slice(0, PP_CN);
    return x;
  }
  function ppCheck(o) {
    if (ppNum(o.mn, 1, 180) === null) return '한 판 소요 시간은 1~180 사이 숫자(분)로 적어 주세요(비워 둬도 돼요).';
    if (ppNum(o.fz, 0, 999999999) === null) return '예상 폰즈는 0 이상의 숫자로 적어 주세요(비워 둬도 돼요).';
    if (ppNum(o.pc, 0, 9999999) === null) return '예상 발바닥 코인은 0 이상의 숫자로 적어 주세요(비워 둬도 돼요).';
    if (o.st.some(function (s) { return s.m.trim() && !s.p.trim(); })) return '메모만 있고 장소가 없는 단계가 있어요. 장소를 적거나 그 단계를 지워 주세요.';
    if (!o.st.some(function (s) { return s.p.trim(); })) return '루트를 한 단계 이상 적어 주세요(장소와 할 일).';
    var seen = {}, n = 0; for (var i = 0; i < o.pt.length; i++) { var c = o.pt[i].c; if (!c) { if (o.pt[i].r.trim()) return '역할만 적고 캐릭터를 고르지 않은 칸이 있어요. 캐릭터를 고르거나 역할을 지워 주세요.'; continue; } if (!ptCh(c)) return Object.keys(CAT.byId).length ? '지금 고를 수 없는 캐릭터가 들어 있어요. 다른 캐릭터로 바꿔 주세요.' : '캐릭터 목록을 아직 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.'; if (seen[c]) return '같은 캐릭터를 두 번 넣을 수 없어요.'; seen[c] = 1; n++; }
    if (!n) return '파티에 캐릭터를 한 명 이상 넣어 주세요(핑크퍼스는 최대 ' + PP_CH + '명이 함께 들어가요).';
    return '';
  }
  function ppOpts(sel) { return '<option value="">캐릭터 선택</option>' + store.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join(''); }
  function ppRowHtml(s, i, n) {
    return '<div class="pp-sr"><span class="pp-n" aria-hidden="true">' + (i + 1) + '</span><input class="pt-in pp-sp" data-f="sp" data-s="' + i + '" maxlength="16" placeholder="장소" value="' + esc(s.p) + '" aria-label="' + (i + 1) + '단계 장소">' +
      '<input class="pt-in pp-sm" data-f="sm" data-s="' + i + '" maxlength="40" placeholder="할 일 · 메모 (선택)" value="' + esc(s.m) + '" aria-label="' + (i + 1) + '단계 메모">' +
      '<span class="pp-sb">' + (i > 0 ? '<button type="button" class="pt-lk" data-act="sup" data-s="' + i + '" aria-label="' + (i + 1) + '단계 위로">↑</button>' : '') + (i < n - 1 ? '<button type="button" class="pt-lk" data-act="sdn" data-s="' + i + '" aria-label="' + (i + 1) + '단계 아래로">↓</button>' : '') +
      (n > 1 ? '<button type="button" class="pt-lk" data-act="sdel" data-s="' + i + '" aria-label="' + (i + 1) + '단계 지우기">지우기</button>' : '') + '</span></div>';
  }
  function ppForm(o) {
    return '<div class="bd-meta"><label class="pt-fl">한 판 소요 시간 (분)<input class="pt-in" data-f="mn" inputmode="numeric" maxlength="3" placeholder="예: 8" value="' + esc(o.mn) + '"></label>' +
      '<label class="pt-fl">예상 폰즈<input class="pt-in" data-f="fz" inputmode="numeric" maxlength="11" placeholder="예: 12000" value="' + esc(o.fz) + '"></label>' +
      '<label class="pt-fl">예상 발바닥 코인<input class="pt-in" data-f="pc" inputmode="numeric" maxlength="9" placeholder="예: 300" value="' + esc(o.pc) + '"></label></div>' +
      '<fieldset class="pt-sl pp-pty"><legend>파티 구성 (최대 ' + PP_CH + '명 · 1명 이상)</legend><div class="pp-chs">' + o.pt.map(function (m, i) {
        return '<div class="pp-slot"><span class="pp-sn" aria-hidden="true">' + (i + 1) + '</span><select class="pt-sel" data-f="ch" data-o="' + i + '" aria-label="파티원 ' + (i + 1) + ' 캐릭터">' + ppOpts(m.c) + '</select>' +
          '<input class="pt-in" data-f="rl" data-o="' + i + '" maxlength="' + PP_RL + '" placeholder="역할 (예: 이동)" value="' + esc(m.r) + '" aria-label="파티원 ' + (i + 1) + ' 역할"></div>';
      }).join('') + '</div><small class="bd-yh">같은 캐릭터는 한 번만 넣을 수 있어요. 비워 둔 칸은 저장되지 않아요.</small></fieldset>' +
      '<fieldset class="pt-sl pp-steps"><legend>루트 (순서대로, 최대 ' + PP_ST + '단계)</legend>' + o.st.map(function (s, i) { return ppRowHtml(s, i, o.st.length); }).join('') +
      (o.st.length < PP_ST ? '<div class="pt-sa"><button type="button" class="pt-lk" data-act="adds">+ 단계 추가</button></div>' : '') + '</fieldset>' +
      '<label class="pt-fl">탈출 · 마무리 지점 (선택)<input class="pt-in" data-f="es" maxlength="40" placeholder="예: 옥상 비상구" value="' + esc(o.es) + '"></label>' +
      '<label class="pt-fl">주의할 점 (선택) <small id="pp-ccnt">' + o.cn.length + ' / ' + PP_CN + '</small><textarea class="pt-ta" data-f="cn" maxlength="' + PP_CN + '" rows="3" placeholder="순찰 시간, 놓치기 쉬운 곳, 실패하기 쉬운 구간 등">' + esc(o.cn) + '</textarea></label>';
  }
  function ppInput(o, t) {
    var f = t.getAttribute('data-f'), v = t.value, i = +t.getAttribute('data-s');
    if (f === 'mn' || f === 'fz' || f === 'pc' || f === 'es') { o[f] = v; return 1; }
    if (f === 'cn') { o.cn = v; var c = $('pp-ccnt'); if (c) c.textContent = v.length + ' / ' + PP_CN; return 1; }
    if (f === 'ch' || f === 'rl') { var k = +t.getAttribute('data-o'); if (k >= 0 && k < PP_CH) o.pt[k][f === 'ch' ? 'c' : 'r'] = v; return 1; }
    if (f === 'sp' || f === 'sm') { if (o.st[i]) o.st[i][f === 'sp' ? 'p' : 'm'] = v; return 1; }
    return 0;
  }
  function ppAct(o, act, a) {
    var i = +a.getAttribute('data-s'), arr = o.st;
    if (act === 'adds') { if (arr.length < PP_ST) arr.push({ p: '', m: '' }); return true; }
    if (act === 'sdel') { if (arr.length > 1 && arr[i]) arr.splice(i, 1); return true; }
    if (act === 'sup') { if (i > 0 && arr[i]) { var u = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = u; } return true; }
    if (act === 'sdn') { if (arr[i + 1]) { var d = arr[i]; arr[i] = arr[i + 1]; arr[i + 1] = d; } return true; }
    return false;
  }
  function ppBadge(p) {
    var bits = [p.pt.length ? p.pt.length + '인 파티' : '', p.mn ? p.mn + '분' : '', p.fz ? '폰즈 ' + ppFmt(p.fz) : '', p.pc ? '발바닥 코인 ' + ppFmt(p.pc) : ''].filter(Boolean);
    return bits.length ? '<span class="pt-st">' + esc(bits.join(' · ')) + '</span>' : '';
  }
  function ppBody(p) {
    var rate = ppRate(p);
    return (p.pt.length ? '<ul class="pt-slots pp-party" aria-label="파티 구성 (' + p.pt.length + '명)">' + p.pt.map(function (m) { return '<li class="pt-s"><em class="pt-role">' + (m[1] ? esc(m[1]) : '&nbsp;') + '</em><div class="pt-s1">' + ptAv(m[0]) + '<b>' + esc(ptNm(m[0])) + '</b></div></li>'; }).join('') + '</ul>' : '') +
      (rate ? '<p class="pp-rate">분당 약 <b>' + ppFmt(rate) + '</b> 폰즈 <small>(올린 사람의 예상치로 계산)</small></p>' : '') +
      '<ol class="pp-stl" aria-label="루트">' + p.st.map(function (s) { return '<li><b>' + esc(s[0]) + '</b>' + (s[1] ? '<span>' + esc(s[1]) + '</span>' : '') + '</li>'; }).join('') + '</ol>' +
      (p.es ? '<p class="pp-es"><b>탈출 · 마무리</b> ' + esc(p.es) + '</p>' : '') +
      (p.cn ? '<p class="pp-cn"><b>주의</b> <span>' + esc(p.cn) + '</span></p>' : '');
  }
  var PINKPUS = bdDefine({
    id: 'pinkpus', key: 'pp', hash: 'pinkpus', view: 'pinkpus-view', box: 'pp-box', title: '핑크퍼스', ds: PP_DS, catDep: true,
    lead: '「핑크퍼스를 털어라」의 <b>파밍 루트</b>를 올려 보세요. <b>최대 4명의 파티 구성</b>과 어디를 어떤 순서로 도는지, 한 판에 걸리는 시간과 폰즈·발바닥 코인 예상 수익, 탈출 지점과 주의할 점을 적고, 공략 <b>영상(유튜브 링크)</b>도 붙일 수 있어요. <b>추천</b>을 많이 받은 루트가 위로 올라가고, 정렬을 바꿔 <b>수익순·빠른순</b>으로도 볼 수 있어요.',
    newBtn: '루트 올리기', newTitle: '파밍 루트 올리기', editTitle: '파밍 루트 수정', tiPh: '예: 8분 컷 폰즈 루트', dsLabel: '설명 · 팁', dsPh: '이 루트를 고른 이유, 필요한 캐릭터·장비, 변수와 대처법을 적어 주세요.',
    jail: '추천이 낮아 가려진 루트예요. 눌러서 보기', empty: '아직 올라온 루트가 없어요. 첫 파밍 루트를 올려 보세요!', emptyFilter: '조건에 맞는 루트가 없어요. 분류를 바꿔 보세요.', fltLabel: '분류별 보기',
    flt: [{ k: 'all', t: '전체' }, { k: 'full', t: '4인 파티', f: function (p) { return p.pt.length === 4; } }, { k: 'few', t: '1~3인', f: function (p) { return p.pt.length > 0 && p.pt.length < 4; } }, { k: 'vid', t: '영상 있음', x: true, f: function (p) { return p.y.length > 0; } }, { k: 'fast', t: '10분 이내', x: true, f: function (p) { return p.mn > 0 && p.mn <= 10; } }],
    xs: [{ k: 'fz', t: '수익순', cmp: function (a, b) { return b.fz - a.fz; } }, { k: 'rate', t: '분당 수익순', cmp: function (a, b) { return ppRate(b) - ppRate(a); } }, { k: 'mn', t: '빠른순', cmp: function (a, b) { return (a.mn || 9999) - (b.mn || 9999); } }],
    parse: ppParse, pack: ppPack, check: ppCheck, blank: ppBlank, form: ppForm, input: ppInput, act: ppAct, badge: ppBadge, body: ppBody
  });
