  // ── 중계 서버 백엔드(로그인 없이): 브라우저 ↔ 중계 서버(Cloudflare Worker) ↔ GitHub 비공개 저장소. 토큰은 서버에만 있음 ──
  // 글쓴이 = '이 브라우저'. 브라우저가 가진 비밀값(k)은 저장소·서버에 남지 않고, 수정·삭제 때만 서버에 보냅니다.
  // 상태는 게시판(cid)별로 따로 둡니다: 목록 캐시 CM.cache[cid] · 쓰기 줄 CM.qs[cid] · 조회 순번 CM.rseq/rap[cid] · 저장 세대 CM.wver[cid].
  // 화면에 쓰는 CM.docs/CM.ready 는 지금 보고 있는 캐릭터(CM.cur)의 응답만 바꿉니다(늦게 도착한 다른 게시판 응답이 덮지 못함).
  CM.be = 'db'; CM.vb = {}; CM.rbusy = null; CM.cache = {}; CM.rdy = {}; CM.rseq = {}; CM.rap = {}; CM.wver = {}; CM.qs = {}; CM.cur = ''; CM.try = {}; CM.keyVol = false; CM.at = 0; CM.gen = 0; CM.unsub = null;
  var GH_MS = 12000; // 요청 하나가 기다리는 최대 시간. 지나면 'timeout' 으로 끝내 다른 작업이 막히지 않게 함
  function ghHex(buf, n) { return Array.prototype.map.call(new Uint8Array(buf).slice(0, n), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function ghIdent() {
    var k = null, kept = true; try { k = localStorage.getItem('nte-cm-key'); } catch (e) { kept = false; }
    if (!k || !/^[0-9a-f]{32}$/.test(k)) {
      k = ghHex(crypto.getRandomValues(new Uint8Array(16)), 16);
      try { localStorage.setItem('nte-cm-key', k); kept = localStorage.getItem('nte-cm-key') === k; } catch (e) { kept = false; }
    }
    CM.okey = k; CM.keyVol = !kept; // keyVol: 이 브라우저가 작성 키를 저장하지 못함 → 새로고침하면 내가 쓴 글의 수정·삭제 권한을 잃어요(화면에서 안내)
    return crypto.subtle.digest('SHA-256', cmEnc8('nte-cm:' + k)).then(function (b) { return ghHex(b, 12); });
  }
  function ghCall(method, path, body) {
    var o = { method: method, cache: 'no-store' }, ac = window.AbortController ? new AbortController() : null, tm = 0;
    if (ac) { o.signal = ac.signal; tm = setTimeout(function () { ac.abort(); }, GH_MS); }
    if (body) { o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify(body); }
    return fetch(CM_API.replace(/\/+$/, '') + path, o).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) throw { code: 'http', status: r.status, err: j && j.error };
        if (!j || typeof j !== 'object' || Array.isArray(j)) throw { code: 'bad_body', status: r.status }; // 200 이라도 본문이 약속과 다르면 빈 목록으로 착각하지 않음
        return j;
      });
    }).then(function (j) { clearTimeout(tm); return j; }, function (e) {
      clearTimeout(tm);
      if (e && e.code) throw e;
      throw { code: ac && ac.signal.aborted ? 'timeout' : 'net' }; // 저장됐는지 모르는 상태: 같은 작업 번호로 다시 보내면 중복 없이 처리돼요
    });
  }
  function ghItems(j) { if (!j || !Array.isArray(j.items)) throw { code: 'bad_body' }; return j.items; }
  function ghShow(cid) { // 지금 보는 캐릭터의 목록만 화면 상태에 반영
    if (cid !== CM.cur) return;
    var d = {}; (CM.cache[cid] || []).forEach(function (it) { if (cmValid(it) && it.k === cid) (d[it.u || '?'] = d[it.u || '?'] || []).push(it); });
    CM.docs = d; CM.ready = true; CM.slow = false;
  }
  function ghApply(cid, items) { CM.cache[cid] = items; CM.rdy[cid] = true; CM.failed = false; CM.at = Date.now(); ghShow(cid); }
  function ghRead(cid) { // 조회 한 번. 더 새로운 조회가 이미 반영됐거나, 시작한 뒤 저장이 끝났다면 이 응답은 낡았으니 버림 → true=반영, false=버림
    var sq = CM.rseq[cid] = (CM.rseq[cid] | 0) + 1, w0 = CM.wver[cid] | 0;
    return ghCall('GET', '/c/' + encodeURIComponent(cid)).then(function (j) {
      var it = ghItems(j);
      if (sq <= (CM.rap[cid] | 0) || w0 !== (CM.wver[cid] | 0)) return false;
      CM.rap[cid] = sq; ghApply(cid, it); return true;
    });
  }
  function ghDo(cid, method, path, body) { // 쓰기는 게시판마다 한 줄로(한 게시판의 응답 없는 요청이 다른 게시판을 막지 않음). 앞 작업이 실패해도 다음 작업은 이어서 실행
    var run = function () {
      return ghCall(method, path, body).then(function (j) { var it = ghItems(j); CM.wver[cid] = (CM.wver[cid] | 0) + 1; ghApply(cid, it); });
    };
    var p = (CM.qs[cid] || Promise.resolve()).then(run, run);
    CM.qs[cid] = p.then(function () {}, function () {});
    return p;
  }
  function ghSync(cid) { // 화면은 다시 그리지 않고 최신 목록만 받아 둬요(수정 충돌 뒤에도 쓰던 내용을 지우지 않으려고)
    return ghRead(cid).then(function () {}, function () {});
  }
  function ghLoad(cid, quiet, done) { // quiet: 새로고침 버튼 — 목록을 비우지 않고 다시 읽음
    if (!quiet && cid === CM.cur && !CM.rdy[cid]) { CM.ready = false; CM.slow = false; }
    var tm = quiet ? 0 : setTimeout(function () { if (cid === CM.cur && !CM.rdy[cid]) { CM.slow = true; cmList(); } }, 10000);
    ghRead(cid).then(function () { clearTimeout(tm); cmList(); if (done) done(true); },
      function () { clearTimeout(tm); if (quiet || CM.rdy[cid]) { if (done) done(false); } else { CM.failed = true; cmList(); if (done) done(false); } }); // 이미 받아 둔 목록이 있으면 실패해도 그대로 보여 줌
  }
  function ghStart() {
    if (!(window.crypto && crypto.subtle)) { CM.failed = true; return; }
    CM.be = 'gh'; CM.db = true; CM.can = true; CM.admin = false; CM.failed = false;
    ghIdent().then(function (id) { CM.uid = id; var c = CM.cur; if (c) ghLoad(c); ptOnId(); bdOnId(); cmList(); }, function () { CM.failed = true; cmList(); });
  }
  function cmStop() { CM.gen++; if (CM.unsub) { try { CM.unsub(); } catch (e) {} CM.unsub = null; } }
  function cmRestart() { cmStop(); CM.started = false; CM.failed = false; CM.slow = false; CM.ready = false; CM.db = null; CM.be = 'db'; cmStart(); }
  function cmOnStatic() { // 카탈로그가 정적 모드로 바뀌었는데 게시판이 아티팩트 DB 를 기다리거나 실패한 상태면 연결을 다시 고름(COM-10)
    if (CM.started && CM.be === 'db' && (!CM.db || CM.failed) && CM_API) cmRestart();
  }
  function cmTryOp(key, text, cid) { // 같은 내용을 다시 남길 때 같은 작업 번호·같은 암호문을 재사용: 저장은 됐는데 응답만 잃은 경우에도 중복 글이 생기지 않음(COM-13)
    var t = CM.try[key]; if (t && Date.now() - t.at < 600000) return Promise.resolve(t);
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return cmSeal(text, id, cid).then(function (s) { return (CM.try[key] = { id: id, v: s.v, d: s.d, at: Date.now() }); });
  }
  function cmTryDone(key) { delete CM.try[key]; }
  function cmMutate(uid, mut) { // 아티팩트 DB: 큐에서 차례가 왔을 때의 최신 목록을 기준으로 바꿔 저장(앞선 변경을 덮어쓰지 않음). 앞 작업이 실패해도 다음 작업은 이어서 실행(COM-03)
    var run = function () {
      var cur = (CM.docs[uid] || (uid === CM.uid && CM.pendingMine) || []).slice(), next = mut(cur); // mut 가 던지면 저장하지 않고 호출한 쪽에 오류로 알림
      if (next === null) return; // 바뀐 게 없으면(같은 작업의 재시도 등) 저장하지 않음
      return CM.db.doc('comments/' + uid).set({ items: next }).then(function () { CM.docs[uid] = next; if (uid === CM.uid) CM.pendingMine = next; });
    };
    var p = CM.q.then(run, run);
    CM.q = p.then(function () {}, function () {});
    return p;
  }
  function cmAdd(cid, item, pm) { // pm: 파티 글의 슬롯 정보(평문, 검색용). 서버가 모르는 필드는 무시하니 예전 서버에서도 안전해요
    if (CM.be === 'gh') return ghDo(cid, 'POST', '/c/' + encodeURIComponent(cid), { k: CM.okey, item: { i: item.i, v: item.v, d: item.d, p: item.p, pm: pm } });
    return cmMutate(CM.uid, function (cur) {
      if (cur.some(function (x) { return x.i === item.i; })) return null; // 같은 작업의 재시도: 이미 저장됐으니 쓰지 않고 성공
      if (cur.length >= CM_CAP) throw { code: 'cap_full' }; // 오래된 글을 몰래 지우지 않고, 가득 찼다고 알림
      cur.push(item); return cur;
    });
  }
  function cmVote(cid, id, dir) {
    if (CM.be !== 'gh') return Promise.reject({ code: 'novote' });
    return ghDo(cid, 'POST', '/c/' + encodeURIComponent(cid) + '/' + encodeURIComponent(id) + '/vote', { k: CM.okey, v: dir });
  }
  function cmReplace(cid, id, nw, pm) {
    if (CM.be === 'gh') return ghDo(cid, 'PUT', '/c/' + encodeURIComponent(cid) + '/' + encodeURIComponent(id), { k: CM.okey, v: nw.v, d: nw.d, pm: pm, rev: nw.r }); // rev: 수정하려고 볼 때의 수정 번호(예전 서버는 무시)
    return cmMutate(CM.uid, function (cur) {
      var ix = -1; cur.forEach(function (x, j) { if (x.i === id) ix = j; });
      if (ix < 0) throw { code: 'gone' };
      cur[ix] = Object.assign({}, cur[ix], { v: nw.v, d: nw.d, e: nw.e }); // 본문만 바꾸고 부모(p)·게시판(k) 등 나머지는 최신 저장본 그대로
      return cur;
    });
  }
  function cmRemove(cid, u, id) { // 내 코멘트면 지우기. 남의 것이고 내가 관리자면 '수감된 댓글입니다.'(g:2)로 바꿔 둠(본문·작성자 표시는 지우고, 답글 자리는 그대로)
    var adm = u !== CM.uid && cmAdm();
    if (CM.be === 'gh') return ghDo(cid, 'DELETE', '/c/' + encodeURIComponent(cid) + '/' + encodeURIComponent(id), adm ? { k: CM.okey, adm: cmAdmTok() } : { k: CM.okey });
    if (adm) return cmMutate(u, function (cur) {
      var ix = -1; cur.forEach(function (x, j) { if (x.i === id) ix = j; });
      if (ix < 0 || cur[ix].g === 2) throw { code: 'gone' };
      var o = cur[ix], t = { i: o.i, k: o.k, t: o.t, v: '', d: '', u: o.u, g: 2 };
      if (o.p) t.p = o.p;
      cur[ix] = t; return cur;
    });
    return cmMutate(u, function (cur) {
      var next = cur.filter(function (x) { return x.i !== id; });
      if (next.length === cur.length) throw { code: 'gone' };
      return next;
    });
  }
