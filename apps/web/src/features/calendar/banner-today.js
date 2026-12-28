  // ===== 소식 배너: 캘린더 일정에서 자동 생성 + window.NTE_BANNERS(직접 추가) =====
  // 직접 추가: window.NTE_BANNERS = [{ tag:'공방', title:'제목', sub:'부제', start:'12/05', end:'12/05', href:'#버전-캘린더-일정' }]
  var bnIdx = 0, bnTimer = 0, bnSig = '', bnHold = false, BN_MS = 6000;
  // 관리자가 「점검 관리」 패널에서 "그 시각이라고 치기"를 걸어 두면(NTE_MAINT_API.clock), 배너·픽업 일정·New!/Comeback! 표시도 그 시각 기준으로 봐요. 다른 방문자에게는 clock() 이 그냥 실제 시각이라 영향이 없어요.
  function bnWall() { return (window.NTE_MAINT_API && typeof NTE_MAINT_API.clock === 'function') ? NTE_MAINT_API.clock() : Date.now() + 9 * 3600000; }
  function bnToday() { var n = new Date(bnWall() - 5 * 3600000); /* KST 05:00 = 하루의 시작 */ return Math.round(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) / 86400000); }
  function bnD(md) { return calDay(cY(md)); }
  // 일정이 끝났는지: 종료일의 종료 시각(한국 시간, content/events/calendar-events.js 의 CALEND·CALEND_SV)이 지났으면 true. t·n 은 일정 분류와 이름
  function calEnded(en, t, n) { return bnWall() >= bnD(en) * 86400000 + (t === 'p' || CALSV.indexOf(n) >= 0 ? CALEND_SV : CALEND) * 3600000; }
  // 버전과 전반·후반이 넘어가는 기준 날짜: 앞 픽업이 끝나는 시각에 하루가 바뀌는 것으로 봐서, 새 픽업 표시(New!·Comeback!)가 앞 픽업보다 먼저 넘어가지 않아요
  function calPhaseDay() { return Math.floor((bnWall() - CALEND * 3600000) / 86400000); }
  function bnWhen(st, en, t) {
    var a = bnD(st), b = bnD(en), f = function (md) { return md.replace('/', '.'); };
    if (t < a) return f(st) + ' 시작 · <b>D-' + (a - t) + '</b>';
    if (t === b) return f(st) + ' ~ ' + f(en) + ' · <b>오늘 종료</b>';
    return f(st) + ' ~ ' + f(en) + ' · <b>D-' + (b - t) + ' 종료</b>';
  }
