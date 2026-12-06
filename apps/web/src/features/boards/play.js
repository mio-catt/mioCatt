  // ── 연주 게시판 (#play) — 기타 · 피아노 · 드럼 악보 공유 ──
  // 글 JSON: { v:1, ti, ds, y, ia:'g'|'p'|'d'(악기, 기타는 생략), md:'f'(기타 프렛 모드, 건반 모드는 생략), sg:'원곡·출처', tn:'음색', ky:'조', bp:BPM, cd:'악보 공유 코드(영문 알파벳+숫자 32자리)', sq:'악보' }
  // 악보(sq) = 공백으로 나눈 조각들. 조각 하나 = 한 박(여러 음은 +로 묶어 동시에 누름), '-' = 쉼표, '|' = 마디선.
  //   기타·건반 모드 : 음 이름 E3~D#6 — 게임 화면의 3줄×12칸(고음 1~= · 중음 Q~] · 저음 A~Enter)            예) E4 G#4+B4 - | A3
  //   기타·프렛 모드 : 코드 휠 번호 1~30(페이지당 6칸) + 스트로크 d(다운)/u(업)                              예) 1d 4u 5d | 2
  //   피아노         : 줄(H 고음 · M 중음 · L 저음) + 계이름 1~7, Shift=# 올림 · Ctrl=b 내림(키: Q~U · A~J · Z~M)  예) M1 M3+M5 H1# | L6b
  //   드럼           : 자유 입력(패드·키 이름)                                                                 예) 킥 스네어 킥+하이햇
  // 배치는 게임 화면(영상)에서 확인한 것만 넣었어요. 드럼은 키 배치를 확인하지 못해 자유 입력으로 열어 두었어요.
  // 입력 방법 3가지(서로 섞어 써도 돼요): ① 입력 패드·코드 휠 버튼 ② 악보 칸에 직접 글자로 ③ 키보드로 바로(게임 키 그대로 누르기, 한글 입력 상태여도 됨).
  var PL_MAX = 240, PL_DS = 500, PL_ROWS = ['H', 'M', 'L'], PL_RN = { H: '고음', M: '중음', L: '저음' }, PL_WH = 30, PL_CD = 32;   // PL_CD: 악보 공유 코드 자리수(영문 알파벳+숫자, 대소문자는 입력한 그대로)
  var PL_IA = { g: '기타', p: '피아노', d: '드럼' }, PL_MD = { k: '건반 모드', f: '프렛 모드' };
  var PL_CHR = ['E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B', 'C', 'C#', 'D', 'D#'];
  var PL_GKEYS = { H: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='], M: ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']'], L: ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", '↵'] };
  var PL_PKEYS = { H: ['Q', 'W', 'E', 'R', 'T', 'Y', 'U'], M: ['A', 'S', 'D', 'F', 'G', 'H', 'J'], L: ['Z', 'X', 'C', 'V', 'B', 'N', 'M'] };
  var PL_GN = [], PL_GNOTE = {}, PL_GKEY = {}, PL_PKEY = {}, PL_PNOTE = {};   // PL_GN: 낮은 음 → 높은 음 36개 / NOTE: 음 → 키 글자 / KEY: 키 글자 → 음
  (function () {
    var oct = { L: 3, M: 4, H: 5 };
    ['L', 'M', 'H'].forEach(function (r) {
      PL_CHR.forEach(function (n, i) { var nm = n + (oct[r] + (i >= 8 ? 1 : 0)); PL_GN.push(nm); PL_GNOTE[nm] = PL_GKEYS[r][i]; PL_GKEY[PL_GKEYS[r][i]] = nm; });
    });
    PL_ROWS.forEach(function (r) { PL_PKEYS[r].forEach(function (k, i) { PL_PNOTE[r + (i + 1)] = k; PL_PKEY[k] = r + (i + 1); }); });
  })();
  function plRoman(n) { var v = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']], s = '', i; for (i = 0; i < v.length; i++) while (n >= v[i][0]) { s += v[i][1]; n -= v[i][0]; } return s; }
  function plWheel(n) { return { page: Math.ceil(n / 6), pos: ((n - 1) % 6) + 1 }; }
  function plKind(ia, md) { return ia === 'g' ? (md === 'f' ? 'gf' : 'gk') : ia; }
  var PL_HINT = {
    gk: '음 이름 E3~D#6 (예: G#4). 동시에 누르는 음은 +로 묶어요 (G#4+B4).',
    gf: '코드 휠 번호 1~30 + 스트로크 d(다운)/u(업) (예: 4d). 휠은 페이지당 6칸이고 R/T 키로 페이지를 넘겨요.',
    p: '줄 H(고음)·M(중음)·L(저음) + 계이름 1~7 (예: M3). 올림은 # · 내림은 b (예: H1#, L6b). 동시에 누르는 음은 +로 묶어요.',
    d: '패드·키 이름을 자유롭게 (예: 킥 스네어 킥+하이햇). 동시에 치는 것은 +로 묶어요.'
  };
  // 한글 입력 상태에서 친 글자(ㅂ·ㅈ·ㄷ…, 합쳐진 글자 포함)를 같은 자리의 영문 자판 글자로 되돌려요: ㅂ→q, 나→sk
  var PL_HJ = ['r', 'R', 'rt', 's', 'sw', 'sg', 'e', 'E', 'f', 'fr', 'fa', 'fq', 'ft', 'fx', 'fv', 'fg', 'a', 'q', 'Q', 'qt', 't', 'T', 'd', 'w', 'W', 'c', 'z', 'x', 'v', 'g'];   // ㄱ(U+3131)~ㅎ
  var PL_HV = ['k', 'o', 'i', 'O', 'j', 'p', 'u', 'P', 'h', 'hk', 'ho', 'hl', 'y', 'n', 'nj', 'np', 'nl', 'b', 'm', 'ml', 'l'];   // ㅏ(U+314F)~ㅣ
  var PL_HLEAD = ['r', 'R', 's', 'e', 'E', 'f', 'a', 'q', 'Q', 't', 'T', 'd', 'w', 'W', 'c', 'z', 'x', 'v', 'g'];
  var PL_HTAIL = ['', 'r', 'R', 'rt', 's', 'sw', 'sg', 'e', 'f', 'fr', 'fa', 'fq', 'ft', 'fx', 'fv', 'fg', 'a', 'q', 'qt', 't', 'T', 'd', 'w', 'c', 'z', 'x', 'v', 'g'];
  function plHan(s) {
    s = String(s == null ? '' : s); if (!/[\u3131-\u3163\uAC00-\uD7A3]/.test(s)) return s;
    return s.replace(/[\u3131-\u3163\uAC00-\uD7A3]/g, function (c) {
      var n = c.charCodeAt(0), v;
      if (n >= 0xAC00) { v = n - 0xAC00; return PL_HLEAD[Math.floor(v / 588)] + PL_HV[Math.floor((v % 588) / 28)] + PL_HTAIL[v % 28]; }
      return n >= 0x314F ? PL_HV[n - 0x314F] : PL_HJ[n - 0x3131];
    });
  }
  function plToks(text) { return String(text == null ? '' : text).replace(/\|/g, ' | ').trim().split(/\s+/).filter(Boolean); }
  function plNorm(kind, s) { // 음 하나 → 정규화한 글자(잘못되면 null)
    var m;
    if (kind === 'gk') { m = /^([A-Ga-g])(#?)([3-6])$/.exec(s); if (!m) return null; var n = m[1].toUpperCase() + m[2] + m[3]; return PL_GNOTE[n] ? n : null; }
    if (kind === 'gf') { m = /^(\d{1,2})([udUD]?)$/.exec(s); if (!m) return null; var q = +m[1]; return q >= 1 && q <= PL_WH ? q + m[2].toLowerCase() : null; }
    if (kind === 'p') { m = /^([HMLhml])([1-7])([#b]?)$/.exec(s); return m ? m[1].toUpperCase() + m[2] + m[3] : null; }
    return /^[^\s|+]{1,12}$/.test(s) ? s : null;
  }
  // 악보 글자 → { steps:[{k:'n',t:[음…]} | {k:'r'} | {k:'b'}], n:박 수, notes:음이 있는 박 수, err:'' }
  function plSeq(kind, text) {
    var toks = plToks(kind === 'd' ? text : plHan(text)), steps = [], n = 0, notes = 0, i, j, t, parts, x, seen, ts;
    for (i = 0; i < toks.length; i++) {
      t = toks[i];
      if (t === '|') { if (steps.length && steps[steps.length - 1].k !== 'b') steps.push({ k: 'b' }); continue; } // 맨 앞·연속 마디선은 무시
      if (++n > PL_MAX) return { steps: [], n: n, notes: 0, err: '악보는 최대 ' + PL_MAX + '박까지 넣을 수 있어요.' };
      if (t === '-') { steps.push({ k: 'r' }); continue; }
      parts = kind === 'gf' ? [t] : t.split('+'); seen = {}; ts = [];
      for (j = 0; j < parts.length; j++) {
        x = plNorm(kind, parts[j]);
        if (!x) return { steps: [], n: n, notes: 0, err: '"' + t.slice(0, 14) + '" 은(는) 이 악기에서 쓸 수 없는 글자예요. ' + PL_HINT[kind] };
        if (seen[x]) return { steps: [], n: n, notes: 0, err: '"' + t.slice(0, 14) + '": 같은 음이 두 번 들어 있어요.' };
        seen[x] = 1; ts.push(x);
      }
      steps.push({ k: 'n', t: ts }); notes++;
    }
    while (steps.length && steps[steps.length - 1].k === 'b') steps.pop();
    return { steps: steps, n: n, notes: notes, err: '' };
  }
  function plJoin(steps) { return steps.map(function (s) { return s.k === 'b' ? '|' : s.k === 'r' ? '-' : s.t.join('+'); }).join(' '); }
  function plSortNotes(kind, ts) { // 높은 음이 위로(게임 화면과 같은 방향)
    var rk = function (x) { return kind === 'gk' ? PL_GN.indexOf(x) : kind === 'p' ? (PL_ROWS.length - PL_ROWS.indexOf(x[0])) * 10 + (+x[1]) + (x[2] === '#' ? .5 : x[2] === 'b' ? -.5 : 0) : 0; };
    return kind === 'gk' || kind === 'p' ? ts.slice().sort(function (a, b) { return rk(b) - rk(a); }) : ts;
  }
  function plPad(kind, x) { // 악보에 보이는 음 하나
    if (kind === 'gk') return '<span class="pf-pd"><b>' + esc(x) + '</b><i>' + esc(PL_GNOTE[x]) + '</i></span>';
    if (kind === 'gf') { var n = parseInt(x, 10), w = plWheel(n), sk = x.slice(-1); return '<span class="pf-pd pf-w"><b>' + plRoman(n) + '</b><i>' + (sk === 'd' ? '↓' : sk === 'u' ? '↑' : '·') + '</i><small>' + w.page + '쪽 ' + w.pos + '번</small></span>'; }
    if (kind === 'p') { var ac = x[2] === '#' ? '♯' : x[2] === 'b' ? '♭' : ''; return '<span class="pf-pd r' + x[0] + '"><b>' + ac + x[1] + '</b><i>' + esc(PL_PNOTE[x[0] + x[1]]) + '</i></span>'; }
    return '<span class="pf-pd"><b>' + esc(x) + '</b></span>';
  }
  function plSayStep(kind, ts) { // 스크린리더용
    return ts.map(function (x) {
      if (kind === 'gk') return x + ' (' + PL_GNOTE[x] + ' 키)';
      if (kind === 'gf') { var n = parseInt(x, 10), w = plWheel(n); return '코드 휠 ' + n + '번(' + w.page + '페이지 ' + w.pos + '번째)' + (x.slice(-1) === 'd' ? ' 다운 스트로크' : x.slice(-1) === 'u' ? ' 업 스트로크' : ''); }
      if (kind === 'p') return PL_RN[x[0]] + ' ' + x[1] + (x[2] === '#' ? ' 올림' : x[2] === 'b' ? ' 내림' : '') + ' (' + PL_PNOTE[x[0] + x[1]] + ' 키)';
      return x;
    }).join(' 그리고 ');
  }
  function plSheet(kind, steps) {
    return '<ol class="pf-cs" aria-label="악보">' + steps.map(function (s) {
      if (s.k === 'b') return '<li class="pf-bar" aria-hidden="true"></li>';
      if (s.k === 'r') return '<li class="pf-st pf-rest" aria-label="쉼표"><span class="pf-pd"><b>쉼</b></span></li>';
      return '<li class="pf-st" aria-label="' + esc(plSayStep(kind, s.t)) + '">' + plSortNotes(kind, s.t).map(function (x) { return plPad(kind, x); }).join('') + '</li>';
    }).join('') + '</ol>';
  }
  function plParse(o) {
    var ia = o.ia === undefined ? 'g' : o.ia; if (ia !== 'g' && ia !== 'p' && ia !== 'd') return null;
    var md = o.md === undefined ? 'k' : o.md; if (md !== 'k' && md !== 'f') return null; if (md === 'f' && ia !== 'g') return null;
    var bp = o.bp === undefined ? 0 : o.bp; if (bp !== 0 && !bdInt(bp, 40, 240)) return null;
    if ((o.sg !== undefined && !bdStr(o.sg, 40)) || (o.tn !== undefined && !bdStr(o.tn, 10)) || (o.ky !== undefined && !bdStr(o.ky, 8))) return null;
    if (o.cd !== undefined && !(typeof o.cd === 'string' && /^[0-9A-Za-z]{32}$/.test(o.cd))) return null;
    if (typeof o.sq !== 'string' || o.sq.length > 1600) return null;
    var r = plSeq(plKind(ia, md), o.sq); if (r.err || !r.notes) return null;
    return { ia: ia, md: md, sg: o.sg || '', tn: o.tn || '', ky: o.ky || '', bp: bp, cd: o.cd || '', st: r.steps };
  }
  function plCode(v) { return String(v == null ? '' : v).replace(/[\s-]/g, ''); }
  function plPack(o) {
    var x = {}, kind = plKind(o.ia, o.md), r = plSeq(kind, o.sq), sg = o.sg.trim(), tn = o.ia === 'g' ? o.tn.trim() : '', ky = o.ky.trim(), bp = parseInt(o.bp, 10), cd = plCode(o.cd);
    if (o.ia !== 'g') x.ia = o.ia; if (o.ia === 'g' && o.md === 'f') x.md = 'f';
    if (sg) x.sg = sg.slice(0, 40); if (tn) x.tn = tn.slice(0, 10); if (ky) x.ky = ky.slice(0, 8); if (bp) x.bp = bp; if (cd) x.cd = cd;
    x.sq = r.err ? o.sq.trim().replace(/\s+/g, ' ') : plJoin(r.steps); // 잘못된 글자가 있어도 입력하는 동안 용량 표시는 계속 보여 줘요
    return x;
  }
  function plCheck(o) {
    var bp = o.bp.trim(); if (bp && !(/^\d{2,3}$/.test(bp) && +bp >= 40 && +bp <= 240)) return 'BPM 은 40~240 사이 숫자로 적어 주세요(비워 둬도 돼요).';
    var cd = plCode(o.cd); if (cd && !/^[0-9A-Za-z]{32}$/.test(cd)) return '악보 공유 코드는 영문 알파벳과 숫자로 된 ' + PL_CD + '자리예요(지금 ' + cd.length + '자리). 코드가 없으면 비워 두세요.';
    var r = plSeq(plKind(o.ia, o.md), o.sq); if (r.err) return r.err;
    if (!r.notes) return '악보를 한 박 이상 넣어 주세요. 입력 패드·키보드로 바로 입력·악보 칸에 직접 쓰기 중 편한 방법으로 추가할 수 있어요.';
    if (o.sq.length > 1600) return '악보가 너무 길어요. 나눠서 올려 주세요.';
    return '';
  }
  function plBlank(p) {
    var o = { ia: 'g', md: 'k', sg: '', tn: '', ky: '', bp: '', cd: '', sq: '', kq: '', pend: [], cm: false, acc: '', wp: 1, ws: 'd' };
    if (p) { o.ia = p.ia; o.md = p.md; o.sg = p.sg; o.tn = p.tn; o.ky = p.ky; o.bp = p.bp ? String(p.bp) : ''; o.cd = p.cd; o.sq = plJoin(p.st); }
    return o;
  }
  function plOpts(list, sel) { return list.map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(sel) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
  function plSqInfo(o) {
    var r = plSeq(plKind(o.ia, o.md), o.sq);
    if (r.err) return '<span class="pf-bad">' + esc(r.err) + '</span>';
    var bars = r.steps.filter(function (s) { return s.k === 'b'; }).length;
    return r.n ? r.n + '박' + (bars ? ' · 마디선 ' + bars + '개' : '') + ' (최대 ' + PL_MAX + '박)' : '아직 비어 있어요';
  }
  function plPrevHtml(o) { var r = plSeq(plKind(o.ia, o.md), o.sq); return r.err || !r.steps.length ? '<span class="pf-none">악보를 넣으면 여기에 미리 보여 줘요.</span>' : plSheet(plKind(o.ia, o.md), r.steps); }
  function plSqShow(o) {
    var a = $('pf-sqs'), b = $('pf-prev'); if (a) a.innerHTML = plSqInfo(o); if (b) b.innerHTML = plPrevHtml(o);
  }
  function plPadsHtml(o) { // 게임 화면과 같은 배치의 입력 패드(기타 건반 모드 3×12 · 피아노 3×7)
    var piano = o.ia === 'p', keys = piano ? PL_PKEYS : PL_GKEYS;
    return '<div class="pf-pads' + (piano ? ' p' : '') + '" role="group" aria-label="입력 패드 — 게임 화면과 같은 배치">' + PL_ROWS.map(function (r) {
      return '<div class="pf-pr"><span class="pf-rl">' + PL_RN[r] + '</span>' + keys[r].map(function (k, i) {
        var tok = piano ? r + (i + 1) : PL_GN[(r === 'L' ? 0 : r === 'M' ? 12 : 24) + i], on = o.pend.indexOf(tok + (piano ? o.acc : '')) >= 0;
        return '<button type="button" class="pf-pad' + (on ? ' on' : '') + (piano ? ' r' + r : '') + '" data-act="pad" data-t="' + tok + '" aria-pressed="' + on + '" aria-label="' + esc((piano ? PL_RN[r] + ' ' + (i + 1) : tok) + ' (' + (k === '↵' ? 'Enter' : k) + ' 키)') + '"><b>' + (piano ? (i + 1) : tok) + '</b><i>' + esc(k) + '</i></button>';
      }).join('') + '</div>';
    }).join('') + '</div>' +
      '<div class="pf-pa">' + (piano ? '<label class="pf-pm">반음 <select class="pt-sel" data-f="acc" aria-label="반음"><option value=""' + (o.acc === '' ? ' selected' : '') + '>없음</option><option value="#"' + (o.acc === '#' ? ' selected' : '') + '>올림 ♯ (Shift)</option><option value="b"' + (o.acc === 'b' ? ' selected' : '') + '>내림 ♭ (Ctrl)</option></select></label>' : '') +
      '<label class="pf-pm"><input type="checkbox" data-f="cm"' + (o.cm ? ' checked' : '') + '> 화음(동시에 누르기) 모드</label>' +
      (o.cm ? '<span class="pf-pend" aria-live="polite">선택한 음: ' + (o.pend.length ? esc(o.pend.join(' + ')) : '없음') + '</span><button type="button" class="pt-lk" data-act="padadd"' + (o.pend.length ? '' : ' disabled') + '>한 박으로 추가</button>' : '') + '</div>';
  }
  function plWheelHtml(o) { // 프렛 모드: 코드 휠(페이지 5 × 6칸) + 스트로크
    var b = '', i;
    for (i = 1; i <= 5; i++) b += '<button type="button" class="pt-sb' + (o.wp === i ? ' on' : '') + '" data-act="wpage" data-n="' + i + '" aria-pressed="' + (o.wp === i) + '">' + i + '페이지</button>';
    var w = '';
    for (i = 1; i <= 6; i++) { var n = (o.wp - 1) * 6 + i; w += '<button type="button" class="pf-pad pf-wb" data-act="wh" data-n="' + n + '" aria-label="코드 휠 ' + n + '번(' + o.wp + '페이지 ' + i + '번째) 추가"><b>' + plRoman(n) + '</b><i>' + n + '</i></button>'; }
    return '<div class="pf-wh" role="group" aria-label="코드 휠 입력"><div class="pt-chips" role="group" aria-label="휠 페이지">' + b + '</div><div class="pf-wg">' + w + '</div>' +
      '<div class="pt-chips" role="group" aria-label="스트로크">' + [['d', '↓ 다운 (마우스 왼쪽)'], ['u', '↑ 업 (마우스 오른쪽)'], ['', '지정 안 함']].map(function (s) { return '<button type="button" class="pt-sb' + (o.ws === s[0] ? ' on' : '') + '" data-act="wst" data-s="' + s[0] + '" aria-pressed="' + (o.ws === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div></div>';
  }
  function plKeysIn(kind, text) { // 게임 키 그대로 빠른 입력: 띄어 쓴 묶음 = 한 박(한 묶음 안의 글자는 동시에 누른 키), _ = 쉼표, | = 마디선
    var map = kind === 'p' ? PL_PKEY : PL_GKEY, toks = [], bad = [];
    var s = String(text == null ? '' : text); if (kind === 'gk') s = s.replace(/enter|엔터/gi, '↵'); s = plHan(s);
    s.split(/\s+/).forEach(function (g) {
      if (!g) return; if (g === '|') { toks.push('|'); return; } if (g === '_') { toks.push('-'); return; }
      var ch = Array.from(g), ns = [], i, k, t, ac, ok = true;
      for (i = 0; i < ch.length && ok; i++) {
        k = ch[i].toUpperCase(); t = map[k]; if (!t) { ok = false; break; }
        if (kind === 'p') { ac = ch[i + 1]; if (ac === '#' || ac === '♯') { t += '#'; i++; } else if (ac === '♭') { t += 'b'; i++; } }
        if (ns.indexOf(t) >= 0) { ok = false; break; } ns.push(t);
      }
      if (!ok || !ns.length) bad.push(g); else toks.push(ns.join('+'));
    });
    return { toks: toks, bad: bad };
  }
  // ── 키보드로 바로 입력: 입력 상자(#pf-kb)에 포커스를 두고 게임 키를 그대로 누르면 악보에 한 박씩 들어가요 ──
  // 물리 키(event.code)로 읽어서 한글 입력 상태여도 같아요. 동시에(PL_CHORD ms 안에) 누른 키는 한 박의 화음. Space = 쉼표, \ = 마디선, Backspace = 되돌리기, Esc = 끝.
  // 피아노: Shift+키 = ♯, Alt+키 = ♭(Ctrl 은 브라우저 단축키와 겹쳐서 쓰지 않아요). 프렛 모드: 숫자로 코드 휠 번호(1~30)를 치고 d/u(↓/↑) 로 스트로크, Space·Enter 는 고른 기본 스트로크.
  var PL_CHORD = 70, PL_LIVE = { buf: [], tm: 0, num: '' };
  var PL_CODE = { '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight', ';': 'Semicolon', "'": 'Quote', '↵': 'Enter' };
  function plCodeOf(ch) { return PL_CODE[ch] || (/^[0-9]$/.test(ch) ? 'Digit' + ch : 'Key' + ch); }
  var PL_GCODE = {}, PL_PCODE = {};   // 물리 키 이름 → 음(기타 건반) / 줄+계이름(피아노)
  Object.keys(PL_GKEY).forEach(function (k) { PL_GCODE[plCodeOf(k)] = PL_GKEY[k]; });
  Object.keys(PL_PKEY).forEach(function (k) { PL_PCODE[plCodeOf(k)] = PL_PKEY[k]; });
  function plLiveForm() { return typeof PLAY !== 'undefined' && PLAY.S ? PLAY.S.comp : null; }
  function plBeats(o) { return plToks(o.sq).filter(function (t) { return t !== '|'; }).length; }
  function plLiveSay(t) { var e = $('pf-kbs'); if (e) e.textContent = t; }
  function plLiveFlash(o, toks) {   // 눌린 패드를 잠깐 반짝여서 어느 음이 들어갔는지 보여 줌
    var kind = plKind(o.ia, o.md); if (typeof document === 'undefined' || !document.querySelector) return;
    toks.forEach(function (t) {
      var q = kind === 'gf' ? '.pf-pad[data-n="' + parseInt(t, 10) + '"]' : '.pf-pad[data-t="' + (kind === 'p' ? t.slice(0, 2) : t) + '"]', el = null;
      try { el = document.querySelector(q); } catch (e) {}
      if (el && el.classList) { el.classList.add('hit'); setTimeout(function () { el.classList.remove('hit'); }, 160); }
    });
  }
  function plLivePut(o, tok, hit) {   // 악보에 한 박 붙이고 화면(악보 칸·미리보기·용량)을 맞춤
    if (plBeats(o) >= PL_MAX) { plLiveSay('악보는 최대 ' + PL_MAX + '박까지예요.'); return false; }
    plAdd(o, tok); var ta = $('pf-sq'); if (ta) ta.value = o.sq; plSqShow(o); bdCap(PLAY); plLiveFlash(o, hit || []);
    plLiveSay('방금: ' + (tok === '-' ? '쉼표' : tok === '|' ? '마디선' : tok) + ' · 지금 ' + plBeats(o) + '박'); return true;
  }
  function plLiveFlush() {   // 동시에 누른 키를 한 박(화음)으로 확정
    var o = plLiveForm(), b = PL_LIVE.buf; clearTimeout(PL_LIVE.tm); PL_LIVE.tm = 0; PL_LIVE.buf = [];
    if (!o || !b.length) return '';
    var tok = plSortNotes(plKind(o.ia, o.md), b).reverse().join('+'); plLivePut(o, tok, b); return tok;
  }
  function plLiveNum(o, stroke) {   // 프렛 모드: 쳐 둔 코드 휠 번호를 (스트로크와 함께) 확정
    var n = PL_LIVE.num; PL_LIVE.num = ''; if (!n) return false;
    return plLivePut(o, +n + (stroke === undefined ? o.ws : stroke), [n]);
  }
  function plLiveUndo(o) {
    if (PL_LIVE.buf.length) { PL_LIVE.buf = []; clearTimeout(PL_LIVE.tm); PL_LIVE.tm = 0; plLiveSay('방금 누른 키를 취소했어요.'); return; }
    if (PL_LIVE.num) { PL_LIVE.num = PL_LIVE.num.slice(0, -1); plLiveSay(PL_LIVE.num ? '코드 휠 ' + PL_LIVE.num + ' …' : '지웠어요.'); return; }
    var ts = plToks(o.sq); if (!ts.length) { plLiveSay('지울 것이 없어요.'); return; }
    var last = ts.pop(); o.sq = ts.join(' '); var ta = $('pf-sq'); if (ta) ta.value = o.sq; plSqShow(o); bdCap(PLAY); plLiveSay('지움: ' + last + ' · 지금 ' + plBeats(o) + '박');
  }
  function plLiveKey(e) {
    var t = e.target; if (!t || t.id !== 'pf-kb') return;
    var o = plLiveForm(); if (!o || e.ctrlKey || e.metaKey) return;
    var kind = plKind(o.ia, o.md), c = e.code || '', m, tok; if (kind === 'd') return;   // 드럼은 자유 입력이라 키보드 입력 상자가 없어요
    if (c === 'Tab') { plLiveFlush(); PL_LIVE.num = ''; return; }   // 포커스 이동은 그대로 둠
    if (c === 'Escape') { plLiveFlush(); PL_LIVE.num = ''; if (t.blur) t.blur(); e.preventDefault(); return; }
    var act = '';
    if (c === 'Space') act = 'rest'; else if (c === 'Backspace') act = 'undo'; else if (c === 'Backslash' || c === 'IntlBackslash') act = 'bar';
    else if (kind === 'gk' && PL_GCODE[c]) act = 'note'; else if (kind === 'p' && PL_PCODE[c]) act = 'note';
    else if (kind === 'gf') { m = /^(?:Digit|Numpad)(\d)$/.exec(c); if (m) act = 'digit'; else if (PL_LIVE.num && (c === 'KeyD' || c === 'KeyU' || c === 'ArrowDown' || c === 'ArrowUp' || c === 'Enter' || c === 'NumpadEnter')) act = 'stroke'; }
    if (!act) return;   // 쓰지 않는 키(방향키 등)는 그대로 둠
    e.preventDefault(); e.stopPropagation(); if (e.repeat && act !== 'undo') return;
    if (act === 'note') {
      tok = kind === 'gk' ? PL_GCODE[c] : PL_PCODE[c] + (e.shiftKey ? '#' : e.altKey ? 'b' : o.acc);
      if (PL_LIVE.buf.indexOf(tok) < 0) PL_LIVE.buf.push(tok); if (!PL_LIVE.tm) PL_LIVE.tm = setTimeout(plLiveFlush, PL_CHORD);
      plLiveSay('누른 키: ' + PL_LIVE.buf.join(' + ')); return;
    }
    plLiveFlush();
    if (act === 'digit') {
      var d = m[1], cand = PL_LIVE.num + d;
      if (PL_LIVE.num && +cand > PL_WH) { plLiveNum(o); cand = d; }   // 더 붙일 수 없으면 앞의 번호를 확정하고 새로 시작
      if (+cand < 1) { PL_LIVE.num = ''; plLiveSay('코드 휠 번호는 1~' + PL_WH + ' 이에요.'); return; }
      PL_LIVE.num = cand; plLiveSay('코드 휠 ' + cand + ' … (숫자를 더 누르거나 d/u/Space 로 확정)'); return;
    }
    if (act === 'stroke') { plLiveNum(o, c === 'KeyD' || c === 'ArrowDown' ? 'd' : c === 'KeyU' || c === 'ArrowUp' ? 'u' : undefined); return; }
    if (act === 'undo') { plLiveUndo(o); return; }
    if (act === 'rest') { if (kind === 'gf' && PL_LIVE.num) plLiveNum(o); else plLivePut(o, '-', []); return; }
    if (act === 'bar') {
      if (kind === 'gf') plLiveNum(o);
      if (o.sq.trim() && plToks(o.sq).slice(-1)[0] !== '|') plLivePut(o, '|', []); else plLiveSay('마디선은 악보 중간에만 넣을 수 있어요.'); return;
    }
  }
  function plLiveOut(e) { var t = e.target; if (t && t.id === 'pf-kb') { plLiveFlush(); PL_LIVE.num = ''; } }   // 입력 상자를 벗어나면 누르던 것은 확정
  if (typeof document !== 'undefined' && document.addEventListener) { document.addEventListener('keydown', plLiveKey, true); document.addEventListener('focusout', plLiveOut, true); }
  function plKbHtml(kind) {
    var how = kind === 'gk' ? '게임과 같은 키를 누르세요(1~= · Q~] · A~Enter). 동시에 누른 키는 한 박의 화음이 돼요.' : kind === 'p' ? '게임과 같은 키를 누르세요(Q~U · A~J · Z~M). Shift+키 = 올림 ♯, Alt+키 = 내림 ♭.' : '코드 휠 번호(1~30)를 숫자로 치고 d(다운)·u(업) 또는 ↓·↑ 로 스트로크를 정해요. Space·Enter 는 아래에서 고른 스트로크로 확정해요.';
    return '<div class="pf-kb" id="pf-kb" tabindex="0" role="group" aria-label="키보드로 바로 입력 — 선택한 뒤 키를 누르세요" aria-describedby="pf-kbh">' +
      '<span class="pf-kb-off"><b>⌨ 키보드로 바로 입력</b> — 여기를 누르거나 Tab 으로 이동한 뒤 키를 누르세요</span>' +
      '<span class="pf-kb-on"><b>⌨ 입력 중</b> <span id="pf-kbs" role="status" aria-live="polite">키를 누르세요</span></span></div>' +
      '<p class="bd-yh" id="pf-kbh">' + esc(how) + ' Space = 쉼표 · \\ = 마디선 · Backspace = 되돌리기 · Esc = 입력 끝. 한글 입력 상태여도 돼요.</p>';
  }
  function plForm(o) {
    var kind = plKind(o.ia, o.md);
    var h = '<div class="bd-meta"><label class="pt-fl">악기<select class="pt-sel" data-f="ia">' + plOpts([['g', '기타'], ['p', '피아노'], ['d', '드럼']], o.ia) + '</select></label>' +
      (o.ia === 'g' ? '<label class="pt-fl">연주 방식<select class="pt-sel" data-f="md">' + plOpts([['k', '건반 모드'], ['f', '프렛 모드']], o.md) + '</select></label>' : '') +
      '<label class="pt-fl">원곡 · 출처 (선택)<input class="pt-in" data-f="sg" maxlength="40" placeholder="예: 곡 제목 – 아티스트" value="' + esc(o.sg) + '"></label>' +
      (o.ia === 'g' ? '<label class="pt-fl">음색 (선택)<input class="pt-in" data-f="tn" maxlength="10" placeholder="예: 디스토션" value="' + esc(o.tn) + '"></label>' : '') +
      '<label class="pt-fl">조 (선택)<input class="pt-in" data-f="ky" maxlength="8" placeholder="예: C, Am" value="' + esc(o.ky) + '"></label>' +
      '<label class="pt-fl">BPM (선택)<input class="pt-in" data-f="bp" inputmode="numeric" maxlength="3" placeholder="예: 120" value="' + esc(o.bp) + '"></label></div>' +
      '<label class="pt-fl">악보 공유 코드 (선택) <small>게임에서 복사한 악보 공유 코드(영문 알파벳+숫자, 정확히 ' + PL_CD + '자리)가 있다면 붙여 넣어요 · <b id="pf-cdn" class="pf-cdn' + (o.cd.length === PL_CD ? ' ok' : '') + '">' + o.cd.length + ' / ' + PL_CD + '자리</b></small><input class="pt-in pf-cdi" data-f="cd" maxlength="48" autocomplete="off" spellcheck="false" placeholder="예: GYH41TQ5KO8F9NJL66IK7SYYICRI1R6Z" value="' + esc(o.cd) + '"></label>' +
      '<div class="pf-ed"><label class="pt-fl" for="pf-sq">악보 <small id="pf-sqs" role="status">' + plSqInfo(o) + '</small></label>' +
      '<textarea class="pt-ta pf-sq" id="pf-sq" data-f="sq" rows="4" spellcheck="false" autocomplete="off" placeholder="' + esc(kind === 'gk' ? 'E4 G#4+B4 - | A3' : kind === 'gf' ? '1d 4u 5d | 2' : kind === 'p' ? 'M1 M3+M5 H1# | L6b' : '킥 스네어 킥+하이햇') + '">' + esc(o.sq) + '</textarea>' +
      '<p class="bd-yh">' + esc(PL_HINT[kind]) + ' 한 칸 = 한 박, 쉼표는 -, 마디선은 | 예요.</p>';
    if (kind !== 'd') h += plKbHtml(kind);
    h += kind === 'gf' ? plWheelHtml(o) : kind === 'd' ? '' : plPadsHtml(o);
    h += '<div class="pf-pa"><button type="button" class="pt-lk" data-act="rest">+ 쉼표</button><button type="button" class="pt-lk" data-act="bar">+ 마디선</button><button type="button" class="pt-lk" data-act="undo">↶ 마지막 지우기</button><button type="button" class="pt-lk pt-del" data-act="clr">모두 지우기</button></div>';
    if (kind === 'gk' || kind === 'p') h += '<div class="pf-bulk"><label class="pt-fl" for="pf-kq">게임 키로 빠른 입력 <small>게임에서 누르는 키를 그대로: 띄어 쓴 묶음 = 한 박(묶음 안의 키는 동시에), _ = 쉼표, | = 마디선' + (kind === 'p' ? ', 올림은 키 뒤에 #' : ', Enter 는 ↵') + '</small></label>' +
      '<div class="pt-or"><input class="pt-in" id="pf-kq" data-f="kq" data-enter="kadd" autocomplete="off" spellcheck="false" placeholder="' + (kind === 'p' ? 'QE A S D | J' : 'Q W ER | A S') + '" value="' + esc(o.kq) + '"><button type="button" class="pt-lk" data-act="kadd">악보에 추가</button></div></div>';
    h += '<div class="pf-pv"><span class="pf-pvh">미리 보기</span><div id="pf-prev">' + plPrevHtml(o) + '</div></div></div>';
    return h;
  }
  // 입력칸 하나가 바뀌었을 때: 0 = 해당 없음, 1 = 상태만 갱신(다시 그리지 않음), 2 = 구조가 바뀌어 폼을 다시 그려야 함
  function plInput(o, t) {
    var f = t.getAttribute('data-f'), v = t.value;
    if (f === 'ia') { o.ia = v === 'p' || v === 'd' ? v : 'g'; if (o.ia !== 'g') o.md = 'k'; o.pend = []; o.acc = ''; return 2; }
    if (f === 'md') { o.md = v === 'f' ? 'f' : 'k'; o.pend = []; return 2; }
    if (f === 'cm') { o.cm = !!t.checked; o.pend = []; return 2; }
    if (f === 'acc') { o.acc = v === '#' || v === 'b' ? v : ''; o.pend = []; return 2; }
    if (f === 'sq') { o.sq = v; plSqShow(o); return 1; }
    if (f === 'cd') { // 악보 공유 코드: 영문 알파벳·숫자만, 32자리까지만(띄어쓰기·하이픈·그 밖의 글자는 지움, 대소문자는 그대로)
      var cl = String(v).replace(/[^0-9A-Za-z]/g, '').slice(0, PL_CD);
      if (cl !== v) { var c0 = typeof t.selectionStart === 'number' ? String(v).slice(0, t.selectionStart).replace(/[^0-9A-Za-z]/g, '').length : -1; t.value = cl; if (c0 >= 0 && t.setSelectionRange) { try { t.setSelectionRange(Math.min(c0, cl.length), Math.min(c0, cl.length)); } catch (e) {} } }
      o.cd = cl; plCdShow(o); return 1;
    }
    if (f === 'sg' || f === 'tn' || f === 'ky' || f === 'bp' || f === 'kq') { o[f] = v; return 1; }
    return 0;
  }
  function plCdShow(o) { var e = $('pf-cdn'); if (e) { e.textContent = o.cd.length + ' / ' + PL_CD + '자리'; e.className = 'pf-cdn' + (o.cd.length === PL_CD ? ' ok' : ''); } }
  function plAdd(o, tok) { o.sq = (o.sq.trim() ? o.sq.trim() + ' ' : '') + tok; }
  function plAct(o, act, a) {
    var kind = plKind(o.ia, o.md), n, tk, r;
    if (act === 'pad') {
      tk = a.getAttribute('data-t') + (o.ia === 'p' ? o.acc : '');
      if (!o.cm) plAdd(o, tk); else { n = o.pend.indexOf(tk); if (n >= 0) o.pend.splice(n, 1); else o.pend.push(tk); }
      return true;
    }
    if (act === 'padadd') { if (o.pend.length) { plAdd(o, plSortNotes(kind, o.pend).reverse().join('+')); o.pend = []; } return true; }
    if (act === 'rest') { plAdd(o, '-'); return true; }
    if (act === 'bar') { if (plToks(o.sq).slice(-1)[0] !== '|' && o.sq.trim()) plAdd(o, '|'); return true; }
    if (act === 'undo') { var ts = plToks(o.sq); ts.pop(); o.sq = ts.join(' '); return true; }
    if (act === 'clr') { o.sq = ''; o.pend = []; return true; }
    if (act === 'wpage') { n = parseInt(a.getAttribute('data-n'), 10); o.wp = n >= 1 && n <= 5 ? n : 1; return true; }
    if (act === 'wst') { n = a.getAttribute('data-s'); o.ws = n === 'd' || n === 'u' ? n : ''; return true; }
    if (act === 'wh') { n = parseInt(a.getAttribute('data-n'), 10); if (n >= 1 && n <= PL_WH) plAdd(o, n + o.ws); return true; }
    if (act === 'kadd') {
      r = plKeysIn(kind, o.kq);
      if (r.bad.length) { bdMsg(PLAY, '알 수 없는 키: ' + r.bad.slice(0, 4).join(', ') + ' — ' + (kind === 'p' ? '피아노 키는 Q~U · A~J · Z~M 이에요(올림은 # 를 뒤에).' : '기타 건반 키는 1~= · Q~] · A~↵ 이에요.')); return false; }
      if (!r.toks.length) { bdMsg(PLAY, '추가할 키를 입력해 주세요. 예: ' + (kind === 'p' ? 'QE A S D | J' : 'Q W ER | A S')); return false; }
      r.toks.forEach(function (t) { plAdd(o, t); }); o.kq = ''; return true;
    }
    return false;
  }
  function plBody(p) {
    var kind = plKind(p.ia, p.md), meta = [p.tn ? '음색 ' + p.tn : '', p.ky ? '조 ' + p.ky : ''].filter(Boolean);
    return (p.sg ? '<p class="pf-sg">♪ ' + esc(p.sg) + '</p>' : '') + (meta.length ? '<p class="pf-meta">' + esc(meta.join(' · ')) + '</p>' : '') +
      (p.cd ? '<p class="pf-cd"><b>악보 공유 코드</b> <code>' + esc(p.cd) + '</code> <button type="button" class="pt-lk" data-act="copy" data-t="' + esc(p.cd) + '">복사</button></p>' : '') +
      plSheet(kind, p.st);
  }
  function plBadge(p) { return '<span class="pt-st">' + esc([PL_IA[p.ia], p.ia === 'g' ? PL_MD[p.md] : '', p.bp ? p.bp + ' BPM' : ''].filter(Boolean).join(' · ')) + '</span>'; }
  var PLAY = bdDefine({
    id: 'play', key: 'pf', hash: 'play', view: 'play-view', box: 'pf-box', title: '연주', ds: PL_DS,
    lead: '게임 안에서 <b>기타·피아노·드럼</b>으로 연주한 악보를 올려 보세요. 기타는 <b>건반 모드</b>(3줄×12칸)와 <b>프렛 모드</b>(코드 휠)를, 피아노는 3줄×7음 배치를 게임 화면 그대로 입력할 수 있어요. <b>버튼으로 누르거나, 키보드를 게임처럼 직접 치거나, 글자로 써 넣어도</b> 돼요. 내가 올린 <b>연주 영상(유튜브 링크)</b>도 붙여 모두와 공유할 수 있고, <b>추천</b>을 많이 받은 글이 위로 올라가요.',
    newBtn: '악보 올리기', newTitle: '연주 악보 올리기', editTitle: '연주 악보 수정', tiPh: '예: God Knows… 건반 모드', dsLabel: '설명 · 연주 팁', dsPh: '악보를 어떻게 넣었는지, 연주 방법, 난이도, 필요한 음색 등을 적어 주세요.',
    jail: '추천이 낮아 가려진 악보예요. 눌러서 보기', empty: '아직 올라온 악보가 없어요. 첫 악보를 올려 보세요!', emptyFilter: '조건에 맞는 악보가 없어요. 분류를 바꿔 보세요.', fltLabel: '분류별 보기',
    flt: [{ k: 'all', t: '전체' }, { k: 'g', t: '기타', f: function (p) { return p.ia === 'g'; } }, { k: 'p', t: '피아노', f: function (p) { return p.ia === 'p'; } }, { k: 'd', t: '드럼', f: function (p) { return p.ia === 'd'; } }, { k: 'vid', t: '영상 있음', x: true, f: function (p) { return p.y.length > 0; } }],
    parse: plParse, pack: plPack, check: plCheck, blank: plBlank, form: plForm, input: plInput, act: plAct, badge: plBadge, body: plBody
  });
