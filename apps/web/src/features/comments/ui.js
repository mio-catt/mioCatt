  function cmName() { return CM.name ? String(CM.name) : '이 캐릭터'; } // 코멘트 안내문에 넣는 이름 — 지금 보는 캐릭터의 이름(없으면 '이 캐릭터')
  function cmFrame() {
    return '<h3>코멘트<small id="cm-n"></small><button type="button" class="cm-refresh" id="cm-refresh" aria-label="코멘트 새로고침"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/></svg><span>새로고침</span></button></h3><div class="media-body"><p class="cm-note">' + esc(cmName()) + '의 <b>평가·소감·후기</b>를 남겨 보세요. 닉네임은 ' + (CM.be === 'gh' || isStaticMode || !window.claude ? '이 브라우저마다' : '계정마다') + ' 자동으로 정해지는 <b>감정사#0000000</b> 형식이고, 글 내용은 암호화되어 서버에 저장되지만, 암호 키가 이 페이지 코드에 들어 있어 <b>비밀 대화용은 아니에요</b>(누구나 읽을 수 있다고 생각하고 써 주세요). 삭제해도 저장소의 이전 기록에는 한동안 남을 수 있어요.' + (CM.be === 'gh' || isStaticMode || !window.claude ? ' 내가 쓴 글은 이 브라우저에서만 수정·삭제할 수 있어요(브라우저 데이터를 지우면 못 고쳐요).' : '') + '</p>' +
      '<div id="cm-comp"></div><div class="cm-sort" id="cm-sort" role="group" aria-label="정렬"><button type="button" class="cm-sb" data-s="new">최신순</button><button type="button" class="cm-sb" data-s="old">오래된순</button>' + (CM.be === 'gh' ? '<button type="button" class="cm-sb" data-s="up">좋아요순</button><button type="button" class="cm-sb" data-s="down">싫어요순</button>' : '') + '</div><ul class="cm-list" id="cm-list"></ul><button type="button" class="cm-more" id="cm-more" hidden>더 보기</button></div>';
  }
  function cmMode() {
    if (CM.failed) return 'off';
    if (!CM.db) return 'wait';
    if (!CM.uid) return 'off';
    if (CM.can === false || CM.noWrite) return 'ro';
    return 'rw';
  }
  function cmComp() {
    var box = $('cm-comp'); if (!box) return; var mode = cmMode();
    if (box.getAttribute('data-mode') === mode) { var me = $('cm-nick'); if (me && CM.uid) me.textContent = cmNick(CM.uid); return; }
    box.setAttribute('data-mode', mode);
    if (mode === 'rw') {
      box.className = 'cm-comp';
      box.innerHTML = (CM.keyVol ? '<p class="cm-msg cm-warn" role="note">이 브라우저는 작성 키를 저장하지 못해요. 지금 남긴 코멘트는 페이지를 닫거나 새로고침하면 <b>내 글로 수정·삭제할 수 없어요</b>. 브라우저의 사이트 데이터 저장을 허용해 주세요.</p>' : '') + '<textarea class="cm-ta" id="cm-ta" maxlength="' + CM_MAX + '" rows="3" placeholder="' + esc(cmName()) + '에 대한 평가나 소감, 후기를 적어 주세요." aria-label="코멘트 내용"></textarea>' +
        '<div class="cm-bar"><span class="cm-me">내 닉네임 <b id="cm-nick">' + esc(cmNick(CM.uid)) + '</b></span><span class="cm-cnt" id="cm-cnt">0 / ' + CM_MAX + '</span><button type="button" class="cm-go" id="cm-go" disabled>남기기</button></div><p class="cm-msg" id="cm-msg" role="status"></p>';
    } else {
      box.className = 'cm-comp';
      box.innerHTML = '<p class="cm-note" style="margin:0">' + (mode === 'wait' ? '코멘트를 불러오는 중이에요…' : mode === 'ro'
        ? '지금 계정으로는 코멘트를 읽기만 할 수 있어요. 남기려면 작성 권한(기여자 이상)이 필요해요.'
        : (isStaticMode || !window.claude ? '코멘트는 준비 중이에요.' : '코멘트는 로그인한 상태로 이 페이지의 아티팩트 버전에서 열었을 때만 남길 수 있어요.')) + '</p>';
    }
  }
  function cmFmt(t) {
    var d = new Date(t); if (isNaN(d)) return '';
    var z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '.' + z(d.getMonth() + 1) + '.' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }
  var CM_JAIL = '이 코멘트는 헤테로 시티의 경찰들에 의해 수감소로 끌려간 코멘트입니다.';
  function cmTime(it) { return cmFmt(it.t) + (typeof it.e === 'number' ? ' · 수정 ' + cmFmt(it.e) : ''); }
  function cmOne(r, t, root) {
    var it = r.it, id = it.i, mine = CM.uid && r.u === CM.uid, vid = CM.uid ? CM.uid.slice(0, 12) : '', up = it.up || [], dn = it.dn || [];
    var ed = mine && CM.editing === id && t != null, jailed = dn.length >= 10 && !CM.open[id], canW = CM.can !== false && !CM.noWrite && CM.uid;
    if (it.g) return '<p class="cm-tx bad' + (it.g === 2 ? ' cm-prison' : '') + '">' + (it.g === 2 ? CM_PRISON : '삭제된 코멘트입니다.') + '</p>';   // g:1 = 쓴 사람이 지움 · g:2 = 관리자가 지움(수감)
    var h = '<div class="cm-h"><b>' + esc(cmNick(r.u)) + '</b>' + (mine ? '<em>나</em>' : '') +
      (mine && !ed && t != null && canW ? '<button type="button" class="cm-edit" data-i="' + esc(id) + '">수정</button>' : '') +
      (mine && !ed ? '<button type="button" class="cm-del" data-u="' + esc(r.u) + '" data-i="' + esc(id) + '">삭제</button>' : '') +
      (!mine && !ed && cmAdm() ? '<button type="button" class="cm-del cm-adm" data-u="' + esc(r.u) + '" data-i="' + esc(id) + '" data-t="관리자 삭제" title="관리자 전용: 이 코멘트를 &quot;수감된 댓글&quot;로 바꿔요">관리자 삭제</button>' : '') +
      '<time>' + esc(cmTime(it)) + '</time></div>';
    if (jailed) return h + '<button type="button" class="cm-jail" data-i="' + esc(id) + '">' + CM_JAIL + '</button>';
    if (ed) return h + '<textarea class="cm-ta" id="cm-ed" maxlength="' + CM_MAX + '" rows="3" aria-label="코멘트 수정">' + esc(CM.draft != null ? CM.draft : t) + '</textarea>' +
      '<div class="cm-bar" style="margin-top:8px"><span class="cm-cnt" id="cm-ecnt"></span><span><button type="button" class="cm-del cm-ec">취소</button> <button type="button" class="cm-go cm-es" data-i="' + esc(id) + '" data-k="' + esc(it.k) + '">저장</button></span></div><p class="cm-msg" id="cm-emsg" role="status"></p>';
    var f = '<div class="cm-ft">';
    if (CM.be === 'gh') {
      var my = up.indexOf(vid) >= 0 ? 'up' : dn.indexOf(vid) >= 0 ? 'down' : '';
      f += '<button type="button" class="cm-vt' + (my === 'up' ? ' on' : '') + '" data-v="up" data-i="' + esc(id) + '"' + (mine || !canW ? ' aria-disabled="true" data-why="' + (mine ? 'mine' : 'off') + '"' : '') + ' aria-pressed="' + (my === 'up') + '">' + vtIc('up') + '<span>좋아요</span> <b>' + up.length + '</b></button>' +
        '<button type="button" class="cm-vt' + (my === 'down' ? ' on' : '') + '" data-v="down" data-i="' + esc(id) + '"' + (mine || !canW ? ' aria-disabled="true" data-why="' + (mine ? 'mine' : 'off') + '"' : '') + ' aria-pressed="' + (my === 'down') + '">' + vtIc('down') + '<span>싫어요</span> <b>' + dn.length + '</b></button>';
    }
    if (canW) f += '<button type="button" class="cm-rp" data-i="' + esc(root) + '" data-n="' + (root !== id ? esc(cmNick(r.u)) : '') + '">답글</button>';
    if (dn.length >= 10) f += '<button type="button" class="cm-jail re" data-i="' + esc(id) + '">다시 가리기</button>';
    return h + '<p class="cm-tx' + (t == null ? ' bad' : '') + '">' + (t == null ? '복호화할 수 없는 코멘트예요.' : esc(t)) + '</p>' + f + '</div>';
  }
  function cmList(force) {
    var box = $('cmtbox'), ul = $('cm-list'); if (!box || !ul || box.hidden) return;
    cmComp(); var rfb = $('cm-refresh'); if (rfb) rfb.title = CM.at ? '마지막 갱신 ' + cmFmt(CM.at).slice(11) : '';
    if (!force && ((CM.editing && $('cm-ed')) || (CM.replyTo && $('cm-rp')))) return;
    var cid = box.getAttribute('data-cid'), rows = [], byId = {}, kids = {}, roots = [];
    Object.keys(CM.docs).forEach(function (u) { CM.docs[u].forEach(function (it) { if (it.k === cid) { var r = { u: u, it: it }; rows.push(r); byId[it.i] = r; } }); });
    rows.forEach(function (r) { if (r.it.p && byId[r.it.p]) (kids[r.it.p] = kids[r.it.p] || []).push(r); else roots.push(r); });
    Object.keys(kids).forEach(function (k) { kids[k].sort(function (a, b) { return a.it.t - b.it.t; }); });
    var S = CM.sort, byT = function (a, b) { return b.it.t - a.it.t; };
    roots.sort(S === 'old' ? function (a, b) { return a.it.t - b.it.t; } : S === 'up' ? function (a, b) { return ((b.it.up || []).length - (a.it.up || []).length) || byT(a, b); } : S === 'down' ? function (a, b) { return ((b.it.dn || []).length - (a.it.dn || []).length) || byT(a, b); } : byT);
    Array.prototype.forEach.call(document.querySelectorAll('#cm-sort .cm-sb'), function (b) { var on = b.getAttribute('data-s') === S; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    var n = $('cm-n'); if (n) n.textContent = CM.ready ? ' ' + rows.filter(function (r) { return !r.it.g; }).length : '';
    var jn = $('cm-jump-n'); if (jn) jn.textContent = CM.ready ? String(rows.filter(function (r) { return !r.it.g; }).length) : '';   // 상세 맨 위 '후기 남기기' 버튼 옆 코멘트 수
    var more = $('cm-more'); if (more) { more.hidden = roots.length <= CM.shown; more.textContent = '더 보기 (' + (roots.length - CM.shown) + ')'; }
    if (!CM.ready) { ul.innerHTML = CM.failed ? '' : '<li class="cm-empty">' + (CM.slow ? '서버에 아직 연결되지 않았어요. 잠시 뒤 다시 확인해 주세요.' : '불러오는 중…') + '</li>'; return; }
    if (!roots.length) { ul.innerHTML = '<li class="cm-empty">아직 코멘트가 없어요. 첫 후기를 남겨 보세요!</li>'; return; }
    var tok = ++CM.tok, vis = roots.slice(0, CM.shown), all = [];
    vis.forEach(function (r) { all.push(r); (kids[r.it.i] || []).forEach(function (k) { all.push(k); }); });
    Promise.all(all.map(function (r) { return r.it.g ? Promise.resolve('') : cmOpen(r.it); })).then(function (txt) {
      if (tok !== CM.tok) return;
      var T = {}; all.forEach(function (r, i) { T[r.it.i] = txt[i]; });
      ul.innerHTML = vis.map(function (r) {
        var mine = CM.uid && r.u === CM.uid, ks = kids[r.it.i] || [];
        return '<li class="cm-it' + (mine ? ' mine' : '') + (r.it.g ? ' cm-gone' : '') + '">' + cmOne(r, T[r.it.i], r.it.i) +
          (ks.length ? '<ul class="cm-rps">' + ks.map(function (k) { return '<li class="cm-it cm-re' + (CM.uid && k.u === CM.uid ? ' mine' : '') + '">' + cmOne(k, T[k.it.i], r.it.i) + '</li>'; }).join('') + '</ul>' : '') +
          (CM.replyTo === r.it.i && CM.uid && !r.it.g ? '<div class="cm-rpf"><textarea class="cm-ta" id="cm-rp" maxlength="' + CM_MAX + '" rows="2" aria-label="답글 내용"' + (CM.rbusy === r.it.i ? ' disabled' : '') + '>' + esc(CM.rdraft || '') + '</textarea>' +
            '<div class="cm-bar"><span class="cm-cnt" id="cm-rcnt"></span><span><button type="button" class="cm-del cm-rc">취소</button> <button type="button" class="cm-go cm-rs" data-i="' + esc(r.it.i) + '"' + (CM.rbusy === r.it.i ? ' disabled' : '') + '>등록</button></span></div><p class="cm-msg" id="cm-rmsg" role="status"></p></div>' : '') + '</li>';
      }).join('');
      var ta = $('cm-ed'); if (ta) { $('cm-ecnt').textContent = ta.value.length + ' / ' + CM_MAX; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
      var rp = $('cm-rp'); if (rp) { $('cm-rcnt').textContent = rp.value.length + ' / ' + CM_MAX; if (force) { rp.focus(); rp.setSelectionRange(rp.value.length, rp.value.length); } }
    });
  }
  function cmUpdate(c) {
    var b = $('cmtbox'); if (!b) return; b.hidden = !c;
    var jb = $('cm-jump'); if (jb) jb.hidden = !c;   // 코멘트 칸이 보일 때만 '후기 남기기' 버튼도 보여요
    if (!c) { b.innerHTML = ''; b.removeAttribute('data-cid'); CM.cur = ''; return; }
    CM.name = String(c.name || '').trim();
    cmStart();
    if (b.getAttribute('data-cid') !== c.id) {
      b.setAttribute('data-cid', c.id); CM.cur = c.id; CM.shown = 20; CM.editing = null; CM.draft = null; CM.replyTo = null; CM.rdraft = null; b.innerHTML = cmFrame();
      if (CM.be === 'gh') { CM.docs = {}; CM.ready = false; if (CM.rdy[c.id]) ghShow(c.id); if (CM.uid) ghLoad(c.id, !!CM.rdy[c.id]); } // 받아 둔 목록이 있으면 바로 보여 주고 뒤에서 새로 읽음
    }
    cmList();
  }
  function vtIc(d) { // 좋아요(엄지 위) / 싫어요(엄지 아래) 공통 아이콘
    return '<svg class="vt-ic' + (d === 'down' ? ' dn' : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8c1.500 0 2.500 1 2.200 2.600L12.700 9H19a2 2 0 0 1 2 2.300l-1.200 7A2 2 0 0 1 17.800 20H7"/></svg>';
  }
  function cmFlash(el, msg) {
    var ft = el.closest('.cm-ft') || el.parentNode, old = ft.querySelector('.cm-vmsg'); if (old) old.remove();
    var sp = document.createElement('span'); sp.className = 'cm-vmsg'; sp.setAttribute('role', 'status'); sp.textContent = msg; ft.appendChild(sp);
    setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 4500);
  }
  function cmVoteMsg(e) {
    if (e && e.code === 'http') {
      var er = e.err;
      return er === 'self_vote' ? '내 코멘트에는 투표할 수 없어요.' : er === 'gone' ? '이미 삭제된 코멘트예요.' : (er === 'not_found' || e.status === 404) ? '코멘트 서버가 아직 새 버전이 아니에요. (Cloudflare worker.js를 다시 배포해야 해요)' : e.status === 429 ? '요청이 너무 많아요. 잠시 뒤 다시 눌러 주세요.' : '투표하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
    }
    return e && (e.code === 'timeout' || e.code === 'bad_body') ? '서버 응답을 확인하지 못했어요. 새로고침해서 확인해 주세요.' : '코멘트 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  }
  var CM_PRISON = '수감된 댓글입니다.'; // 관리자가 지운 코멘트(g:2)가 보이는 문구
  var CM_PRISON_POST = '수감된 글입니다.'; // 관리자가 지운 게시판 글(최상위, g:2)
  function cmTombHtml(x) { return '<li class="pt-post pt-gone" data-i="' + esc(x.r.it.i) + '"><p class="pt-prison">' + CM_PRISON_POST + '</p></li>'; }
  function cmMergeTombs(vis, tombs, mode, complete) { // 보이는 글 사이에 '수감된 글' 자리를 시간 순서대로 끼워 넣음(최신순·오래된순). 그 밖의 정렬은 끝에 붙이고, 더 보기로 잘려 있으면 보이는 구간의 것만
    if (!tombs.length) return vis;
    var asc = mode === 'old', tm = function (x) { return x.r.it.t; }, ts = tombs.slice().sort(function (a, b) { return asc ? tm(a) - tm(b) : tm(b) - tm(a); });
    if (mode !== 'new' && mode !== 'old') return complete ? vis.concat(ts) : vis;
    if (!complete && vis.length) { var edge = tm(vis[vis.length - 1]); ts = ts.filter(function (x) { return asc ? tm(x) <= edge : tm(x) >= edge; }); }
    else if (!complete) ts = [];
    var out = vis.concat(ts); out.sort(function (a, b) { return asc ? tm(a) - tm(b) : tm(b) - tm(a); }); return out;
  }
  function cmAdmMsg(e) { // 관리자 삭제가 실패했을 때 그 자리에서 알리는 말
    var c = e && e.code, er = e && e.err;
    if (c === 'gone' || (c === 'http' && er === 'gone')) return '이미 삭제된 코멘트예요.';
    if (c === 'http' && er === 'admin_off') return '서버에 관리자 삭제가 아직 켜져 있지 않아요(Worker 설정 필요).';
    if (c === 'http' && er === 'not_admin') return '관리자 열쇠가 맞지 않아요. 관리자 화면에서 열쇠를 다시 넣어 주세요.';
    if (c === 'http' && er === 'not_yours') return '서버가 아직 관리자 삭제를 몰라요(Worker 새로 배포 필요).';
    if (c === 'timeout' || c === 'net' || c === 'bad_body') return '처리됐는지 확인하지 못했어요. 새로고침해서 확인해 주세요.';
    return '관리자 삭제에 실패했어요. 잠시 뒤 다시 시도해 주세요.';
  }
  function cmErr(e, mid) {
    var m = $(mid || 'cm-msg'), code = e && e.code;
    if (code === 'invalid_argument') { CM.noWrite = true; cmComp(); return; }
    if (code === 'timeout' || code === 'net' || code === 'bad_body') { if (m) { m.className = 'cm-msg'; m.textContent = '저장됐는지 확인하지 못했어요. 같은 내용으로 다시 누르면 중복 없이 저장돼요(새로고침해서 먼저 확인해도 좋아요).'; } return; }
    if (code === 'cap_full') { if (m) { m.className = 'cm-msg'; m.textContent = '내가 남긴 코멘트가 가득 찼어요(최대 ' + CM_CAP + '개). 이전 코멘트를 지운 뒤 다시 남겨 주세요.'; } return; }
    if (code === 'gone') { if (m) { m.className = 'cm-msg'; m.textContent = '이미 삭제된 코멘트예요.'; } return; }
    if (code === 'http') {
      var msg = { too_fast: '잠시 뒤에 다시 남겨 주세요.', not_yours: '내가 쓴 코멘트만 고치거나 지울 수 있어요.', gone: '이미 삭제된 코멘트예요.', full: cmName() + '의 코멘트가 가득 찼어요.', self_vote: '내 코멘트에는 투표할 수 없어요.', bad_item: '내용을 저장할 수 없어요. 다시 시도해 주세요.' }[e.err];
      if (m) { m.className = 'cm-msg'; m.textContent = msg || (e.status === 429 ? '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.' : '코멘트 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
      return;
    }
    if (m) { m.className = 'cm-msg'; m.textContent = code === 'quota_exceeded' ? '저장 공간이 가득 차서 지금은 남길 수 없어요.' : code === 'resource_exhausted' ? '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.' : '저장에 실패했어요. 잠시 뒤 다시 시도해 주세요.'; }
  }
  // 상세 맨 위 '후기 남기기' 버튼(#cm-jump): 맨 아래 코멘트 칸(#cmtbox)으로 바로 내려가고, 글을 쓸 수 있는 상태면 입력창에 커서를 둬요.
  // 움직임 줄이기 설정이면 부드럽게 내려가지 않고 바로 가요. 입력창에 커서를 둘 때는 내려가는 동작을 끊지 않게 preventScroll 로 둬요.
  function cmJump() {
    var b = $('cmtbox'); if (!b || b.hidden) return;
    var rm = false; try { rm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    try { b.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'start' }); } catch (e) { b.scrollIntoView(); }
    var ta = $('cm-ta'); if (ta && ta.focus) { try { ta.focus({ preventScroll: true }); } catch (e) { ta.focus(); } }
  }
  if ($('cm-jump')) $('cm-jump').addEventListener('click', cmJump);
  $('cmtbox').addEventListener('input', function (e) {
    if (e.target && e.target.id === 'cm-rp') { CM.rdraft = e.target.value; $('cm-rcnt').textContent = e.target.value.length + ' / ' + CM_MAX; return; }
    if (e.target && e.target.id === 'cm-ed') { CM.draft = e.target.value; $('cm-ecnt').textContent = e.target.value.length + ' / ' + CM_MAX; return; }
    if (e.target && e.target.id === 'cm-ta') { var v = e.target.value; $('cm-cnt').textContent = v.length + ' / ' + CM_MAX; $('cm-go').disabled = !v.trim(); }
  });
  $('cmtbox').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var cid = $('cmtbox').getAttribute('data-cid');
    if (t.id === 'cm-more') { CM.shown += 20; cmList(); return; }
    var rf = t.closest('#cm-refresh');
    if (rf) {
      if (rf.disabled) return; rf.disabled = true; rf.classList.add('spin');
      var fin = function (ok) { setTimeout(function () { rf.disabled = false; rf.classList.remove('spin'); var sp = rf.querySelector('span'); if (sp) { sp.textContent = ok === false ? '실패, 다시' : '새로고침'; } }, 500); };
      if (CM.be === 'gh' && CM.uid) ghLoad(cid, true, fin);
      else if (CM.be === 'db' && (CM.failed || !CM.db)) { cmRestart(); setTimeout(function () { fin(!CM.failed); }, 1500); } // 실패한 구독은 새로고침으로 다시 연결
      else { cmList(); fin(true); }
      return;
    }
    if (t.id === 'cm-go') {
      var ta = $('cm-ta'), msg = $('cm-msg'), text = ta.value.replace(/\r\n/g, '\n').trim();
      if (!text || !CM.db || !CM.uid) return;
      if (text.length > CM_MAX) text = text.slice(0, CM_MAX);
      var wait = 8000 - (Date.now() - CM.last);
      if (wait > 0) { msg.className = 'cm-msg'; msg.textContent = Math.ceil(wait / 1000) + '초 뒤에 다시 남길 수 있어요.'; return; }
      var mine = (CM.docs[CM.uid] || []).slice();
      if (mine.length && mine[mine.length - 1].k === cid && CM.plain[mine[mine.length - 1].i + '.' + mine[mine.length - 1].v] === text) { msg.className = 'cm-msg'; msg.textContent = '방금 남긴 내용과 같아요.'; return; }
      t.disabled = true; ta.disabled = true; CM.last = Date.now();
      var tkey = 'c|' + cid + '|' + text; // 같은 내용을 다시 누르면 같은 작업 번호로 보내 중복 저장을 막음
      cmTryOp(tkey, text, cid).then(function (op) {
        CM.plain[op.id + '.' + op.v] = text;
        return cmAdd(cid, { i: op.id, k: cid, t: Date.now(), v: op.v, d: op.d });
      }).then(function () {
        cmTryDone(tkey);
        if (!ta.isConnected) { cmList(); return; } // 저장 중 다른 캐릭터로 옮겼다면 지금 화면의 폼은 건드리지 않음
        ta.value = ''; ta.disabled = false; $('cm-cnt').textContent = '0 / ' + CM_MAX; msg.className = 'cm-msg ok'; msg.textContent = '코멘트를 남겼어요.'; cmList();
      }, function (er) { CM.last = 0; if (!ta.isConnected) return; ta.disabled = false; t.disabled = !ta.value.trim(); cmErr(er); });
      return;
    }
    var sb = t.closest('.cm-sb');
    if (sb) { CM.sort = sb.getAttribute('data-s'); CM.shown = 20; cmList(true); return; }
    var jl = t.closest('.cm-jail');
    if (jl) { var jid = jl.getAttribute('data-i'); CM.open[jid] = !CM.open[jid]; cmList(true); return; }
    var vt = t.closest('.cm-vt');
    if (vt) {
      if (vt.getAttribute('aria-disabled') === 'true') { cmFlash(vt, vt.getAttribute('data-why') === 'mine' ? '내 코멘트에는 투표할 수 없어요.' : '지금은 투표할 수 없어요.'); return; }
      var vi = vt.getAttribute('data-i'), vkey = cid + '|' + vi;
      if (!CM.uid || CM.vb[vkey]) return; // 같은 글의 앞선 투표가 끝나기 전에는 다음 입력을 받지 않음(아직 반영 안 된 화면 상태로 계산하는 것 방지)
      var vd = vt.getAttribute('data-v'), vit = ((CM.cache[cid] || []).filter(function (x) { return x.i === vi; }))[0] || {}, vm = CM.uid.slice(0, 12);
      var cur = (vit.up || []).indexOf(vm) >= 0 ? 'up' : (vit.dn || []).indexOf(vm) >= 0 ? 'down' : '';
      CM.vb[vkey] = 1; var vbs = vt.parentNode.querySelectorAll('.cm-vt'); Array.prototype.forEach.call(vbs, function (b) { b.classList.add('busy'); b.setAttribute('aria-busy', 'true'); });
      cmVote(cid, vi, cur === vd ? 'none' : vd).then(function () { delete CM.vb[vkey]; cmList(true); }, function (er) { delete CM.vb[vkey]; Array.prototype.forEach.call(vbs, function (b) { b.classList.remove('busy'); b.removeAttribute('aria-busy'); }); cmFlash(vt, cmVoteMsg(er)); });
      return;
    }
    var rpb = t.closest('.cm-rp');
    if (rpb) { CM.replyTo = rpb.getAttribute('data-i'); CM.editing = null; CM.draft = null; CM.rdraft = rpb.getAttribute('data-n') ? '@' + rpb.getAttribute('data-n') + ' ' : ''; cmList(true); return; }
    if (t.closest('.cm-rc')) { CM.replyTo = null; CM.rdraft = null; cmList(true); return; }
    var rs = t.closest('.cm-rs');
    if (rs) {
      var rta = $('cm-rp'), rm = $('cm-rmsg'), rt = rta.value.replace(/\r\n/g, '\n').trim(), rroot = rs.getAttribute('data-i');
      if (!rt || !CM.db || !CM.uid) { if (rm) { rm.className = 'cm-msg'; rm.textContent = '내용을 입력해 주세요.'; } return; }
      if (rt.length > CM_MAX) rt = rt.slice(0, CM_MAX);
      var rw = 8000 - (Date.now() - CM.last); if (rw > 0) { rm.className = 'cm-msg'; rm.textContent = Math.ceil(rw / 1000) + '초 뒤에 다시 남길 수 있어요.'; return; }
      rs.disabled = true; rta.disabled = true; CM.last = Date.now(); CM.rbusy = rroot;
      var rkey = 'r|' + cid + '|' + rroot + '|' + rt;
      cmTryOp(rkey, rt, cid).then(function (op) { CM.plain[op.id + '.' + op.v] = rt; return cmAdd(cid, { i: op.id, k: cid, t: Date.now(), v: op.v, d: op.d, p: rroot }); })
        .then(function () { cmTryDone(rkey); CM.rbusy = null; if (CM.replyTo === rroot) { CM.replyTo = null; CM.rdraft = null; } cmList(true); }, // 그 사이 다른 답글을 쓰고 있다면 그 초안은 그대로 둠
          function (er) { CM.last = 0; CM.rbusy = null; if (CM.replyTo !== rroot || !rta.isConnected) { cmList(true); return; } rs.disabled = false; rta.disabled = false; cmErr(er, 'cm-rmsg'); });
      return;
    }
    var ed = t.closest('.cm-edit');
    if (ed) { CM.editing = ed.getAttribute('data-i'); CM.draft = null; CM.replyTo = null; cmList(true); return; }
    if (t.closest('.cm-ec')) { CM.editing = null; CM.draft = null; cmList(true); return; }
    var es = t.closest('.cm-es');
    if (es) {
      var eta = $('cm-ed'), em = $('cm-emsg'), eid = es.getAttribute('data-i'), ek = es.getAttribute('data-k'), nt = eta.value.replace(/\r\n/g, '\n').trim();
      if (!nt) { em.className = 'cm-msg'; em.textContent = '내용을 입력해 주세요.'; return; }
      if (nt.length > CM_MAX) nt = nt.slice(0, CM_MAX);
      var old = (CM.docs[CM.uid] || []).filter(function (x) { return x.i === eid; })[0];
      if (!old || !CM.db || !CM.uid) return;
      es.disabled = true; eta.disabled = true;
      cmSeal(nt, eid, ek).then(function (sl) {
        var nw = Object.assign({}, old, { v: sl.v, d: sl.d, e: Date.now() }); // 답글의 부모(p)·투표 등 나머지 필드는 그대로 보존
        CM.plain[nw.i + '.' + nw.v] = nt; return cmReplace(ek, eid, nw);
      }).then(function () { if (CM.editing === eid) { CM.editing = null; CM.draft = null; } cmList(true); },
        function (er) { es.disabled = false; eta.disabled = false; var m = $('cm-emsg'); if (CM.editing !== eid) { return; } if (er && er.code === 'invalid_argument') { CM.noWrite = true; CM.editing = null; cmComp(); cmList(); } else if (m && er && er.code === 'http' && er.err === 'rev') { m.className = 'cm-msg'; m.textContent = '다른 곳에서 먼저 수정됐어요. 쓰던 내용은 그대로 두었어요. 바뀐 내용을 확인한 뒤 다시 저장하면 지금 내용으로 저장돼요.'; ghSync(ek); } else if (m) { m.className = 'cm-msg'; m.textContent = '수정에 실패했어요. 잠시 뒤 다시 시도해 주세요.'; } });
      return;
    }
    var del = t.closest('.cm-del'); if (!del) return;
    var lbl = del.getAttribute('data-t') || '삭제', adm = del.classList.contains('cm-adm');
    if (!del.classList.contains('ask')) { del.classList.add('ask'); del.textContent = adm ? '정말 수감?' : '정말 삭제?'; setTimeout(function () { if (del.isConnected) { del.classList.remove('ask'); del.textContent = lbl; } }, 3000); return; }
    var u = del.getAttribute('data-u'), i = del.getAttribute('data-i'); if (!CM.db) return;
    del.disabled = true;
    cmRemove(cid, u, i).then(function () { cmList(); }, function (er) { del.disabled = false; if (adm) { cmFlash(del, cmAdmMsg(er)); } else cmErr(er); if (er && (er.code === 'gone' || (er.code === 'http' && er.err === 'gone'))) { (CM.be === 'gh' ? ghSync(cid) : Promise.resolve()).then(function () { cmList(true); }); } });
  });

  // 관리자 상태가 바뀌면(열쇠를 넣거나 소유자 확인이 끝나면) '관리자 삭제' 버튼이 나오거나 사라지게 다시 그림
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('nte-maint-change', function () { try { cmList(); ptList(); bdAllList(); } catch (e) {} });
