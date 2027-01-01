  // ── 유틸리티 게시판 공용 모듈 (연주 · 핑크퍼스) ──
  // 파티 구성 게시판(parties/board.js)과 같은 규칙을 글 종류만 바꿔 다시 쓰는 틀이에요: 추천·비추천, 댓글, 내 글 수정·삭제, '#<게시판>-<글 번호>' 바로가기,
  // 저장 여부가 불확실할 때 같은 작업 번호로 다시 보내기(중복 방지), 낡은 응답 무시, 쓰기 불가(읽기 전용) 안내를 똑같이 따릅니다.
  // 글 = 코멘트 서버의 게시판 칸(B.id)에 올라가는 암호화된 JSON  { v:1, ti:'제목', ds:'설명', y:[[유튜브ID, 이름], …(최대 2)], …게시판별 필드 }
  // 게시판은 설정 객체(bdDefine)로 만들어요 — 아래 '설정' 항목만 채우면 화면·저장·검증은 이 파일이 맡아요.
  //   id/key/view/box  게시판 ID(서버 칸) · DOM 접두사 · 화면 section id · 본문 div id        lead/newTitle/editTitle/newBtn/tiPh/dsLabel/dsPh/jail/empty  문구
  //   flt:[{k,t,f(p),x}]  분류 칩(첫 번째가 '전체'. x:true 인 칩은 다른 칩과 함께 고를 수 있는 추가 조건 — 예: '영상 있음')   xs:[{k,t,cmp(a,b)}]  추가 정렬                ds  설명 최대 글자 수
  //   parse(raw)→필드|null   pack(o)→저장할 필드   check(o)→오류 문구('' 이면 통과)   blank(p)→입력 상태   form(o)→입력칸 HTML   input(o,t)→0|1|2   act(o,act,a)→다시 그릴지
  //   badge(p)→머리말 옆 표시 HTML   body(p)→본문 HTML
  // 스타일은 파티 게시판의 pt-* 를 그대로 씁니다(.pt-view 아래). 글 하나는 암호문 4000자 이하라 JSON 이 UTF-8 로 2900바이트를 넘을 수 없어요(한글 약 950자).
  var BD = { all: {}, ids: [] }, BD_BYTES = 2900, BD_TI = 40, BD_YT = 2, BD_YL = 24, BD_RP = 300, BD_PAGE = 15, BD_GAP = 8000;
  function bdYid(u) { u = String(u == null ? '' : u).trim(); return /^[A-Za-z0-9_-]{11}$/.test(u) ? u : ytId(u); }
  function bdInt(v, lo, hi) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= lo && v <= hi; }
  function bdStr(v, max) { return typeof v === 'string' && v.length <= max; }
  function bdMsg(B, t, ok) { var m = $(B.key + '-msg'); if (m) { m.className = 'cm-msg' + (ok ? ' ok' : ''); m.textContent = t; } }
  function bdCanWrite() { return !!(CM.db && CM.uid && CM.can !== false && !CM.noWrite); }
  function bdReady(B) { return CM.be === 'gh' ? B.S.ready : CM.ready; }
  function bdRows(B) {
    var out = [];
    if (CM.be === 'gh') (CM.cache[B.id] || []).forEach(function (it) { if (cmValid(it) && it.k === B.id) out.push({ u: it.u || '?', it: it }); });
    else Object.keys(CM.docs).forEach(function (u) { CM.docs[u].forEach(function (it) { if (it.k === B.id) out.push({ u: u, it: it }); }); });
    return out;
  }
  // 글 본문(복호화한 문자열) → 화면용 객체. 모양이 약속과 다르면 null(그 글은 목록에서 빠짐). 알 수 없는 필드는 버려서 저장된 내용이 화면 코드를 흔들 수 없게 해요.
  function bdParse(B, t) {
    if (typeof t !== 'string') return null; var o; try { o = JSON.parse(t); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== 1 || typeof o.ti !== 'string' || typeof o.ds !== 'string') return null;
    var y = [], i, q;
    if (o.y !== undefined) {
      if (!Array.isArray(o.y) || o.y.length > BD_YT) return null;
      for (i = 0; i < o.y.length; i++) { q = o.y[i]; if (!Array.isArray(q) || typeof q[0] !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(q[0])) return null; y.push([q[0], typeof q[1] === 'string' ? q[1].slice(0, BD_YL) : '']); }
    }
    var x = B.parse(o); if (!x) return null;
    x.ti = o.ti.slice(0, BD_TI); x.ds = o.ds.slice(0, B.ds); x.y = y.slice(0, B.maxVideos); return x;
  }
  // 입력 상태 → 저장할 JSON 객체(검증은 check 가 따로). 입력하는 동안 용량 표시에도 같은 함수를 써요.
  function bdPack(B, o) {
    var x = { v: 1, ti: o.ti.trim(), ds: o.ds.replace(/\r\n/g, '\n').trim() }, y = [];
    o.y.forEach(function (q) { var id = bdYid(q.u); if (id && !y.some(function (z) { return z[0] === id; })) y.push([id, q.l.trim().slice(0, BD_YL)]); });
    if (y.length) x.y = y.slice(0, B.maxVideos);
    var r = B.pack(o); Object.keys(r).forEach(function (k) { x[k] = r[k]; }); return x;
  }
  function bdSize(B, o) { try { return cmEnc8(JSON.stringify(bdPack(B, o))).length; } catch (e) { return 0; } }
  function bdCap(B) {
    var c = $(B.key + '-cap'), o = B.S.comp; if (!c || !o) return;
    var n = bdSize(B, o); c.textContent = '용량 ' + n + ' / ' + BD_BYTES + ' 바이트'; c.classList.toggle('over', n > BD_BYTES);
  }
  function bdYtState(o) { return (o && o.y ? o.y : []).map(function (q) { return { u: q.u, l: q.l }; }); }
  function bdVids(p) {
    if (!p.y.length) return '';
    return '<div class="bd-yts">' + p.y.map(function (v) {
      return '<span class="bd-yt"><button type="button" class="bd-ytb" data-act="yt" data-id="' + esc(v[0]) + '" data-t="' + esc(v[1] || p.ti) + '"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>' + esc(v[1] || '영상 보기') + '</button>' +
        '<a class="pt-lk" href="https://www.youtube.com/watch?v=' + esc(v[0]) + '" target="_blank" rel="noopener noreferrer">YouTube 에서 열기</a></span>';
    }).join('') + '</div>';
  }

  function bdFrame(B) {
    var k = B.key, srt = [['up', '추천순'], ['new', '최신순'], ['old', '오래된순']].concat(B.xs.map(function (x) { return [x.k, x.t]; }));
    return '<p class="pt-lead">' + B.lead + ' 닉네임은 <b>감정사#0000000</b>로 자동 정해져요. 글은 암호화되어 저장되지만 암호 키가 페이지 코드에 들어 있어 <b>비밀은 아니에요</b>. 삭제해도 저장소의 이전 기록에는 한동안 남을 수 있어요.</p>' +
      '<div class="pt-tb">' + (B.flt.length > 1 ? '<div class="pt-chips" id="' + k + '-flt" role="group" aria-label="' + esc(B.fltLabel) + '">' + B.flt.map(function (f) { return '<button type="button" class="gal-chip' + (f.x ? ' fx' : '') + '" data-act="flt" data-f="' + f.k + '">' + esc(f.t) + '</button>'; }).join('') + '</div>' : '<span></span>') +
      '<div class="pt-chips" id="' + k + '-srt" role="group" aria-label="정렬">' + srt.map(function (s) { return '<button type="button" class="pt-sb" data-act="srt" data-s="' + s[0] + '">' + esc(s[1]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="pt-tb2"><button type="button" class="cm-refresh" id="' + k + '-refresh" data-act="refresh" aria-label="새로고침"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/></svg><span>새로고침</span></button><button type="button" class="pt-newb" id="' + k + '-new" data-act="new">' + esc(B.newBtn) + '</button></div>' +
      '<p class="pt-sum" id="' + k + '-sum" role="status" aria-live="polite"></p><div id="' + k + '-comp"></div><ul class="pt-list" id="' + k + '-list"></ul><button type="button" class="pt-more" id="' + k + '-more" data-act="more" hidden></button>';
  }
  function bdBlank(B, p) {
    var o = B.blank(p || null);
    o.id = null; o.ti = p ? p.ti : ''; o.ds = p ? p.ds : '';
    o.y = Array.from({length:B.maxVideos}, function (_, i) { var v = p && p.y[i]; return { u: v ? 'https://youtu.be/' + v[0] : '', l: v ? v[1] : '' }; });
    return o;
  }
  function bdFormHtml(B, o) {
    var k = B.key;
    return '<div class="pt-form" role="group" aria-labelledby="' + k + '-fh"><h3 id="' + k + '-fh">' + esc(o.id ? B.editTitle : B.newTitle) + '</h3>' +
      (CM.keyVol ? '<p class="cm-msg cm-warn" role="note">이 브라우저는 작성 키를 저장하지 못해요. 올린 글은 새로고침하면 <b>내 글로 수정·삭제할 수 없어요</b>. 사이트 데이터 저장을 허용한 뒤 올려 주세요.</p>' : '') +
      '<label class="pt-fl">제목<input class="pt-in" id="' + k + '-ti" maxlength="' + BD_TI + '" placeholder="' + esc(B.tiPh) + '" value="' + esc(o.ti) + '"></label>' +
      B.form(o) +
      '<fieldset class="pt-sl bd-yf"><legend>영상' + (B.upload ? '' : ' 링크') + ' (선택, 최대 ' + B.maxVideos + '개)</legend>' +
      (o.file || o.clip ? '<div>'+esc(o.file ? o.file.name : '등록된 영상')+' <button type="button" class="pt-lk" data-act="unclip">삭제</button></div>' : o.y.map(function (q, i) {
        return '<div class="pt-or"><input class="pt-in bd-yu" data-f="yu" data-o="' + i + '" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…" value="' + esc(q.u) + '" aria-label="영상 링크 ' + (i + 1) + '">' +
          '<input class="pt-in bd-yl" data-f="yl" data-o="' + i + '" maxlength="' + BD_YL + '" placeholder="이름(선택)" value="' + esc(q.l) + '" aria-label="영상 ' + (i + 1) + ' 이름">' + '</div>';
      }).join('') + (B.upload ? B.upload : '<small class="bd-yh">YouTube 링크만 올릴 수 있어요. 영상 파일은 올릴 수 없으니, 유튜브에 올린 뒤 그 링크를 붙여 주세요.</small>')) + '</fieldset>' +
      '<label class="pt-fl">' + esc(B.dsLabel) + ' <small id="' + k + '-dcnt">' + o.ds.length + ' / ' + B.ds + '</small><textarea class="pt-ta" id="' + k + '-dsi" maxlength="' + B.ds + '" rows="5" placeholder="' + esc(B.dsPh) + '">' + esc(o.ds) + '</textarea></label>' +
      '<div class="pt-bar"><span class="pt-me">내 닉네임 <b>' + esc(CM.uid ? cmNick(CM.uid) : '') + '</b></span><span class="bd-cap" id="' + k + '-cap" aria-live="off"></span><span><button type="button" class="pt-lk" data-act="cancel">취소</button> <button type="button" class="cm-go" id="' + k + '-go" data-act="submit">' + (o.id ? '저장' : '올리기') + '</button></span></div><p class="cm-msg" id="' + k + '-msg" role="status"></p></div>';
  }
  // 입력 폼을 다시 그릴 때(코드 추가·삭제처럼 구조가 바뀔 때) 키보드 초점이 있던 칸을 같은 자리에서 되찾아 줘요.
  function bdFocusKey(el) {
    if (!el || !el.getAttribute) return '';
    if (el.id) return '#' + el.id;
    var s = '', f = el.getAttribute('data-f'), a = el.getAttribute('data-act');
    ['data-f', 'data-act', 'data-s', 'data-o', 'data-q'].forEach(function (n) { var v = el.getAttribute(n); if (v !== null) s += '[' + n + '="' + v + '"]'; });
    return f || a ? s : '';
  }
  function bdCatSig() { return store.length + ':' + store.map(function (c) { return c.id; }).join(','); }
  function bdCompShow(B, keep) {
    var c = $(B.key + '-comp'); if (!c) return;
    B.S.catSig = bdCatSig();
    var ae = document.activeElement, fk = keep && ae && c.contains(ae) ? bdFocusKey(ae) : '';
    c.innerHTML = B.S.comp ? bdFormHtml(B, B.S.comp) : '';
    bdCap(B);
    if (fk) { var el = null; try { el = c.querySelector(fk); } catch (e) {} if (el && el.focus) el.focus(); }
  }

  function bdPostHtml(B, x, rank, kids, T) {
    var it = x.r.it, id = it.i, mine = CM.uid && x.r.u === CM.uid, up = it.up || [], dn = it.dn || [], vid = CM.uid ? CM.uid.slice(0, 12) : '', S = B.S;
    var my = up.indexOf(vid) >= 0, myd = dn.indexOf(vid) >= 0, canW = bdCanWrite(), gh = CM.be === 'gh';
    var ds = x.p.ds, long = ds.length > 180 || ds.split('\n').length > 5, ex = S.more[id];
    var ks = kids.filter(function (k) { return k.it.g !== 1; }), nk = kids.filter(function (k) { return !k.it.g; }).length, o = S.open[id]; // 관리자가 지운 댓글(g:2)은 '수감된 댓글입니다.'로 남기고, 개수에는 세지 않음
    if (dn.length >= 10 && !S.jail[id]) return '<li class="pt-post pt-jailed" data-i="' + esc(id) + '"><button type="button" class="pt-jail" data-act="jail" data-i="' + esc(id) + '">' + esc(B.jail) + '</button></li>';
    var h = '<li class="pt-post' + (mine ? ' mine' : '') + (dn.length >= 10 ? ' pt-opened' : '') + '" data-i="' + esc(id) + '">' + (B.cover ? B.cover(x.p,it) : '') + '<div class="pt-hd"><h3>' + (rank ? '<span class="pt-top">추천 TOP ' + rank + '</span>' : '') + esc(x.p.ti) + '</h3>' + (B.badge ? B.badge(x.p) : '') + '</div>' +
      '<p class="pt-by"><b>' + esc(cmNick(x.r.u)) + '</b>' + (mine ? '<em>나</em>' : '') + '<time>' + esc(cmTime(it)) + '</time></p>' +
      B.body(x.p) + bdVids(x.p) +
      (ds ? '<p class="pt-ds' + (long && !ex ? ' clamp' : '') + '">' + esc(ds) + '</p>' + (long ? '<button type="button" class="pt-lk" data-act="mo" data-i="' + esc(id) + '">' + (ex ? '접기' : '더 보기') + '</button>' : '') : '') +
      '<div class="pt-ft">' + (gh ? (B.positiveOnly ? ['up'] : ['up','down']).map(function (d) {
        var on = d === 'up' ? my : myd, n = d === 'up' ? up.length : dn.length;
        return '<button type="button" class="pt-vt' + (d === 'down' ? ' dn' : '') + (on ? ' on' : '') + '" data-act="vote" data-v="' + d + '" data-i="' + esc(id) + '" data-why="' + (mine ? 'mine' : canW ? '' : 'off') + '"' + (mine || !canW ? ' aria-disabled="true"' : '') + ' aria-pressed="' + on + '">' + vtIc(d) + ' ' + (d === 'up' ? (B.reaction ? B.reaction(x.p) : '추천') : '비추천') + ' ' + n + '</button>';
      }).join('') : '') +
      (dn.length >= 10 ? '<button type="button" class="pt-lk" data-act="jail" data-i="' + esc(id) + '">다시 가리기</button>' : '') + '<button type="button" class="pt-ct' + (o ? ' on' : '') + '" data-act="rp" data-i="' + esc(id) + '">댓글 ' + nk + '</button>' +
      '<a class="pt-lk bd-perm" href="' + esc(rtHash(B.hash, id)) + '">링크</a>' +
      (mine ? (B.closed && B.closed() ? '' : '<button type="button" class="pt-lk" data-act="edit" data-i="' + esc(id) + '">수정</button>') + '<button type="button" class="pt-lk pt-del" data-act="del" data-u="' + esc(x.r.u) + '" data-i="' + esc(id) + '">삭제</button>' : cmAdm() ? '<button type="button" class="pt-lk pt-del pt-adm" data-act="del" data-adm="1" data-t="관리자 삭제" data-u="' + esc(x.r.u) + '" data-i="' + esc(id) + '" title="관리자 전용">관리자 삭제</button>' : '') + '</div>';
    if (o) {
      h += '<div class="pt-rpw"><ul class="pt-rps">' + ks.map(function (k) {
        var km = CM.uid && k.u === CM.uid;
        if (k.it.g) return '<li class="pt-rp pt-gone"><p class="pt-prison">' + CM_PRISON + '</p></li>';
        return '<li class="pt-rp"><div class="pt-rh"><b>' + esc(cmNick(k.u)) + '</b>' + (km ? '<em>나</em>' : '') + '<time>' + esc(cmTime(k.it)) + '</time>' + (km ? '<button type="button" class="pt-lk pt-del" data-act="rdel" data-u="' + esc(k.u) + '" data-i="' + esc(k.it.i) + '">삭제</button>' : cmAdm() ? '<button type="button" class="pt-lk pt-del pt-adm" data-act="rdel" data-adm="1" data-t="관리자 삭제" data-u="' + esc(k.u) + '" data-i="' + esc(k.it.i) + '" title="관리자 전용">관리자 삭제</button>' : '') + '</div><p>' + esc(T[k.it.i] == null ? '(읽을 수 없는 댓글)' : T[k.it.i]) + '</p></li>';
      }).join('') + '</ul>' + (canW ? '<textarea class="pt-ta pt-rta" data-i="' + esc(id) + '" maxlength="' + BD_RP + '" rows="2" placeholder="댓글을 남겨 보세요" aria-label="댓글 내용"' + (S.rb[id] ? ' disabled' : '') + '>' + esc(S.rd[id] || '') + '</textarea><div class="pt-bar"><span></span><button type="button" class="cm-go" data-act="rsub" data-i="' + esc(id) + '"' + (S.rb[id] ? ' disabled' : '') + '>댓글 남기기</button></div><p class="cm-msg" role="status"></p>' : '<p class="pt-sum">지금은 댓글을 남길 수 없어요.</p>') + '</div>';
    }
    return h + '</li>';
  }
  function bdList(B) {
    var k = B.key, S = B.S, box = $(k + '-list'), v = $(B.view); if (!box || !v || v.hidden) return;
    var flt = $(k + '-flt'), srt = $(k + '-srt'), SO = (S.sort === 'up' && CM.be !== 'gh') ? 'new' : S.sort; // 추천은 중계 서버 연결에서만 지원
    var ub = srt.querySelector('[data-s="up"]'); if (ub) ub.hidden = CM.be !== 'gh';
    if (flt) Array.prototype.forEach.call(flt.children, function (b) { var fk = b.getAttribute('data-f'), fd = B.flt.filter(function (g) { return g.k === fk; })[0], on = fd && fd.x ? !!S.fx[fk] : fk === S.flt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    Array.prototype.forEach.call(srt.children, function (b) { var on = b.getAttribute('data-s') === SO; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    if (B.update) B.update(B, SO);
    var nb = $(k + '-new'); if (nb) nb.hidden = !bdCanWrite() && bdReady(B);
    var sm = $(k + '-sum'), more = $(k + '-more');
    if (!bdReady(B)) { if (sm) sm.textContent = ''; box.innerHTML = '<li class="pt-empty">' + (S.failed || CM.failed ? '코멘트 서버에 연결하지 못했어요. 잠시 뒤 새로고침해 주세요.' : '불러오는 중…') + '</li>'; more.hidden = true; return; }
    var rows = bdRows(B), byId = {}, posts = [], kids = {}, tombs = [];
    rows.forEach(function (r) { byId[r.it.i] = r; });
    rows.forEach(function (r) { if (r.it.p) { if (byId[r.it.p]) (kids[r.it.p] = kids[r.it.p] || []).push(r); } else if (!r.it.g) posts.push(r); else if (r.it.g === 2) tombs.push({ r: r, gone: true }); }); // 관리자가 지운 글(g:2)은 '수감된 글입니다.' 자리로 남기고 개수에는 세지 않음
    var tok = ++S.tok;
    Promise.all(posts.map(function (r) { return cmOpen(r.it); })).then(function (tx) {
      if (tok !== S.tok) return;
      var list = [];
      posts.forEach(function (r, i) { var p = bdParse(B, tx[i]); if (p) { if (B.id==='customParty' && r.it.clip) p.y=[]; list.push({ r: r, p: p }); } });
      if (B.match) list = list.filter(function (x) { return B.match(B, x); });
      var all = list.length;
      var fo = B.flt.filter(function (f) { return !f.x && f.k === S.flt; })[0] || B.flt[0], fxOn = B.flt.filter(function (f) { return f.x && S.fx[f.k]; }), full = list;
      var tgOk = function (p, skip) { return fxOn.every(function (g) { return g === skip || g.f(p); }); };   // 켜 둔 추가 조건(영상 있음 등)을 모두 만족하는지(한 칩만 제외 가능)
      var cnt = function (f) { return list.filter(function (x) { return f.x ? ((!fo.f || fo.f(x.p)) && tgOk(x.p, f) && f.f(x.p)) : ((!f.f || f.f(x.p)) && tgOk(x.p)); }).length; };   // 칩 숫자 = 지금 고른 다른 조건과 함께 적용했을 때의 글 수
      if (flt) B.flt.forEach(function (f) { var b = flt.querySelector('[data-f="' + f.k + '"]'); if (b) b.innerHTML = esc(f.t) + '<span class="pt-n">' + cnt(f) + '</span>'; });
      list = list.filter(function (x) { return (!fo.f || fo.f(x.p)) && tgOk(x.p); });
      var xs = B.xs.filter(function (z) { return z.k === SO; })[0];
      list.sort(function (a, b) { var A = a.r.it, Bt = b.r.it; return xs ? (xs.cmp(a.p, b.p) || (Bt.t - A.t)) : SO === 'old' ? A.t - Bt.t : SO === 'new' ? Bt.t - A.t : ((Bt.up || []).length - (A.up || []).length) || (Bt.t - A.t); });
      var fid = S.focus, fi = -1;
      if (fid) {
        list.forEach(function (x, i) { if (x.r.it.i === fid) fi = i; });
        if (fi < 0 && full.some(function (x) { return x.r.it.i === fid; }) && (S.flt !== B.flt[0].k || fxOn.length)) { S.flt = B.flt[0].k; S.fx = {}; bdList(B); return; } // 링크로 온 글이 지금 분류에 가려져 있으면 분류를 풀어 보여 줌
        if (fi >= S.shown) S.shown = fi + 1;
      }
      var vis = list.slice(0, S.shown), lost = fid && !full.some(function (x) { return x.r.it.i === fid; });
      if (sm) sm.innerHTML = '올라온 글 <b>' + all + '개</b>' + ((S.flt !== B.flt[0].k || fxOn.length) ? ' · 지금 보기 <b>' + list.length + '개</b>' : '') + (lost ? ' · 찾는 글은 삭제되었거나 없어요. 전체 목록을 보여 드려요' : '');
      more.hidden = list.length <= S.shown; more.textContent = '더 보기 (' + (list.length - S.shown) + ')';
      var showT = S.flt === B.flt[0].k && !fxOn.length ? tombs : []; // 분류·조건을 건 동안에는 수감된 자리를 숨김
      if (!list.length && !showT.length) { box.innerHTML = '<li class="pt-empty">' + esc(all ? B.emptyFilter : B.empty) + '</li>'; return; }
      var need = []; vis.forEach(function (x) { if (S.open[x.r.it.i]) (kids[x.r.it.i] || []).forEach(function (kk) { if (!kk.it.g) need.push(kk); }); });
      Promise.all(need.map(function (kk) { return cmOpen(kk.it); })).then(function (rt) {
        if (tok !== S.tok) return;
        var T = {}; need.forEach(function (kk, i) { T[kk.it.i] = rt[i]; });
        var keep = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('pt-rta') && box.contains(document.activeElement) ? document.activeElement.getAttribute('data-i') : null;
        box.innerHTML = cmMergeTombs(vis, showT, SO, list.length <= S.shown).map(function (x, i) { return x.gone ? cmTombHtml(x) : bdPostHtml(B, x, SO === 'up' && (x.r.it.up || []).length > 0 && i < 3 ? i + 1 : 0, kids[x.r.it.i] || [], T); }).join('');
        if (S.focus && S.fdone !== S.focus) { var fe = box.querySelector('.pt-post[data-i="' + S.focus + '"]'); if (fe) { S.fdone = S.focus; fe.classList.add('pt-hit'); fe.setAttribute('tabindex', '-1'); fe.scrollIntoView({ block: 'center' }); try { fe.focus({ preventScroll: true }); } catch (e) {} } } else if (S.focus && S.fdone === S.focus) { var fh = box.querySelector('.pt-post[data-i="' + S.focus + '"]'); if (fh) fh.classList.add('pt-hit'); } // 늦게 도착한 새 목록으로 다시 그려도 강조는 유지(스크롤·포커스는 한 번만)
        if (keep) { var ta = box.querySelector('.pt-rta[data-i="' + keep + '"]'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
      });
    });
  }
  function bdFetch(B, force) {
    if (CM.be !== 'gh' || !CM.uid) return; // 중계 서버 연결이 끝나면 bdOnId 가 다시 불러요
    if (!force && Date.now() - B.S.fetchAt < 20000) return;
    B.S.fetchAt = Date.now();
    var b = $(B.key + '-refresh'); if (b) b.classList.add('busy');
    ghLoad(B.id, true, function (ok) { B.S.ready = ok || B.S.ready; B.S.failed = !ok && !B.S.ready; var b2 = $(B.key + '-refresh'); if (b2) b2.classList.remove('busy'); bdList(B); });
  }
  function bdOnId() { BD.ids.forEach(function (id) { var B = BD.all[id], v = $(B.view); if (v && !v.hidden) bdFetch(B, true); }); } // 작성 키 준비가 끝났을 때(core/relay-backend 가 부름)
  function bdAllList() { BD.ids.forEach(function (id) { bdList(BD.all[id]); }); }                                                          // 아티팩트 DB 가 바뀌었을 때
  function bdFocus(key, id) { BD.ids.forEach(function (i) { var S = BD.all[i].S; S.focus = i === key ? id : ''; if (!S.focus) S.fdone = ''; }); }
  function bdRender(key) {
    var B = BD.all[key]; if (!B) return;
    cmStart();
    var box = $(B.box); if (!box) return;
    if (!B.S.built) { B.S.built = true; box.innerHTML = bdFrame(B); if (B.init) B.init(B, box); }
    if (B.S.comp && B.catDep && B.S.catSig !== bdCatSig()) bdCompShow(B, true); // 캐릭터 데이터가 늦게 도착하면 쓰던 폼의 내용은 두고 선택지만 새로 만듦
    bdList(B); bdFetch(B, false);
  }

  function bdDone(B, er, form) {
    if (form !== undefined && B.S.comp !== form) return; // 다른 폼을 열었다면 그 폼에는 이전 글의 결과를 띄우지 않음
    if (er && er.code === 'invalid_argument') { CM.noWrite = true; bdMsg(B, '이 화면에서는 글을 남길 수 없어요.'); return; }
    if (er && (er.code === 'timeout' || er.code === 'net' || er.code === 'bad_body')) { bdMsg(B, '저장됐는지 확인하지 못했어요. 같은 내용으로 다시 누르면 중복 없이 저장돼요(새로고침해서 먼저 확인해도 좋아요).'); return; }
    if (er && er.code === 'cap_full') { bdMsg(B, '내가 남긴 글이 가득 찼어요. 이전 글을 지운 뒤 다시 올려 주세요.'); return; }
    if (er && er.code === 'gone') { bdMsg(B, '이미 삭제된 글이에요.'); return; }
    if (er && er.code === 'http') {
      var msg = { bad_video:'재생 가능한 MP4 또는 WebM 영상을 선택해 주세요.', too_large:'파일 용량이 너무 커요.', closed:'시즌 2 접수가 마감되었어요.', too_fast: '잠시 뒤에 다시 올려 주세요.', not_yours: '내가 쓴 글만 고치거나 지울 수 있어요.', gone: '이미 삭제된 글이에요.', full: '게시판이 가득 찼어요.', bad_item: '내용이 너무 길어요. 설명을 줄여 주세요.', rev: '다른 곳에서 먼저 수정됐어요. 쓰던 내용은 그대로 두었어요. 바뀐 내용을 확인한 뒤 다시 저장하면 지금 내용으로 저장돼요.' }[er.err];
      if (er.err === 'rev') ghSync(B.id);
      bdMsg(B, msg || (er.status === 429 ? '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.' : '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.')); return;
    }
    bdMsg(B, '저장에 실패했어요. 잠시 뒤 다시 시도해 주세요.');
  }
  function bdSubmit(B, btn) {
    if (B.closed && B.closed()) { bdMsg(B,'시즌 2 접수가 마감되었어요.'); return; }
    var o = B.S.comp, S = B.S; if (!o || !CM.db || !CM.uid) { bdMsg(B, '아직 서버에 연결되지 않았어요. 잠시 뒤 다시 시도해 주세요.'); return; }
    if (o.ti.trim().length < 2) { bdMsg(B, '제목을 2자 이상 적어 주세요.'); return; }
    if (o.y.length > B.maxVideos) { bdMsg(B, '영상은 최대 ' + B.maxVideos + '개까지 등록할 수 있어요.'); return; }
    var seen = {}, yi, yq;
    for (yi = 0; yi < o.y.length; yi++) {
      yq = o.y[yi]; if (!yq.u.trim()) continue;
      var yid = bdYid(yq.u); if (!yid) { bdMsg(B, '영상 ' + (yi + 1) + '번 링크가 YouTube 주소가 아니에요. youtu.be/… 또는 youtube.com/watch?v=… 형식으로 붙여 주세요.'); return; }
      if (seen[yid]) { bdMsg(B, '같은 영상을 두 번 넣을 수 없어요.'); return; } seen[yid] = 1;
    }
    var er = B.check(o); if (er) { bdMsg(B, er); return; }
    var txt = JSON.stringify(bdPack(B, o));
    if (cmEnc8(txt).length > BD_BYTES) { bdMsg(B, '글이 너무 길어요(최대 ' + BD_BYTES + '바이트). 설명이나 항목을 조금 줄여 주세요.'); return; }
    var wait = BD_GAP - (Date.now() - CM.last); if (wait > 0) { bdMsg(B, Math.ceil(wait / 1000) + '초 뒤에 다시 올릴 수 있어요.'); return; }
    btn.disabled = true; CM.last = Date.now();
    var form = o, old = null, tkey = o.id ? null : 'b|' + B.id + '|' + txt + (o.file ? '|'+o.file.size+'|'+o.file.lastModified : ''); // tkey: 새 글을 같은 내용으로 다시 올릴 때 같은 작업 번호를 쓰기 위한 열쇠(저장됐는데 응답만 잃은 경우 중복 방지)
    if (o.id) old = bdRows(B).filter(function (r) { return r.it.i === o.id && r.u === CM.uid; }).map(function (r) { return r.it; })[0];
    if (o.id && !old) { btn.disabled = false; bdMsg(B, '이미 삭제된 글이에요.'); return; }
    (o.id ? cmSeal(txt, o.id, B.id).then(function (s) { return { id: o.id, v: s.v, d: s.d }; }) : cmTryOp(tkey, txt, B.id)).then(function (s) {
      if (B.closed && B.closed()) throw {code:'http',err:'closed'};
      CM.plain[s.id + '.' + s.v] = txt;
      return o.id ? cmReplace(B.id, s.id, Object.assign({}, old, { v: s.v, d: s.d, e: Date.now() }),null,o.file,o.removeClip) : cmAdd(B.id, { i: s.id, k: B.id, t: Date.now(), v: s.v, d: s.d },null,o.file);
    }).then(function () { if (tkey) cmTryDone(tkey); if (S.comp === form) { S.comp = null; bdCompShow(B); } bdList(B); }, // 그 사이 다른 폼을 열었다면 그 폼은 그대로 둠
      function (e2) { CM.last = 0; if (S.comp !== form) return; btn.disabled = false; bdDone(B, e2, form); });
  }
  function bdFormIn(B, e) {
    var o = B.S.comp, t = e.target, k = B.key; if (!o || !t) return false;
    if (t.id === k + '-ti') { o.ti = t.value; bdCap(B); return true; }
    if (t.id === k + '-dsi') { o.ds = t.value; var c = $(k + '-dcnt'); if (c) c.textContent = t.value.length + ' / ' + B.ds; bdCap(B); return true; }
    var f = t.getAttribute && t.getAttribute('data-f');
    if (f === 'yu' || f === 'yl') { var q = o.y[+t.getAttribute('data-o')]; if (q) { q[f === 'yu' ? 'u' : 'l'] = t.value; bdCap(B); } return true; }
    var r = B.input(o, t); if (r === 2) bdCompShow(B, true); else if (r) bdCap(B); return !!r;
  }

  function bdDefine(B) {
    B.S = { sort: 'up', flt: B.flt[0].k, fx: {}, shown: BD_PAGE, open: {}, more: {}, jail: {}, rd: {}, vb: {}, rb: {}, comp: null, ready: false, failed: false, tok: 0, built: false, fetchAt: 0, ftok: 0, focus: '', fdone: '', catSig: '' };
    B.maxVideos = B.maxVideos || BD_YT;
    B.xs = B.xs || []; B.fltLabel = B.fltLabel || '분류';
    BD.all[B.id] = B; BD.ids.push(B.id);
    var box = $(B.box); if (!box) return B;
    var isPick = function (t) { return t && (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && (t.type === 'checkbox' || t.type === 'radio' || t.type === 'file'))); };
    box.addEventListener('input', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('pt-rta')) { B.S.rd[t.getAttribute('data-i')] = t.value; return; }
      if (!isPick(t)) bdFormIn(B, e);
    });
    box.addEventListener('change', function (e) { if (isPick(e.target)) bdFormIn(B, e); });
    box.addEventListener('keydown', function (e) { // data-enter="<act>" 가 달린 입력칸에서 Enter 를 누르면 그 동작의 버튼을 눌러요(예: 코드 빠른 입력)
      var t = e.target, ea = t && t.getAttribute && t.getAttribute('data-enter');
      if (e.key === 'Enter' && ea && !e.isComposing) { e.preventDefault(); var b = box.querySelector('[data-act="' + ea + '"]'); if (b) b.click(); }
    });
    box.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-act]') : null; if (!a) return;
      var act = a.getAttribute('data-act'), id = a.getAttribute('data-i'), o = B.S.comp, S = B.S, k = B.key;
      switch (act) {
        case 'flt': var fk = a.getAttribute('data-f'), fd = B.flt.filter(function (g) { return g.k === fk; })[0]; if (fd && fd.x) S.fx[fk] = !S.fx[fk]; else S.flt = fk; S.shown = BD_PAGE; bdList(B); return;   // x 칩은 켜고 끄는 추가 조건, 나머지는 하나만 고르는 분류
        case 'srt': S.sort = a.getAttribute('data-s'); S.shown = BD_PAGE; bdList(B); return;
        case 'more': S.shown += BD_PAGE; bdList(B); return;
        case 'refresh': if (CM.be === 'gh') bdFetch(B, true); else bdList(B); return;
        case 'new': if (B.closed && B.closed()) return; S.ftok++; S.comp = bdBlank(B, null); bdCompShow(B); var ti = $(k + '-ti'); if (ti) { ti.focus(); ti.scrollIntoView({ block: 'center' }); } return;
        case 'unclip': if(S.comp){S.comp.file=S.comp.clip=null; S.comp.removeClip=true; bdCompShow(B);} return;
        case 'cancel': S.ftok++; S.comp = null; bdCompShow(B); var nb = $(k + '-new'); if (nb && !nb.hidden) nb.focus(); return;
        case 'submit': bdSubmit(B, a); return;
        case 'copy': // 글 안의 복사 버튼(data-t 의 글자를 클립보드로). 막히면 직접 복사하라고 안내
          var cpt = a.getAttribute('data-t') || '';
          (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(cpt) : Promise.reject(0)).then(function () { cmFlash(a, '복사했어요.'); }, function () { cmFlash(a, '복사하지 못했어요. 글자를 직접 선택해 복사해 주세요.'); });
          return;
        case 'yt': openVideo('yt', a.getAttribute('data-id'), a.getAttribute('data-t') || B.title); return;
        case 'edit':
          if (B.closed && B.closed()) return;
          var r = bdRows(B).filter(function (x) { return x.it.i === id && x.u === CM.uid; })[0]; if (!r) return;
          var ft = ++S.ftok;
          cmOpen(r.it).then(function (t) { if (ft !== S.ftok) return; var p = bdParse(B, t); if (!p) return; if (B.closed && B.closed()) return; if (r.it.clip) p.y=[]; S.comp = bdBlank(B, p); S.comp.id = id; S.comp.clip=r.it.clip; bdCompShow(B); var c = $(k + '-comp'); if (c) c.scrollIntoView({ block: 'start' }); });
          return;
        case 'jail': S.jail[id] = !S.jail[id]; bdList(B); return;
        case 'mo': S.more[id] = !S.more[id]; bdList(B); return;
        case 'rp': S.open[id] = !S.open[id]; bdList(B); return;
        case 'vote':
          if (a.getAttribute('aria-disabled') === 'true') { cmFlash(a, a.getAttribute('data-why') === 'mine' ? '내 글에는 투표할 수 없어요.' : '지금은 투표할 수 없어요.'); return; }
          if (!CM.uid || S.vb[id]) return; // 같은 글의 앞선 투표가 끝나기 전에는 다음 입력을 받지 않음
          var vd = a.getAttribute('data-v'), vit = (bdRows(B).filter(function (x) { return x.it.i === id; })[0] || { it: {} }).it, vm = CM.uid.slice(0, 12);
          var cur = (vit.up || []).indexOf(vm) >= 0 ? 'up' : (vit.dn || []).indexOf(vm) >= 0 ? 'down' : '';
          S.vb[id] = 1; var vbs = a.parentNode.querySelectorAll('.pt-vt'); Array.prototype.forEach.call(vbs, function (b) { b.classList.add('busy'); b.setAttribute('aria-busy', 'true'); });
          cmVote(B.id, id, cur === vd ? 'none' : vd).then(function () { delete S.vb[id]; bdList(B); }, function (er) { delete S.vb[id]; Array.prototype.forEach.call(vbs, function (b) { b.classList.remove('busy'); b.removeAttribute('aria-busy'); }); cmFlash(a, cmVoteMsg(er)); });
          return;
        case 'del': case 'rdel':
          var adm = a.hasAttribute('data-adm'), lbl = a.getAttribute('data-t') || '삭제';
          if (!a.classList.contains('ask')) { a.classList.add('ask'); a.textContent = adm ? '정말 수감?' : '정말 삭제?'; setTimeout(function () { if (a.isConnected) { a.classList.remove('ask'); a.textContent = lbl; } }, 3000); return; }
          a.disabled = true;
          cmRemove(B.id, a.getAttribute('data-u'), id).then(function () { bdList(B); }, function (er) { a.disabled = false; cmFlash(a, adm ? cmAdmMsg(er) : er && er.code === 'http' && er.err === 'not_yours' ? '내가 쓴 글만 지울 수 있어요.' : '삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); });
          return;
        case 'rsub':
          var wrap = a.closest('.pt-rpw'), ta = wrap.querySelector('.pt-rta'), mm = wrap.querySelector('.cm-msg'), tx = ta.value.replace(/\r\n/g, '\n').trim();
          var say = function (t, ok) { mm.className = 'cm-msg' + (ok ? ' ok' : ''); mm.textContent = t; };
          if (!tx) { say('내용을 입력해 주세요.'); return; }
          if (!CM.db || !CM.uid) return;
          var w = BD_GAP - (Date.now() - CM.last); if (w > 0) { say(Math.ceil(w / 1000) + '초 뒤에 다시 남길 수 있어요.'); return; }
          var rtx = tx.slice(0, BD_RP), rkey = 'br|' + B.id + '|' + id + '|' + rtx;
          a.disabled = true; ta.disabled = true; CM.last = Date.now(); S.rb[id] = 1;
          cmTryOp(rkey, rtx, B.id).then(function (op) { CM.plain[op.id + '.' + op.v] = rtx; return cmAdd(B.id, { i: op.id, k: B.id, t: Date.now(), v: op.v, d: op.d, p: id }); })
            .then(function () { cmTryDone(rkey); delete S.rb[id]; if ((S.rd[id] || '').replace(/\r\n/g, '\n').trim() === tx) S.rd[id] = ''; bdList(B); }, // 보낸 내용과 같은 초안만 비움
              function (er) { CM.last = 0; delete S.rb[id]; if (!ta.isConnected) { bdList(B); return; } a.disabled = false; ta.disabled = false; say(er && (er.code === 'timeout' || er.code === 'net' || er.code === 'bad_body') ? '저장됐는지 확인하지 못했어요. 같은 내용으로 다시 누르면 중복 없이 저장돼요.' : er && er.code === 'cap_full' ? '내가 남긴 글이 가득 찼어요. 이전 글을 지운 뒤 다시 시도해 주세요.' : '댓글을 남기지 못했어요. 잠시 뒤 다시 시도해 주세요.'); });
          return;
        default: if (o && B.act && B.act(o, act, a)) bdCompShow(B, true);
      }
    });
    return B;
  }
