  // ── 신년 카운트다운(홈): 해마다 저절로 나왔다가 사라져요. 연도도 알아서 바뀌어서 손댈 것이 없어요 ──
  // 한국 시간 기준: 12월 25일 0시부터(새해까지 NY_DAYS 일) 카운트다운 → 1월 1일 0시에 새해 인사로 바뀜 → 1월 2일 0시에 숨김
  // 자리는 두 곳이에요: #ny-home(첫 화면 「방문하기」 아래) · #ny-bar(메뉴 「홈」 맨 위). 모양은 newyear.css
  var NY_DAYS = 7, nyTimer = 0, nySig = null;
  // wall: 한국 시계에 적힌 시각을 UTC 밀리초처럼 다룬 값(bnWall). 보여 줄 때가 아니면 null
  function nyState(wall) {
    var d = new Date(wall), y = d.getUTCFullYear();
    if (d.getUTCMonth() === 0 && d.getUTCDate() === 1) return { k: 'hi', y: y };
    var left = Date.UTC(y + 1, 0, 1) - wall;
    if (left > NY_DAYS * 86400000) return null;
    var s = Math.ceil(left / 1000);
    return { k: 'cd', y: y + 1, d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
  }
  function nyHtml(s) {
    if (s.k === 'hi') {
      var cf = ''; for (var i = 0; i < 16; i++) cf += '<i style="--x:' + (i * 6.4 + 2).toFixed(1) + '%;--d:' + (i * 7 % 16 / 8).toFixed(2) + 's"></i>';
      return '<span class="ny-cf" aria-hidden="true">' + cf + '</span><div class="ny-t"><span class="ny-en" aria-hidden="true">HAPPY NEW YEAR</span><b>' + s.y + '년 새해 복 많이 받으세요!</b></div>';
    }
    var cell = function (k, t) { return '<span class="ny-c"><b data-ny="' + k + '"></b><small>' + t + '</small></span>'; };
    return '<div class="ny-t"><span class="ny-en" aria-hidden="true">NEW YEAR ' + s.y + '</span><b>' + s.y + '년 새해까지</b></div><div class="ny-n" role="timer" aria-live="off">' + (s.d ? cell('d', '일') : '') + cell('h', '시간') + cell('m', '분') + cell('s', '초') + '</div>';
  }
  function nyTick() {
    clearTimeout(nyTimer);
    var wall = bnWall(), s = nyState(wall), sig = s ? s.k + s.y + (s.d ? 'd' : '') : '', els = [$('ny-home'), $('ny-bar')];
    els.forEach(function (el) {
      if (!el) return;
      if (sig !== nySig) { el.innerHTML = s ? nyHtml(s) : ''; el.hidden = !s; el.classList.toggle('hi', !!s && s.k === 'hi'); }
      if (s && s.k === 'cd') el.querySelectorAll('[data-ny]').forEach(function (b) { var k = b.getAttribute('data-ny'), v = k === 'd' ? String(s.d) : String(s[k]).padStart(2, '0'); if (b.textContent !== v) b.textContent = v; });
    });
    nySig = sig;
    // 카운트다운 중에는 초가 바뀌는 순간마다, 그 밖에는 1분마다 다시 봐요(화면을 켜 둔 채로도 제때 나오고 사라져요)
    nyTimer = setTimeout(nyTick, s && s.k === 'cd' ? 1005 - (wall % 1000) : 60005 - (wall % 60000));
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) nyTick(); });
  nyTick();
