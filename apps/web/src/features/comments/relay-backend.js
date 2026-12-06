  // ── 중계 서버 백엔드(로그인 없이): 브라우저 ↔ 중계 서버(Cloudflare Worker) ↔ GitHub 비공개 저장소. 토큰은 서버에만 있음 ──
  // 글쓴이 = '이 브라우저'. 브라우저가 가진 비밀값(k)은 저장소·서버에 남지 않고, 수정·삭제 때만 서버에 보냅니다.
  CM.be = 'db'; CM.cache = {};
  function ghHex(buf, n) { return Array.prototype.map.call(new Uint8Array(buf).slice(0, n), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function ghIdent() {
    var k = null; try { k = localStorage.getItem('nte-cm-key'); } catch (e) {}
    if (!k || !/^[0-9a-f]{32}$/.test(k)) { k = ghHex(crypto.getRandomValues(new Uint8Array(16)), 16); try { localStorage.setItem('nte-cm-key', k); } catch (e) {} }
    CM.okey = k;
    return crypto.subtle.digest('SHA-256', cmEnc8('nte-cm:' + k)).then(function (b) { return ghHex(b, 12); });
  }
  function ghCall(method, path, body) {
    var o = { method: method, cache: 'no-store' };
    if (body) { o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify(body); }
    return fetch(CM_API.replace(/\/+$/, '') + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw { code: 'http', status: r.status, err: j && j.error };
        return j;
      });
    });
  }
  function ghShow(cid) {
    if (cid === 'party') { CM.ready = CM.ready || false; return; }
    var d = {}; (CM.cache[cid] || []).forEach(function (it) { if (cmValid(it) && it.k === cid) (d[it.u || '?'] = d[it.u || '?'] || []).push(it); });
    CM.docs = d; CM.ready = true; CM.slow = false;
  }
  function ghDo(cid, method, path, body) { // 쓰기는 한 번에 하나씩
    var run = function () { return ghCall(method, path, body).then(function (j) { CM.cache[cid] = Array.isArray(j.items) ? j.items : []; ghShow(cid); }); };
    CM.q = CM.q.then(run, run); return CM.q;
  }
  function ghSync(cid) { // 화면은 다시 그리지 않고 최신 목록만 받아 둬요(수정 충돌 뒤에도 쓰던 내용을 지우지 않으려고)
    return ghCall('GET', '/c/' + encodeURIComponent(cid)).then(function (j) { CM.cache[cid] = Array.isArray(j.items) ? j.items : []; ghShow(cid); }, function () {});
  }
  function ghLoad(cid, quiet, done) { // quiet: 새로고침 버튼 — 목록을 비우지 않고 다시 읽음
    if (!quiet) { CM.ready = false; CM.slow = false; }
    var tm = quiet ? 0 : setTimeout(function () { CM.slow = true; cmList(); }, 10000);
    ghCall('GET', '/c/' + encodeURIComponent(cid)).then(function (j) { clearTimeout(tm); CM.cache[cid] = Array.isArray(j.items) ? j.items : []; ghShow(cid); cmList(); if (done) done(true); },
      function () { clearTimeout(tm); if (quiet) { if (done) done(false); } else { CM.failed = true; cmList(); } });
  }
  function ghStart() {
    if (!(window.crypto && crypto.subtle)) { CM.failed = true; return; }
    CM.be = 'gh'; CM.db = true; CM.can = true; CM.admin = false;
    ghIdent().then(function (id) { CM.uid = id; var c = $('cmtbox').getAttribute('data-cid'); if (c) ghLoad(c); ptOnId(); }, function () { CM.failed = true; cmList(); });
  }
  function cmAdd(cid, item, pm) { // pm: 파티 글의 슬롯 정보(평문, 검색용). 서버가 모르는 필드는 무시하니 예전 서버에서도 안전해요
    if (CM.be === 'gh') return ghDo(cid, 'POST', '/c/' + encodeURIComponent(cid), { k: CM.okey, item: { i: item.i, v: item.v, d: item.d, p: item.p, pm: pm } });
    var cur = (CM.docs[CM.uid] || []).slice(); cur.push(item); if (cur.length > CM_CAP) cur = cur.slice(-CM_CAP);
    return cmSave(CM.uid, cur);
  }
  function cmVote(cid, id, dir) {
    if (CM.be !== 'gh') return Promise.reject({ code: 'novote' });
    return ghDo(cid, 'POST', '/c/' + encodeURIComponent(cid) + '/' + encodeURIComponent(id) + '/vote', { k: CM.okey, v: dir });
  }
  function cmReplace(cid, id, nw, pm) {
    if (CM.be === 'gh') return ghDo(cid, 'PUT', '/c/' + encodeURIComponent(cid) + '/' + encodeURIComponent(id), { k: CM.okey, v: nw.v, d: nw.d, pm: pm, rev: nw.r }); // rev: 수정하려고 볼 때의 수정 번호(예전 서버는 무시)
    var cur = (CM.docs[CM.uid] || []).slice(), ix = -1; cur.forEach(function (x, j) { if (x.i === id) ix = j; });
    if (ix < 0) return Promise.reject({ code: 'gone' }); cur[ix] = nw; return cmSave(CM.uid, cur);
  }
  function cmRemove(cid, u, id) {
    if (CM.be === 'gh') return ghDo(cid, 'DELETE', '/c/' + encodeURIComponent(cid) + '/' + encodeURIComponent(id), { k: CM.okey });
    return cmSave(u, (CM.docs[u] || []).filter(function (x) { return x.i !== id; }));
  }
