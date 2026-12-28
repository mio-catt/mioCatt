  // ===== 정기 점검: 일정 계산 · 「점검 중」 화면 · 점검 전 알림 · 공지 자동 게시 =====
  // 설정은 content/maintenance/schedule.js(window.NTE_MAINT). 시간은 전부 한국 시간(KST, 일광절약 없음)이고,
  // 안쪽에서는 '한국 시계에 적힌 시각'을 UTC 밀리초처럼 다뤄요(wall).
  // 이 사이트는 정적 사이트라 서버를 끌 수는 없어요: 방문자 기기의 시계로 점검 시간인지 보고 화면을 덮어요.
  //   주소 뒤 ?maint=preview(점검 중 화면 미리보기) · ?maint=alert(점검 전 알림 미리보기) · ?maint=off(점검 중에도 사이트 열기) · ?mnow=2027-01-10T04:30(그 시각이라고 치고 보기)
  //   — 이 네 가지와 화면 왼쪽 아래 「점검 관리」 패널은 관리자(나)만 써요. 다른 방문자는 주소에 붙여도 소용없고, 실제 점검 시간에만 점검 화면·알림을 봐요.
  //   관리자 = ① 이 아티팩트의 소유자(claude.use('user').isOwner()) ② 주소 뒤 ?admin 을 붙여 열쇠를 넣은 브라우저(열쇠 자체는 어디에도 없고 content/maintenance/schedule.js 의 adminHash·adminTok 해시만 있어요).
  //   개발자 도구 대비: 관리자 표식은 열쇠에서만 나오는 값이라 흉내 낼 수 없고, 점검 중 화면을 지우거나 숨기면 바로 되돌려요(브라우저에 코드가 통째로 내려오는 정적 사이트라 완전히 막을 수는 없어요).
  (function () {
    var HM = 3600000, DAY = 86400000, KST = 9 * HM, WD = '일월화수목금토', NOW = Date.now ? Date.now.bind(Date) : function () { return +new Date(); };   // NOW: 불러올 때의 진짜 시계 함수(나중에 Date.now 를 바꿔 끼워도 영향 없게)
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

    // 공지는 넥슨 점검 공지처럼 짧게(인사 → 핵심 안내 → 양해 → ▣ 점검시간과 작업영향 → 마무리). 점검 항목(areas)은 공지·점검 화면에 내보내지 않고 점검하는 사람의 체크리스트로만 써요
    function preNotice(o, over, c) {
      var n = o.ov && o.ov.note, rows = [{ t: moWd(o.start) + ' ' + kor(o.start) + ' ~ ' + rowEnd(o) + '(' + howLong(o) + ')', d: ['홈페이지 이용이 원활하지 않습니다.'] }];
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
    // ---------- 관리자(나만): 미리보기·점검 화면 끄기·시각 바꿔 보기 ----------
    // 정적 사이트라 이건 보안 장치가 아니라 「화면을 가리는 장치」를 누가 만질 수 있는지 정하는 거예요(개발자 도구로는 누구나 화면을 치울 수 있어요).
    var LS_ADM = 'nte-mt-adm', owner = false, memAdm = false, memTok = '', memo = {}, subs = [];
    function qs(k) { var m = typeof location !== 'undefined' && new RegExp('[?&]' + k + '=([^&#]*)').exec(location.search || ''); try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } }
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
    function norm(txt) { return String(txt || '').replace(/[\s-]/g, '').toUpperCase(); }
    var tokKey = '', tokRes = false;
    function tokOk(v) {   // 이 브라우저에 저장된 표식이 맞는지: sha256('nte-mt-chk:' + 표식) 이 설정의 adminTok 과 같아야 해요. 표식은 열쇠에서만 나와서 공개된 해시로는 만들 수 없어요
      var c = cfg(), t = c && c.adminTok; if (!t || typeof v !== 'string' || v.length !== 64) return false;
      if (v + '|' + t !== tokKey) { tokKey = v + '|' + t; tokRes = sha256('nte-mt-chk:' + v) === String(t).toLowerCase(); }
      return tokRes;
    }
    function isAdmin() { return owner || memAdm || tokOk(lsGet(LS_ADM)); }
    function fire() { for (var i = 0; i < subs.length; i++) { try { subs[i](); } catch (e) {} } }
    function setO(k, v) { memo[k] = v; try { v ? sessionStorage.setItem('nte-mt-adm-' + k, v) : sessionStorage.removeItem('nte-mt-adm-' + k); } catch (e) {} }   // 패널에서 고른 값: 이 페이지(메모리)와 이 탭의 새로고침(sessionStorage)에서만
    function opt(k) { return isAdmin() ? (memo[k] || qs(k) || ssGet('nte-mt-adm-' + k) || '') : ''; }   // 우선순위: 패널에서 방금 고른 값 > 주소 값 > 이 탭에서 전에 고른 값. 관리자가 아니면 늘 빈 값 = 실제 시간 그대로
    function ror(v, n) { return (v >>> n) | (v << (32 - n)); }
    function sha256(str) {   // 열쇠 확인용(동기 SHA-256). 시험에서 node crypto 와 대조해요
      var K = [], H = [], n = 2, c = 0, p, ok, m = unescape(encodeURIComponent(String(str))), l = m.length, W = [], w = [], h, a, i, j, t1, t2, s0, s1, out = '';
      function fr(v) { return Math.floor((v - Math.floor(v)) * 4294967296); }
      for (; c < 64; n++) { ok = 1; for (p = 2; p * p <= n; p++) if (n % p === 0) { ok = 0; break; } if (ok) { if (c < 8) H[c] = fr(Math.sqrt(n)); K[c++] = fr(Math.pow(n, 1 / 3)); } }
      for (i = 0; i < l; i++) W[i >> 2] |= m.charCodeAt(i) << (24 - (i % 4) * 8);
      W[l >> 2] |= 0x80 << (24 - (l % 4) * 8); W[(((l + 8) >> 6) + 1) * 16 - 1] = l * 8; h = H.slice();
      for (j = 0; j < W.length; j += 16) {
        a = h.slice();
        for (i = 0; i < 64; i++) {
          if (i < 16) w[i] = W[j + i] | 0;
          else { s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3); s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
          t1 = (a[7] + (ror(a[4], 6) ^ ror(a[4], 11) ^ ror(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[i] + w[i]) | 0;
          t2 = ((ror(a[0], 2) ^ ror(a[0], 13) ^ ror(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
          a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
        }
        for (i = 0; i < 8; i++) h[i] = (h[i] + a[i]) | 0;
      }
      for (i = 0; i < 8; i++) out += ('00000000' + (h[i] >>> 0).toString(16)).slice(-8);
      return out;
    }
    function keyOk(txt) { var c = cfg(), hh = c && c.adminHash, k = norm(txt); return !!(hh && k && sha256('nte-mt:' + k) === String(hh).toLowerCase()); }
    function tokOf(txt) { return sha256('nte-mt-tok:' + norm(txt)); }   // 열쇠에서만 나오는 표식(열쇠 자체는 저장하지 않아요)
    function unlockWith(txt) {   // 열쇠가 맞을 때만 관리자로. 콘솔에서 열쇠 없이 부르는 지름길은 없어요
      if (!keyOk(txt)) return false;
      memAdm = true; memTok = tokOf(txt); try { localStorage.setItem(LS_ADM, memTok); } catch (e) {} fire(); return true;
    }
    function adminToken() { var v = memTok || lsGet(LS_ADM); return tokOk(v) ? v : ''; }   // 댓글 지우기 같은 관리자 요청에 붙이는 표식(열쇠를 아는 브라우저에만 있어요). 틀린 값은 내보내지 않아요
    function lock() { memAdm = false; memTok = ''; memo = {}; try { localStorage.removeItem(LS_ADM); } catch (e) {} try { ['maint', 'mnow'].forEach(function (k) { sessionStorage.removeItem('nte-mt-adm-' + k); }); } catch (e) {} fire(); }
    try {   // 아티팩트 소유자면 관리자(소유자 확인은 아티팩트 서버가 해 줘요). 다른 곳에선 window.claude 가 없어요
      var cl = typeof window !== 'undefined' && window.claude;
      if (cl && cl.use) cl.use('user').then(function (u) { return u && u.isOwner ? u.isOwner() : false; }).then(function (yes) { if (yes === true && !owner) { owner = true; fire(); } }, function () {});
    } catch (e) {}
    function clock() {   // 한국 시계 시각(wall ms). 관리자가 ?mnow=2027-01-10T04:30 이라 하면 그 시각
      var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(opt('mnow'));
      return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : NOW() + KST;
    }
    window.NTE_MAINT_API = { nthDay: nthDay, occ: occ, listOcc: listOcc, state: state, notices: notices, clock: clock, span: span, admin: isAdmin, adminToken: adminToken };
    window.MT_TEST = { nthDay: nthDay, occ: occ, state: state, notices: notices, span: span, kor: kor, howLong: howLong, wstr: wstr, rowEnd: rowEnd, sha256: sha256, keyOk: keyOk, tokOf: tokOf, tokOk: tokOk, isAdmin: isAdmin, unlockWith: unlockWith, adminToken: adminToken, lock: lock, opt: opt, setO: setO };   // 시험용

    // ---------- 화면(방문자 브라우저에서만) ----------
    if (typeof document === 'undefined' || !document.body || !document.createElement) return;
    var scr = null, bar = null, live = false, guard = null, fired = {}, ICON = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.5 17.3a1.9 1.9 0 0 0 2.7 2.7l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.1-.6-.6-2.1z"/></svg>';
    function art() {   // 마스코트(shared/assets/maint-art.js 의 MT_ART). 없으면 렌치 아이콘
      var src = typeof MT_ART !== 'undefined' ? MT_ART : '';
      return typeof src === 'string' && /^(data:image\/webp;base64,|assets\/)/.test(src) ? '<img class="mt-art" src="' + x(src) + '" width="260" height="236" alt="" decoding="async">' : '<div class="mt-ic">' + ICON + '</div>';
    }
    function leftTxt(ms) { var m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), r = m % 60; return ((h ? h + '시간 ' : '') + (r || !h ? r + '분' : '')).trim(); }
    function mk(tag, id, cls, html) { var e = document.createElement(tag); e.id = id; e.className = cls; e.innerHTML = html; return e; }
    function fake(kind, nowW, c) {   // 미리보기용: 이번 달(이미 지났으면 다음 달) 점검일을 본보기로
      var t = new Date(nowW), o = occ(t.getUTCFullYear(), t.getUTCMonth() + 1, c, true);
      if (o && o.end < nowW) { var y = t.getUTCFullYear(), m = t.getUTCMonth() + 2; if (m > 12) { m = 1; y++; } o = occ(y, m, c, true); }
      return o ? (kind === 'alert' ? { k: 'alert', o: o, left: 95 * 60000, fake: 1 } : { k: 'on', o: o, mins: 12, phase: 'run', fake: 1 }) : { k: 'none' };
    }
    function showScreen(st, c) {
      var o = st.o;
      var stT = st.phase === 'soon' ? '곧 마무리돼요 · 예정 시간이 거의 끝났어요' : '점검 진행 중 · 시작한 지 ' + (st.mins < 1 ? '1분 미만' : leftTxt(st.mins * 60000)) + ' 지났어요';
      if (!scr) {
        scr = mk('main', 'mt-screen', 'mt-screen', ''); scr.setAttribute('role', 'alert'); scr.setAttribute('aria-live', 'polite');
        scr.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('#mt-reload') : null; if (b) { try { location.reload(); } catch (err) {} } });
      }
      if (scr.parentNode !== document.body) document.body.appendChild(scr);   // 개발자 도구로 지웠다면 다시 붙여요
      if (scr.id !== 'mt-screen') scr.id = 'mt-screen'; if (scr.className !== 'mt-screen') scr.className = 'mt-screen'; if (scr.hasAttribute('style')) scr.removeAttribute('style');
      scr.innerHTML = '<div class="mt-card">' + art() + '<p class="mt-kick">정기 점검</p>' +
        '<h1 class="mt-h">현재 NTE World 홈페이지 점검 중입니다</h1><p class="mt-sorry">불편을 끼쳐드려 죄송합니다.</p>' +
        '<dl class="mt-info"><div><dt>점검 일시</dt><dd>' + x(ymdWd(o.start) + ' ' + span(o)) + (howLong(o) ? ' <small>(' + x(howLong(o)) + ')</small>' : '') + '</dd></div>' +
        '</dl>' +
        '<p class="mt-st">' + x(stT) + '</p><p class="mt-note">점검이 끝나면 이 화면이 저절로 사라져요. 계속 이 화면이면 새로고침해 주세요.</p>' +
        '<button type="button" class="mt-btn" id="mt-reload">새로고침</button></div>';
      scr.hidden = false; if (!document.documentElement.classList.contains('mt-on')) document.documentElement.classList.add('mt-on'); guardWatch();   // 이미 있는데 add 하면 변경 알림이 또 와서 되돌리기 장치가 끝없이 돌아요
      if (document.title.indexOf('점검 중 · ') !== 0) document.title = '점검 중 · ' + document.title;
    }
    // 진짜 점검 중(미리보기 아님)엔 개발자 도구로 점검 화면을 지우거나 숨기거나 꾸밈을 바꿔도 바로 되돌려요. 완전히 막는 건 아니에요(브라우저가 코드를 통째로 받으니까요): 진짜 차단은 서버에서만 가능해요
    function guardWatch() {
      if (guard || typeof MutationObserver === 'undefined') return;
      var gn = 0, gt = 0;   // 안전장치: 1초에 20번을 넘게 깨어나면(예상 못 한 되풀이) 그 사이엔 그냥 둬요 — 점검 화면이 페이지를 멈추게 하면 안 되니까요
      guard = new MutationObserver(function () { var t = NOW(); if (t - gt > 1000) { gt = t; gn = 0; } if (++gn > 20 || !live) return; try { update(true); } catch (e) {} });
      guard.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); guard.observe(document.body, { childList: true }); guard.observe(scr, { attributes: true });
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
      try { document.documentElement.style.setProperty('--mt-bar-h', (bar.offsetHeight + 14) + 'px'); } catch (e) {}   // 관리자 「점검 관리」 단추가 알림에 안 가리게(maint.css)
    }
    function hideBar() { if (bar) bar.hidden = true; try { document.documentElement.style.removeProperty('--mt-bar-h'); } catch (e) {} }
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
        var c = cfg(), mode = opt('maint'); if (!c) return;
        var nowW = clock(), st = mode === 'off' ? { k: 'none' } : mode === 'preview' || mode === 'alert' ? fake(mode, nowW, c) : state(nowW, c);
        live = st.k === 'on' && !st.fake;
        if (st.k === 'on') { showScreen(st, c); hideBar(); } else { hideScreen(); if (st.k === 'alert') showBar(st, c); else hideBar(); }
        if (!quiet) notify(st, c, nowW);
      } catch (e) { try { hideScreen(); } catch (err) {} }
    }

    // ---------- 「점검 관리」 패널 · 열쇠 입력(관리자만 보여요) ----------
    var adm = null, adk = null, MODES = [['none', '실제 시간대로'], ['preview', '점검 중 화면 보기'], ['alert', '점검 전 알림 보기'], ['off', '점검 화면 끄기(점검 중에도 열기)']], NOWRE = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?$/;
    function curMode() { var m = opt('maint'); return m === 'preview' || m === 'alert' || m === 'off' ? m : 'none'; }
    function modeLabel() { var m = curMode(), t = MODES.filter(function (r) { return r[0] === m; })[0][1], n = NOWRE.exec(opt('mnow')); return (m === 'none' ? '실제 시간대로' : t) + (n ? ' · ' + n[1] + (n[2] ? ' ' + n[2] : '') + ' 로 가정' : ''); }
    function admCard() {
      var cur = curMode(), n = NOWRE.exec(opt('mnow'));
      return '<p class="mt-adm-h">점검 관리 <small>나만 보여요</small></p><p class="mt-adm-st">지금: ' + x(modeLabel()) + '</p>' +
        '<div class="mt-adm-g" role="group" aria-label="점검 화면 보기">' + MODES.map(function (r) { return '<button type="button" data-m="' + r[0] + '" aria-pressed="' + (r[0] === cur) + '"' + (r[0] === cur ? ' class="on"' : '') + '>' + x(r[1]) + '</button>'; }).join('') + '</div>' +
        '<label class="mt-adm-l" for="mt-adm-n">그 시각이라고 치기 <small>(한국 시간 · 공지에도 반영)</small></label>' +
        '<div class="mt-adm-r"><input type="datetime-local" id="mt-adm-n" value="' + x(n ? n[1] + 'T' + (n[2] || '00:00') : '') + '"><button type="button" data-a="now">적용</button><button type="button" data-a="nonow">지우기</button></div>' +
        '<p class="mt-adm-n">이 탭에서만 바뀌고, 다른 방문자에게는 아무 영향이 없어요.</p>' +
        '<div class="mt-adm-r mt-adm-f">' + (owner ? '<small>이 페이지의 소유자로 열렸어요</small>' : '<button type="button" data-a="lock">관리자 해제</button>') + '<button type="button" data-a="close">닫기</button></div>';
    }
    function admOpen(yes) {
      if (!adm) return; var c = adm.querySelector('#mt-adm-c'), b = adm.querySelector('#mt-adm-b');
      if (yes) c.innerHTML = admCard(); c.hidden = !yes; b.setAttribute('aria-expanded', yes ? 'true' : 'false');
    }
    function admBuild() {
      if (adm) return;
      adm = mk('div', 'mt-adm', 'mt-adm', '<button type="button" class="mt-adm-b" id="mt-adm-b" aria-expanded="false" aria-controls="mt-adm-c">' + ICON.replace('width="44" height="44"', 'width="15" height="15"') + '<span>점검 관리</span></button><div class="mt-adm-c" id="mt-adm-c" hidden></div>');
      adm.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('button') : null; if (!t) return;
        var a = t.getAttribute('data-a'), m = t.getAttribute('data-m'), box = adm.querySelector('#mt-adm-c');
        if (t.id === 'mt-adm-b') { admOpen(box.hidden); return; }
        if (m) {
          setO('maint', m);
          if (m === 'alert') { try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('nte-mt-bar-') === 0) sessionStorage.removeItem(k); }); } catch (err) {} }   // 닫았던 알림도 다시 보이게
        } else if (a === 'now') {
          var v = adm.querySelector('#mt-adm-n').value; if (!NOWRE.test(v)) return; setO('mnow', v);
        } else if (a === 'nonow') setO('mnow', 'none');
        else if (a === 'lock') { lock(); return; }
        else if (a === 'close') { admOpen(false); return; }
        else return;
        changed(); admOpen(true);
      });
      document.body.appendChild(adm);
    }
    function keyOpen() {   // 주소 뒤 ?admin → 열쇠 입력창
      if (isAdmin()) { admBuild(); admOpen(true); return; }
      if (!adk) {
        adk = mk('div', 'mt-key', 'mt-key', '<form class="mt-key-c" autocomplete="off"><p class="mt-adm-h">관리자 열쇠</p><input type="password" id="mt-key-i" name="mt-key" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="관리자 열쇠" placeholder="열쇠를 넣어 주세요"><p class="mt-key-m" id="mt-key-m" role="status"></p><div class="mt-adm-r"><button type="submit">확인</button><button type="button" data-a="x">취소</button></div></form>');
        adk.addEventListener('submit', function (e) {
          e.preventDefault(); var i = adk.querySelector('#mt-key-i'), v = i.value; i.value = '';
          if (unlockWith(v)) { adk.hidden = true; admBuild(); admOpen(true); } else adk.querySelector('#mt-key-m').textContent = '열쇠가 맞지 않아요.';
        });
        adk.addEventListener('click', function (e) { var t = e.target; if (t === adk || (t && t.getAttribute && t.getAttribute('data-a') === 'x')) adk.hidden = true; });
        document.body.appendChild(adk);
      }
      adk.querySelector('#mt-key-m').textContent = ''; adk.hidden = false;
      try { adk.querySelector('#mt-key-i').focus(); } catch (e) {}
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (adk && !adk.hidden) adk.hidden = true; else if (adm) admOpen(false); } });
    function changed() {   // 관리자 상태·미리보기 값이 바뀌면: 화면·알림을 다시 정하고, 공지 게시판도 다시 그려요(updates.js)
      if (isAdmin()) {
        admBuild(); adm.hidden = false;
        // 가정한 시각이 남아 있으면 배너·픽업 일정도 그 시각 기준이라 비어 보일 수 있어서, 단추에 늘 적어 둬요
        var n = NOWRE.exec(opt('mnow')); adm.querySelector('#mt-adm-b span').textContent = '점검 관리' + (n ? ' · ' + n[1] + ' 로 가정 중' : '');
      } else if (adm) { adm.hidden = true; admOpen(false); }
      update(true);
      try { document.dispatchEvent(new CustomEvent('nte-maint-change')); } catch (e) {}
    }
    subs.push(changed);
    if (isAdmin()) { admBuild(); }
    try {
      if (typeof location !== 'undefined' && /[?&]admin(=|&|#|$)/.test(location.search || '')) {
        var u = new URL(location.href); u.searchParams.delete('admin'); history.replaceState(history.state, '', u.pathname + u.search + u.hash);   // 주소에서 빼요
        keyOpen();
      }
    } catch (e) {}
    update(); setInterval(update, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
  })();
