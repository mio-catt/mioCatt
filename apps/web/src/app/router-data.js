  // 화면 이동 전환(카드 확대·홈 입장 효과)을 한 곳에서 관리해요: 한 번에 하나만, 다른 이동이 시작되면 대기 중인 전환을 취소(늦게 주소를 바꾸지 않음)
  var NAV = window.__nav = { t: 0, els: [], undo: null };
  NAV.cancel = function () {
    if (!NAV.t) return;
    clearTimeout(NAV.t); NAV.t = 0;
    NAV.els.forEach(function (n) { if (n && n.remove) n.remove(); }); NAV.els = [];
    if (NAV.undo) { var u = NAV.undo; NAV.undo = null; u(); }
  };
  // 지금 상세 화면에 그려 둔 캐릭터(데이터가 갱신돼도 같으면 모달·재생 위치·입력을 건드리지 않기 위한 표시)
  var DET = { id: '', key: '', sig: '' };
  function detSig(c) { try { return JSON.stringify(c); } catch (e) { return String(Math.random()); } }
  var TITLES = { list: '캐릭터 목록', calendar: '캘린더', gallery: '갤러리', party: '파티 구성', partyhub: '파티 편성', karma: '궤도 너머', illusion: '과거의 잔상', utilhub: '유틸리티', naps: 'NAPS', play: '연주', pinkpus: '핑크퍼스', checklist: '체크리스트', playlist: 'Playlist', pcontest: '대회', customParty: '나만의 조합', updates: '업데이트', notice: '공지' };
  // route: 주소가 바뀌었을 때(hashchange·직접 호출). dataOnly: 카탈로그가 갱신됐을 때 — 주소는 그대로라서 보던 모달·전환·펼친 분류를 닫지 않고,
  // 상세는 보던 캐릭터가 실제로 바뀌었을 때만 다시 그려요
  function route(noScroll, dataOnly) {
    if (!dataOnly) { NAV.cancel(); closeGroups(); }
    var h = rtInner(location.hash);   // 화면 주소는 한국어(#연주-3 → play-3)·예전 영문 모두 안쪽 이름으로, 한글이 인코딩된 주소도 풀어서
    if (/^guitar(-|$)/.test(h)) h = 'play' + h.slice(6);   // 예전 주소 #guitar 는 #연주 로 이어 줘요
    var ro = rtOuter(h); if (ro && rtDecode(location.hash) !== rtDecode(ro)) { try { history.replaceState(history.state, '', ro); } catch (e) {} }   // 예전 영문 주소로 들어와도 주소창은 한국어로 바로잡아요
    var lg = /^character-.+$/.test(h), ck = charKey(h), c = ck ? charFind(ck) : null;   // 주소는 #<한국어 이름>(예전 #character-… · 번호 주소도 열려요)
    var m = (lg || c || (!loaded && ck)) ? [h, ck] : null;   // 데이터가 오기 전에는 이름 주소일 수 있다고 보고 기다리고, 온 뒤에도 못 찾으면 다른 알 수 없는 주소처럼 목록으로 둬요(예전 #character-… 형식만 '찾을 수 없어요' 안내)
    var home = (h === '' || h === 'home');
    $('home-view').hidden = !home; document.documentElement.classList.toggle('on-home', !!home); // 홈에서는 옆 스크롤바를 숨김(홈은 화면 한 장에 딱 맞아요)
    $('site-header').hidden = home;
    $('site-main').hidden = home;
    $('site-footer').hidden = home;   // 하단 제작자 표시: 홈에서는 홈 화면 안의 한 줄 크레딧으로 대신해요
    var cal = (h === 'calendar');
    var pm = /^party-([A-Za-z0-9_-]{1,40})$/.exec(h), gal = (h === 'gallery'), pty = (h === 'party') || !!pm;   // #파티-구성-<글 번호>(예전 #party-<글 번호>): 파티 게시판에서 그 글로 바로 이동(새 탭·새로고침·뒤로 가기에서도 같은 글)
    PT.focus = pm ? pm[1] : ''; if (!pm) PT.fdone = '';
    var ph = (h === 'partyhub');   // 파티 편성: 파티 구성 · 궤도 너머 · 과거의 잔상 중 고르는 들머리 화면
    var checklist = (h === 'checklist');
    var pls = (h === 'playlist');   // Playlist: 이환 EP·노래 모음(features/media/playlist.js)
    var uh = (h === 'utilhub');   // 유틸리티: NAPS · 연주 · 핑크퍼스 · 체크리스트 · Playlist 중 고르는 들머리 화면
    var pc = (h === 'pcontest');   // 대회: 나만의 조합 중 고르는 들머리 화면(앞으로 더 늘어날 수 있어요)
    var nps = (h === 'naps');   // NAPS: 게임 속 지도(features/map/map.js)
    var bdm = /^(play|pinkpus|karma|illusion|customParty)(?:-([A-Za-z0-9_-]{1,40}))?$/.exec(h), bdk = bdm ? bdm[1] : '';   // 유틸리티·파티 편성·대회 게시판: #연주 · #핑크퍼스 · #궤도-너머 · #과거의-잔상 · #나만의-조합 (끝에 -<글 번호>를 붙이면 그 글로 바로 이동)
    bdFocus(bdk, bdm && bdm[2] || '');
    var um = /^(updates|notice)(?:-([A-Za-z0-9_-]{1,40}))?$/.exec(h), ubd = um ? um[1] : '';   // #업데이트(-1-6 = 그 버전) · #공지(-9 = 그 공지)
    $('list-view').hidden = !!m || cal || gal || pty || nps || !!bdk || !!ubd || ph || uh || checklist || pls || pc;
    $('party-view').hidden = !pty; $('naps-view').hidden = !nps; $('partyhub-view').hidden = !ph; $('utilhub-view').hidden = !uh; $('pcontest-view').hidden = !pc;
    $('checklist-view').hidden = !checklist;
    if (checklist) mountChecklist();
    $('playlist-view').hidden = !pls;
    if (pls) plsRender();
    $('play-view').hidden = bdk !== 'play'; $('pinkpus-view').hidden = bdk !== 'pinkpus';
    $('karma-view').hidden = bdk !== 'karma'; $('illusion-view').hidden = bdk !== 'illusion';
    $('customParty-view').hidden = bdk !== 'customParty';
    $('updates-view').hidden = ubd !== 'updates'; $('notice-view').hidden = ubd !== 'notice';
    $('calendar-view').hidden = !cal;
    $('gallery-view').hidden = !gal;
    if (!$('list-view').hidden && window.__bnSync) setTimeout(window.__bnSync, 0);
    if (cal) calRender();
    if (gal) galRender();
    if (pty) ptRender();
    if (bdk) bdRender(bdk);
    if (nps) napsRender(); else napsLeave();   // 지도: 들어올 때 그리고, 나가면 「크게 보기」를 풀어요
    if (!dataOnly) { if (ubd === 'updates') upRender(um[2] || ''); else if (ubd === 'notice') ntRender(um[2] || ''); }   // 카탈로그 갱신(dataOnly) 때는 다시 그리지 않아요(펼쳐 둔 공지가 접히지 않게)
    $('detail-view').hidden = !m;
    if (c && (lg || ck !== charSlug(c))) { try { history.replaceState(history.state, '', charHash(c)); } catch (e) {} }   // 번호·영문 주소로 들어와도 주소창은 한국어 표기로 바로잡아요(기록·뒤로 가기는 그대로)
    var keep = !!(dataOnly && m && c && DET.id === c.id && DET.sig === detSig(c));   // 보던 캐릭터가 그대로면 아무것도 다시 그리지 않음
    if (m && !keep) {
      var gone = !c && loaded && (DET.id === ck || DET.key === ck);   // 보던 캐릭터가 카탈로그에서 사라진 경우: 이유와 돌아갈 길을 알려 줌
      $('infobox').hidden = !c;
      $('infobox').innerHTML = c ? detailHtml(c) : '';
      if (c) $('detail-msg').textContent = '';
      else $('detail-msg').innerHTML = loaded ? (gone ? '보고 있던 캐릭터가 목록에서 없어졌어요(삭제되었거나 이름이 바뀌었을 수 있어요). ' : '캐릭터를 찾을 수 없어요. ') + '<a href="#홈">캐릭터 목록으로 돌아가기</a>' : '불러오는 중…';
      DET.id = c ? c.id : (gone ? '' : DET.id); DET.key = c ? ck : (gone ? '' : DET.key); DET.sig = c ? detSig(c) : '';
    }
    if (!(dataOnly && (!m || keep))) { closeVideo(true); mediaUpdate(c); themeUpdate(c); }   // 데이터 갱신 때 상세가 아닌 화면(갤러리 등)의 모달은 닫지 않음
    if (!m) { DET.id = ''; DET.key = ''; DET.sig = ''; }
    try { document.title = (m ? (c && c.name ? c.name : '캐릭터') : home ? '' : (TITLES[pm ? 'party' : bdk || ubd || h] || TITLES.list)) + (m || !home ? ' · ' : '') + 'NTE World'; } catch (e) {}
    if (!noScroll && !dataOnly && (m || home || cal || gal || pty || nps || bdk || ph || uh || checklist || pls || pc || h === 'list' || (ubd === 'updates' || (ubd === 'notice' && !um[2])))) window.scrollTo(0, 0);
  }
  // 캐릭터 상세 주소로 바로 들어와도 뒤로가기를 누르면 캐릭터 목록으로 가도록, 기록에 목록을 한 칸 끼워 둡니다.
  try {
    var hh = location.hash.slice(1);
    if (charKey(hh) && !(history.state && history.state.bk)) {
      history.replaceState({ bk: 1 }, '', rtHash('list'));
      history.pushState({ bk: 1 }, '', '#' + hh);
    }
  } catch (e) {}
  window.addEventListener('hashchange', function () { route(); });
  (function () {
    var en = document.querySelector('#home-view .enter'); if (!en) return;
    en.addEventListener('click', function (ev) {
      if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;   // 새 탭 열기 등은 링크 그대로
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;               // 동작 줄이기: 효과 없이 링크 이동
      ev.preventDefault();
      var hv = $('home-view'); if (hv.classList.contains('leaving') || NAV.t) return;
      hv.classList.add('leaving');
      var wp = document.createElement('div'); wp.className = 'enter-wipe'; document.body.appendChild(wp); setTimeout(function () { wp.remove(); }, 1600);
      NAV.els = [wp]; NAV.undo = function () { hv.classList.remove('leaving'); };
      NAV.t = setTimeout(function () {
        NAV.t = 0; NAV.els = []; NAV.undo = null;
        hv.classList.remove('leaving');
        var g = $('grid'); g.classList.add('stag'); window.__stag = 1;
        location.hash = rtHash('list');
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
    store = catRows(snap.docs); CAT.byId = catIndex(store); CAT.state = 'ready'; CAT.source = isStaticMode ? 'static' : 'artifact'; CAT.raw = snap.raw || function () { return catRawOf(snap.docs); }; CAT.rev = null;
    store.forEach(applyPreviewArt);
    store.forEach(function (c) { if (!first && !seen[c.id]) fresh[c.id] = 1; seen[c.id] = 1; });
    loaded = true; failed = false; clearTimeout(timer);
    render(); route(true, true);
    setTimeout(function () { fresh = {}; }, 1200);
  }
  function fail() {
    failed = true; if (!loaded) CAT.state = 'failed';
    if (!loaded) {
      store = [];
      for (var n = 1; n <= 12; n++) store.push({ id: 'c' + (n < 10 ? '0' : '') + n, order: n });
    }
    render(); route(true, true);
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
    isStaticMode = true; AW_RES = typeof assetPath === 'function' ? assetPath(AW_RES_ID) : 'assets/' + AW_RES_ID + '.webp';
    cmOnStatic(); // 게시판이 아직 아티팩트 DB 를 기다리거나 실패한 상태면 중계 서버 연결로 다시 고름
    fetch('data/characters.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); // 404·500 을 빈 카탈로그로 착각하지 않음
      return r.text();
    }).then(function (txt) {
      var c = catFromText(txt); // 읽기 방식만 다르고 모델은 같아요(characters/repository.js)
      onData({ docs: c.docs, raw: c.raw });
    }).catch(function (e) {
      if (window.console) console.warn('카탈로그를 읽지 못했어요:', e && e.message);
      fail(); // 이미 불러온 정상 데이터가 있으면 그대로 두고, 없으면 준비 중 표시
      if (!loaded && staticTry++ < 3) setTimeout(loadStatic, 6000 * staticTry); // 일시 오류면 몇 번 다시 시도
    });
  }


