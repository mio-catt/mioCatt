  // ── 영상 모음 / 테마곡 ──
  // 캐릭터 데이터 항목: videos = [{ title: 'PV', url: '유튜브 링크 또는 영상 파일(/_blob/...)' }, ...], themeUrl = '음원 파일 주소(/_blob/... 또는 https://...)', themeTitle = '곡 제목'
  function safeUrl(u) { return typeof u === 'string' && /^(https:\/\/|\/_blob\/|assets\/)/.test(u) ? u : ''; }
  // 썸네일: 한 주소가 막히면 다른 주소로 차례로 시도
  window.ytThumbFail = function (im) {
    var id = im.getAttribute('data-id'), n = +(im.getAttribute('data-n') || 0), alt = ['https://img.youtube.com/vi/' + id + '/hqdefault.jpg', 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', 'https://i.ytimg.com/vi_webp/' + id + '/hqdefault.webp'];
    if (n < alt.length) { im.setAttribute('data-n', n + 1); im.src = alt[n]; } else im.remove();
  };
  function ytId(u) { var m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/.exec(u || ''); return m ? m[1] : ''; }
