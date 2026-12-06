  // ── 기타 연주 게시판 (#guitar) ──
  // 글 JSON: { v:1, ti, ds, y, sg:'원곡·출처', tn:'튜닝', bp:BPM, cp:카포, c:[ 코드… ] }  (기본값은 저장하지 않아 용량을 아껴요)
  //   코드 = 파워코드 { r:루트(0=C … 11=B), s:루트 줄(6·5·4, 기본 6), n:음 개수(2·3, 기본 3) }  또는  직접 입력 { f:[6개: 낮은 줄부터 프렛 -1(안 침)·0~24], nm:이름 }
  //          + 공통 { b:박 수(1~8, 기본 4), m:1(뮤트), t:구간 이름 }
  // 파워코드는 튜닝과 루트·줄만 고르면 프렛이 자동으로 계산돼요(근음-5도-옥타브). 그래서 같은 'E5' 가 드롭 D 에서도 맞는 프렛으로 보여요.
  var GT_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], GT_MAX = 64, GT_DS = 600;
  var GT_TUN = { // 낮은 줄(6번)부터 개방현의 음 번호
    std: { n: '표준', l: '표준 튜닝 (E A D G B E)', o: [4, 9, 2, 7, 11, 4] },
    dropd: { n: '드롭 D', l: '드롭 D (D A D G B E)', o: [2, 9, 2, 7, 11, 4] },
    halfdn: { n: '반음 내림', l: '반음 내림 (D# G# C# F# A# D#)', o: [3, 8, 1, 6, 10, 3] },
    dstd: { n: 'D 스탠다드', l: 'D 스탠다드 (D G C F A D)', o: [2, 7, 0, 5, 9, 2] },
    dropc: { n: '드롭 C', l: '드롭 C (C G C F A D)', o: [0, 7, 0, 5, 9, 2] }
  };
  function gtOpen(tn) { return (GT_TUN[tn] || GT_TUN.std).o; }
  function gtMod(n) { return ((n % 12) + 12) % 12; }
  // 파워코드의 프렛(낮은 줄부터 6개, 안 치는 줄은 -1). 5도·옥타브는 근음 프렛+2 에 가장 가까운 프렛을 골라요(G·B 줄 사이처럼 간격이 다른 곳도 자연스럽게 맞음).
  function gtPower(tn, c) {
    var open = gtOpen(tn), s = 6 - c.s, out = [-1, -1, -1, -1, -1, -1], f = gtMod(c.r - open[s]);
    var near = function (pc, str) { var b = gtMod(pc - open[str]), best = b, k; for (k = b; k <= 24; k += 12) if (Math.abs(k - (f + 2)) < Math.abs(best - (f + 2))) best = k; return best; };
    out[s] = f; out[s + 1] = near(c.r + 7, s + 1); if (c.n === 3) out[s + 2] = near(c.r, s + 2);
    return out;
  }
  function gtFrets(tn, c) { return c.k === 'f' ? c.f.slice() : gtPower(tn, c); }
  function gtName(c) { return c.k === 'f' ? c.nm : GT_NOTES[c.r] + '5'; }
  function gtDesc(fr) { var o = []; for (var s = 0; s < 6; s++) if (fr[s] >= 0) o.push((6 - s) + '번줄 ' + (fr[s] ? fr[s] + '프렛' : '개방')); return o.join(' · ') || '치는 줄 없음'; }
  function gtTab(fr, tn) { // 탭 악보 모양: 위가 가는 줄(1번), 아래가 굵은 줄(6번). 안 치는 줄은 줄만 보여요
    var open = gtOpen(tn), h = '<span class="gt-tab" role="img" aria-label="' + esc(gtDesc(fr)) + '">';
    for (var s = 5; s >= 0; s--) h += '<span class="gt-r"><i>' + (s === 5 && open[s] === 4 ? 'e' : GT_NOTES[open[s]]) + '</i><b>' + (fr[s] >= 0 ? '<span>' + fr[s] + '</span>' : '') + '</b></span>';
    return h + '</span>';
  }
  function gtChordHtml(c, tn) {
    var fr = gtFrets(tn, c), nm = gtName(c);
    return '<li class="gt-c' + (c.t ? ' sec' : '') + '">' + (c.t ? '<em class="gt-sec">' + esc(c.t) + '</em>' : '') + '<b class="gt-nm">' + esc(nm || '—') + '</b>' + gtTab(fr, tn) + '<small class="gt-bt">' + c.b + '박' + (c.m ? ' · P.M.' : '') + '</small></li>';
  }
  function gtParse(o) {
    if (o.sg !== undefined && !bdStr(o.sg, 40)) return null;
    var tn = o.tn === undefined ? 'std' : o.tn; if (typeof tn !== 'string' || !Object.prototype.hasOwnProperty.call(GT_TUN, tn)) return null;
    var bp = o.bp === undefined ? 0 : o.bp; if (bp !== 0 && !bdInt(bp, 40, 240)) return null;
    var cp = o.cp === undefined ? 0 : o.cp; if (!bdInt(cp, 0, 9)) return null;
    if (!Array.isArray(o.c) || o.c.length < 1 || o.c.length > GT_MAX) return null;
    var cs = [], i, c, b, m, t, x;
    for (i = 0; i < o.c.length; i++) {
      c = o.c[i]; if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
      b = c.b === undefined ? 4 : c.b; m = c.m === undefined ? 0 : c.m; t = c.t === undefined ? '' : c.t;
      if (!bdInt(b, 1, 8) || (m !== 0 && m !== 1) || !bdStr(t, 10)) return null;
      if (c.f !== undefined) {
        if (!Array.isArray(c.f) || c.f.length !== 6 || !c.f.every(function (v) { return bdInt(v, -1, 24); }) || !c.f.some(function (v) { return v >= 0; }) || (c.nm !== undefined && !bdStr(c.nm, 8))) return null;
        x = { k: 'f', f: c.f.slice(), nm: c.nm || '', b: b, m: m, t: t };
      } else {
        var s = c.s === undefined ? 6 : c.s, n = c.n === undefined ? 3 : c.n;
        if (!bdInt(c.r, 0, 11) || (s !== 6 && s !== 5 && s !== 4) || (n !== 2 && n !== 3)) return null;
        x = { k: 'p', r: c.r, s: s, n: n, b: b, m: m, t: t };
      }
      cs.push(x);
    }
    return { sg: o.sg || '', tn: tn, bp: bp, cp: cp, c: cs };
  }
  // 입력칸의 프렛 글자 → 숫자. 'x'·빈칸 = 안 침(-1), 0~24 = 프렛, 그 밖은 null(잘못된 입력)
  function gtFretIn(v) { v = String(v == null ? '' : v).trim().toLowerCase(); if (v === '' || v === 'x') return -1; return /^\d{1,2}$/.test(v) && +v <= 24 ? +v : null; }
  function gtFormChord(c) { // 입력 상태의 코드 하나 → 저장 모양(잘못된 칸은 null)
    var base = { b: c.b, m: c.m ? 1 : 0, t: (c.t || '').trim() };
    if (c.k === 'f') { var f = c.f.map(gtFretIn); if (f.some(function (v) { return v === null; }) || !f.some(function (v) { return v >= 0; })) return null; return Object.assign({ k: 'f', f: f, nm: (c.nm || '').trim() }, base); }
    return Object.assign({ k: 'p', r: c.r, s: c.s, n: c.n }, base);
  }
  function gtPack(o) {
    var x = {}, sg = o.sg.trim(); if (sg) x.sg = sg.slice(0, 40);
    x.tn = o.tn; var bp = parseInt(o.bp, 10); if (bp) x.bp = bp; if (o.cp) x.cp = o.cp;
    x.c = o.c.map(function (c) {
      var q = gtFormChord(c) || { k: 'p', r: 0, s: 6, n: 3, b: 4, m: 0, t: '' }, e = q.k === 'f' ? { f: q.f } : { r: q.r };
      if (q.k === 'f') { if (q.nm) e.nm = q.nm; } else { if (q.s !== 6) e.s = q.s; if (q.n !== 3) e.n = q.n; }
      if (q.b !== 4) e.b = q.b; if (q.m) e.m = 1; if (q.t) e.t = q.t; return e;
    });
    return x;
  }
  function gtCheck(o) {
    var bp = o.bp.trim(); if (bp && !(/^\d{2,3}$/.test(bp) && +bp >= 40 && +bp <= 240)) return 'BPM 은 40~240 사이 숫자로 적어 주세요(비워 둬도 돼요).';
    if (!o.c.length) return '코드를 한 개 이상 넣어 주세요. 위의 빠른 입력이나 아래 버튼으로 추가할 수 있어요.';
    if (o.c.length > GT_MAX) return '코드는 최대 ' + GT_MAX + '개까지 넣을 수 있어요.';
    for (var i = 0; i < o.c.length; i++) if (!gtFormChord(o.c[i])) return '코드 ' + (i + 1) + ': 프렛은 x(안 침) 또는 0~24 숫자로 적고, 치는 줄이 하나는 있어야 해요.';
    return '';
  }
  function gtBlankChord(k, like) {
    var l = like && like.k === 'p' ? like : null;
    return k === 'f' ? { k: 'f', f: ['x', 'x', 'x', 'x', 'x', 'x'], nm: '', b: 4, m: 0, t: '' } : { k: 'p', r: 4, s: l ? l.s : 6, n: l ? l.n : 3, b: l ? l.b : 4, m: 0, t: '' };
  }
  function gtBlank(p) {
    if (!p) return { sg: '', tn: 'std', cp: 0, bp: '', c: [] };
    return { sg: p.sg, tn: p.tn, cp: p.cp, bp: p.bp ? String(p.bp) : '', c: p.c.map(function (c) { return c.k === 'f' ? { k: 'f', f: c.f.map(function (v) { return v < 0 ? 'x' : String(v); }), nm: c.nm, b: c.b, m: c.m, t: c.t } : { k: 'p', r: c.r, s: c.s, n: c.n, b: c.b, m: c.m, t: c.t }; }) };
  }
  // 빠른 입력: 'E5 G5 A5 | C5' 같은 글자 → 파워코드 목록. 알 수 없는 조각은 bad 로 돌려줘요(Em 처럼 파워코드가 아닌 것 포함).
  function gtBulk(text, s) {
    var base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, ok = [], bad = [];
    String(text || '').split(/[\s,|]+/).forEach(function (w) {
      if (!w) return; var m = /^([A-Ga-g])([#♯b♭]?)5?$/.exec(w);
      if (!m) { bad.push(w); return; }
      ok.push({ k: 'p', r: gtMod(base[m[1].toUpperCase()] + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] ? -1 : 0)), s: s, n: 3, b: 4, m: 0, t: '' });
    });
    return { ok: ok, bad: bad };
  }
  function gtPrev(c, tn) { var q = gtFormChord(c); if (!q) return '<span class="gt-bad">프렛을 확인해 주세요(x 또는 0~24, 치는 줄 1개 이상)</span>'; var fr = gtFrets(tn, q); return gtTab(fr, tn) + '<span>' + esc(gtName(q) || '이름 없음') + ' · ' + esc(gtDesc(fr)) + '</span>'; }
  function gtPrevShow(o, i) { var el = $('gt-comp') && $('gt-comp').querySelector('.gt-pv[data-s="' + i + '"]'); if (el && o.c[i]) el.innerHTML = gtPrev(o.c[i], o.tn); }
  function gtPrevAll(o) { o.c.forEach(function (c, i) { gtPrevShow(o, i); }); }
  function gtOpts(list, sel) { return list.map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(sel) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
  function gtRowHtml(c, i, n, tn) {
    var h = '<fieldset class="pt-sl gt-row"><legend>코드 ' + (i + 1) + '</legend><div class="pt-or"><select class="pt-sel" data-f="k" data-s="' + i + '" aria-label="코드 ' + (i + 1) + ' 종류">' + gtOpts([['p', '파워코드'], ['f', '직접 입력(탭)']], c.k) + '</select>';
    if (c.k === 'f') {
      h += '<input class="pt-in gt-nmi" data-f="nm" data-s="' + i + '" maxlength="8" placeholder="이름 (예: Em)" value="' + esc(c.nm) + '" aria-label="코드 ' + (i + 1) + ' 이름"></div>' +
        '<div class="gt-fr" role="group" aria-label="코드 ' + (i + 1) + ' 프렛 (낮은 줄부터, 안 치면 x)">' + c.f.map(function (v, q) {
          return '<label><span>' + (6 - q) + '번</span><input class="pt-in" data-f="fr" data-s="' + i + '" data-q="' + q + '" maxlength="2" autocomplete="off" inputmode="text" value="' + esc(v) + '" aria-label="코드 ' + (i + 1) + ' ' + (6 - q) + '번줄 프렛"></label>';
        }).join('') + '</div>';
    } else {
      h += '<select class="pt-sel" data-f="r" data-s="' + i + '" aria-label="코드 ' + (i + 1) + ' 루트 음">' + gtOpts(GT_NOTES.map(function (x, k) { return [k, x]; }), c.r) + '</select>' +
        '<select class="pt-sel" data-f="s" data-s="' + i + '" aria-label="코드 ' + (i + 1) + ' 루트 줄">' + gtOpts([[6, '6번줄 루트'], [5, '5번줄 루트'], [4, '4번줄 루트']], c.s) + '</select>' +
        '<select class="pt-sel" data-f="n" data-s="' + i + '" aria-label="코드 ' + (i + 1) + ' 음 개수">' + gtOpts([[2, '2음 (근음·5도)'], [3, '3음 (+옥타브)']], c.n) + '</select></div>';
    }
    h += '<div class="pt-or"><select class="pt-sel" data-f="b" data-s="' + i + '" aria-label="코드 ' + (i + 1) + ' 박 수">' + gtOpts([1, 2, 3, 4, 5, 6, 7, 8].map(function (x) { return [x, x + '박']; }), c.b) + '</select>' +
      '<label class="gt-pm"><input type="checkbox" data-f="m" data-s="' + i + '"' + (c.m ? ' checked' : '') + '> 뮤트(P.M.)</label>' +
      '<input class="pt-in gt-sc" data-f="t" data-s="' + i + '" maxlength="10" placeholder="구간 (예: 인트로)" value="' + esc(c.t) + '" aria-label="코드 ' + (i + 1) + ' 구간 이름"></div>' +
      '<div class="gt-pv" data-s="' + i + '">' + gtPrev(c, tn) + '</div>' +
      '<div class="pt-sa">' + (i > 0 ? '<button type="button" class="pt-lk" data-act="cup" data-s="' + i + '">위로</button>' : '') + (i < n - 1 ? '<button type="button" class="pt-lk" data-act="cdn" data-s="' + i + '">아래로</button>' : '') +
      (n < GT_MAX ? '<button type="button" class="pt-lk" data-act="cdup" data-s="' + i + '">복제</button>' : '') + '<button type="button" class="pt-lk" data-act="cdel" data-s="' + i + '">삭제</button></div></fieldset>';
    return h;
  }
  function gtForm(o) {
    return '<div class="bd-meta"><label class="pt-fl">원곡 · 출처 (선택)<input class="pt-in" data-f="sg" maxlength="40" placeholder="예: 곡 제목 – 아티스트" value="' + esc(o.sg) + '"></label>' +
      '<label class="pt-fl">튜닝<select class="pt-sel" data-f="tn">' + gtOpts(Object.keys(GT_TUN).map(function (k) { return [k, GT_TUN[k].l]; }), o.tn) + '</select></label>' +
      '<label class="pt-fl">카포<select class="pt-sel" data-f="cp">' + gtOpts([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (k) { return [k, k ? k + '프렛' : '없음']; }), o.cp) + '</select></label>' +
      '<label class="pt-fl">BPM (선택)<input class="pt-in" data-f="bp" inputmode="numeric" maxlength="3" placeholder="예: 120" value="' + esc(o.bp) + '"></label></div>' +
      '<div class="gt-bulk"><label class="pt-fl" for="gt-bulk">파워코드 빠른 입력 <small>E5 G5 A5 | C5 처럼 띄어 쓰거나 쉼표·| 로 나눠요 (♯은 #, ♭은 b)</small></label>' +
      '<div class="pt-or"><input class="pt-in" id="gt-bulk" data-enter="bulk" autocomplete="off" placeholder="E5 G5 A5 C5"><select class="pt-sel" id="gt-bs" aria-label="빠른 입력 루트 줄">' + gtOpts([[6, '6번줄 루트'], [5, '5번줄 루트']], 6) + '</select><button type="button" class="pt-lk" data-act="bulk">코드 추가</button></div></div>' +
      '<div class="gt-cl">' + (o.c.length ? o.c.map(function (c, i) { return gtRowHtml(c, i, o.c.length, o.tn); }).join('') : '<p class="pt-sum">아직 코드가 없어요. 위의 빠른 입력이나 아래 버튼으로 추가해 보세요. 파워코드는 루트 음과 줄만 고르면 프렛이 자동으로 계산돼요.</p>') + '</div>' +
      '<div class="pt-sa"><button type="button" class="pt-lk" data-act="addp">+ 파워코드</button><button type="button" class="pt-lk" data-act="addf">+ 직접 입력 코드(탭)</button></div>';
  }
  // 입력칸 하나가 바뀌었을 때: 0 = 해당 없음, 1 = 상태만 갱신(다시 그리지 않음), 2 = 구조가 바뀌어 폼을 다시 그려야 함
  function gtInput(o, t) {
    var f = t.getAttribute('data-f'), i = +t.getAttribute('data-s'), c = o.c[i], v = t.value;
    if (f === 'sg') { o.sg = v; return 1; }
    if (f === 'bp') { o.bp = v; return 1; }
    if (f === 'cp') { o.cp = parseInt(v, 10) || 0; return 1; }
    if (f === 'tn') { if (Object.prototype.hasOwnProperty.call(GT_TUN, v)) o.tn = v; gtPrevAll(o); return 1; }
    if (!c) return 0;
    if (f === 'k') { var nk = gtBlankChord(v === 'f' ? 'f' : 'p', c); nk.b = c.b; nk.m = c.m; nk.t = c.t; o.c[i] = nk; return 2; }
    if (f === 'r') c.r = gtMod(parseInt(v, 10) || 0);
    else if (f === 's') c.s = [4, 5, 6].indexOf(parseInt(v, 10)) >= 0 ? parseInt(v, 10) : 6;
    else if (f === 'n') c.n = parseInt(v, 10) === 2 ? 2 : 3;
    else if (f === 'nm') c.nm = v;
    else if (f === 'fr') { var q = +t.getAttribute('data-q'); if (q >= 0 && q < 6) c.f[q] = v; }
    else if (f === 'b') c.b = Math.max(1, Math.min(8, parseInt(v, 10) || 4));
    else if (f === 'm') c.m = t.checked ? 1 : 0;
    else if (f === 't') c.t = v;
    else return 0;
    gtPrevShow(o, i); return 1;
  }
  function gtAct(o, act, a) {
    var i = +a.getAttribute('data-s'), last = o.c[o.c.length - 1], arr = o.c;
    if (act === 'addp' || act === 'addf') { if (arr.length >= GT_MAX) { bdMsg(GUITAR, '코드는 최대 ' + GT_MAX + '개까지 넣을 수 있어요.'); return false; } arr.push(gtBlankChord(act === 'addf' ? 'f' : 'p', last)); return true; }
    if (act === 'cdel') { if (arr[i]) arr.splice(i, 1); return true; }
    if (act === 'cup') { if (i > 0 && arr[i]) { var u = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = u; } return true; }
    if (act === 'cdn') { if (arr[i + 1]) { var d = arr[i]; arr[i] = arr[i + 1]; arr[i + 1] = d; } return true; }
    if (act === 'cdup') { if (arr[i] && arr.length < GT_MAX) arr.splice(i + 1, 0, JSON.parse(JSON.stringify(arr[i]))); return true; }
    if (act === 'bulk') {
      var inp = $('gt-bulk'), sel = $('gt-bs'), r = gtBulk(inp ? inp.value : '', sel && sel.value === '5' ? 5 : 6);
      if (r.bad.length) { bdMsg(GUITAR, '알 수 없는 코드: ' + r.bad.slice(0, 5).join(', ') + ' — 파워코드는 E5 · F#5 · Bb5 처럼 적어 주세요. Em 같은 일반 코드는 아래 \'직접 입력\'으로 넣어 주세요.'); return false; }
      if (!r.ok.length) { bdMsg(GUITAR, '추가할 코드를 입력해 주세요. 예: E5 G5 A5 C5'); if (inp) inp.focus(); return false; }
      if (arr.length + r.ok.length > GT_MAX) { bdMsg(GUITAR, '코드는 최대 ' + GT_MAX + '개까지 넣을 수 있어요. (지금 ' + arr.length + '개, 추가하려는 코드 ' + r.ok.length + '개)'); return false; }
      r.ok.forEach(function (c) { arr.push(c); }); if (inp) inp.value = ''; return true;
    }
    return false;
  }
  function gtBody(p) {
    var names = p.c.map(gtName).filter(Boolean);
    return (p.sg ? '<p class="gt-sg">♪ ' + esc(p.sg) + '</p>' : '') +
      (names.length ? '<p class="gt-prog" aria-label="코드 진행">' + names.map(esc).join(' → ') + '</p>' : '') +
      '<ol class="gt-cs" aria-label="코드 악보">' + p.c.map(function (c) { return gtChordHtml(c, p.tn); }).join('') + '</ol>';
  }
  function gtBadge(p) { return '<span class="pt-st">' + [GT_TUN[p.tn].n + ' 튜닝', p.cp ? '카포 ' + p.cp : '', p.bp ? p.bp + ' BPM' : ''].filter(Boolean).join(' · ') + '</span>'; }
  var GUITAR = bdDefine({
    id: 'guitar', key: 'gt', hash: 'guitar', view: 'guitar-view', box: 'gt-box', title: '기타 연주', ds: GT_DS,
    lead: '내가 친 <b>기타 악보</b>를 올려 보세요. <b>파워코드</b>는 루트 음과 줄만 고르면 프렛이 자동으로 계산되고, 일반 코드는 프렛을 직접 적어 탭 악보로 보여 줘요. 내가 올린 <b>연주 영상(유튜브 링크)</b>도 함께 붙여 모두와 공유할 수 있고, <b>추천</b>을 많이 받은 글이 위로 올라가요.',
    newBtn: '악보 올리기', newTitle: '기타 악보 올리기', editTitle: '기타 악보 수정', tiPh: '예: 이환 BGM 파워코드 버전', dsLabel: '설명 · 연주 팁', dsPh: '코드를 어떻게 넣었는지, 연주 방법(스트로크·뮤트), 난이도 등을 적어 주세요.',
    jail: '추천이 낮아 가려진 악보예요. 눌러서 보기', empty: '아직 올라온 악보가 없어요. 첫 악보를 올려 보세요!', emptyFilter: '조건에 맞는 악보가 없어요. 분류를 바꿔 보세요.', fltLabel: '분류',
    flt: [{ k: 'all', t: '전체' }, { k: 'std', t: '표준 튜닝', f: function (p) { return p.tn === 'std'; } }, { k: 'drop', t: '드롭 튜닝', f: function (p) { return p.tn === 'dropd' || p.tn === 'dropc'; } }, { k: 'vid', t: '영상 있음', f: function (p) { return p.y.length > 0; } }],
    parse: gtParse, pack: gtPack, check: gtCheck, blank: gtBlank, form: gtForm, input: gtInput, act: gtAct, badge: gtBadge, body: gtBody
  });
