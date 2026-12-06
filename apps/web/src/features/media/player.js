  // 영상 파일을 재생하면 테마곡은 잠시 멈춥니다
  document.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO') bgm.pause(); }, true);

  var audio = $('bgm'), player = $('player'), tracks = [], ti = 0, curTheme = '', seeking = false, yt = null, ytMode = false, ytState = -1, ytLoading = false, ytPending = '', loopOn = true;
  var bgm = { pause: function () { doPause(); } };
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }
  function store_(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load_(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  // 재생 엔진: 음원 파일(audio) 또는 유튜브(숨김 플레이어)
  function isPaused() { return ytMode ? ytState !== 1 : audio.paused; }
  function curT() { try { return ytMode ? (yt && yt.getCurrentTime ? yt.getCurrentTime() : 0) : audio.currentTime; } catch (e) { return 0; } }
  function durT() { try { return ytMode ? (yt && yt.getDuration ? yt.getDuration() : 0) : audio.duration; } catch (e) { return 0; } }
  function doPlay() { if (ytMode) { if (yt && yt.playVideo) yt.playVideo(); } else { var pr = audio.play(); if (pr && pr.catch) pr.catch(playState); } }
  function doPause() { try { if (yt && yt.pauseVideo && ytMode) yt.pauseVideo(); } catch (e) {} audio.pause(); }
  function doSeek(t) { try { if (ytMode) { if (yt && yt.seekTo) yt.seekTo(t, true); } else audio.currentTime = t; } catch (e) {} }
  function applyVol() { var v = +$('pl-vol').value, m = $('pl-mute').getAttribute('aria-pressed') === 'true'; audio.volume = v / 100; audio.muted = m; try { if (yt && yt.setVolume) { yt.setVolume(v); if (m) yt.mute(); else yt.unMute(); } } catch (e) {} }
  function setMuted(m) { $('pl-mute').setAttribute('aria-pressed', m ? 'true' : 'false'); $('pl-mute').setAttribute('aria-label', m ? '음소거 해제' : '음소거'); store_('bgmMuted', m ? '1' : '0'); applyVol(); }
  function playState() { var on = !isPaused(); player.classList.toggle('playing', on); $('pl-play').setAttribute('aria-label', on ? '일시정지' : '재생'); }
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
  $('pl-play').addEventListener('click', function () { if (player.classList.contains('empty')) return; if (isPaused()) doPlay(); else doPause(); setTimeout(tick, 150); });
  loopOn = load_('bgmLoop') !== '0'; $('pl-loop').setAttribute('aria-pressed', loopOn ? 'true' : 'false');
  $('pl-loop').addEventListener('click', function () { loopOn = !loopOn; this.setAttribute('aria-pressed', loopOn ? 'true' : 'false'); store_('bgmLoop', loopOn ? '1' : '0'); });
  function onEnded() { if (loopOn) { doSeek(0); doPlay(); } else if (tracks.length > 1) selectTrack((ti + 1) % tracks.length, true); else playState(); }
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('error', function () { if (!ytMode && curTheme) failTrack('음원을 불러올 수 없어요'); });
  function failTrack(msg) { player.classList.add('empty'); $('pl-sub').textContent = msg; playState(); }
  $('pl-prev').addEventListener('click', function () { if (curT() > 3 || ti === 0) doSeek(0); else selectTrack(ti - 1, true); });
  $('pl-next').addEventListener('click', function () { if (tracks.length > 1) selectTrack((ti + 1) % tracks.length, true); else doSeek(0); });
  $('pl-shuf').addEventListener('click', function () { if (tracks.length > 1) { var n = ti; while (n === ti) n = Math.floor(Math.random() * tracks.length); selectTrack(n, true); } });
  $('pl-seek').addEventListener('input', function () { seeking = true; this.style.setProperty('--p', (this.value / 10) + '%'); var d = durT(); if (d) doSeek(this.value / 1000 * d); });
  $('pl-seek').addEventListener('change', function () { seeking = false; });
  // 유튜브(숨김) 재생: 이 페이지가 올라간 환경에서 유튜브 재생이 허용될 때만 동작합니다.
  function loadYT(cb) {
    if (window.YT && window.YT.Player) return cb();
    if (ytLoading) { ytPending = ytPending || '1'; return; }
    ytLoading = true;
    var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api';
    window.onYouTubeIframeAPIReady = function () { ytLoading = false; cb(); };
    sc.onerror = function () { ytLoading = false; failTrack('이 환경에서는 유튜브 음원을 재생할 수 없어요'); };
    document.head.appendChild(sc);
    setTimeout(function () { if (!(window.YT && window.YT.Player) && curTheme) failTrack('이 환경에서는 유튜브 음원을 재생할 수 없어요'); }, 9000);
  }
  function startYT(id) {
    loadYT(function () {
      if (!(tracks[ti] && ytIdOf(tracks[ti].yt) === id)) return;
      if (yt && yt.loadVideoById) { yt.loadVideoById(id); applyVol(); return; }
      var host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;overflow:hidden'; var inner = document.createElement('div'); inner.id = 'yt-inner'; host.appendChild(inner); document.body.appendChild(host);
      yt = new YT.Player('yt-inner', { width: '2', height: '2', videoId: id, playerVars: { autoplay: 1, controls: 0, playsinline: 1, rel: 0 }, events: {
        onReady: function () { applyVol(); }, onStateChange: function (e) { ytState = e.data; if (e.data === 0) onEnded(); playState(); },
        onError: function () { failTrack('이 유튜브 영상은 여기서 재생할 수 없어요'); } } });
    });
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
    $('pl-cover').hidden = !cv; if (cv) $('pl-cover').src = cv;
    player.classList.toggle('empty', !url && !yid);
    $('pl-seek').value = 0; $('pl-seek').style.setProperty('--p', '0%'); $('pl-time').textContent = '0:00 / 0:00';
    doPause(); ytMode = false;
    if (url) { audio.src = url; applyVol(); if (auto) doPlay(); }
    else if (yid) { audio.removeAttribute('src'); ytMode = true; ytState = -1; startYT(yid); }
    else audio.removeAttribute('src');
    playState();
  }
  var curCharData = null;
  function themeUpdate(c) {
    if (!c) { doPause(); curTheme = ''; tracks = []; player.hidden = true; document.body.classList.remove('has-player'); return; }
    var list = trackList(c);
    if (!list.length) { doPause(); curTheme = ''; tracks = []; player.hidden = true; document.body.classList.remove('has-player'); return; }
    player.hidden = false; document.body.classList.add('has-player');
    var lk = load_('bgmLike|' + c.id) || '';
    $('pl-like').setAttribute('aria-pressed', lk === 'up' ? 'true' : 'false'); $('pl-dislike').setAttribute('aria-pressed', lk === 'down' ? 'true' : 'false');
    var key = c.id + '|' + list.map(function (t) { return (t.title || '') + (t.url || '') + (t.yt || ''); }).join('~');
    curCharData = c;
    if (key === curTheme) return;
    curTheme = key; tracks = list;
    var first = 0; for (var n = 0; n < list.length; n++) if (safeUrl(list[n].url) || ytIdOf(list[n].yt)) { first = n; break; }
    selectTrack(first, true);
  }
  function curChar() { var m = /^#character-([A-Za-z0-9-]+)$/.exec(location.hash); return m ? m[1] : ''; }
  function likeSet(v) { var id = curChar(); if (!id) return; var now = load_('bgmLike|' + id) === v ? '' : v; store_('bgmLike|' + id, now); $('pl-like').setAttribute('aria-pressed', now === 'up' ? 'true' : 'false'); $('pl-dislike').setAttribute('aria-pressed', now === 'down' ? 'true' : 'false'); }
  $('pl-like').addEventListener('click', function () { likeSet('up'); });
  $('pl-dislike').addEventListener('click', function () { likeSet('down'); });
  $('pl-fold').addEventListener('click', function () { var f = !player.classList.contains('folded'); player.classList.toggle('folded', f); this.setAttribute('aria-pressed', f ? 'true' : 'false'); this.setAttribute('aria-label', f ? '플레이어 펼치기' : '플레이어 접기'); });
  // 영상을 재생하면 테마곡은 잠시 멈춥니다
  document.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO') doPause(); }, true);

