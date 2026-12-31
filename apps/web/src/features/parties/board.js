  // ── 파티 구성 게시판 ──
  // 글 = 코멘트 서버의 'party' 칸에 올라가는 글(본문은 JSON 을 암호화). 추천 = 서버의 좋아요, 댓글 = 답글(p). 내 보유 캐릭터·돌파는 이 브라우저에만 저장.
  // 글 JSON: { v:1, ti:'제목', ds:'설명', m:[ { r:'역할', o:[ ['캐릭터id', 최소돌파0~6], … 첫 번째가 기본, 나머지는 대체 가능 ] }, … 최대 PT_SLOTS ] }
  var PTID = 'party', PT_SLOTS = 4, PT_DS = 800, PT_TI = 40, PT_RP = 300, PT_BYTES = 2900;
  var PT = { owned: {}, sort: 'up', flt: 'all', cf: '', comp: null, open: {}, more: {}, jail: {}, rd: {}, shown: 15, ready: false, failed: false, tok: 0, built: false, fetchAt: 0, busy: false, ftok: 0, vb: {}, rb: {}, compSig: '' };
  try { var po0 = JSON.parse(localStorage.getItem('nte-owned') || '{}'); if (po0 && typeof po0 === 'object' && !Array.isArray(po0)) Object.keys(po0).forEach(function (k) { var v = po0[k]; if (typeof v === 'number' && v >= 0 && v <= 6) PT.owned[k] = Math.floor(v); }); } catch (e) {}
  function ptSaveOwned() { try { localStorage.setItem('nte-owned', JSON.stringify(PT.owned)); } catch (e) {} }
  function ptCh(id) { return CAT.byId[id] || null; }
  function ptNm(id) { var c = ptCh(id); return c ? (c.name || id) : '알 수 없음'; }
  function ptLv(a) { return a ? a + '돌 이상' : '돌파 무관'; }
  function ptAv(id) { var c = ptCh(id), portrait = avatarImg(c); if (portrait) return '<span class="pt-av">' + portrait + '</span>'; var u = c ? safeUrl(c.listImage || c.image) : '', f = u ? faceThumb(u) : ''; return '<span class="pt-av' + (f ? ' th' : '') + '">' + (u ? '<img src="' + esc(f || u) + '" alt="" loading="lazy" draggable="false">' : '') + '</span>'; }   // 얼굴 부분만 잘라 만든 작은 그림이 있으면 그걸로(characters/list.js 의 faceThumb)
  function ptReady() { return CM.be === 'gh' ? PT.ready : CM.ready; }
  function ptRows() {
    var out = [];
    if (CM.be === 'gh') (CM.cache[PTID] || []).forEach(function (it) { if (cmValid(it) && it.k === PTID) out.push({ u: it.u || '?', it: it }); });
    else Object.keys(CM.docs).forEach(function (u) { CM.docs[u].forEach(function (it) { if (it.k === PTID) out.push({ u: u, it: it }); }); });
    return out;
  }
  function ptParse(t) {
    if (typeof t !== 'string') return null; var o; try { o = JSON.parse(t); } catch (e) { return null; }
    if (!o || o.v !== 1 || typeof o.ti !== 'string' || typeof o.ds !== 'string' || !Array.isArray(o.m) || o.m.length < 1 || o.m.length > PT_SLOTS) return null;
    var m = [];
    for (var i = 0; i < o.m.length; i++) {
      var s = o.m[i]; if (!s || !Array.isArray(s.o) || !s.o.length || s.o.length > 4) return null;
      var os = []; for (var j = 0; j < s.o.length; j++) { var p = s.o[j]; if (Array.isArray(p) && typeof p[0] === 'string' && p[0].length <= 40 && typeof p[1] === 'number' && p[1] >= 0 && p[1] <= 6) os.push([p[0], Math.floor(p[1])]); }
      if (!os.length) return null; m.push({ r: typeof s.r === 'string' ? s.r.slice(0, 12) : '', o: os });
    }
    return { ti: o.ti.slice(0, PT_TI), ds: o.ds.slice(0, PT_DS), m: m };
  }
  function ptStat(p, mt) {
    if (!Object.keys(PT.owned).length) return { k: 'none', t: '보유 캐릭터를 고르면 구성 가능 여부가 표시돼요' };
    var miss = p.m.length - mt.n;
    return miss === 0 ? { k: 'ok', t: '지금 바로 구성 가능' } : { k: miss === 1 ? 'near' : 'no', t: miss + '명 부족' };
  }

  function ptFrame() {
    return '<p class="pt-lead">파티 구성과 공략을 올리고, <b>추천</b>을 많이 받은 글이 위로 올라가요. <b>내 보유 캐릭터와 돌파</b>를 골라 두면 지금 바로 짤 수 있는 파티만 모아 볼 수 있어요. 닉네임은 <b>감정사#0000000</b>로 자동 정해져요. 글은 암호화되어 저장되지만 암호 키가 페이지 코드에 들어 있어 <b>비밀은 아니에요</b>. 삭제해도 저장소의 이전 기록에는 한동안 남을 수 있어요.</p>' +
      '<div class="party-layout"><aside class="party-filters" aria-label="파티 필터"><details class="pt-own" id="pt-own"><summary><span>내 보유 캐릭터 · 돌파 설정 <small id="pt-osum"></small></span><span class="pt-oq"><button type="button" class="pt-lk" data-act="oall">전체 선택</button><button type="button" class="pt-lk" data-act="onone">초기화</button></span></summary><div class="pt-og" id="pt-og"></div></details>' +
      '<div class="pt-tb"><div class="pt-chips" id="pt-flt" role="group" aria-label="구성 가능 여부"><button type="button" class="gal-chip" data-act="flt" data-f="all">전체</button><button type="button" class="gal-chip" data-act="flt" data-f="can">지금 구성 가능</button><button type="button" class="gal-chip" data-act="flt" data-f="near">1명 부족</button></div>' +
      '<div class="pt-chips" id="pt-srt" role="group" aria-label="정렬"><button type="button" class="pt-sb" data-act="srt" data-s="up">추천순</button><button type="button" class="pt-sb" data-act="srt" data-s="new">최신순</button><button type="button" class="pt-sb" data-act="srt" data-s="old">오래된순</button></div></div>' +
      '<div class="pt-tb2"><label class="pt-cfl">캐릭터 포함 <select id="pt-cf" class="pt-sel"></select></label></div></aside><div class="party-feed"><div class="pt-tb2"><button type="button" class="cm-refresh" id="pt-refresh" data-act="refresh" aria-label="새로고침"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/></svg><span>새로고침</span></button><button type="button" class="pt-newb" id="pt-new" data-act="new">파티 글쓰기</button></div>' +
      '<p class="pt-sum" id="pt-sum" role="status" aria-live="polite"></p><div id="pt-comp"></div><ul class="pt-list" id="pt-list"></ul><button type="button" class="pt-more" id="pt-more" data-act="more" hidden></button></div></div>';
  }
  function ptOwnGrid() {
    var g = $('pt-og'); if (!g) return;
    g.innerHTML = store.map(function (c) {
      var lv = PT.owned[c.id], on = lv !== undefined, o = '';
      for (var a = 0; a <= 6; a++) o += '<option value="' + a + '"' + (a === lv ? ' selected' : '') + '>' + a + '돌</option>';
      return '<div class="pt-oc' + (on ? ' on' : '') + '"><button type="button" class="pt-ob" data-act="own" data-id="' + esc(c.id) + '" aria-pressed="' + on + '">' + ptAv(c.id) + '<b>' + esc(c.name || c.id) + '</b></button>' +
        '<select class="pt-ol" data-id="' + esc(c.id) + '" aria-label="' + esc(c.name || c.id) + ' 돌파 단계"' + (on ? '' : ' hidden') + '>' + o + '</select></div>';
    }).join('');
    var cf = $('pt-cf'); if (cf) cf.innerHTML = '<option value="">전체</option>' + store.map(function (c) { return '<option value="' + esc(c.id) + '"' + (PT.cf === c.id ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join('');
    ptOwnSum();
  }
  function ptOwnSum() { var s = $('pt-osum'); if (s) { var n = Object.keys(PT.owned).filter(function (k) { return ptCh(k); }).length; s.textContent = n ? '(' + n + '명 선택됨)' : '(아직 선택 안 함)'; } }

  function ptNew(p) {
    var m = [], i;
    if (p) p.m.forEach(function (s) { m.push({ r: s.r, o: s.o.map(function (x) { return [x[0], x[1]]; }) }); });
    else for (i = 0; i < PT_SLOTS; i++) m.push({ r: '', o: [['', 0]] });
    return { id: p ? p.id : null, ti: p ? p.ti : '', ds: p ? p.ds : '', m: m };
  }
  function ptCatSig() { return store.length + ':' + store.map(function (c) { return c.id; }).join(','); }
  function ptCanWrite() { return !!(CM.db && CM.uid && CM.can !== false && !CM.noWrite); }
  function ptCompHtml() {
    var o = PT.comp, chs = store; if (!o) return '';
    var copt = function (sel) { return '<option value="">캐릭터 선택</option>' + chs.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join(''); };
    var aopt = function (sel) { var s = ''; for (var a = 0; a <= 6; a++) s += '<option value="' + a + '"' + (a === sel ? ' selected' : '') + '>' + ptLv(a) + '</option>'; return s; };
    PT.compSig = ptCatSig();
    return '<div class="pt-form"><h3>' + (o.id ? '파티 글 수정' : '파티 글쓰기') + '</h3>' + (CM.keyVol ? '<p class="cm-msg cm-warn" role="note">이 브라우저는 작성 키를 저장하지 못해요. 올린 글은 새로고침하면 <b>내 글로 수정·삭제할 수 없어요</b>. 사이트 데이터 저장을 허용해 주세요.</p>' : '') +
      '<label class="pt-fl">제목<input class="pt-in" id="pt-ti" maxlength="' + PT_TI + '" placeholder="예: 잔홍 붕괴덱" value="' + esc(o.ti) + '"></label>' +
      '<div class="pt-fs">' + o.m.map(function (s, i) {
        return '<fieldset class="pt-sl"><legend>슬롯 ' + (i + 1) + '</legend><input class="pt-in pt-r" data-f="r" data-s="' + i + '" maxlength="12" placeholder="역할 (예: 메인 딜러)" value="' + esc(s.r) + '" aria-label="슬롯 ' + (i + 1) + ' 역할">' +
          s.o.map(function (p, j) { return '<div class="pt-or"><span class="pt-alt">' + (j ? '대체' : '기본') + '</span><select class="pt-sel" data-f="c" data-s="' + i + '" data-o="' + j + '" aria-label="슬롯 ' + (i + 1) + (j ? ' 대체 ' : ' 기본 ') + '캐릭터">' + copt(p[0]) + '</select><select class="pt-sel" data-f="a" data-s="' + i + '" data-o="' + j + '" aria-label="필요 돌파">' + aopt(p[1]) + '</select>' + (j ? '<button type="button" class="pt-lk" data-act="delo" data-s="' + i + '" data-o="' + j + '">빼기</button>' : '') + '</div>'; }).join('') +
          '<div class="pt-sa">' + (s.o.length < 4 ? '<button type="button" class="pt-lk" data-act="addo" data-s="' + i + '">+ 대체 캐릭터</button>' : '') + (o.m.length > 1 ? '<button type="button" class="pt-lk" data-act="dels" data-s="' + i + '">슬롯 지우기</button>' : '') + '</div></fieldset>';
      }).join('') + '</div>' + (o.m.length < PT_SLOTS ? '<button type="button" class="pt-lk" data-act="adds">+ 슬롯 추가</button>' : '') +
      '<label class="pt-fl">설명 · 공략 <small id="pt-dcnt">' + o.ds.length + ' / ' + PT_DS + '</small><textarea class="pt-ta" id="pt-dsi" maxlength="' + PT_DS + '" rows="5" placeholder="운용법, 스킬·아크 추천, 이 파티가 좋은 이유를 적어 주세요.">' + esc(o.ds) + '</textarea></label>' +
      '<div class="pt-bar"><span class="pt-me">내 닉네임 <b>' + esc(CM.uid ? cmNick(CM.uid) : '') + '</b></span><span><button type="button" class="pt-lk" data-act="cancel">취소</button> <button type="button" class="cm-go" id="pt-go" data-act="submit">' + (o.id ? '저장' : '올리기') + '</button></span></div><p class="cm-msg" id="pt-msg" role="status"></p></div>';
  }
  function ptCompShow() { var c = $('pt-comp'); if (c) c.innerHTML = ptCompHtml(); }
  function ptMsg(t, ok) { var m = $('pt-msg'); if (m) { m.className = 'cm-msg' + (ok ? ' ok' : ''); m.textContent = t; } }

  function ptSlotHtml(s, i, mt, hasOwn) {
    var got = mt.as[i], shown = got ? s.o.filter(function (p) { return p[0] === got; })[0] : s.o[0], miss = !got && hasOwn;
    var alts = s.o.filter(function (p) { return p !== shown; });
    return '<li class="pt-s' + (got ? ' got' : '') + (miss ? ' miss' : '') + '">' + (s.r ? '<em class="pt-role">' + esc(s.r) + '</em>' : '<em class="pt-role">&nbsp;</em>') +
      '<div class="pt-s1">' + ptAv(shown[0]) + '<b>' + esc(ptNm(shown[0])) + '</b></div><small class="pt-lv">' + ptLv(shown[1]) + (got ? ' · 보유' : miss ? ' · 부족' : '') + '</small>' +
      (alts.length ? '<div class="pt-alts">대체: ' + alts.map(function (p) { return '<span>' + esc(ptNm(p[0])) + (p[1] ? ' ' + p[1] + '돌↑' : '') + '</span>'; }).join('') + '</div>' : '') + '</li>';
  }
  function ptPostHtml(x, rank, kids, T) {
    var it = x.r.it, id = it.i, mine = CM.uid && x.r.u === CM.uid, st = ptStat(x.p, x.mt), hasOwn = st.k !== 'none', up = it.up || [], dn = it.dn || [], vid = CM.uid ? CM.uid.slice(0, 12) : '';
    var my = up.indexOf(vid) >= 0, myd = dn.indexOf(vid) >= 0, canW = CM.can !== false && !CM.noWrite && CM.uid, gh = CM.be === 'gh';
    var ds = x.p.ds, long = ds.length > 180 || ds.split('\n').length > 5, ex = PT.more[id];
    var ks = kids.filter(function (k) { return k.it.g !== 1; }), nk = kids.filter(function (k) { return !k.it.g; }).length, o = PT.open[id]; // 관리자가 지운 댓글(g:2)은 '수감된 댓글입니다.'로 남기고, 개수에는 세지 않음
    if (dn.length >= 10 && !PT.jail[id]) return '<li class="pt-post pt-jailed" data-i="' + esc(id) + '"><button type="button" class="pt-jail" data-act="jail" data-i="' + esc(id) + '">왕나비에 의해 와해된 파티입니다.</button></li>';
    var h = '<li class="pt-post' + (mine ? ' mine' : '') + (dn.length >= 10 ? ' pt-opened' : '') + '" data-i="' + esc(id) + '"><div class="pt-hd"><h3>' + (rank ? '<span class="pt-top">추천 TOP ' + rank + '</span>' : '') + esc(x.p.ti) + '</h3><span class="pt-st ' + st.k + '">' + esc(st.t) + '</span></div>' +
      '<p class="pt-by"><b>' + esc(cmNick(x.r.u)) + '</b>' + (mine ? '<em>나</em>' : '') + '<time>' + esc(cmTime(it)) + '</time></p>' +
      '<ul class="pt-slots">' + x.p.m.map(function (s, i) { return ptSlotHtml(s, i, x.mt, hasOwn); }).join('') + '</ul>' +
      (ds ? '<p class="pt-ds' + (long && !ex ? ' clamp' : '') + '">' + esc(ds) + '</p>' + (long ? '<button type="button" class="pt-lk" data-act="mo" data-i="' + esc(id) + '">' + (ex ? '접기' : '더 보기') + '</button>' : '') : '') +
      '<div class="pt-ft">' + (gh ? ['up', 'down'].map(function (d) { var on = d === 'up' ? my : myd, n = d === 'up' ? up.length : dn.length;
        return '<button type="button" class="pt-vt' + (d === 'down' ? ' dn' : '') + (on ? ' on' : '') + '" data-act="vote" data-v="' + d + '" data-i="' + esc(id) + '" data-why="' + (mine ? 'mine' : canW ? '' : 'off') + '"' + (mine || !canW ? ' aria-disabled="true"' : '') + ' aria-pressed="' + on + '">' + vtIc(d) + ' ' + (d === 'up' ? '추천' : '비추천') + ' <b>' + n + '</b></button>'; }).join('') : '') +
      (dn.length >= 10 ? '<button type="button" class="pt-lk" data-act="jail" data-i="' + esc(id) + '">다시 가리기</button>' : '') + '<button type="button" class="pt-ct' + (o ? ' on' : '') + '" data-act="rp" data-i="' + esc(id) + '">댓글 ' + nk + '</button>' +
      (mine ? '<button type="button" class="pt-lk" data-act="edit" data-i="' + esc(id) + '">수정</button><button type="button" class="pt-lk pt-del" data-act="del" data-u="' + esc(x.r.u) + '" data-i="' + esc(id) + '">삭제</button>' : cmAdm() ? '<button type="button" class="pt-lk pt-del pt-adm" data-act="del" data-adm="1" data-t="관리자 삭제" data-u="' + esc(x.r.u) + '" data-i="' + esc(id) + '" title="관리자 전용">관리자 삭제</button>' : '') + '</div>';
    if (o) {
      h += '<div class="pt-rpw"><ul class="pt-rps">' + ks.map(function (k) {
        var km = CM.uid && k.u === CM.uid;
        if (k.it.g) return '<li class="pt-rp pt-gone"><p class="pt-prison">' + CM_PRISON + '</p></li>';
        return '<li class="pt-rp"><div class="pt-rh"><b>' + esc(cmNick(k.u)) + '</b>' + (km ? '<em>나</em>' : '') + '<time>' + esc(cmTime(k.it)) + '</time>' + (km ? '<button type="button" class="pt-lk pt-del" data-act="rdel" data-u="' + esc(k.u) + '" data-i="' + esc(k.it.i) + '">삭제</button>' : cmAdm() ? '<button type="button" class="pt-lk pt-del pt-adm" data-act="rdel" data-adm="1" data-t="관리자 삭제" data-u="' + esc(k.u) + '" data-i="' + esc(k.it.i) + '" title="관리자 전용">관리자 삭제</button>' : '') + '</div><p>' + esc(T[k.it.i] == null ? '복호화할 수 없는 댓글이에요.' : T[k.it.i]) + '</p></li>';
      }).join('') + '</ul>' + (canW ? '<textarea class="pt-ta pt-rta" data-i="' + esc(id) + '" maxlength="' + PT_RP + '" rows="2" placeholder="댓글을 남겨 보세요" aria-label="댓글 내용"' + (PT.rb[id] ? ' disabled' : '') + '>' + esc(PT.rd[id] || '') + '</textarea><div class="pt-bar"><span></span><button type="button" class="cm-go" data-act="rsub" data-i="' + esc(id) + '"' + (PT.rb[id] ? ' disabled' : '') + '>댓글 등록</button></div><p class="cm-msg" data-m="' + esc(id) + '" role="status"></p>' : '') + '</div>';
    }
    return h + '</li>';
  }
  function ptList() {
    var box = $('pt-list'), v = $('party-view'); if (!box || !v || v.hidden) return;
    var flt = $('pt-flt'), srt = $('pt-srt'), S = (PT.sort === 'up' && CM.be !== 'gh') ? 'new' : PT.sort; // 추천은 중계 서버 연결에서만 지원: 아티팩트 DB 모드에는 추천순을 보이지 않음
    var ub = srt.querySelector('[data-s="up"]'); if (ub) ub.hidden = CM.be !== 'gh';
    Array.prototype.forEach.call(flt.children, function (b) { var on = b.getAttribute('data-f') === PT.flt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    Array.prototype.forEach.call(srt.children, function (b) { var on = b.getAttribute('data-s') === S; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    var nb = $('pt-new'); if (nb) nb.hidden = !ptCanWrite() && ptReady(); ptOwnSum();
    if (!loaded) { box.innerHTML = '<li class="pt-empty">불러오는 중…</li>'; return; }
    if (!ptReady()) { var sm0 = $('pt-sum'); if (sm0) sm0.textContent = ''; box.innerHTML = '<li class="pt-empty">' + (PT.failed || CM.failed ? '코멘트 서버에 연결하지 못했어요. 잠시 뒤 새로고침해 주세요.' : '불러오는 중…') + '</li>'; $('pt-more').hidden = true; return; }
    var rows = ptRows(), byId = {}, posts = [], kids = {}, tombs = [];
    rows.forEach(function (r) { byId[r.it.i] = r; });
    rows.forEach(function (r) { if (r.it.p) { if (byId[r.it.p]) (kids[r.it.p] = kids[r.it.p] || []).push(r); } else if (!r.it.g) posts.push(r); else if (r.it.g === 2) tombs.push({ r: r, gone: true }); }); // 관리자가 지운 글(g:2)은 '수감된 글입니다.' 자리로 남기고 개수에는 세지 않음
    var tok = ++PT.tok;
    Promise.all(posts.map(function (r) { return cmOpen(r.it); })).then(function (tx) {
      if (tok !== PT.tok) return;
      var list = [];
      posts.forEach(function (r, i) { var p = ptParse(tx[i]); if (p) list.push({ r: r, p: p, mt: ptMatch(p.m, PT.owned) }); });
      var all = list.length, cnt = {};
      list.forEach(function (x) { var seen = {}; x.p.m.forEach(function (sl) { sl.o.forEach(function (q) { if (!seen[q[0]]) { seen[q[0]] = 1; cnt[q[0]] = (cnt[q[0]] || 0) + 1; } }); }); });
      var inCf = list.filter(function (x) { return !PT.cf || x.p.m.some(function (sl) { return sl.o.some(function (q) { return q[0] === PT.cf; }); }); });
      var nCan = inCf.filter(function (x) { return x.p.m.length - x.mt.n === 0; }).length, nNear = inCf.filter(function (x) { return x.p.m.length - x.mt.n <= 1; }).length;
      ptCounts(all, cnt, inCf.length, nCan, nNear);
      var full = list;
      list = list.filter(function (x) {
        if (PT.cf && !x.p.m.some(function (s) { return s.o.some(function (q) { return q[0] === PT.cf; }); })) return false;
        var miss = x.p.m.length - x.mt.n; return PT.flt === 'can' ? miss === 0 : PT.flt === 'near' ? miss <= 1 : true;
      });
      list.sort(function (a, b) { var A = a.r.it, B = b.r.it; return S === 'old' ? A.t - B.t : S === 'new' ? B.t - A.t : ((B.up || []).length - (A.up || []).length) || (B.t - A.t); });
      var fid = PT.focus, fi = -1;
      if (fid) {
        list.forEach(function (x, i) { if (x.r.it.i === fid) fi = i; });
        if (fi < 0 && full.some(function (x) { return x.r.it.i === fid; }) && (PT.cf || PT.flt !== 'all')) { PT.cf = ''; PT.flt = 'all'; var cfe = $('pt-cf'); if (cfe) cfe.value = ''; ptList(); return; } // 링크로 온 글이 지금 필터에 가려져 있으면 필터를 풀어 보여 줌
        if (fi >= PT.shown) PT.shown = fi + 1;
      }
      var more = $('pt-more'), vis = list.slice(0, PT.shown); var sm = $('pt-sum'); if (sm) sm.innerHTML += ' · 지금 보기 <b>' + list.length + '개</b>' + (fid && !full.some(function (x) { return x.r.it.i === fid; }) ? ' · 찾는 글은 삭제되었거나 없어요. 전체 목록을 보여 드려요' : '');
      more.hidden = list.length <= PT.shown; more.textContent = '더 보기 (' + (list.length - PT.shown) + ')';
      var showT = PT.flt === 'all' && !PT.cf ? tombs : []; // 필터를 건 동안에는 수감된 자리를 숨김
      if (!list.length && !showT.length) { box.innerHTML = '<li class="pt-empty">' + (all ? '조건에 맞는 파티가 아직 없어요. 필터를 바꾸거나 보유 캐릭터를 더 골라 보세요.' : '아직 올라온 파티가 없어요. 첫 파티 구성을 올려 보세요!') + '</li>'; return; }
      var need = []; vis.forEach(function (x) { if (PT.open[x.r.it.i]) (kids[x.r.it.i] || []).forEach(function (k) { if (!k.it.g) need.push(k); }); });
      Promise.all(need.map(function (k) { return cmOpen(k.it); })).then(function (rt) {
        if (tok !== PT.tok) return;
        var T = {}; need.forEach(function (k, i) { T[k.it.i] = rt[i]; });
        var keep = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('pt-rta') ? document.activeElement.getAttribute('data-i') : null;
        box.innerHTML = cmMergeTombs(vis, showT, S, list.length <= PT.shown).map(function (x, i) { return x.gone ? cmTombHtml(x) : ptPostHtml(x, S === 'up' && (x.r.it.up || []).length > 0 && i < 3 ? i + 1 : 0, kids[x.r.it.i] || [], T); }).join('');
        if (PT.focus && PT.fdone !== PT.focus) { var fe = box.querySelector('.pt-post[data-i="' + PT.focus + '"]'); if (fe) { PT.fdone = PT.focus; fe.classList.add('pt-hit'); fe.setAttribute('tabindex', '-1'); fe.scrollIntoView({ block: 'center' }); try { fe.focus({ preventScroll: true }); } catch (e) {} } }
        if (keep) { var ta = box.querySelector('.pt-rta[data-i="' + keep + '"]'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
      });
    });
  }
  function ptCounts(all, cnt, nCf, nCan, nNear) { // 전체/캐릭터별/선택 캐릭터 개수 표시
    var sum = $('pt-sum'), cf = $('pt-cf');
    var set = function (f, t, n) { var b = $('pt-flt').querySelector('[data-f="' + f + '"]'); if (b) b.innerHTML = t + '<span class="pt-n">' + n + '</span>'; };
    set('all', '전체', nCf); set('can', '지금 구성 가능', nCan); set('near', '1명 부족', nNear);
    if (cf) Array.prototype.forEach.call(cf.options, function (o) { o.textContent = o.value ? ptNm(o.value) + ' (' + (cnt[o.value] || 0) + ')' : '전체 (' + all + ')'; });
    if (sum) sum.innerHTML = '올라온 파티 <b>' + all + '개</b>' + (PT.cf ? ' · ' + esc(ptNm(PT.cf)) + ' 포함 <b>' + (cnt[PT.cf] || 0) + '개</b>' : '');
  }
  function ptFetch(force) {
    if (CM.be !== 'gh') return;
    if (!CM.uid) return; // ghStart 가 끝나면 ptOnId 가 다시 부름
    if (!force && Date.now() - PT.fetchAt < 20000) return;
    PT.fetchAt = Date.now();
    var b = $('pt-refresh'); if (b) b.classList.add('busy');
    ghLoad(PTID, true, function (ok) { PT.ready = ok || PT.ready; PT.failed = !ok && !PT.ready; var b2 = $('pt-refresh'); if (b2) b2.classList.remove('busy'); ptList(); ptSumRefresh(); });
  }
  function ptOnId() { var v = $('party-view'), d = $('ptsum'); if (v && !v.hidden) ptFetch(true); else if (d && !d.hidden) ptFetch(false); }
  function ptRender() {
    cmStart();
    var box = $('pt-box'); if (!box) return;
    if (!PT.built) { PT.built = true; box.innerHTML = ptFrame(); }
    ptOwnGrid(); if (PT.comp && PT.compSig !== ptCatSig()) ptCompShow(); // 캐릭터 데이터가 늦게 도착하면 쓰던 폼의 내용은 두고 후보 선택지만 새로 만듦
    ptList(); ptFetch(false);
  }

  function ptDone(er, form) {
    if (form !== undefined && PT.comp !== form) return; // 다른 폼을 열었다면 그 폼에는 이전 글의 결과를 띄우지 않음
    if (er && er.code === 'invalid_argument') { CM.noWrite = true; ptMsg('이 화면에서는 글을 남길 수 없어요.'); return; }
    if (er && (er.code === 'timeout' || er.code === 'net' || er.code === 'bad_body')) { ptMsg('저장됐는지 확인하지 못했어요. 같은 내용으로 다시 누르면 중복 없이 저장돼요(새로고침해서 먼저 확인해도 좋아요).'); return; }
    if (er && er.code === 'cap_full') { ptMsg('내가 남긴 글이 가득 찼어요. 이전 글을 지운 뒤 다시 올려 주세요.'); return; }
    if (er && er.code === 'gone') { ptMsg('이미 삭제된 글이에요.'); return; }
    if (er && er.code === 'http') {
      var msg = { too_fast: '잠시 뒤에 다시 올려 주세요.', not_yours: '내가 쓴 글만 고치거나 지울 수 있어요.', gone: '이미 삭제된 글이에요.', full: '게시판이 가득 찼어요.', bad_item: '내용이 너무 길어요. 설명을 줄여 주세요.', rev: '다른 곳에서 먼저 수정됐어요. 쓰던 내용은 그대로 두었어요. 바뀐 내용을 확인한 뒤 다시 저장하면 지금 내용으로 저장돼요.' }[er.err];
      if (er.err === 'rev') ghSync(PTID);
      ptMsg(msg || (er.status === 429 ? '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.' : '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.')); return;
    }
    ptMsg('저장에 실패했어요. 잠시 뒤 다시 시도해 주세요.');
  }
  function ptSubmit(btn) {
    var o = PT.comp; if (!o || !CM.db || !CM.uid) { ptMsg('아직 서버에 연결되지 않았어요. 잠시 뒤 다시 시도해 주세요.'); return; }
    var ti = o.ti.trim(), ds = o.ds.replace(/\r\n/g, '\n').trim();
    if (ti.length < 2) { ptMsg('제목을 2자 이상 적어 주세요.'); return; }
    var m = [], bad = false, used = {};
    o.m.forEach(function (s) {
      var seen = {}, os = s.o.filter(function (p) { if (!p[0] || seen[p[0]]) return false; seen[p[0]] = 1; return true; });
      if (!os.length) { if (s.r.trim() || s.o.some(function (p) { return p[0]; })) bad = true; return; }
      if (used[os[0][0]]) bad = 'dup'; used[os[0][0]] = 1;
      m.push({ r: s.r.trim().slice(0, 12), o: os.map(function (p) { return [p[0], p[1]]; }) });
    });
    if (bad === 'dup') { ptMsg('같은 캐릭터를 기본 슬롯에 두 번 넣을 수 없어요.'); return; }
    if (!Object.keys(CAT.byId).length || m.some(function (s) { return s.o.some(function (p) { return !ptCh(p[0]); }); })) { ptMsg(Object.keys(CAT.byId).length ? '지금 고를 수 없는 캐릭터가 들어 있어요. 다른 캐릭터로 바꿔 주세요.' : '캐릭터 목록을 아직 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
    if (!m.length) { ptMsg('캐릭터를 한 명 이상 골라 주세요.'); return; }
    var txt = JSON.stringify({ v: 1, ti: ti, ds: ds, m: m }), pm = { ti: ti.slice(0, PT_TI), m: m }; // pm: 서버가 검색에 쓰는 평문 슬롯 정보(설명은 제외)
    if (cmEnc8(txt).length > PT_BYTES) { ptMsg('글이 너무 길어요. 설명을 조금 줄여 주세요.'); return; }
    var wait = 8000 - (Date.now() - CM.last); if (wait > 0) { ptMsg(Math.ceil(wait / 1000) + '초 뒤에 다시 올릴 수 있어요.'); return; }
    btn.disabled = true; CM.last = Date.now();
    var form = o, old = null, tkey = o.id ? null : 'p|' + txt; // tkey: 새 글을 같은 내용으로 다시 올릴 때 같은 작업 번호를 쓰기 위한 열쇠(저장됐는데 응답만 잃은 경우 중복 방지)
    if (o.id) old = ptRows().filter(function (r) { return r.it.i === o.id && r.u === CM.uid; }).map(function (r) { return r.it; })[0];
    if (o.id && !old) { btn.disabled = false; ptMsg('이미 삭제된 글이에요.'); return; }
    (o.id ? cmSeal(txt, o.id, PTID).then(function (s) { return { id: o.id, v: s.v, d: s.d }; }) : cmTryOp(tkey, txt, PTID)).then(function (s) {
      CM.plain[s.id + '.' + s.v] = txt;
      return o.id ? cmReplace(PTID, s.id, Object.assign({}, old, { v: s.v, d: s.d, e: Date.now() }), pm) : cmAdd(PTID, { i: s.id, k: PTID, t: Date.now(), v: s.v, d: s.d }, pm);
    }).then(function () { if (tkey) cmTryDone(tkey); if (PT.comp === form) { PT.comp = null; ptCompShow(); } ptList(); }, // 그 사이 다른 폼을 열었다면 그 폼은 그대로 둠
      function (er) { CM.last = 0; if (PT.comp !== form) return; btn.disabled = false; ptDone(er, form); });
  }
  function ptCompFrom(e) {
    var o = PT.comp, t = e.target; if (!o || !t) return false;
    if (t.id === 'pt-ti') { o.ti = t.value; return true; }
    if (t.id === 'pt-dsi') { o.ds = t.value; var c = $('pt-dcnt'); if (c) c.textContent = t.value.length + ' / ' + PT_DS; return true; }
    var f = t.getAttribute && t.getAttribute('data-f'); if (!f) return false;
    var s = o.m[+t.getAttribute('data-s')]; if (!s) return true;
    if (f === 'r') s.r = t.value;
    else { var p = s.o[+t.getAttribute('data-o')]; if (p) { if (f === 'c') p[0] = t.value; else p[1] = Math.max(0, Math.min(6, parseInt(t.value, 10) || 0)); } }
    return true;
  }
  $('pt-box').addEventListener('input', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('pt-rta')) { PT.rd[e.target.getAttribute('data-i')] = e.target.value; return; }
    ptCompFrom(e);
  });
  $('pt-box').addEventListener('change', function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains('pt-ol')) { PT.owned[t.getAttribute('data-id')] = parseInt(t.value, 10) || 0; ptSaveOwned(); ptList(); return; }
    if (t.id === 'pt-cf') { PT.cf = t.value; PT.shown = 15; ptList(); return; }
    ptCompFrom(e);
  });
  $('pt-box').addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('[data-act]') : null; if (!a) return;
    var act = a.getAttribute('data-act'), id = a.getAttribute('data-i'), o = PT.comp, s, ix;
    switch (act) {
      case 'own': var k = a.getAttribute('data-id'); if (PT.owned[k] === undefined) PT.owned[k] = 0; else delete PT.owned[k]; ptSaveOwned(); ptOwnGrid(); ptList(); return;
      case 'oall': store.forEach(function (c) { if (PT.owned[c.id] === undefined) PT.owned[c.id] = 0; }); ptSaveOwned(); ptOwnGrid(); ptList(); e.preventDefault(); return;
      case 'onone': PT.owned = {}; ptSaveOwned(); ptOwnGrid(); ptList(); e.preventDefault(); return;
      case 'flt': PT.flt = a.getAttribute('data-f'); PT.shown = 15; ptList(); return;
      case 'srt': PT.sort = a.getAttribute('data-s'); PT.shown = 15; ptList(); return;
      case 'more': PT.shown += 15; ptList(); return;
      case 'refresh': if (CM.be === 'gh') ptFetch(true); else ptList(); return;
      case 'new': PT.ftok++; PT.comp = ptNew(null); ptCompShow(); var ti = $('pt-ti'); if (ti) { ti.focus(); ti.scrollIntoView({ block: 'center' }); } return;
      case 'cancel': PT.ftok++; PT.comp = null; ptCompShow(); return;
      case 'adds': if (o && o.m.length < PT_SLOTS) { o.m.push({ r: '', o: [['', 0]] }); ptCompShow(); } return;
      case 'dels': if (o && o.m.length > 1) { o.m.splice(+a.getAttribute('data-s'), 1); ptCompShow(); } return;
      case 'addo': s = o && o.m[+a.getAttribute('data-s')]; if (s && s.o.length < 4) { s.o.push(['', 0]); ptCompShow(); } return;
      case 'delo': s = o && o.m[+a.getAttribute('data-s')]; ix = +a.getAttribute('data-o'); if (s && ix > 0) { s.o.splice(ix, 1); ptCompShow(); } return;
      case 'submit': ptSubmit(a); return;
      case 'edit':
        var r = ptRows().filter(function (x) { return x.it.i === id && x.u === CM.uid; })[0]; if (!r) return;
        var ft = ++PT.ftok;
        cmOpen(r.it).then(function (t) { if (ft !== PT.ftok) return; var p = ptParse(t); if (!p) return; p.id = id; PT.comp = ptNew(p); ptCompShow(); var c = $('pt-comp'); if (c) c.scrollIntoView({ block: 'start' }); });
        return;
      case 'jail': PT.jail[id] = !PT.jail[id]; ptList(); return;
      case 'mo': PT.more[id] = !PT.more[id]; ptList(); return;
      case 'rp': PT.open[id] = !PT.open[id]; ptList(); return;
      case 'vote':
        if (a.getAttribute('aria-disabled') === 'true') { cmFlash(a, a.getAttribute('data-why') === 'mine' ? '내 글에는 투표할 수 없어요.' : '지금은 투표할 수 없어요.'); return; }
        if (!CM.uid || PT.vb[id]) return; // 같은 글의 앞선 투표가 끝나기 전에는 다음 입력을 받지 않음
        var vd = a.getAttribute('data-v'), vit = (ptRows().filter(function (x) { return x.it.i === id; })[0] || { it: {} }).it, vm = CM.uid.slice(0, 12);
        var cur = (vit.up || []).indexOf(vm) >= 0 ? 'up' : (vit.dn || []).indexOf(vm) >= 0 ? 'down' : '';
        PT.vb[id] = 1; var vbs = a.parentNode.querySelectorAll('.pt-vt'); Array.prototype.forEach.call(vbs, function (b) { b.classList.add('busy'); b.setAttribute('aria-busy', 'true'); });
        cmVote(PTID, id, cur === vd ? 'none' : vd).then(function () { delete PT.vb[id]; ptList(); }, function (er) { delete PT.vb[id]; Array.prototype.forEach.call(vbs, function (b) { b.classList.remove('busy'); b.removeAttribute('aria-busy'); }); cmFlash(a, cmVoteMsg(er)); });
        return;
      case 'del': case 'rdel':
        var adm = a.hasAttribute('data-adm'), lbl = a.getAttribute('data-t') || '삭제';
        if (!a.classList.contains('ask')) { a.classList.add('ask'); a.textContent = adm ? '정말 수감?' : '정말 삭제?'; setTimeout(function () { if (a.isConnected) { a.classList.remove('ask'); a.textContent = lbl; } }, 3000); return; }
        a.disabled = true;
        cmRemove(PTID, a.getAttribute('data-u'), id).then(function () { ptList(); }, function (er) { a.disabled = false; cmFlash(a, adm ? cmAdmMsg(er) : er && er.code === 'http' && er.err === 'not_yours' ? '내가 쓴 글만 지울 수 있어요.' : '삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); });
        return;
      case 'rsub':
        var wrap = a.closest('.pt-rpw'), ta = wrap.querySelector('.pt-rta'), mm = wrap.querySelector('.cm-msg'), tx = ta.value.replace(/\r\n/g, '\n').trim();
        var say = function (t, ok) { mm.className = 'cm-msg' + (ok ? ' ok' : ''); mm.textContent = t; };
        if (!tx) { say('내용을 입력해 주세요.'); return; }
        if (!CM.db || !CM.uid) return;
        var w = 8000 - (Date.now() - CM.last); if (w > 0) { say(Math.ceil(w / 1000) + '초 뒤에 다시 남길 수 있어요.'); return; }
        var rtx = tx.slice(0, PT_RP), rkey = 'pr|' + id + '|' + rtx;
        a.disabled = true; ta.disabled = true; CM.last = Date.now(); PT.rb[id] = 1;
        cmTryOp(rkey, rtx, PTID).then(function (op) { CM.plain[op.id + '.' + op.v] = rtx; return cmAdd(PTID, { i: op.id, k: PTID, t: Date.now(), v: op.v, d: op.d, p: id }); })
          .then(function () { cmTryDone(rkey); delete PT.rb[id]; if ((PT.rd[id] || '').replace(/\r\n/g, '\n').trim() === tx) PT.rd[id] = ''; ptList(); }, // 보낸 내용과 같은 초안만 비움
            function (er) { CM.last = 0; delete PT.rb[id]; if (!ta.isConnected) { ptList(); return; } a.disabled = false; ta.disabled = false; say(er && (er.code === 'timeout' || er.code === 'net' || er.code === 'bad_body') ? '저장됐는지 확인하지 못했어요. 같은 내용으로 다시 누르면 중복 없이 저장돼요.' : er && er.code === 'cap_full' ? '내가 남긴 글이 가득 찼어요. 이전 글을 지운 뒤 다시 남겨 주세요.' : er && er.code === 'http' && er.err === 'too_fast' ? '잠시 뒤에 다시 남겨 주세요.' : '댓글을 남기지 못했어요. 잠시 뒤 다시 시도해 주세요.'); });
        return;
    }
  });

