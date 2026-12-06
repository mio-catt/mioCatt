  function mediaHtml(c) {
    var list = Array.isArray(c.videos) ? c.videos.slice() : [];
    // 전체: 롱폼 먼저, 숏츠 나중(이전 배치). 각 그룹 안에서는 업로드 최신순(date가 있을 때)
    var isShort = function (v) { var u = v && (typeof v === 'string' ? v : v.url) || ''; return (v && v.type === 'short') || /youtube\.com\/shorts\//.test(u) ? 1 : 0; };
    list = list.map(function (v, i) { return [v, i]; }).sort(function (x, y) { var k = isShort(x[0]) - isShort(y[0]); if (k) return k; var a = (x[0] && x[0].date) || '', b = (y[0] && y[0].date) || ''; return a < b ? 1 : a > b ? -1 : x[1] - y[1]; }).map(function (x) { return x[0]; });
    var items = list.map(function (v) {
      if (typeof v === 'string') v = { url: v };
      if (!v) return '';
      var url = safeUrl(v.url);
      if (!url) return '';
      var t = v.title ? esc(v.title) : '영상', id = ytId(url), body, kind = (v.type === 'short' || /youtube\.com\/shorts\//.test(url)) ? 'short' : 'long', yl = id ? (kind === 'short' ? 'https://www.youtube.com/shorts/' : 'https://www.youtube.com/watch?v=') + id : '';
      if (id) body = '<button type="button" class="vframe" data-yt="' + id + '" data-ytk="' + kind + '" aria-label="' + t + ' 재생"><img loading="lazy" decoding="async" src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" referrerpolicy="no-referrer" data-id="' + id + '" onerror="ytThumbFail(this)"><span class="vplay"></span><span class="vyt">재생 ▶</span></button>' + (v.date ? '<span class="vd">' + esc(String(v.date).replace('T', ' ').slice(0, 16)) + '</span>' : '') + '<button type="button" class="vcopy" data-copy="' + yl + '">링크 복사</button> <a class="vsrc" href="' + yl + '" target="_blank" rel="noopener noreferrer" aria-label="' + t + ' — YouTube 에서 열기(새 탭)">YouTube 에서 열기</a>';
      else if (/^\/_blob\//.test(url) || /\.(mp4|webm|mov)(\?|$)/i.test(url)) body = '<button type="button" class="vframe" data-vid="' + esc(url) + '" aria-label="' + t + ' 재생"><video src="' + esc(url) + '#t=0.1" preload="metadata" muted playsinline></video><span class="vplay"></span></button>';
      else body = '<a class="vlink" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(url) + '</a>';
      return '<div class="mv' + (kind === 'short' ? ' short' : '') + '" data-kind="' + kind + '"><p class="vt"><span class="vtt">' + t + '</span>' + (OFFICIAL_AVATAR ? '<img loading="lazy" decoding="async" class="vav" src="' + esc(OFFICIAL_AVATAR) + '" alt="이환 공식 계정" width="22" height="22">' : '') + '</p>' + body + '</div>';
    }).join('');
    // 영상이 아직 없으면 빈 칸만 보여줍니다(좌우로 넘기는 자리).
    var empty = '<div class="mv"><div class="vframe empty"></div></div>';
    return '<h3>영상 모음</h3><div class="media-body">' +
      '<div class="mv-tabs" role="tablist" aria-label="영상 종류"><button type="button" class="on" data-vf="all">전체</button><button type="button" data-vf="long">롱폼</button><button type="button" data-vf="short">숏츠</button></div>' +
      '<p class="mv-none" hidden>해당하는 영상이 아직 없어요.</p>' +
      '<div class="media-scroller"><button type="button" class="m-arrow prev" data-dir="-1" aria-label="이전 영상">&#8249;</button>' +
      '<div class="media-list fixh" id="media-list">' + (items || empty + empty + empty) + '</div>' +
      '<button type="button" class="m-arrow next" data-dir="1" aria-label="다음 영상">&#8250;</button></div></div>';
  }
