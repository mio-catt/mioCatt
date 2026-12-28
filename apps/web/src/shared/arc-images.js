  // ---------- 도감 그림 주소 ----------
  // 홈페이지: character-site/assets/archive/ 의 그림 파일을 그대로 써요.
  // 아티팩트: 그림 2,200여 장을 낱개로 올릴 수 없어서 묶음 파일(data/arc/<번호>.json, 파일 이름 → base64)로 올려요.
  //   묶음과 번호(항목의 p)는 tools/deploy/arc_packs.mjs 가 만들고, 홈페이지 자료에는 p 가 없어요.
  // p 가 있으면 일부러 못 읽는 주소를 넣어 두고, 그때 나는 error 이벤트에서 묶음을 받아 진짜 그림으로 바꿔요.
  // 그래서 그림을 그리는 쪽(도감·선물·크게 보기)은 어느 쪽이든 주소만 쓰면 돼요.
  function arcUrl(v) {
    return v.p ? 'data:,arc/' + v.p + '/' + encodeURIComponent(v.fn) : 'assets/archive/' + encodeURIComponent(v.fn);
  }
  var arcPacks = {};
  function arcPack(n) { // 묶음 하나는 한 번만 받아요. 실패하면 다음에 다시 시도할 수 있게 지워 둬요
    return arcPacks[n] || (arcPacks[n] = fetch('data/arc/' + n + '.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).catch(function (e) { delete arcPacks[n]; throw e; }));
  }
  document.addEventListener('error', function (e) {
    var im = e.target, src = im && im.tagName === 'IMG' ? im.getAttribute('src') : '', m = /^data:,arc\/(\d+)\/(.+)$/.exec(src || '');
    if (!m) return;
    arcPack(m[1]).then(function (pack) {
      var b = pack[decodeURIComponent(m[2])];
      if (b && im.getAttribute('src') === src) im.src = 'data:image/webp;base64,' + b; // 그사이 다른 그림으로 바뀌었으면 건드리지 않아요
    }).catch(function (err) {
      if (window.console) console.warn('도감 그림 묶음을 읽지 못했어요:', err && err.message);
    });
  }, true);
