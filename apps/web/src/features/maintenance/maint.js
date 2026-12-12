  // ===== 정기 점검: 일정 계산 · 「점검 중」 화면 · 점검 전 알림 · 공지 자동 게시 =====
  // 설정은 content/maintenance/schedule.js(window.NTE_MAINT). 시간은 전부 한국 시간(KST, 일광절약 없음)이고,
  // 안쪽에서는 '한국 시계에 적힌 시각'을 UTC 밀리초처럼 다뤄요(wall).
  // 이 사이트는 정적 사이트라 서버를 끌 수는 없어요: 방문자 기기의 시계로 점검 시간인지 보고 화면을 덮어요.
  //   주소 뒤 ?maint=preview(점검 중 화면 미리보기) · ?maint=alert(점검 전 알림 미리보기) · ?maint=off(점검 중에도 사이트 열기) · ?mnow=2027-01-10T04:30(그 시각이라고 치고 보기)
  (function () {
    var HM = 3600000, DAY = 86400000, KST = 9 * HM, WD = '일월화수목금토';
    function p2(n) { return n < 10 ? '0' + n : String(n); }
    function x(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function cfg() { return window.NTE_MAINT || null; }
    function hm(s, d) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : d; }   // 'HH:MM' → 분
    function nthDay(y, mo, nth, wd) { var f = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(); return 1 + ((wd - f + 7) % 7) + 7 * (nth - 1); }   // 그 달 n번째 요일의 날짜
    function dstr(ms) { var d = new Date(ms); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
    function wstr(ms) { var d = new Date(ms); return dstr(ms) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); }
    function moWd(ms) { var d = new Date(ms); return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일(' + WD.charAt(d.getUTCDay()) + ')'; }
    function ymdWd(ms) { return new Date(ms).getUTCFullYear() + '년 ' + moWd(ms); }
    function kor(ms) { var d = new Date(ms), h = d.getUTCHours(), m = d.getUTCMinutes(); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + '시' + (m ? ' ' + m + '분' : ''); }
    function hrs(c, ov) { var a = (ov && ov.hours) || c.hours || [2, 3], lo = +a[0], hi = +(a[1] == null ? a[0] : a[1]); if (!(lo > 0)) lo = 2; if (!(hi >= lo)) hi = lo; return [lo, hi]; }
    function findOv(date, c) { var l = c.overrides || [], i; for (i = 0; i < l.length; i++) if (l[i] && l[i].date === date) return l[i]; return null; }

    // 그 달 점검 1회: { date, ym, start, min, max, end, doneEnd, ov, done } (시각은 wall 밀리초). 점검이 없는 달이면 null. force 면 시작 달·건너뛰기 설정을 무시(미리보기용)
    function occ(y, mo, c, force) {
      c = c || cfg(); if (!c) return null;
      var d = nthDay(y, mo, c.nth || 2, c.weekday == null ? 0 : c.weekday);
      if (d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
      var ym = y + '-' + p2(mo), date = ym + '-' + p2(d), ov = findOv(date, c);
      if (!force && ((c.first && ym < c.first) || (ov && ov.skip))) return null;
      var h = hrs(c, ov), base = Date.UTC(y, mo - 1, d), start = base + hm(ov && ov.start || c.start, 240) * 60000, max = start + h[1] * HM;
      var done = ov && ov.done || null, to = done ? hm(done.to, -1) : -1, doneEnd = to >= 0 && base + to * 60000 > start ? base + to * 60000 : 0;
      return { date: date, ym: ym, y: y, mo: mo, d: d, day: base, start: start, min: start + h[0] * HM, max: max, end: doneEnd || max, doneEnd: doneEnd, lo: h[0], hi: h[1], ov: ov, done: done };
    }
    // now 앞 back 달 ~ 뒤 fwd 달의 점검 회차(시간순)
    function listOcc(nowW, back, fwd, c) {
      var t = new Date(nowW), y = t.getUTCFullYear(), m = t.getUTCMonth() + 1 - back, out = [], i, o;
      while (m < 1) { m += 12; y--; }
      for (i = 0; i <= back + fwd; i++) { o = occ(y, m, c); if (o) out.push(o); m++; if (m > 12) { m = 1; y++; } }
      return out;
    }
    // 지금 상태: on(점검 중) · alert(시작 alertHours 시간 전부터) · none
    function state(nowW, c) {
      c = c || cfg(); if (!c) return { k: 'none' };
      var L = listOcc(nowW, 1, 1, c), al = (c.alertHours == null ? 2 : c.alertHours) * HM, i, o;
      for (i = 0; i < L.length; i++) {
        o = L[i];
        if (nowW >= o.start && nowW < o.end) return { k: 'on', o: o, mins: Math.floor((nowW - o.start) / 60000), phase: nowW < o.min ? 'run' : 'soon' };
        if (nowW < o.start && nowW >= o.start - al) return { k: 'alert', o: o, left: o.start - nowW };
      }
      return { k: 'none' };
    }
    // 시각 안내: '오전 4시부터 오전 6시~7시까지(약 2~3시간)'
    function endTxt(o) { return o.doneEnd ? kor(o.doneEnd) : o.lo === o.hi ? kor(o.max) : kor(o.min) + '~' + kor(o.max).replace(/^오[전후] /, ''); }
    function rowEnd(o) { return o.doneEnd ? kor(o.doneEnd) : o.lo === o.hi ? kor(o.max) : kor(o.max) + ' 이내'; }   // 「- 1월 10일(일) 오전 4시 ~ 오전 7시 이내(약 2~3시간)」 줄의 끝 시각
    function span(o) { return kor(o.start) + '부터 ' + endTxt(o) + '까지'; }   // '오전 4시부터 오전 6시~7시까지'
    function howLong(o) { return o.doneEnd ? '' : o.lo === o.hi ? '약 ' + o.lo + '시간' : '약 ' + o.lo + '~' + o.hi + '시간'; }
    function durTxt(ms) { var m = Math.round(ms / 60000), h = Math.floor(m / 60), r = m % 60; return ((h ? h + '시간 ' : '') + (r ? r + '분' : '')).trim(); }
    function sd(ms) { var d = new Date(ms); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '(' + WD.charAt(d.getUTCDay()) + ')'; }
    function names(c) { return (c.areas || []).map(function (a) { return a.s || a.h; }).join(' · '); }

    // 공지는 넥슨 점검 공지처럼 짧게(인사 → 핵심 안내 → 양해 → ▣ 점검시간과 작업영향 → 마무리). 점검 항목은 이름만, 자세한 항목은 schedule.js 의 areas[].l
    function preNotice(o, over, c) {
      var n = o.ov && o.ov.note, rows = [{ t: moWd(o.start) + ' ' + kor(o.start) + ' ~ ' + rowEnd(o) + '(' + howLong(o) + ')', d: ['홈페이지 이용이 원활하지 않습니다.'] }];
      if (names(c)) rows[0].d.push('점검 항목: ' + names(c));
      return {
        id: 'mt-' + o.ym + '-pre', cat: '점검', pin: !over, date: dstr(o.day - (c.announceDays == null ? 4 : c.announceDays) * DAY),
        title: sd(o.start) + ' 홈페이지 정기 점검 안내',
        mx: { lead: [moWd(o.start) + ' ' + span(o) + ' 홈페이지 정기 점검이 진행되어,', '홈페이지 이용이 원활하지 않습니다.'],
          sorry: ['방문자 여러분의 너그러운 양해 부탁드리며', '자세한 점검시간과 작업영향은 아래 내용을 확인해 주시기 바랍니다.'],
          sec: '점검시간과 작업영향', rows: rows,
          after: ['안내 드리는 내용 참고하셔서 이용에 불편 없으시길 바랍니다.', '감사합니다.'] },
        n: n ? ['※ ' + n] : []
      };
    }
    function doneNotice(o, c) {
      var d = o.done || {}, rows = [{ t: moWd(o.start) + ' ' + kor(o.start) + ' ~ ' + rowEnd(o) + (o.doneEnd ? '(' + durTxt(o.doneEnd - o.start) + ')' : ''), d: o.doneEnd ? [] : ['정확한 종료 시각은 확인되는 대로 추가로 알려드리겠습니다.'] }];
      if (d.l && d.l.length) rows.push({ t: '점검 결과', d: d.l });
      return {
        id: 'mt-' + o.ym + '-done', cat: '점검', date: o.date,
        title: sd(o.start) + ' 홈페이지 정기 점검 완료 안내',
        mx: { lead: [moWd(o.start) + ' 홈페이지 정기 점검이 완료되어,', '홈페이지를 정상적으로 이용하실 수 있습니다.'],
          sorry: ['점검 중 불편을 끼쳐드려 죄송합니다.'], sec: '점검시간', rows: rows, after: ['기다려 주셔서 감사합니다.'] },
        n: d.n || []
      };
    }
    // 공지에 자동으로 올리는 글(최신이 앞): 점검 4일 전 「예고」, 점검이 끝나면 「완료」
    function notices(nowW, c) {
      c = c || cfg(); if (!c) return [];
      var keep = c.keep || 6, ann = (c.announceDays == null ? 4 : c.announceDays) * DAY, out = [];
      listOcc(nowW, keep + 1, 1, c).filter(function (o) { return nowW >= o.day - ann; }).slice(-keep).forEach(function (o) {
        var over = nowW >= o.end; out.push(preNotice(o, over, c)); if (over) out.push(doneNotice(o, c));
      });
      return out.reverse();
    }
    function qs(k) { var m = typeof location !== 'undefined' && new RegExp('[?&]' + k + '=([^&#]*)').exec(location.search || ''); return m ? decodeURIComponent(m[1]) : ''; }
    function clock() {   // 한국 시계 시각(wall ms). ?mnow=2027-01-10T04:30 이면 그 시각
      var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(qs('mnow'));
      return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : Date.now() + KST;
    }
    window.NTE_MAINT_API = { nthDay: nthDay, occ: occ, listOcc: listOcc, state: state, notices: notices, clock: clock, span: span };
    window.MT_TEST = { nthDay: nthDay, occ: occ, state: state, notices: notices, span: span, kor: kor, howLong: howLong, wstr: wstr, rowEnd: rowEnd };   // 시험용

    // ---------- 화면(방문자 브라우저에서만) ----------
    if (typeof document === 'undefined' || !document.body || !document.createElement) return;
    var scr = null, bar = null, fired = {}, ICON = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.5 17.3a1.9 1.9 0 0 0 2.7 2.7l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.1-.6-.6-2.1z"/></svg>';
    function art() {   // 마스코트(shared/assets/maint-art.js 의 MT_ART). 없으면 렌치 아이콘
      var src = typeof MT_ART !== 'undefined' ? MT_ART : '';
      return typeof src === 'string' && /^(data:image\/webp;base64,|assets\/)/.test(src) ? '<img class="mt-art" src="' + x(src) + '" width="260" height="299" alt="" decoding="async">' : '<div class="mt-ic">' + ICON + '</div>';
    }
    function leftTxt(ms) { var m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), r = m % 60; return ((h ? h + '시간 ' : '') + (r || !h ? r + '분' : '')).trim(); }
    function mk(tag, id, cls, html) { var e = document.createElement(tag); e.id = id; e.className = cls; e.innerHTML = html; return e; }
    function fake(kind, nowW, c) {   // 미리보기용: 이번 달(이미 지났으면 다음 달) 점검일을 본보기로
      var t = new Date(nowW), o = occ(t.getUTCFullYear(), t.getUTCMonth() + 1, c, true);
      if (o && o.end < nowW) { var y = t.getUTCFullYear(), m = t.getUTCMonth() + 2; if (m > 12) { m = 1; y++; } o = occ(y, m, c, true); }
      return o ? (kind === 'alert' ? { k: 'alert', o: o, left: 95 * 60000, fake: 1 } : { k: 'on', o: o, mins: 12, phase: 'run', fake: 1 }) : { k: 'none' };
    }
    function showScreen(st, c) {
      var o = st.o, areas = (c.areas || []).map(function (a) { return '<li>' + x(a.s || a.h) + '</li>'; }).join('');
      var stT = st.phase === 'soon' ? '곧 마무리돼요 · 예정 시간이 거의 끝났어요' : '점검 진행 중 · 시작한 지 ' + (st.mins < 1 ? '1분 미만' : leftTxt(st.mins * 60000)) + ' 지났어요';
      if (!scr) {
        scr = mk('main', 'mt-screen', 'mt-screen', ''); scr.setAttribute('role', 'alert'); scr.setAttribute('aria-live', 'polite');
        scr.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('#mt-reload') : null; if (b) { try { location.reload(); } catch (err) {} } });
        document.body.appendChild(scr);
      }
      scr.innerHTML = '<div class="mt-card">' + art() + '<p class="mt-kick">정기 점검</p>' +
        '<h1 class="mt-h">현재 NTE World 홈페이지 점검 중입니다</h1><p class="mt-sorry">불편을 끼쳐드려 죄송합니다.</p>' +
        '<dl class="mt-info"><div><dt>점검 일시</dt><dd>' + x(ymdWd(o.start) + ' ' + span(o)) + (howLong(o) ? ' <small>(' + x(howLong(o)) + ')</small>' : '') + '</dd></div>' +
        '<div><dt>점검 내용</dt><dd><ul class="mt-chips">' + areas + '</ul></dd></div></dl>' +
        '<p class="mt-st">' + x(stT) + '</p><p class="mt-note">점검이 끝나면 이 화면이 저절로 사라져요. 계속 이 화면이면 새로고침해 주세요.</p>' +
        '<button type="button" class="mt-btn" id="mt-reload">새로고침</button></div>';
      scr.hidden = false; document.documentElement.classList.add('mt-on');
      if (document.title.indexOf('점검 중 · ') !== 0) document.title = '점검 중 · ' + document.title;
    }
    function hideScreen() {
      if (scr) scr.hidden = true; document.documentElement.classList.remove('mt-on');
      if (document.title.indexOf('점검 중 · ') === 0) document.title = document.title.slice(7);
    }
    function canNotify() { try { return typeof Notification !== 'undefined' && Notification.permission !== 'denied'; } catch (e) { return false; } }
    function granted() { try { return typeof Notification !== 'undefined' && Notification.permission === 'granted'; } catch (e) { return false; } }
    function showBar(st, c) {
      var o = st.o, key = 'nte-mt-bar-' + o.date, off = false;
      try { off = sessionStorage.getItem(key) === '1'; } catch (e) {}
      if (off) { hideBar(); return; }
      if (!bar) {
        bar = mk('div', 'mt-bar', 'mt-bar', ''); bar.setAttribute('role', 'status');
        bar.addEventListener('click', function (e) {
          var t = e.target && e.target.closest ? e.target.closest('button') : null; if (!t) return;
          if (t.id === 'mt-bar-x') { try { sessionStorage.setItem('nte-mt-bar-' + bar.getAttribute('data-d'), '1'); } catch (err) {} hideBar(); }
          if (t.id === 'mt-bar-n') {
            var called = 0, done = function (p) { if (called) return; called = 1; if (p === 'granted') { try { new Notification('NTE World', { body: '점검 시작 전에 시스템 알림으로 알려 드릴게요.', tag: 'nte-mt-on' }); } catch (err) {} } update(true); };
            try { var r = Notification.requestPermission(done); if (r && r.then) r.then(done); } catch (err) {}
          }
        });
        document.body.appendChild(bar);
      }
      bar.setAttribute('data-d', o.date);
      bar.innerHTML = '<span class="mt-bar-ic" aria-hidden="true">!</span><span class="mt-bar-t"><b>정기 점검 알림</b> ' + x(leftTxt(st.left)) + ' 뒤인 ' + x(moWd(o.start) + ' ' + kor(o.start)) + '부터 홈페이지를 점검해요. 점검 중에는 이용할 수 없어요.</span>' +
        (canNotify() && !granted() ? '<button type="button" class="mt-bar-n" id="mt-bar-n">알림 받기</button>' : granted() ? '<small class="mt-bar-on">시스템 알림 켜짐</small>' : '') +
        '<button type="button" class="mt-bar-x" id="mt-bar-x" aria-label="알림 닫기">✕</button>';
      bar.hidden = false;
    }
    function hideBar() { if (bar) bar.hidden = true; }
    // 시스템(브라우저) 알림: 시작 alertHours 시간 전 · 30분 전 · 시작 때 한 번씩(이 탭이 열려 있고 알림을 허용했을 때). 같은 알림은 다시 보내지 않아요.
    function notify(st, c, nowW) {
      if (!granted() || !st.o || st.fake) return;
      var o = st.o, al = (c.alertHours == null ? 2 : c.alertHours) * 60, mins = Math.ceil((o.start - nowW) / 60000), stages = [al, 30, 0], s = -1, i;
      if (mins <= 0 && nowW - o.start > 10 * 60000) return;   // 시작한 지 오래됐으면 보내지 않아요
      for (i = stages.length - 1; i >= 0; i--) if (mins <= stages[i]) { s = stages[i]; break; }
      if (s < 0) return;
      var k = 'nte-mt-n-' + o.date + '-' + s, seen = fired[k];
      try { seen = seen || localStorage.getItem(k) === '1'; } catch (e) {}
      if (seen) return;
      fired[k] = 1; try { localStorage.setItem(k, '1'); } catch (e) {}
      var t = s === 0 ? 'NTE World 점검이 시작됐어요' : 'NTE World 정기 점검 예고', b = s === 0 ? span(o) + ' 점검해요. 점검이 끝나면 다시 열려요.' : (s >= 60 ? Math.round(s / 60) + '시간' : s + '분') + ' 뒤(' + kor(o.start) + ')부터 홈페이지를 점검해요.';
      try { new Notification(t, { body: b, tag: 'nte-mt-' + o.date }); } catch (e) {}
    }
    function update(quiet) {
      try {
        var c = cfg(), mode = qs('maint'); if (!c) return;
        var nowW = clock(), st = mode === 'off' ? { k: 'none' } : mode === 'preview' || mode === 'alert' ? fake(mode, nowW, c) : state(nowW, c);
        if (st.k === 'on') { showScreen(st, c); hideBar(); } else { hideScreen(); if (st.k === 'alert') showBar(st, c); else hideBar(); }
        if (!quiet) notify(st, c, nowW);
      } catch (e) { try { hideScreen(); } catch (err) {} }
    }
    update(); setInterval(update, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
  })();
