  function skinThumb(u) {
    var id = typeof assetId === 'function' ? assetId(u) : ((/([0-9a-f]{32})/.exec(u || '') || [])[1] || ''), t = id && SKIN_TH[id];
    return t ? (/^assets\//.test(u) ? (typeof assetPath === 'function' ? assetPath(t) : 'assets/' + t + '.webp') : '/_blob/' + t) : u;
  }
  function galSkins() {
    var out = [];
    store.forEach(function (c) {
      (Array.isArray(c.skins) ? c.skins : []).forEach(function (v) {
        if (typeof v === 'string') v = { image: v };
        var img = v ? safeUrl(v.image) : ''; if (!img) return;
        var bond = v.bond === true || /인연/.test(String(v.acquire || ''));
        var prs = Array.isArray(v.prices) ? v.prices.filter(function (q) { return q && q.text; }) : [];
        out.push({ id: c.id, name: c.name || '', ver: verNum(c.version), idx: out.length, title: String(v.title || '스킨'), img: img, th: skinThumb(img), bond: bond, acq: bond ? '' : String(v.acquire || ''), pr: bond ? '' : String(v.price || ''), prs: prs, ds: String(v.desc || '') });
      });
    });
    return out;
  }
  function galPictures(url) {
    var id = xKey(url).split('/').pop();
    if (!id || typeof GAL_MEDIA === 'undefined' || !Array.isArray(GAL_MEDIA[id])) return null;
    return GAL_MEDIA[id].map(function (path) { return 'https://pbs.twimg.com/' + path; });
  }
  function galPreview(url, name) {
    var photos = galPictures(url), id = xKey(url).split('/').pop();
    var picks = typeof GAL_PICKS !== 'undefined' && GAL_PICKS[id];
    return photos && (photos[(picks && picks[name] || 1) - 1] || photos[0]);
  }
  function galIllusts() {
    var out = [], byKey = {};
    store.forEach(function (c) { byKey[c.id] = c; if (c.name) byKey[c.name] = c; });
    function add(c, v) {
      if (!v || typeof v !== 'object') return;
      var url = typeof v.url === 'string' && /^https:\/\//.test(v.url) ? v.url : ''; if (!url) return;
      if (siteOf(url) === 'X' && !xAllowed(url)) return;
      var pictures = galPictures(url);
      if (pictures && !pictures.length) return;
      out.push({ id: c ? c.id : '', name: c ? (c.name || '') : String(v.label || ''), title: String(v.title || '일러스트'), artist: String(v.artist || ''), date: String(v.date || ''), desc: String(v.desc || ''), text: String(v.text || ''), account: String(v.account || ''), img: galPreview(url, c && c.name) || safeUrl(v.image), url: url, site: String(v.site || siteOf(url)) });
    }
    store.forEach(function (c) { (Array.isArray(c.illusts) ? c.illusts : []).forEach(function (v) { add(c, v); }); });
    (Array.isArray(window.NTE_ILLUSTS) ? window.NTE_ILLUSTS : []).forEach(function (v) { add(v && byKey[v.char || v.label] || null, v); });
    return out;
  }
  // 도감(아이템 도감): 2026-12 추가 — 캐릭터 데이터가 아닌 공용 자산 모음.
  // Pages 용 페이지는 가벼워야 해서(split-assets.test.mjs) 조각으로 심지 않고, data/item-gallery.json 을 따로 불러와요
  // (아티팩트에서도 index.html 과 함께 올려 둔 파일이라 fetch 로 그대로 읽혀요).
  var ARC_CAT_KO = { Item: '아이템', Furniture: '가구', Decoration: '장식', Fish: '낚시', AvatarFrame: '아바타 테두리', AvatarImage: '아바타 사진', Track: '음반', Appearance: '코스튬', Minigame: '미니게임 UI' };
  var ARC_CAT_ORDER = ['Item', 'Furniture', 'Decoration', 'Fish', 'AvatarFrame', 'AvatarImage', 'Appearance', 'Track', 'Minigame'];
  // 도감 속 그림 주소는 홈페이지와 아티팩트가 달라서 arcUrl(shared/arc-images.js)로만 만들어요.
  var ARC_DATA = null, ARC_LOADING = false;
  function galArchiveLoad() {
    if (ARC_DATA || ARC_LOADING || !window.fetch) return;
    ARC_LOADING = true;
    fetch('data/item-gallery.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      ARC_DATA = Array.isArray(j) ? j : [];
    }).catch(function (e) {
      if (window.console) console.warn('도감 자료를 읽지 못했어요:', e && e.message);
      ARC_DATA = [];
    }).then(function () {
      ARC_LOADING = false; galSig = ''; if (galTab === 'arc') galRender();
      if (typeof bnGiftDataReady === 'function') bnGiftDataReady(); // 인연 탭의 선물 아이콘도 이제 도감 자료를 쓸 수 있으면 다시 그려요
    });
  }
  function galArchive() {
    if (!ARC_DATA) { galArchiveLoad(); return []; }
    return ARC_DATA.map(function (v, i) {
      return { cat: v.cat, name: v.n || '', idx: i, img: arcUrl(v), d: v.d || '', fl: v.fl || '', g: v.g || '', src: v.src || '' };
    });
  }
  function galRender() {
    var box = $('gal-box'); if (!box) return;
    var skins = galSkins(), ills = galIllusts(), arc = galArchive();
    var illCount = new Set(ills.map(function (x) { return x.url; })).size;
    var items = galTab === 'ill' ? ills : galTab === 'arc' ? arc : skins;
    var sig = galTab + '|' + galFilter + '|' + galSort + '|' + galSeed + '|' + Math.floor(Date.now() / 60000) + '|' + skins.length + '|' + ills.length + '|' + arc.length + '|' + (skins[0] ? skins[0].img : '');
    if (sig === galSig) return; galSig = sig; galPage = GAL_PAGE;
    var tabs = '<div class="gal-tabs" role="tablist" aria-label="갤러리 분류"><button type="button" role="tab" class="gal-tab' + (galTab === 'skin' ? ' on' : '') + '" data-gt-tab="skin" aria-selected="' + (galTab === 'skin') + '">스킨 <i>' + skins.length + '</i></button><button type="button" role="tab" class="gal-tab' + (galTab === 'ill' ? ' on' : '') + '" data-gt-tab="ill" aria-selected="' + (galTab === 'ill') + '">일러스트 <i>' + illCount + '</i></button><button type="button" role="tab" class="gal-tab' + (galTab === 'arc' ? ' on' : '') + '" data-gt-tab="arc" aria-selected="' + (galTab === 'arc') + '">도감 <i>' + arc.length + '</i></button></div>';
    if (!items.length) {
      box.innerHTML = tabs + '<p class="gal-empty">' + (galTab === 'ill' ? '아직 등록된 일러스트가 없어요.' : galTab === 'arc' ? (ARC_DATA ? '아직 정리된 자료가 없어요.' : '불러오는 중…') : (loaded ? '표시할 스킨이 없어요.' : '불러오는 중…')) + '</p>' + (galTab === 'ill' ? '<p class="gal-note">일러스트의 저작권은 각 작가·공식 계정에 있어요. 사진을 누르면 크게 보이고, ‘원본 게시글 보기’ 버튼으로 공식 계정 원글로 이동해요.</p>' : '');
      return;
    }
    var chips, allItems = items;
    if (galTab === 'arc') {
      if (galFilter && ARC_CAT_ORDER.indexOf(galFilter) < 0) galFilter = '';
      var ccnt = {}; items.forEach(function (x) { ccnt[x.cat] = (ccnt[x.cat] || 0) + 1; });
      chips = '<div class="gal-chips" role="group" aria-label="도감 분류"><button type="button" class="gal-chip' + (galFilter ? '' : ' on') + '" data-gf="">전체 <i>' + allItems.length + '</i></button>' +
        ARC_CAT_ORDER.map(function (c) { return '<button type="button" class="gal-chip' + (galFilter === c ? ' on' : '') + (ccnt[c] ? '' : ' zero') + '" data-gf="' + esc(c) + '">' + esc(ARC_CAT_KO[c] || c) + ' <i>' + (ccnt[c] || 0) + '</i></button>'; }).join('') + '</div>';
      chips = '<details class="arc-picker"><summary>분류 <b>' + esc(galFilter ? (ARC_CAT_KO[galFilter] || galFilter) : '전체') + '</b></summary>' + chips + '</details>';
    } else {
      // 분류: 모든 캐릭터를 가나다 순으로, 감정사는 맨 앞
      var chars = store.filter(function (c) { return c.name; }).sort(function (a, b) {
        var fa = a.name === '감정사' ? 0 : 1, fb = b.name === '감정사' ? 0 : 1;
        return fa - fb || a.name.localeCompare(b.name, 'ko');
      });
      var rank = {}, cnt = {};
      chars.forEach(function (c, i) { rank[c.id] = i; cnt[c.id] = 0; });
      var etcN = 0;
      items.forEach(function (x) { if (x.id in cnt) cnt[x.id]++; else if (!x.id) etcN++; });
      if (galFilter && galFilter !== '__etc' && !(galFilter in rank)) galFilter = '';
      if (galFilter === '__etc' && !etcN) galFilter = '';
      // 한 게시글이 여러 캐릭터에 걸쳐 있으면 '전체'에서는 한 번만 보여 주고 캐릭터 이름을 함께 표시합니다
      if (galTab === 'ill') {
        var seenU = {}; allItems = [];
        items.forEach(function (x) {
          var m = seenU[x.url];
          if (!m) { m = seenU[x.url] = {}; for (var k in x) m[k] = x[k]; m.img = galPreview(x.url, '') || m.img; allItems.push(m); }
          else if (x.name && (' ' + m.name.split('·').join(' ') + ' ').indexOf(' ' + x.name + ' ') < 0) m.name = m.name ? m.name + '·' + x.name : x.name;
        });
      }
      chips = '<div class="gal-chips" role="group" aria-label="캐릭터 선택"><button type="button" class="gal-chip' + (galFilter ? '' : ' on') + '" data-gf="">전체 <i>' + allItems.length + '</i></button>' +
        chars.map(function (c) { return '<button type="button" class="gal-chip' + (galFilter === c.id ? ' on' : '') + (cnt[c.id] ? '' : ' zero') + '" data-gf="' + esc(c.id) + '">' + esc(c.name) + ' <i>' + cnt[c.id] + '</i></button>'; }).join('') + (etcN ? '<button type="button" class="gal-chip' + (galFilter === '__etc' ? ' on' : '') + '" data-gf="__etc">기타 <i>' + etcN + '</i></button>' : '') + '</div>';
      var selected = chars.find(function (c) { return c.id === galFilter; });
      var label = selected ? selected.name : galFilter === '__etc' ? '기타' : '전체';
      chips = '<details class="arc-picker"><summary>캐릭터 필터 <b>' + esc(label) + '</b></summary>' + chips + '</details>';
    }
    var shown = galSortItems(galTab === 'arc' ? (galFilter ? items.filter(function (x) { return x.cat === galFilter; }) : allItems) : (galFilter === '__etc' ? items.filter(function (x) { return !x.id; }) : galFilter ? items.filter(function (x) { return x.id === galFilter; }) : allItems));
    var bar = galTab === 'arc' ? ('<div class="gal-bar"><span class="gal-cnt">' + shown.length + '개</span></div>') :
      ('<div class="gal-bar"><span class="gal-cnt">' + shown.length + '개</span><label class="gal-sort"><span>정렬</span><select id="gal-sort" aria-label="정렬 방식"><option value="new"' + (galSort === 'new' ? ' selected' : '') + '>최신순</option><option value="old"' + (galSort === 'old' ? ' selected' : '') + '>오래된 순</option><option value="rand"' + (galSort === 'rand' ? ' selected' : '') + '>랜덤</option></select></label>' + (galSort === 'rand' ? '<button type="button" class="gal-shuf" aria-label="다시 섞기" title="다시 섞기">다시 섞기</button>' : '') + '</div>');
    if (!shown.length) { box.innerHTML = tabs + chips + bar + '<p class="gal-empty">' + (galTab === 'arc' ? '이 분류에는 아직 자료가 없어요.' : ('이 캐릭터의 ' + (galTab === 'ill' ? '일러스트' : '스킨') + josa(galTab === 'ill' ? '일러스트' : '스킨', '이/가') + ' 아직 없어요.')) + '</p>'; return; }
    var cards;
    if (galTab === 'ill') {
      // 갤러리 형태: 미리보기(썸네일) 타일 → 누르면 크게 보기 + 원본 게시글로 이동 버튼
      galList = shown; cards = shown.slice(0, galPage).map(galCard = function (x) {
        var cap = (x.artist ? esc(x.artist) : '@' + esc((/x\.com\/([^\/]+)/i.exec(x.url) || [0, ''])[1]));
        return '<figure class="gal-it gal-il"><button type="button" class="gal-th gal-ilb" data-ill="1" data-link="' + esc(x.url) + '" data-img="' + esc(x.img) + '" data-xk="' + esc(xKey(x.url)) + '" data-gt="' + esc((x.name && x.title.indexOf(x.name) < 0 ? x.name + ' · ' : '') + x.title) + '" data-cap="' + esc(x.site + ' · ' + (x.artist || '')) + '" data-date="' + esc(x.date) + '" data-tx="' + esc(x.text) + '" data-acct="' + esc(x.account) + '" aria-label="' + esc(x.title) + ' 크게 보기">' +
          (isFreshPost(x) ? '<span class="gal-new" role="img" aria-label="새 글" title="새 글 (게시 후 24시간)"></span>' : '') + '<span class="gal-ph" aria-hidden="true"><b>' + (x.site === 'X' ? '𝕏' : esc(x.site.charAt(0))) + '</b><em>' + esc(x.site) + '</em></span>' +
          (x.img ? '<img src="' + esc(thumbOf(x.img)) + '" alt="' + esc(x.title) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</button>' +
          '<figcaption><b>' + esc(x.title) + '</b><span>' + (x.name ? '<i class="lp-ch">' + esc(x.name) + '</i> ' : '') + (x.date ? esc(x.date.replace(/-/g, '.')) + ' · ' : '') + cap + '</span></figcaption></figure>';
      }).join('');
    } else if (galTab === 'arc') {
      galList = shown; cards = shown.slice(0, galPage).map(galCard = function (x) {
        return '<figure class="gal-it"><button type="button" class="gal-th" data-arc="1" data-idx="' + x.idx + '" data-img="' + esc(x.img) + '" data-gt="' + esc(x.name) + '" aria-label="' + esc(x.name) + ' 크게 보기"><img src="' + esc(x.img) + '" alt="' + esc(x.name) + '" loading="lazy" decoding="async"></button><figcaption><b>' + esc(x.name) + '</b><span>' + esc(ARC_CAT_KO[x.cat] || x.cat) + '</span></figcaption></figure>';
      }).join('');
    } else {
      galList = shown; cards = shown.slice(0, galPage).map(galCard = function (x) {
        return '<figure class="gal-it"><button type="button" class="gal-th" data-skin="' + esc(x.img) + '" data-th="' + esc(x.th || '') + '"' + (x.bond ? ' data-bond="1"' : '') + ' data-acq="' + esc(x.acq) + '" data-price="' + esc(x.pr) + (x.prs.length ? '" data-prices="' + esc(JSON.stringify(x.prs)) : '') + '" data-desc="' + esc(x.ds) + '" data-gt="' + esc(x.name + ' · ' + x.title) + '" aria-label="' + esc(x.name + ' ' + x.title) + ' 크게 보기"><img src="' + esc(x.th || x.img) + '" alt="' + esc(x.name + ' ' + x.title) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer"></button><figcaption><b>' + esc(x.title) + '</b><span>' + esc(x.name) + '</span></figcaption></figure>';
      }).join('');
    }
    var htmlOut = tabs + chips + bar + '<div class="gal-grid">' + cards + '</div>' + (shown.length > galPage ? '<button type="button" id="gal-more" class="gal-more">더 보기 <i>' + (shown.length - galPage) + '</i></button>' : '') + (galTab === 'ill' ? '<p class="gal-note">일러스트의 저작권은 각 작가·공식 계정에 있어요. 사진을 누르면 크게 보이고, ‘원본 게시글 보기’ 버튼으로 공식 계정 원글로 이동해요.</p>' : '');
    box.innerHTML = htmlOut;
    if (galTab === 'ill') xLoadThumbs();
    galWatch();
  }
  // 목록은 36개씩 나눠 그리고, 아래로 스크롤하면 이어서 추가합니다 (한꺼번에 수백 장을 그리지 않도록)
  function galMore() {
    var btn = $('gal-more'), grid = document.querySelector('#gal-box .gal-grid');
    if (!btn || !grid || !galCard) return;
    var from = galPage; galPage += GAL_PAGE;
    grid.insertAdjacentHTML('beforeend', galList.slice(from, galPage).map(galCard).join(''));
    if (galTab === 'ill') xLoadThumbs();
    if (galPage >= galList.length) { btn.remove(); if (galIo) galIo.disconnect(); }
    else { btn.querySelector('i').textContent = galList.length - galPage; if (galIo) { galIo.unobserve(btn); galIo.observe(btn); } }
  }
  function galWatch() {
    if (galIo) { galIo.disconnect(); galIo = null; }
    var btn = $('gal-more'); if (!btn) return;
    if (!('IntersectionObserver' in window)) { while ($('gal-more')) galMore(); return; }
    galIo = new IntersectionObserver(function (en) { if (en[0] && en[0].isIntersecting) galMore(); }, { rootMargin: '700px 0px' });
    galIo.observe(btn);
  }
  function openIllust(th) {
    var link = th.getAttribute('data-link'), img = th.getAttribute('data-img'), tx = th.getAttribute('data-tx') || '', acct = th.getAttribute('data-acct') || '', site = siteOf(link);
    var hd = (/^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]+)/i.exec(link) || [0, ''])[1];
    var photos = galPictures(link) || [], selected = Math.max(0, photos.indexOf(img));
    var picker = photos.length > 1 ? '<div class="gal-chips vp-pages" role="group" aria-label="게시물 이미지">' +
      photos.map(function (_, i) {
        return '<button type="button" class="gal-chip' + (i === selected ? ' on' : '') + '" data-vp-page="' + i + '" aria-label="이미지 ' + (i + 1) + '" aria-pressed="' + (i === selected) + '">' + (i + 1) + '</button>';
      }).join('') + '</div>' : '';
    var info = '<div class="vi-post"><div class="vp-hd"><span class="vp-av">' + (hd ? '<img src="https://unavatar.io/x/' + esc(hd) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '<i aria-hidden="true">' + esc((acct || hd || site).charAt(0)) + '</i></span><span class="vp-nm"><b>' + esc(acct || hd || site) + '</b>' + (hd ? '<em>@' + esc(hd) + '</em>' : '') + '</span></div>' +
      picker + (tx ? '<p class="vp-tx">' + esc(tx) + '</p>' : '') + '</div>';
    openVideo('img', img ? largeOf(img) : 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', th.getAttribute('data-gt') || '', null, info);
    var st = $('vm-stage'); $('vm-wrap').classList.add('postm');
    var pages = $('vm-info').querySelector('.vp-pages');
    if (pages) pages.addEventListener('click', function (e) {
      var button = e.target.closest('[data-vp-page]'), photo = st.querySelector('img');
      if (!button || !photo) return;
      var idx = Number(button.getAttribute('data-vp-page'));
      if (!photos[idx]) return;
      img = photos[idx];
      photo.src = largeOf(img);
      pages.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('on', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
    });
    var go = document.createElement('a'); go.id = 'vm-go'; go.className = 'vm-go'; go.href = link; go.target = '_blank'; go.rel = 'noopener noreferrer';
    go.setAttribute('aria-label', site + '에서 원본 게시글 열기'); go.innerHTML = '<b aria-hidden="true">' + (site === 'X' ? '𝕏' : esc(site.charAt(0))) + '</b><span>바로가기</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    $('vm-wrap').appendChild(go);
    if (img) { st.setAttribute('data-link', link); var im = st.querySelector('img'); if (im) im.onerror = function () { if (im.src !== img) im.src = img; }; }
    else st.innerHTML = '<div class="vm-noimg"><b>𝕏</b><span>이미지는 원본 게시글에서 볼 수 있어요</span></div>';
  }
  document.addEventListener('change', function (e) {
    var sl = e.target && e.target.id === 'gal-sort' ? e.target : null; if (!sl) return;
    galSort = sl.value === 'old' ? 'old' : sl.value === 'rand' ? 'rand' : 'new';
    if (galSort === 'rand') galSeed = (Math.random() * 4294967295) >>> 0 || 1;
    galSig = ''; galRender();
  });
  document.addEventListener('click', function (e) {
    var stg = e.target.closest && e.target.closest('#vm-stage[data-link]');
    if (stg && e.target.tagName === 'IMG') { window.open(stg.getAttribute('data-link'), '_blank', 'noopener,noreferrer'); return; }
    var g = e.target.closest && e.target.closest('#gal-box');
    if (!g) return;
    if (e.target.closest('.gal-more')) { galMore(); return; }
    if (e.target.closest('.gal-shuf')) { galSeed = (Math.random() * 4294967295) >>> 0 || 1; galSig = ''; galRender(); return; }
    var tab = e.target.closest('.gal-tab');
    if (tab) { var gtt = tab.getAttribute('data-gt-tab'); galTab = (gtt === 'ill' || gtt === 'arc') ? gtt : 'skin'; galFilter = ''; galSig = ''; galRender(); return; }
    var chip = e.target.closest('.gal-chip');
    if (chip) { galFilter = chip.getAttribute('data-gf') || ''; galSig = ''; galRender(); return; }
    var th = e.target.closest('.gal-th');
    if (!th) return;
    var fg = th.closest('figure'), gi = fg && fg.parentNode ? [].indexOf.call(fg.parentNode.children, fg) : -1;
    openGalThumb(th);
    galNavSet(gi);
  });
  // 썸네일 하나를 종류(일러스트/도감/스킨)에 맞게 열어요. 클릭과 이전·다음 이동(galStep) 둘 다 여기로 모아서
  // 둘이 따로 놀다 한쪽만 도감(data-arc)을 깜빡해 스킨 모달로 잘못 열리는 일(이미지 엑박)이 없게 해요.
  function openGalThumb(th) {
    if (th.hasAttribute('data-ill')) { openIllust(th); return; }
    if (th.hasAttribute('data-arc')) {
      var aidx = parseInt(th.getAttribute('data-idx'), 10), adata = (isFinite(aidx) && ARC_DATA) ? ARC_DATA[aidx] : null;
      var info = '<div class="arc-fields">' + arcInfoHtml(adata) + '</div>';
      openVideo('img', th.getAttribute('data-img') || '', th.getAttribute('data-gt') || '', null, info);
      $('vm-info').scrollTop = $('vm-wrap').scrollTop = 0;
      if (adata && adata.variants && adata.variants.length) {
        // 같은 그림을 쓰는 아이템의 정보는 섞지 않고 한 번에 하나씩 보여 줘요.
        var choices = [adata].concat(adata.variants);
        var label = document.createElement('label'), select = document.createElement('select');
        label.className = 'arc-variants';
        label.textContent = '같은 이미지를 쓰는 아이템 (' + choices.length + ')';
        select.tabIndex = 0;
        choices.forEach(function (item, i) {
          select.add(new Option((i + 1) + '. ' + item.n, i));
        });
        label.appendChild(select);
        var panel = $('vm-info');
        panel.appendChild(label);
        select.addEventListener('change', function () {
          var item = choices[select.selectedIndex];
          $('vm-title').textContent = item.n;
          var img = $('vm-stage').querySelector('img');
          if (img) img.alt = item.n;
          panel.querySelector('.arc-fields').innerHTML = arcInfoHtml(item);
          panel.scrollTop = 0;
        });
      }
      return;
    }
    openSkin(th, th.getAttribute('data-gt') || '');
  }
  // 갤러리 크게 보기: 좌우 화살표/키보드(←,→)/좌우 쓸어넘기기로 목록 순서대로 이동 (처음·끝에서는 반대쪽으로 이어짐)
  var galNavI = -1;
  function galNavSet(i) {
    galNavI = i; var on = i >= 0 && galList.length > 1;
    var p = $('vm-prev'), n = $('vm-next'); if (p) p.hidden = !on; if (n) n.hidden = !on;
  }
  // 왼쪽 화살표 = 더 최근 사진, 오른쪽 화살표 = 더 오래된 사진 (정렬 방식과 상관없이 시간 순서 기준)
  function galKey(x) { return galTab === 'ill' ? postTs(x.url, x.date) : (x.ver || 0) * 100000 + (x.idx || 0); }
  function galOrder() {
    return galList.map(function (x, i) { return i; }).sort(function (a, b) { return (galKey(galList[b]) - galKey(galList[a])) || (a - b); });
  }
  function galStep(d) {
    var n = galList.length, grid = document.querySelector('#gal-box .gal-grid');
    if (galNavI < 0 || n < 2 || !grid) return;
    var ord = galOrder(), pos = ord.indexOf(galNavI), i = ord[(pos + d + n) % n];
    while (grid.children.length <= i && $('gal-more')) galMore();
    var fg = grid.children[i], th = fg && fg.querySelector('.gal-th'); if (!th) return;
    openGalThumb(th);
    galNavSet(i);
    var nx = grid.children[ord[(ord.indexOf(i) + d + n) % n]], nb = nx && nx.querySelector('.gal-th[data-ill]'), ni = nb && nb.getAttribute('data-img');
    if (ni) { var pl = new Image(); pl.referrerPolicy = 'no-referrer'; pl.src = largeOf(ni); }
  }
  $('vm-prev').addEventListener('click', function (e) { e.stopPropagation(); galStep(-1); });
  $('vm-next').addEventListener('click', function (e) { e.stopPropagation(); galStep(1); });
  document.addEventListener('keydown', function (e) {
    if ($('vmodal').hidden || galNavI < 0 || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); galStep(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); galStep(1); }
  });
  (function () {
    var vm = $('vmodal'), sx = 0, sy = 0, st = 0;
    vm.addEventListener('touchstart', function (e) { if (galNavI < 0 || e.touches.length !== 1) { st = 0; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); }, { passive: true });
    vm.addEventListener('touchend', function (e) {
      if (!st || galNavI < 0) return; var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; var dt = Date.now() - st; st = 0;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 700) galStep(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();
