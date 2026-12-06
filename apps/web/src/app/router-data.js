  function route(noScroll) {
    closeGroups();
    var h = location.hash.slice(1);
    var m = /^character-([A-Za-z0-9-]+)$/.exec(h);
    var home = (h === '' || h === 'home');
    $('home-view').hidden = !home;
    $('site-header').hidden = home;
    $('site-main').hidden = home;
    var cal = (h === 'calendar');
    var gal = (h === 'gallery'), pty = (h === 'party');
    $('list-view').hidden = !!m || cal || gal || pty;
    $('party-view').hidden = !pty;
    $('calendar-view').hidden = !cal;
    $('gallery-view').hidden = !gal;
    if (!$('list-view').hidden && window.__bnSync) setTimeout(window.__bnSync, 0);
    if (cal) calRender();
    if (gal) galRender();
    if (pty) ptRender();
    $('detail-view').hidden = !m;
    var c = m ? store.filter(function (x) { return x.id === m[1]; })[0] : null;
    if (m) {
      $('infobox').hidden = !c;
      $('infobox').innerHTML = c ? detailHtml(c) : '';
      $('detail-msg').textContent = c ? '' : (loaded ? '캐릭터를 찾을 수 없어요.' : '불러오는 중…');
    }
    closeVideo(); mediaUpdate(c); themeUpdate(c);
    if (!noScroll && (m || home || cal || gal || pty || h === 'list')) window.scrollTo(0, 0);
  }
  // 캐릭터 상세 주소로 바로 들어와도 뒤로가기를 누르면 캐릭터 목록으로 가도록, 기록에 목록을 한 칸 끼워 둡니다.
  try {
    var hh = location.hash.slice(1);
    if (/^character-[A-Za-z0-9-]+$/.test(hh) && !(history.state && history.state.bk)) {
      history.replaceState({ bk: 1 }, '', '#list');
      history.pushState({ bk: 1 }, '', '#' + hh);
    }
  } catch (e) {}
  window.addEventListener('hashchange', function () { route(); });
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('#grid a.mini');
    if (!a || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ev.preventDefault();
    var g = $('grid'); if (g.classList.contains('picking')) return;
    var r = a.getBoundingClientRect(), href = a.getAttribute('href');
    g.classList.add('picking'); a.classList.add('picked');
    var w = document.createElement('div'); w.className = 'pw2'; document.body.appendChild(w);
    setTimeout(function () { w.classList.add('on'); }, 220);
    setTimeout(function () {
      location.hash = href; g.classList.remove('picking'); a.classList.remove('picked');
      requestAnimationFrame(function () { requestAnimationFrame(function () { w.classList.add('out'); setTimeout(function () { w.remove(); }, 700); }); });
    }, 760);
  });

  (function () {
    var en = document.querySelector('#home-view .enter'); if (!en) return;
    en.addEventListener('click', function (ev) {
      ev.preventDefault();
      var hv = $('home-view'); if (hv.classList.contains('leaving')) return;
      hv.classList.add('leaving');
      var wp = document.createElement('div'); wp.className = 'enter-wipe'; document.body.appendChild(wp); setTimeout(function () { wp.remove(); }, 1600);
      setTimeout(function () {
        hv.classList.remove('leaving');
        var g = $('grid'); g.classList.add('stag'); window.__stag = 1;
        location.hash = '#list';
        applyStag();
      }, 600);
    });
    window.applyStag = function () {
      var g = $('grid'); if (!g || !g.classList.contains('stag')) return;
      Array.prototype.forEach.call(g.children, function (c, i) { c.style.setProperty('--i', Math.min(i, 24)); });
      clearTimeout(window.__stagT); window.__stagT = setTimeout(function () { g.classList.remove('stag'); }, 2600);
    };
  })();


  // 실시간 반영: 캐릭터가 추가·수정·삭제되면 목록과 상세 화면이 바로 갱신됩니다.
  var timer = setTimeout(function () { if (!loaded) fail(); }, 10000);
  function onData(snap) {
    var first = !loaded;
    store = snap.docs.map(function (d) { var o = Object.assign({}, d.data() || {}); o.id = d.id; return o; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0) || (a.id < b.id ? -1 : 1); });
    store.forEach(function (c) { if (!first && !seen[c.id]) fresh[c.id] = 1; seen[c.id] = 1; });
    loaded = true; failed = false; clearTimeout(timer);
    render(); route(true);
    setTimeout(function () { fresh = {}; }, 1200);
  }
  function fail() {
    failed = true;
    if (!loaded) {
      store = [];
      for (var n = 1; n <= 12; n++) store.push({ id: 'c' + (n < 10 ? '0' : '') + n, order: n });
    }
    render(); route(true);
  }
  var cl = window.claude;
  if (cl && cl.use) {
    cl.use('db').then(function (db) {
      if (!db) return loadStatic();
      db.collection('characters').onSnapshot(onData, loadStatic);
    }, loadStatic);
  } else {
    loadStatic();
  }
  // 아티팩트 밖(GitHub Pages 등)에서는 data/characters.json 을 읽어 같은 화면을 보여 줍니다.
  var staticTry = 0;
  function loadStatic() {
    isStaticMode = true; AW_RES = 'assets/' + AW_RES_ID + '.webp';
    fetch('data/characters.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); // 404·500 을 빈 카탈로그로 착각하지 않음
      return r.text();
    }).then(function (txt) {
      // 에셋 주소(/_blob/<id>)는 값이 정확히 그 형식일 때만 바꿈(일반 문장 속 같은 글자는 건드리지 않음)
      var obj = JSON.parse(txt, function (k, v) { return typeof v === 'string' ? v.replace(/^\/_blob\/([0-9a-f]{32})$/, 'assets/$1.webp') : v; });
      var ids = obj && typeof obj === 'object' && !Array.isArray(obj) ? Object.keys(obj) : [];
      if (!ids.length || ids.some(function (id) { var c = obj[id]; return !c || typeof c !== 'object' || Array.isArray(c); })) throw new Error('카탈로그 형식 오류');
      onData({ docs: ids.map(function (id) { return { id: id, data: function () { return obj[id]; } }; }) });
    }).catch(function (e) {
      if (window.console) console.warn('카탈로그를 읽지 못했어요:', e && e.message);
      fail(); // 이미 불러온 정상 데이터가 있으면 그대로 두고, 없으면 준비 중 표시
      if (!loaded && staticTry++ < 3) setTimeout(loadStatic, 6000 * staticTry); // 일시 오류면 몇 번 다시 시도
    });
  }


