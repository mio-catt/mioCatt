  // 영상 파일을 재생하면 테마곡은 잠시 멈춥니다
  document.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO') bgm.pause(); }, true);

  var audio = $('bgm'), player = $('player'), tracks = [], ti = 0, curTheme = '', seeking = false, yt = null, ytMode = false, ytState = -1, ytLoading = false, ytCbs = [], ytWant = '', ytLoadedId = '', loopOn = false;
  var bgm = { pause: function () { doPause(); } };
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }
  function store_(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load_(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  // 재생 엔진: 음원 파일(audio) 또는 유튜브(숨김 플레이어)
  function isPaused() { return ytMode ? ytState !== 1 : audio.paused; }
  function curT() { try { return ytMode ? (yt && yt.getCurrentTime ? yt.getCurrentTime() : 0) : audio.currentTime; } catch (e) { return 0; } }
  function durT() { try { return ytMode ? (yt && yt.getDuration ? yt.getDuration() : 0) : audio.duration; } catch (e) { return 0; } }
  function doPlay() {
    if (typeof stopVoice === 'function') stopVoice();   // 테마곡을 켜면 캐릭터 음성 미리듣기는 멈춤(동시에 겹쳐 재생하지 않음)
    if (ytMode) { if (yt && yt.playVideo && ytLoadedId === ytWant) yt.playVideo(); else if (ytWant) startYT(ytWant, true); }
    else { var pr = audio.play(); if (pr && pr.catch) pr.catch(function () { failTrack('재생이 막혔어요. 재생 버튼을 다시 눌러 보세요'); }); }
  }
  function doPause() { try { if (yt && yt.pauseVideo && ytMode) yt.pauseVideo(); } catch (e) {} audio.pause(); }
  function doSeek(t) { try { if (ytMode) { if (yt && yt.seekTo) yt.seekTo(t, true); } else audio.currentTime = t; } catch (e) {} }
  function applyVol() { var v = +$('pl-vol').value, m = $('pl-mute').getAttribute('aria-pressed') === 'true'; audio.volume = v / 100; audio.muted = m; try { if (yt && yt.setVolume) { yt.setVolume(v); if (m) yt.mute(); else yt.unMute(); } } catch (e) {} }
  function setMuted(m) { $('pl-mute').setAttribute('aria-pressed', m ? 'true' : 'false'); $('pl-mute').setAttribute('aria-label', m ? '음소거 해제' : '음소거'); store_('bgmMuted', m ? '1' : '0'); applyVol(); }
  function playState() { var on = !isPaused(); player.classList.toggle('playing', on); $('pl-play').setAttribute('aria-label', on ? '일시정지' : '재생'); if (typeof plsSync === 'function') plsSync(); }
  function tick() {
    var d = durT(), c = curT();
    $('pl-time').textContent = fmt(c) + ' / ' + fmt(d);
    if (!seeking && d > 0) { var pv = Math.round(c / d * 1000); $('pl-seek').value = pv; $('pl-seek').style.setProperty('--p', (pv / 10) + '%'); }
    playState();
  }
  setInterval(function () { if (!player.hidden) tick(); }, 300);
  var v0 = parseInt(load_('bgmVol'), 10); if (!(v0 >= 0 && v0 <= 100)) v0 = 60;
  $('pl-vol').value = v0; (function(){var v=$('pl-vol');function pv(){v.style.setProperty('--p',v.value+'%')}pv();v.addEventListener('input',pv)})(); setMuted(load_('bgmMuted') === '1');
  $('pl-vol').addEventListener('input', function () { store_('bgmVol', this.value); if ($('pl-mute').getAttribute('aria-pressed') === 'true' && +this.value > 0) setMuted(false); else applyVol(); });
  $('pl-mute').addEventListener('click', function () { setMuted(this.getAttribute('aria-pressed') !== 'true'); });
  $('pl-play').addEventListener('click', function () {
    if (player.classList.contains('empty')) return;
    if (player.classList.contains('failed')) { selectTrack(ti, true); return; }   // 실패한 곡은 같은 버튼으로 다시 시도
    if (isPaused()) doPlay(); else doPause(); setTimeout(tick, 150);
  });
  loopOn = load_('bgmLoop') === '1';   // 기본은 끔: 곡이 여러 개일 때 첫 곡만 반복되어 다른 곡으로 못 가는 일이 없도록
  $('pl-loop').setAttribute('aria-pressed', loopOn ? 'true' : 'false');
  $('pl-loop').addEventListener('click', function () { loopOn = !loopOn; this.setAttribute('aria-pressed', loopOn ? 'true' : 'false'); store_('bgmLoop', loopOn ? '1' : '0'); });
  function onEnded() { if (loopOn) { doSeek(0); doPlay(); } else if (tracks.length > 1) selectTrack((ti + 1) % tracks.length, true); else playState(); }
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('error', function () { if (!ytMode && curTheme) failTrack('음원을 불러올 수 없어요'); });
  // 실패: 'empty'(음원 자체가 없음)와 달리 'failed' 는 재생 버튼으로 다시 시도할 수 있어요
  function failTrack(msg) { player.classList.add('failed'); $('pl-sub').textContent = msg; $('pl-sub').setAttribute('role', 'status'); playState(); }
  $('pl-prev').addEventListener('click', function () { if (curT() > 3 || ti === 0) doSeek(0); else selectTrack(ti - 1, true); });
  $('pl-next').addEventListener('click', function () { if (tracks.length > 1) selectTrack((ti + 1) % tracks.length, true); else doSeek(0); });
  $('pl-shuf').addEventListener('click', function () { if (tracks.length > 1) { var n = ti; while (n === ti) n = Math.floor(Math.random() * tracks.length); selectTrack(n, true); } });
  $('pl-seek').addEventListener('input', function () { seeking = true; this.style.setProperty('--p', (this.value / 10) + '%'); var d = durT(); if (d) doSeek(this.value / 1000 * d); });
  $('pl-seek').addEventListener('change', function () { seeking = false; });
  // 유튜브(숨김) 재생: 이 페이지가 올라간 환경에서 유튜브 재생이 허용될 때만 동작합니다.
  function loadYT(cb) {
    if (window.YT && window.YT.Player) return cb();
    ytCbs.push(cb);   // 불러오는 중에 곡을 바꿔도 요청을 잃지 않게 모두 모아 두고, 끝나면 각자 '지금 곡이 맞는지' 확인한 뒤 실행해요
    if (ytLoading) return;
    ytLoading = true;
    var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api';
    var giveUp = function (why) { if (!ytLoading) return; ytLoading = false; ytCbs = []; sc.remove(); if (curTheme) failTrack(why || '이 환경에서는 유튜브 음원을 재생할 수 없어요'); };
    window.onYouTubeIframeAPIReady = function () { ytLoading = false; var l = ytCbs; ytCbs = []; l.forEach(function (f) { f(); }); };
    sc.onerror = function () { giveUp(); };
    document.head.appendChild(sc);
    setTimeout(function () { if (!(window.YT && window.YT.Player)) giveUp(); }, 9000);
  }
  // 유튜브 플레이어는 최소 200×200 으로 만들고, 사용자가 '영상' 버튼으로 화면에 띄워 볼 수 있어요(숨긴 채로만 틀지 않음)
  function ytHost() {
    var h = document.getElementById('yt-host'); if (h) return h;
    h = document.createElement('div'); h.id = 'yt-host'; h.className = 'yt-host'; var inner = document.createElement('div'); inner.id = 'yt-inner'; h.appendChild(inner); document.body.appendChild(h); return h;
  }
  function startYT(id, auto) {
    ytWant = id;
    loadYT(function () {
      if (ytWant !== id || !(tracks[ti] && ytIdOf(tracks[ti].yt) === id)) return;   // 그 사이 다른 곡으로 바뀜
      if (yt && yt.loadVideoById) { ytLoadedId = id; if (auto) yt.loadVideoById(id); else yt.cueVideoById(id); applyVol(); return; }
      ytHost(); ytLoadedId = id;
      yt = new YT.Player('yt-inner', { width: '224', height: '224', videoId: id, playerVars: { autoplay: auto ? 1 : 0, controls: 1, playsinline: 1, rel: 0 }, events: {
        onReady: function () { applyVol(); $('pl-video').hidden = false; }, onStateChange: function (e) { ytState = e.data; if (e.data === 1 && player.classList.contains('ask')) { player.classList.remove('ask'); $('pl-sub').textContent = tracks[ti] && tracks[ti].artist || ''; } if (e.data === 1) queueErr = 0; if (e.data === 0) onEnded(); playState(); },
        onError: ytFail } });
    });
  }
  // 재생 거부: 노래 목록(Playlist)을 듣는 중이면 공식 영상으로 한 번 더 시도하고, 그래도 안 되면 다음 곡으로 넘어가요(연달아 세 곡까지)
  function ytFail() {
    var t = tracks[ti];
    if (queueOn && t && ytIdOf(t.alt)) { t.yt = t.alt; t.alt = ''; $('pl-src').href = 'https://www.youtube.com/watch?v=' + t.yt; startYT(t.yt, true); return; }
    failTrack('이 유튜브 영상은 여기서 재생할 수 없어요. 아래 \'YouTube 에서 열기\'로 볼 수 있어요');
    if (queueOn && tracks.length > 1 && ++queueErr < 3) { var at = ti; setTimeout(function () { if (queueOn && tracks[at] === t && ti === at) selectTrack((at + 1) % tracks.length, true); }, 1500); }
  }
  function ytIdOf(v) { var m = /^[A-Za-z0-9_-]{11}$/.exec(v || '') || /(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/.exec(v || ''); return m ? (m[1] || m[0]) : ''; }
  function trackList(c) {
    var out = [];
    if (Array.isArray(c.themes)) c.themes.forEach(function (t) { if (t && t.title) out.push(t); });
    else if (c.themeUrl || c.themeTitle) out.push({ title: c.themeTitle || '테마곡', url: c.themeUrl, artist: c.themeArtist, album: c.themeAlbum, year: c.themeYear, cover: c.themeCover });
    return out;
  }
  function selectTrack(i, auto) {
    ti = i; var t = tracks[i], c = curCharData || {};
    var url = safeUrl(t.url), yid = ytIdOf(t.yt);
    $('pl-title').textContent = t.title || '테마곡';
    $('pl-sub').textContent = (!url && !yid) ? '음원 준비 중' : [t.artist || c.name || '', t.album || '', t.year ? t.year + '년' : ''].filter(Boolean).join(' • ');
    var cv = safeUrl(t.cover) || (c.listImage && /^(\/_blob\/|assets\/)/.test(c.listImage) ? c.listImage : '');
    $('pl-cover').hidden = !cv; $('pl-cover').onerror = function () { this.hidden = true; }; if (cv) $('pl-cover').src = cv;
    player.classList.toggle('empty', !url && !yid); player.classList.remove('failed', 'ask'); $('pl-sub').removeAttribute('role');
    var src = $('pl-src'); src.hidden = !yid; if (yid) src.href = 'https://www.youtube.com/watch?v=' + yid;
    var sel = $('pl-tracks'); if (sel.options.length === tracks.length) sel.value = String(i);
    $('pl-seek').value = 0; $('pl-seek').style.setProperty('--p', '0%'); $('pl-time').textContent = '0:00 / 0:00';
    doPause(); ytMode = false;
    if (url) { audio.src = url; applyVol(); if (auto) doPlay(); }
    else if (yid) { audio.removeAttribute('src'); ytMode = true; ytState = -1; ytWant = yid; if (auto) startYT(yid, true); else if (yt && ytLoadedId !== yid) { try { yt.stopVideo(); } catch (e) {} } }
    else audio.removeAttribute('src');
    playState();
  }
  var curCharData = null;
  // ── 노래 목록(유틸리티 › Playlist): 같은 플레이어에 곡 여러 개를 실어요. 듣는 동안은 다른 화면으로 가도 이어지고, 멈춘 채 Playlist 를 나가면 내려가요 ──
  var queueOn = false, queueErr = 0;
  function queueKey() { return queueOn && tracks[ti] ? tracks[ti].key || '' : ''; }
  function playerToggle() { $('pl-play').click(); }
  function playerTracks(list) {   // 곡이 둘 이상이면 곡 목록(선택 상자)과 이전·다음 버튼을 보여 줘요. 준비 중인 곡은 이름에 표시
    var sel = $('pl-tracks'); sel.innerHTML = list.map(function (t, k) { return '<option value="' + k + '">' + esc((t.title || '테마곡') + ((safeUrl(t.url) || ytIdOf(t.yt)) ? '' : ' (준비 중)')) + '</option>'; }).join('');
    sel.hidden = list.length < 2; document.body.classList.toggle('pl-multi', list.length > 1);
  }
  function playerQueue(list, i) {
    if (!list.length) return;
    if (typeof stopVoice === 'function') stopVoice();
    queueOn = true; queueErr = 0; curTheme = 'songs'; curCharData = null; tracks = list;
    player.hidden = false; document.body.classList.add('has-player', 'pl-song');
    playerTracks(list); selectTrack(i, true);
    // 휴대폰은 영상을 직접 한 번 눌러야 소리가 나는 경우가 있어서, 시작되지 않으면 영상을 띄워 알려 줘요
    var id = ytWant; setTimeout(function () {
      if (!queueOn || ytWant !== id || ytState > 0 || player.classList.contains('failed') || !(window.YT && window.YT.Player)) return;
      ytHost().classList.add('show'); $('pl-video').hidden = false; $('pl-video').setAttribute('aria-pressed', 'true'); $('pl-video').setAttribute('aria-label', '영상 닫기');
      $('pl-sub').textContent = '영상의 재생 버튼을 한 번 눌러 주세요'; player.classList.add('ask');
    }, 4000);
  }
  function themeUpdate(c) {
    if (queueOn) {
      if (ytState === 1 || ytState === 3 || rtInner(location.hash) === 'playlist') return;
      queueOn = false; document.body.classList.remove('pl-song');
    }
    var off = function () { doPause(); curTheme = ''; tracks = []; ytWant = ''; player.hidden = true; document.body.classList.remove('has-player', 'pl-multi'); var h = document.getElementById('yt-host'); if (h) h.classList.remove('show'); $('pl-video').setAttribute('aria-pressed', 'false'); $('pl-video').hidden = true; $('pl-src').hidden = true; };
    if (!c) { off(); return; }
    var list = trackList(c);
    if (!list.length) { off(); return; }
    player.hidden = false; document.body.classList.add('has-player');
    var lk = load_('bgmLike|' + c.id) || '';
    $('pl-like').setAttribute('aria-pressed', lk === 'up' ? 'true' : 'false'); $('pl-dislike').setAttribute('aria-pressed', lk === 'down' ? 'true' : 'false');
    var key = c.id + '|' + list.map(function (t) { return (t.title || '') + (t.url || '') + (t.yt || ''); }).join('~');
    curCharData = c;
    if (key === curTheme) return;
    curTheme = key; tracks = list;
    var first = 0; for (var n = 0; n < list.length; n++) if (safeUrl(list[n].url) || ytIdOf(list[n].yt)) { first = n; break; }
    playerTracks(list);
    selectTrack(first, false);   // 상세에 들어왔다고 저절로 재생하지 않아요 — 재생 버튼을 눌러야 시작
  }
  function curChar() { return charIdFromHash(location.hash); }
  function likeSet(v) { var id = curChar(); if (!id) return; var now = load_('bgmLike|' + id) === v ? '' : v; store_('bgmLike|' + id, now); $('pl-like').setAttribute('aria-pressed', now === 'up' ? 'true' : 'false'); $('pl-dislike').setAttribute('aria-pressed', now === 'down' ? 'true' : 'false'); }
  $('pl-like').addEventListener('click', function () { likeSet('up'); });
  $('pl-dislike').addEventListener('click', function () { likeSet('down'); });
  $('pl-fold').addEventListener('click', function () { var f = !player.classList.contains('folded'); player.classList.toggle('folded', f); this.setAttribute('aria-pressed', f ? 'true' : 'false'); this.setAttribute('aria-label', f ? '플레이어 펼치기' : '플레이어 접기'); });
  // 영상을 재생하면 테마곡은 잠시 멈춥니다
  document.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO') doPause(); }, true);
  $('pl-tracks').addEventListener('change', function () { var k = +this.value; if (tracks[k]) selectTrack(k, true); });
  $('pl-video').addEventListener('click', function () { var h = ytHost(), on = !h.classList.contains('show'); h.classList.toggle('show', on); this.setAttribute('aria-pressed', on ? 'true' : 'false'); this.setAttribute('aria-label', on ? '영상 닫기' : '영상 보기'); });
