  // ── 카탈로그 읽기 경계(정규화 · ID 인덱스 · 로딩 상태 · 리비전) ──
  // 정적 JSON(GitHub Pages)과 아티팩트 DB 는 읽는 방법만 다르고, 둘 다 여기를 지나 같은 모델이 돼요(contracts/catalog-read.md).
  //   모델: store = [ { id, …캐릭터 문서의 필드 } ] (order → id 순) · CAT.byId[id] = store 안의 같은 객체
  //   읽기 쪽이 넘기는 것: { docs: [ { id, data() } ], raw?: () => 문서 id→내용 객체 }  (아티팩트는 onSnapshot 의 문서 묶음 하나가 한 시점)
  // 이 파일의 함수는 DOM·네트워크를 모르고 입력만으로 결과를 돌려줘요.
  var CAT = { state: 'loading', source: '', byId: {}, raw: null, rev: null }; // state: loading | ready | failed, source: static | artifact
  function catRows(docs) {
    return docs.map(function (d) { var o = Object.assign({}, d.data() || {}); o.id = d.id; return o; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0) || (a.id < b.id ? -1 : 1); });
  }
  function catIndex(rows) { var m = {}; rows.forEach(function (c) { m[c.id] = c; }); return m; }
  function catValid(obj) { // { id: 캐릭터 객체, … } 이고 비어 있지 않을 것(404·500·빈 파일을 빈 카탈로그로 착각하지 않음)
    return !!obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length > 0 && Object.keys(obj).every(function (id) { var c = obj[id]; return !!c && typeof c === 'object' && !Array.isArray(c); });
  }
  function catDocs(obj) { return Object.keys(obj).map(function (id) { return { id: id, data: function () { return obj[id]; } }; }); }
  function catRawOf(docs) { var o = {}; docs.forEach(function (d) { o[d.id] = d.data(); }); return o; }
  function catFromText(txt) { // 정적 JSON 글자 → 읽기 결과. 에셋 주소(/_blob/<id>)는 값이 정확히 그 형식일 때만 이름표(shared/asset-names.js)의 파일 주소로 바꿈(일반 문장 속 같은 글자는 건드리지 않음)
    var obj = JSON.parse(txt, function (k, v) { return typeof v === 'string' ? v.replace(/^\/_blob\/([0-9a-f]{32})$/, function (m, id) { return typeof assetPath === 'function' ? assetPath(id) : 'assets/' + id + '.webp'; }) : v; });
    if (!catValid(obj)) throw new Error('카탈로그 형식 오류');
    return { docs: catDocs(obj), raw: function () { return JSON.parse(txt); } }; // 리비전은 치환 전 원본으로 계산해요
  }
  // 리비전 = 정본(characters.json) 내용의 해시 16자리 — tools/deploy/build_catalog.mjs 가 만드는 data/catalog/index.json 의 revision 과 같은 값이에요.
  function catCanon(v) { return Array.isArray(v) ? v.map(catCanon) : v && typeof v === 'object' ? Object.keys(v).sort().reduce(function (o, k) { o[k] = catCanon(v[k]); return o; }, {}) : v; }
  function catSha256(s) { // 동기식 SHA-256(브라우저의 crypto.subtle 은 비동기라서). 입력은 UTF-8 로 바꿔 계산
    var m = unescape(encodeURIComponent(s)), l = m.length, n = (((l + 8) >> 6) + 1) * 16, w = [], i, j, t;
    for (i = 0; i < n; i++) w[i] = 0;
    for (i = 0; i < l; i++) w[i >> 2] |= m.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[n - 1] = l * 8;
    var K = [], H = [], p = 2, pr, d;
    while (K.length < 64) { pr = true; for (d = 2; d * d <= p; d++) if (p % d === 0) { pr = false; break; } if (pr) { if (K.length < 8) H.push(Math.pow(p, 0.5) * 4294967296 | 0); K.push(Math.pow(p, 1 / 3) * 4294967296 | 0); } p++; }
    var rr = function (x, k) { return (x >>> k) | (x << (32 - k)); }, W = new Array(64);
    for (j = 0; j < n; j += 16) {
      for (i = 0; i < 64; i++) W[i] = i < 16 ? w[j + i] : (W[i - 16] + (rr(W[i - 15], 7) ^ rr(W[i - 15], 18) ^ (W[i - 15] >>> 3)) + W[i - 7] + (rr(W[i - 2], 17) ^ rr(W[i - 2], 19) ^ (W[i - 2] >>> 10))) | 0;
      var a = H.slice();
      for (i = 0; i < 64; i++) {
        var t1 = (a[7] + (rr(a[4], 6) ^ rr(a[4], 11) ^ rr(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[i] + W[i]) | 0,
          t2 = ((rr(a[0], 2) ^ rr(a[0], 13) ^ rr(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    return H.map(function (x) { t = (x >>> 0).toString(16); return ('00000000' + t).slice(-8); }).join('');
  }
  function catRevision(obj) { return catSha256(JSON.stringify(catCanon(obj))).slice(0, 16); }
  function catRevisionNow() { // 지금 화면에 올라온 카탈로그의 리비전(처음 부를 때만 계산). 아직 못 읽었으면 ''
    if (CAT.rev === null && CAT.state === 'ready' && CAT.raw) CAT.rev = catRevision(CAT.raw());
    return CAT.rev || '';
  }
  window.NTE_CAT = { state: function () { return CAT.state; }, source: function () { return CAT.source; }, get: function (id) { return CAT.byId[id] || null; }, revision: catRevisionNow }; // 읽기 전용 조회(점검·확장용)
