  var calVer = '1.6', calMonth = null;
  function cY(md) { var s = String(md); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; var a = s.split('/'), m = +a[0], d = +a[1]; return '2026-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d; }
  function calKey(y, m, d) { return y + '-' + (m < 9 ? '0' : '') + (m + 1) + '-' + (d < 10 ? '0' : '') + d; }
  function calLabel(k) { return k.slice(5, 7) + '.' + k.slice(8, 10); }
  function calDay(k) { return Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 86400000); }
  var CALVL = ['1.0', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '2.0'];
  // 버전 경계 칸: 종료일이면 "버전 종료" + 다음 버전 "업데이트 시작"(2줄), 시작일이면 "버전 업데이트 시작"(이전 버전 종료일과 같으면 2줄)
  function calBound(k, st, en, ver) {
    var i = CALVL.indexOf(ver), prev = i > 0 ? CALVL[i - 1] : '', next = i >= 0 && i < CALVL.length - 1 ? CALVL[i + 1] : '', L = [];
    var pd = prev && CALD[prev] ? cY(CALD[prev].period[1]) : '';
    if (k === st && pd === k) L.push(prev + ' 버전 종료');
    if (k === st) L.push(ver + ' 버전 업데이트 시작');
    if (k === en) { L.push(ver + ' 버전 종료'); if (next) L.push(next + ' 버전 업데이트 시작'); }
    return L;
  }
  var CAL_DONE = '#7b8294'; // 종료된 일정의 회색(칩·막대의 --c 로 쓰임)
  // 오늘 = 게임 일자. 모든 일정·픽업은 종료일 오전 5시(각 서버 현지 시각)에 끝나므로, 게임 일자가 종료일에 닿으면 '종료'로 봅니다.
  // 한국 시간(UTC+9) 서버는 한국 시간 오전 5시, 중국 서버(UTC+8)는 중국 시간 오전 5시(= 한국 시간 오전 6시)에 하루가 바뀝니다. 서버를 따로 적지 않은 일정·배너는 한국 서버 기준이에요.
  function calToday(tz) { var h = typeof tz === 'string' && /^GMT[+-]\d{1,2}$/.test(tz) ? +tz.slice(3) : +CALTZ.slice(3), t = new Date(Date.now() + h * 3600000 - 5 * 3600000), m = t.getUTCMonth() + 1, d = t.getUTCDate(); return t.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d; }
  function calRender() {
    var box = $('cal-box'); if (!box) return;
    var todayK = calToday(), anyDone = false;
    var verBar = '<div class="cal-vers">';
    CALV.forEach(function (g) {
      verBar += '<div class="cal-vrow"><span class="cal-vg">' + g[0] + '</span>';
      g[1].forEach(function (v) { var vd = CALD[v] && cY(CALD[v].period[1]) <= todayK; verBar += '<button type="button" data-calv="' + v + '" class="' + (v === calVer ? 'on' : vd ? 'done' : '') + '" aria-pressed="' + (v === calVer) + '"' + (vd ? ' title="' + v + ' 버전은 종료됐어요"' : '') + '>' + v + '</button>'; });
      verBar += '</div>';
    });
    verBar += '</div>';
    var D = CALD[calVer];
    if (!D) { box.innerHTML = verBar + '<p class="cal-empty">' + calVer + ' 버전 일정이 아직 없어요.</p>'; return; }
    var evs = D.ev.map(function (x) { return { t: x[0], n: x[1], s: cY(x[2]), e: cY(x[3]) }; });
    var svs = (D.servers || []).map(function (x) { return { name: x.name, tz: x.tz, s: cY(x.start), e: cY(x.end), color: x.color }; });
    var ps = cY(D.period[0]), pe = cY(D.period[1]);
    var minM = +ps.slice(0, 4) * 12 + (+ps.slice(5, 7) - 1), maxM = +pe.slice(0, 4) * 12 + (+pe.slice(5, 7) - 1);
    evs.forEach(function (x) { var m2 = +x.e.slice(0, 4) * 12 + (+x.e.slice(5, 7) - 1); if (m2 > maxM) maxM = m2; });
    if (calMonth === null || calMonth < minM || calMonth > maxM) { var cur = +todayK.slice(0, 4) * 12 + (+todayK.slice(5, 7) - 1); calMonth = Math.min(Math.max(cur, minM), maxM); }
    var y = Math.floor(calMonth / 12), m = calMonth % 12, dow = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate();
    var out = verBar + '<p class="cal-per"><b>' + calVer + ' 버전</b> ' + (svs.length ? svs.map(function (sv) { var sd = sv.e <= calToday(sv.tz); anyDone = anyDone || sd; return '<span class="' + (sd ? 'cal-pdone' : '') + '"><b class="cal-sv" style="--c:' + (sd ? CAL_DONE : sv.color) + '">' + esc(sv.name) + '</b>' + (sv.tz ? ' <small class="cal-tz">' + esc(sv.tz) + '</small>' : '') + ' ' + calLabel(sv.s) + ' ~ ' + calLabel(sv.e) + (sd ? ' <b class="cal-endtag">종료</b>' : '') + '</span>'; }).join(' <em>/</em> ') : '<span class="' + (pe <= todayK ? 'cal-pdone' : '') + '">' + calLabel(ps) + ' ~ ' + calLabel(pe) + (pe <= todayK ? ' <b class="cal-endtag">종료</b>' : '') + '</span>') + ' <span>(종료는 각 서버 현지 오전 5시 — 중국 UTC+8, 그 외 서버 한국 시간 UTC+9)</span></p><ul class="cal-legend">';
    if (pe <= todayK) anyDone = true;
    Object.keys(CALT).forEach(function (k) { if (evs.some(function (x) { return x.t === k; })) out += '<li><i style="--c:' + CALT[k][1] + '"></i><span>' + CALT[k][0] + '</span></li>'; });
    if (evs.some(function (x) { return x.e <= todayK; })) anyDone = true;
    if (anyDone) out += '<li><i style="--c:' + CAL_DONE + '"></i><span>종료된 일정</span></li>';
    out += '</ul><div class="cal-nav"><button type="button" data-cal="-1" aria-label="이전 달"' + (calMonth <= minM ? ' disabled' : '') + '>&#8249;</button><h3>' + y + '년 ' + (m + 1) + '월</h3><button type="button" data-cal="1" aria-label="다음 달"' + (calMonth >= maxM ? ' disabled' : '') + '>&#8250;</button></div><div class="cal-grid">';
    ['일', '월', '화', '수', '목', '금', '토'].forEach(function (d) { out += '<div class="cal-dow">' + d + '</div>'; });
    var i, cells = Math.ceil((dow + dim) / 7) * 7;
    for (i = 0; i < cells; i++) {
      var d = i - dow + 1;
      if (d < 1 || d > dim) { out += '<div class="cal-day off"></div>'; continue; }
      var k = calKey(y, m, d), w = i % 7;
      out += '<div class="cal-day' + (w === 0 ? ' sun' : w === 6 ? ' sat' : '') + (k === todayK ? ' today' : '') + (k >= ps && k <= pe ? '' : ' out') + '"><div class="cal-n">' + d + '</div>';
      svs.forEach(function (sv) {
        var bl = calBound(k, sv.s, sv.e, calVer);
        if (!bl.length) return;
        var sd = sv.e <= calToday(sv.tz);
        out += '<span class="cal-ev vb' + (sd ? ' done' : '') + '" style="--c:' + (sd ? CAL_DONE : sv.color) + '" title="' + esc(sv.name) + (sd ? ' (종료)' : '') + '">' + bl.map(esc).join('<br>') + '</span>';
      });
      if (!svs.length) { var bl2 = calBound(k, ps, pe, calVer); if (bl2.length) out += '<span class="cal-ev vb' + (pe <= todayK ? ' done' : '') + '" style="--c:' + (pe <= todayK ? CAL_DONE : '#6a6fd0') + '"' + (pe <= todayK ? ' title="종료된 버전"' : '') + '>' + bl2.map(esc).join('<br>') + '</span>'; }
      evs.forEach(function (x) {
        var tag = k === x.s ? x.n : k === x.e ? x.n + ' 종료' : '';
        if (!tag || (x.s === x.e && k !== x.s)) return;
        var xd = x.e <= todayK; // 끝난 일정: 종료일 오전 5시(KST)부터 회색
        out += '<span class="cal-ev ' + (k === x.s ? '' : 'end') + (xd ? ' done' : '') + '" style="--c:' + (xd ? CAL_DONE : CALT[x.t][1]) + '" title="' + esc(tag) + (xd ? ' (종료된 일정)' : '') + '">' + esc(tag) + '</span>';
      });
      out += '</div>';
    }
    out += '</div>';
    // 전체 일정 막대표
    var tot = Math.max(1, calDay(pe) - calDay(ps) + 1), p0 = calDay(ps);
    var ext = evs.reduce(function (a, x) { return Math.max(a, calDay(x.e)); }, calDay(pe)), span = ext - p0 + 1;
    out += '<h3 class="cal-h3">전체 일정</h3><div class="cal-gantt">';
    Object.keys(CALT).forEach(function (kk) {
      var rows = evs.filter(function (x) { return x.t === kk; }); if (!rows.length) return;
      out += '<div class="cg-grp"><span style="--c:' + CALT[kk][1] + '">' + CALT[kk][0] + '</span></div>';
      rows.forEach(function (x) {
        var l = (calDay(x.s) - p0) / span * 100, wd = Math.max((calDay(x.e) - calDay(x.s) + 1) / span * 100, 1.2);
        var gd = x.e <= todayK;
        out += '<div class="cg-row' + (gd ? ' done' : '') + '"><div class="cg-n">' + esc(x.n) + (gd ? ' <b class="cal-endtag">종료</b>' : '') + '</div><div class="cg-r">' + (x.s === x.e ? calLabel(x.s) : calLabel(x.s) + ' ~ ' + calLabel(x.e)) + '</div><div class="cg-t"><i style="--c:' + (gd ? CAL_DONE : CALT[kk][1]) + ';left:' + l.toFixed(2) + '%;width:' + wd.toFixed(2) + '%"></i></div></div>';
      });
    });
    box.innerHTML = out + '</div>';
  }
  document.addEventListener('click', function (e) { var vb = e.target.closest && e.target.closest('[data-calv]'); if (vb) { calVer = vb.getAttribute('data-calv'); calMonth = null; calRender(); return; } var b = e.target.closest && e.target.closest('[data-cal]'); if (!b || b.disabled) return; calMonth += +b.getAttribute('data-cal'); calRender(); });
