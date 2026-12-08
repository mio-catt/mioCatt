  // ===== 소식 배너: 캘린더 일정에서 자동 생성 + window.NTE_BANNERS(직접 추가) =====
  // 직접 추가: window.NTE_BANNERS = [{ tag:'공방', title:'제목', sub:'부제', start:'12/05', end:'12/05', href:'#버전-캘린더-일정' }]
  var bnIdx = 0, bnTimer = 0, bnSig = '', bnHold = false, BN_MS = 6000;
  function bnToday() { var n = new Date(Date.now() + 4 * 3600000); /* KST 05:00 = 하루의 시작 */ return Math.round(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) / 86400000); }
  function bnD(md) { return calDay(cY(md)); }
  function bnWhen(st, en, t) {
    var a = bnD(st), b = bnD(en), f = function (md) { return md.replace('/', '.'); };
    if (t < a) return f(st) + ' 시작 · <b>D-' + (a - t) + '</b>';
    if (t === b) return f(st) + ' ~ ' + f(en) + ' · <b>오늘 종료</b>';
    return f(st) + ' ~ ' + f(en) + ' · <b>D-' + (b - t) + ' 종료</b>';
  }
