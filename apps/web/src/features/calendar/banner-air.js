  // 방송(공방) 배너의 상태 판정 — DOM·화면 상태 없이 (배너 항목, 지금 시각) → 상태만 계산해요.
  // 배너 항목: at = 방송 날짜 'MM/DD', time = 시작 시각 'HH:MM'(한국 시간), dur = 예상 방송 길이(분, 없으면 60)
  //   pre   : 방송일이 아직 아님(또는 시각 정보 없음)  → 기존처럼 D-n 칩
  //   today : 방송 당일, 시작 전(하루의 시작은 한국 05:00)  → 배너 강조 + 시작까지 남은 시간
  //   live  : 시작 시각 ~ 시작 + dur                      → On Air
  //   ended : 시작 + dur 이후                             → 다시보기
  function bnAir(b, now) {
    var n = now == null ? Date.now() : now, none = { ph: 'pre', st: 0, en: 0 };
    var m = b && /^(\d{1,2})\/(\d{1,2})$/.exec(b.at || ''), t = b && /^(\d{1,2}):(\d{2})$/.exec(b.time || '');
    if (!m || !t || +t[1] > 23 || +t[2] > 59) return none;
    var y = typeof cY === 'function' ? +cY(b.at).slice(0, 4) : new Date(n + 9 * 3600000).getUTCFullYear();
    var st = Date.UTC(y, +m[1] - 1, +m[2], +t[1] - 9, +t[2]), len = b.dur > 0 ? +b.dur : 60, en = st + len * 60000;
    var day = Math.floor((n + 4 * 3600000) / 86400000), at = Math.round(Date.UTC(y, +m[1] - 1, +m[2]) / 86400000);
    var ph = n >= en ? 'ended' : n >= st ? 'live' : day === at ? 'today' : 'pre';
    return { ph: ph, st: st, en: en };
  }
  // 시작까지 남은 시간 글자(분 단위로 올림): '방송까지 3시간 12분' · '방송까지 45분' · 이미 시작했으면 '곧 시작'
  function bnCount(ms) {
    if (!(ms > 0)) return '곧 시작';
    var q = Math.ceil(ms / 60000), h = Math.floor(q / 60), mi = q % 60;
    return '방송까지 ' + (h ? h + '시간' + (mi ? ' ' + mi + '분' : '') : mi + '분');
  }
  // 다음에 상태가 바뀌는 시각(없으면 0): 시작 전/당일 → 시작, 방송 중 → 종료
  function bnAirNext(b, now) {
    var a = bnAir(b, now);
    return a.ph === 'live' ? a.en : a.ph === 'ended' || !a.st ? 0 : a.st;
  }
