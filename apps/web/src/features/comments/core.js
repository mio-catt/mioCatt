  // ── 코멘트 (인연 아래) ──
  // 닉네임은 보는 사람의 계정 번호에서 자동으로 만든 '감정사#0000000'. 코멘트는 아티팩트 DB(comments/<내 번호>)에 저장되고
  // 본문은 AES-GCM 으로 암호화되어 들어갑니다(DB 에는 암호문만 보임). 키는 페이지 코드에 있어 '저장 데이터 보호용'이며 비밀 대화용은 아니에요.
  var CM = { name: '', db: null, uid: null, can: null, admin: false, ready: false, failed: false, slow: false, started: false, docs: {}, plain: {}, q: Promise.resolve(), last: 0, shown: 20, tok: 0, noWrite: false, key: null, editing: null, sort: 'new', open: {}, replyTo: null, rdraft: null };
  var CM_MAX = 500, CM_CAP = 200;
  // GitHub 저장소 연결(GitHub Pages 등 아티팩트 밖에서 로그인 없이 쓰는 코멘트): 코멘트 전용 저장소 'owner/repo' 와 그 저장소 하나에만 권한을 준 토큰.
  var CM_API = 'https://nte-comments.sinjehin.workers.dev';
  function cmEnc8(t) { return new TextEncoder().encode(t); }
  function cmB64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function cmUn64(t) { var b = atob(t), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function cmKey() {
    if (CM.key) return CM.key;
    if (!(window.crypto && crypto.subtle)) return Promise.reject(new Error('no-crypto'));
    return CM.key = crypto.subtle.importKey('raw', cmEnc8('nte-directory-archive/comments/v1'), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: cmEnc8('nte-archive-comment-salt'), iterations: 120000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function cmSeal(text, id, cid) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return cmKey().then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: cmEnc8(cid + '|' + id) }, k, cmEnc8(text)); })
      .then(function (ct) { return { v: cmB64(iv), d: cmB64(ct) }; });
  }
  function cmOpen(it) {
    var key = it.i + '.' + it.v; if (CM.plain[key] !== undefined) return Promise.resolve(CM.plain[key]);
    return cmKey().then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: cmUn64(it.v), additionalData: cmEnc8(it.k + '|' + it.i) }, k, cmUn64(it.d)); })
      .then(function (b) { return (CM.plain[key] = new TextDecoder().decode(b)); }, function () { return (CM.plain[key] = null); });
  }
  function cmNick(uid) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, i, ch;
    for (i = 0; i < uid.length; i++) { ch = uid.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return '감정사#' + ('0000000' + (((h2 & 0x1fffff) * 4294967296 + (h1 >>> 0)) % 10000000)).slice(-7);
  }
  function cmArr(a) { return a === undefined || (Array.isArray(a) && a.length <= 5000 && a.every(function (x) { return typeof x === 'string' && x.length <= 24; })); }
  function cmValid(it) {
    return it && typeof it === 'object' && typeof it.i === 'string' && it.i.length <= 40 && typeof it.k === 'string' && it.k.length <= 40 &&
      typeof it.t === 'number' && typeof it.v === 'string' && it.v.length <= 40 && typeof it.d === 'string' && it.d.length <= 4000 && (it.e === undefined || typeof it.e === 'number') && (it.u === undefined || (typeof it.u === 'string' && it.u.length <= 64)) && (it.p === undefined || (typeof it.p === 'string' && it.p.length <= 40)) && (it.g === undefined || it.g === 1 || it.g === 2) && cmArr(it.up) && cmArr(it.dn);
  }
  // 관리자 여부: 아티팩트에선 소유자(CM.admin), 사이트에선 이 브라우저가 관리자 열쇠로 열렸는지(점검 관리와 같은 열쇠). 서버는 따로 한 번 더 확인해요.
  function cmAdmTok() { var a = window.NTE_MAINT_API; try { return a && a.adminToken ? a.adminToken() : ''; } catch (e) { return ''; } }
  function cmAdm() { return CM.be === 'gh' ? !!cmAdmTok() : CM.admin === true; }
  function cmStart() {
    if (CM.started) return; CM.started = true;
    var gen = ++CM.gen, cl = window.claude;
    if (!(cl && cl.use) || isStaticMode) { if (CM_API) ghStart(); else CM.failed = true; return; }
    Promise.all([cl.use('db'), cl.use('user')]).then(function (r) {
      if (gen !== CM.gen) return; // 그 사이 연결을 다시 골랐다면(정적 모드로 전환 등) 이 늦은 결과는 버림
      var db = r[0], user = r[1];
      if (!db) { CM.failed = true; cmList(); return; }
      CM.db = db;
      return (user ? Promise.all([user.id(), user.canEdit(), user.can('data.write'), user.isOwner ? Promise.resolve(user.isOwner()).catch(function () { return false; }) : false]) : Promise.resolve([null, false, null, false])).then(function (u) {
        if (gen !== CM.gen) return;
        CM.uid = u[0]; CM.admin = u[3] === true; CM.can = u[2]; // 관리자 = 아티팩트 소유자(소유자 확인은 아티팩트 서버가 해 줘요). 소유자만 DB 규칙상 남의 코멘트 문서도 쓸 수 있어요
        var tm = setTimeout(function () { if (gen === CM.gen) { CM.slow = true; cmList(); } }, 10000);
        CM.unsub = db.collection('comments').onSnapshot(function (snap) {
          if (gen !== CM.gen) return;
          clearTimeout(tm); CM.slow = false; CM.ready = true; CM.failed = false; CM.at = Date.now();
          var d = {}; snap.docs.forEach(function (x) { var v = x.data() || {}; d[x.id] = Array.isArray(v.items) ? v.items.filter(cmValid) : []; });
          if (CM.uid && CM.pendingMine && !d[CM.uid]) d[CM.uid] = CM.pendingMine;
          CM.docs = d; cmList(); ptList(); ptSumRefresh(); bdAllList();
        }, function () { if (gen !== CM.gen) return; clearTimeout(tm); CM.failed = true; cmList(); ptList(); ptSumRefresh(); bdAllList(); });
      });
    }).catch(function () { if (gen === CM.gen) { CM.failed = true; cmList(); } });
  }
