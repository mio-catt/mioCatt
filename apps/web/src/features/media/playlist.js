  // ── Playlist(유틸리티): 이환 EP · 테마곡 · 앨범을 한 목록으로 모아 듣는 화면 ──
  // 자료: content/media/songs.js(window.NTE_SONGS) + 캐릭터 정보의 테마곡(themes). 소리는 화면 아래 플레이어(player.js 의 playerQueue)가 유튜브 공식 음원으로 재생해요.
  // 아티팩트(클로드)는 바깥 영상을 틀 수 없어서 재생 버튼 자리에 유튜브 링크가 나와요.
  // 모양을 바꿀 때: 동작은 data-pls / data-v / data-k 속성으로만 이어져 있어요. pls-* 클래스와 태그 순서는 마음대로 바꿔도 되고, 그 속성만 남겨 두면 돼요.
  //   상태 표시: 재생할 곡 줄은 .on(+ aria-current), 소리가 나는 동안은 .playing, 좋아요는 aria-pressed
  var PLS = { q: '', kind: 'all', inst: false, like: false, sort: 'new', built: false, shown: [], mark: null };
  var PLS_PLAY = !(window.claude && window.claude.use);   // 유튜브를 화면 안에서 틀 수 있는 곳인지(아티팩트는 막혀 있어요)
  var PLS_KIND = { ep: '캐릭터 EP', theme: '테마곡', album: '앨범', cover: '커버' };
  var PLS_IC = {
    play: '<svg class="i-play" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg><svg class="i-pause" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>',
    like: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5 4.6 13a4.9 4.9 0 0 1 7-6.9l.4.5.4-.5a4.9 4.9 0 0 1 7 6.9z"/></svg>'
  };
  function plsNorm(s) { return String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[\s\-_.,·!?☆★%()'’"“”…|&]+/g, ''); }
  // 자료 → 화면용 발매 목록. 캐릭터 정보에만 있고 songs.js 에 없는 곡은 캐릭터 EP 로 저절로 붙어요.
  function plsReleases(raw, chars) {
    raw = Array.isArray(raw) ? raw : []; chars = Array.isArray(chars) ? chars : [];
    var who = {}, dates = {}, known = {};
    chars.forEach(function (c) {
      (Array.isArray(c.themes) ? c.themes : []).forEach(function (t) { var id = t && ytIdOf(t.yt); if (id) (who[id] = who[id] || []).push(c); });
      (Array.isArray(c.videos) ? c.videos : []).forEach(function (v) { var id = v && ytIdOf(v.url); if (id && v.date) dates[id] = v.date; });
    });
    function whoOf(ids) { var out = []; ids.forEach(function (id) { (who[id] || []).forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); }); }); return out; }
    var out = raw.map(function (r) {
      var tr = (Array.isArray(r.tr) ? r.tr : []).map(function (t, i) {
        var y = ytIdOf(t.y), mv = ytIdOf(t.mv);
        if (y) known[y] = 1; if (mv) known[mv] = 1;
        return { key: y || mv || r.id + '.' + (i + 1), t: t.t, a: t.a || '', s: +t.s || 0, y: y, mv: mv, inst: !!t.i };
      });
      return { id: r.id, kind: PLS_KIND[r.k] ? r.k : 'ep', t: r.t, ko: r.ko || '', d: r.d || '', tr: tr, who: whoOf(tr.reduce(function (l, t) { return l.concat(t.y, t.mv); }, []).filter(Boolean)) };
    });
    var extra = {};
    chars.forEach(function (c) {
      (Array.isArray(c.themes) ? c.themes : []).forEach(function (t) {
        var id = t && ytIdOf(t.yt); if (!id || known[id]) return; known[id] = 1;
        var full = String(t.title || c.name + ' 테마곡').replace(/^.*\|\s*/, ''), inst = /\(inst(?:rumental|\.)?\)/i.test(full);
        var base = full.replace(/\s*\((?:inst(?:rumental|\.)?|[^()]*어)\)\s*$/i, ''), k = plsNorm(base) || id;
        var r = extra[k]; if (!r) { r = extra[k] = { id: 'x-' + id, kind: 'ep', t: base, ko: '', d: '', tr: [], who: [] }; out.push(r); }
        r.tr.push({ key: id, t: full, a: t.artist || '', s: 0, y: id, mv: '', inst: inst });
        if (dates[id] && (!r.d || dates[id] < r.d)) r.d = dates[id];
        whoOf([id]).forEach(function (w) { if (r.who.indexOf(w) < 0) r.who.push(w); });
      });
    });
    return out;
  }
  // 검색 · 분류 · 좋아요 · 반주곡 · 정렬을 적용한 목록(곡이 하나도 안 남은 발매는 빠져요)
  function plsFilter(rels, st, likes) {
    var q = plsNorm(st.q);
    var out = rels.filter(function (r) { return st.kind === 'all' || r.kind === st.kind; }).map(function (r) {
      var head = q && plsNorm([r.t, r.ko, PLS_KIND[r.kind]].join(' ') + ' ' + r.who.map(function (c) { return c.name; }).join(' ')).indexOf(q) >= 0;
      var tr = r.tr.filter(function (t) { return (st.inst || !t.inst) && (!st.like || likes.indexOf(t.key) >= 0) && (!q || head || plsNorm(t.t + ' ' + t.a).indexOf(q) >= 0); });
      return { id: r.id, kind: r.kind, t: r.t, ko: r.ko, d: r.d, who: r.who, tr: tr };
    }).filter(function (r) { return r.tr.length; });
    var sign = st.sort === 'old' ? 1 : -1;
    return out.map(function (r, i) { return [r, i]; }).sort(function (a, b) {   // 날짜를 모르는 새 곡은 가장 최신으로 봐요. 같은 날은 적힌 순서 그대로
      var x = a[0].d || '9999', y = b[0].d || '9999'; return x === y ? a[1] - b[1] : (x < y ? -1 : 1) * sign;
    }).map(function (p) { return p[0]; });
  }
  // 곡 목록 → 플레이어에 실을 재생 순서(주소가 없는 곡은 빠져요)
  function plsQueue(rels) {
    var out = [];
    rels.forEach(function (r) { r.tr.forEach(function (t) {
      var id = t.y || t.mv; if (!id) return;
      out.push({ key: t.key, title: t.t, artist: t.a || 'NTE10AM', album: plsNorm(r.t) === plsNorm(t.t) ? '' : r.t, yt: id, alt: t.y ? t.mv : '', cover: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg' });
    }); });
    return out;
  }
  function plsShuffle(list, rnd) { var a = list.slice(), i, j, x; for (i = a.length - 1; i > 0; i--) { j = Math.floor((rnd || Math.random)() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function plsMin(s) { var m = Math.round(s / 60); return m < 60 ? m + '분' : Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + m % 60 + '분' : ''); }
  function plsLikes() { try { var l = JSON.parse(load_('songLikes') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function plsLikeToggle(key) { var l = plsLikes(), i = l.indexOf(key); if (i < 0) l.push(key); else l.splice(i, 1); store_('songLikes', JSON.stringify(l)); return i < 0; }

  function plsTrackHtml(t, n, likes) {
    var id = t.y || t.mv, on = likes.indexOf(t.key) >= 0, nm = esc(t.t);
    var body = '<span class="pls-n">' + n + '</span><span class="pls-ic">' + PLS_IC.play + '</span><span class="pls-t"><b>' + nm + '</b><small>' + esc(t.a || 'NTE10AM') + '</small></span>';
    var main = !id ? '<span class="pls-play off">' + body + '</span>'
      : PLS_PLAY ? '<button type="button" class="pls-play" data-pls="play" data-v="' + esc(t.key) + '" aria-label="' + nm + ' 재생">' + body + '</button>'
      : '<a class="pls-play" href="' + ytUrl(id) + '" target="_blank" rel="noopener noreferrer" aria-label="' + nm + ' 유튜브에서 듣기">' + body + '</a>';
    return '<li class="pls-tr' + (id ? '' : ' off') + '" data-k="' + esc(t.key) + '">' + main +
      '<span class="pls-len">' + (!id ? '준비 중' : t.s ? fmt(t.s) : '') + '</span>' +
      (t.mv && PLS_PLAY ? '<button type="button" class="pls-sub" data-pls="mv" data-v="' + t.mv + '" data-t="' + nm + '" aria-label="' + nm + ' 영상 보기">영상</button>' : '') +
      (id ? '<button type="button" class="pls-like" data-pls="fav" data-v="' + esc(t.key) + '" aria-pressed="' + on + '" aria-label="' + nm + ' 좋아요">' + PLS_IC.like + '</button>' : '') + '</li>';
  }
  function plsRelHtml(r, likes) {
    var first = r.tr.filter(function (t) { return t.y || t.mv; })[0], cid = first ? first.y || first.mv : '', sec = r.tr.reduce(function (a, t) { return a + t.s; }, 0);
    var meta = ['<span class="pls-kind">' + PLS_KIND[r.kind] + '</span>'];
    if (r.who.length) meta.push(r.who.map(function (c) { return '<a href="' + esc(charHash(c)) + '">' + esc(c.name) + '</a>'; }).join(', '));
    if (r.d) meta.push('<time datetime="' + esc(r.d) + '">' + esc(r.d.replace(/-/g, '.')) + '</time>');
    meta.push(r.tr.length + '곡' + (sec ? ' · ' + plsMin(sec) : ''));
    return '<section class="pls-rel pt-post" data-k="' + esc(r.id) + '" aria-label="' + esc(r.t) + '"><div class="pls-rh">' +
      '<span class="pls-cover" aria-hidden="true">' + (cid ? '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="https://i.ytimg.com/vi/' + cid + '/mqdefault.jpg" data-id="' + cid + '" onerror="ytThumbFail(this)">' : '') + '</span>' +
      '<div class="pls-rt"><h3>' + esc(r.t) + (r.ko ? ' <small>' + esc(r.ko) + '</small>' : '') + '</h3><p class="pls-meta">' + meta.join('<i aria-hidden="true"> · </i>') + '</p></div>' +
      (PLS_PLAY && cid ? '<button type="button" class="gal-chip pls-relplay" data-pls="rel" data-v="' + esc(r.id) + '" aria-label="' + esc(r.t) + ' 전곡 재생">재생</button>' : '') + '</div>' +
      '<ol class="pls-tracks">' + r.tr.map(function (t, i) { return plsTrackHtml(t, i + 1, likes); }).join('') + '</ol></section>';
  }
  function plsChip(act, v, txt) { return '<button type="button" class="gal-chip" data-pls="' + act + '" data-v="' + v + '">' + txt + '</button>'; }
  function plsBuild() {
    var kinds = ['all'].concat(Object.keys(PLS_KIND));
    $('pls-box').innerHTML =
      '<div class="pls-tools"><input type="search" class="pt-in" id="pls-q" placeholder="곡 제목 · 가수 · 캐릭터로 찾기" aria-label="노래 찾기" autocomplete="off">' +
      '<div class="pt-chips" role="group" aria-label="분류">' + kinds.map(function (k) { return plsChip('kind', k, k === 'all' ? '전체' : PLS_KIND[k]); }).join('') + '</div>' +
      '<div class="pt-chips" role="group" aria-label="보기">' + plsChip('like', '1', '좋아요한 곡') + plsChip('inst', '1', '반주곡 포함') + plsChip('sort', 'new', '최신순') + plsChip('sort', 'old', '오래된순') + '</div></div>' +
      '<div class="pls-bar"><p class="pls-sum" id="pls-sum" role="status"></p>' + (PLS_PLAY ? '<div class="pls-acts"><button type="button" class="pt-newb" data-pls="all">전체 재생</button>' + plsChip('shuffle', '1', '섞어 재생') + '</div>' : '') + '</div>' +
      (PLS_PLAY ? '' : '<p class="pls-note">여기에서는 바로 재생할 수 없어서 유튜브로 열려요. <a href="https://nteworld.cloud/#Playlist" target="_blank" rel="noopener noreferrer">nteworld.cloud</a> 에서는 이어서 들을 수 있어요.</p>') +
      '<div class="pls-list" id="pls-list"></div>' +
      '<p class="pls-links">공식 음원(NTE10AM): <a href="https://music.youtube.com/channel/UCSCFh5RDT1SI2Ko7t6o9Nrg" target="_blank" rel="noopener noreferrer">YouTube Music</a> · <a href="https://music.apple.com/us/artist/nte10am/1893624083" target="_blank" rel="noopener noreferrer">Apple Music</a> · <a href="https://open.spotify.com/artist/6cnMOkdJ13TeD0z4kNLP6n" target="_blank" rel="noopener noreferrer">Spotify</a></p>';
    $('pls-q').value = PLS.q;
    $('pls-q').addEventListener('input', function () { PLS.q = this.value; plsList(); });
    $('pls-box').addEventListener('click', plsClick);
    PLS.built = true;
  }
  function plsList() {
    var likes = plsLikes(), all = plsReleases(window.NTE_SONGS, store);
    PLS.shown = plsFilter(all, PLS, likes);
    var n = PLS.shown.reduce(function (a, r) { return a + r.tr.length; }, 0), sec = PLS.shown.reduce(function (a, r) { return a + r.tr.reduce(function (b, t) { return b + t.s; }, 0); }, 0);
    $('pls-sum').textContent = n ? n + '곡' + (sec ? ' · ' + plsMin(sec) : '') : '';
    $('pls-list').innerHTML = n ? PLS.shown.map(function (r) { return plsRelHtml(r, likes); }).join('') : '<p class="pt-empty">' + (PLS.like && !likes.length ? '아직 좋아요한 곡이 없어요. 곡 옆의 하트를 눌러 모아 보세요.' : '찾는 노래가 없어요. 검색어나 분류를 바꿔 보세요.') + '</p>';
    $('pls-box').querySelectorAll('[data-pls]').forEach(function (b) {
      var a = b.getAttribute('data-pls'), v = b.getAttribute('data-v'), on = a === 'kind' ? PLS.kind === v : a === 'sort' ? PLS.sort === v : a === 'like' ? PLS.like : a === 'inst' ? PLS.inst : null;
      if (on !== null) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
      if (a === 'all' || a === 'shuffle') b.disabled = !n;
    });
    PLS.mark = null; plsSync();
  }
  function plsRender() {
    if (!PLS.built) plsBuild();
    if (PLS_PLAY) loadYT(function () {});   // 첫 곡을 눌렀을 때 바로 이어지도록 재생기를 미리 불러 둬요
    plsList();
  }
  function plsClick(e) {
    var b = e.target.closest('[data-pls]'); if (!b) return;
    var a = b.getAttribute('data-pls'), v = b.getAttribute('data-v'), q;
    if (a === 'kind') { PLS.kind = v; plsList(); }
    else if (a === 'sort') { PLS.sort = v; plsList(); }
    else if (a === 'like') { PLS.like = !PLS.like; plsList(); }
    else if (a === 'inst') { PLS.inst = !PLS.inst; plsList(); }
    else if (a === 'fav') { b.setAttribute('aria-pressed', plsLikeToggle(v)); if (PLS.like) plsList(); }
    else if (a === 'mv') openVideo('yt', v, b.getAttribute('data-t'));
    else if (a === 'play') {
      if (queueKey() === v) { playerToggle(); return; }   // 지금 곡을 다시 누르면 일시정지·이어 듣기
      q = plsQueue(PLS.shown); playerQueue(q, Math.max(0, q.findIndex(function (t) { return t.key === v; })));
    }
    else if (a === 'rel') { q = plsQueue(PLS.shown.filter(function (r) { return r.id === v; })); if (q.length) playerQueue(q, 0); }
    else if (a === 'all' || a === 'shuffle') { q = plsQueue(PLS.shown); if (q.length) playerQueue(a === 'all' ? q : plsShuffle(q), 0); }
  }
  // 플레이어가 곡을 바꾸거나 멈출 때마다 불러요(바뀐 게 없으면 바로 끝나요)
  function plsSync() {
    if (!PLS.built || $('playlist-view').hidden) return;
    var key = queueKey(), on = !!key && !isPaused(), mark = key + '|' + on;
    if (mark === PLS.mark) return; PLS.mark = mark;
    $('pls-list').querySelectorAll('.pls-tr').forEach(function (li) {
      var cur = !!key && li.getAttribute('data-k') === key, b = li.querySelector('button.pls-play');
      li.classList.toggle('on', cur); li.classList.toggle('playing', cur && on);
      if (cur) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
      if (b) b.setAttribute('aria-label', b.querySelector('b').textContent + (cur && on ? ' 일시정지' : ' 재생'));
    });
  }
