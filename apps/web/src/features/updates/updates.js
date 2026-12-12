  // ===== 업데이트(#업데이트 · #업데이트-1-6) · 공지(#공지 · #공지-9) 화면 =====
  // 자료는 content/updates/versions.js(window.NTE_UPDATES) · content/notices/notices.js(window.NTE_NOTICES) 에 있고, 여기서는 그려 주기만 해요.
  // 글자는 모두 esc()를 거치고, 바깥 링크는 유튜브 영상 주소(youtu.be/<11글자>)만 만들어요. 업데이트 내역은 줄글(문단) 위주이고 표는 대응 관계가 있는 곳에만 써요.
  (function () {
    var WD = '일월화수목금토';
    function p2(n) { return n < 10 ? '0' + n : String(n); }
    function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function parts(s) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(s || '')); return m ? { y: +m[1], mo: +m[2], d: +m[3], h: m[4] == null ? null : +m[4], mi: m[5] == null ? null : +m[5] } : null; }
    function utc(s) { var q = parts(s); return q ? Date.UTC(q.y, q.mo - 1, q.d, q.h || 0, q.mi || 0) : NaN; }
    function dotted(s) { var q = parts(s); return q ? q.y + '.' + p2(q.mo) + '.' + p2(q.d) : ''; }
    function dotWd(s) { var q = parts(s); return q ? dotted(s) + '(' + WD.charAt(new Date(Date.UTC(q.y, q.mo - 1, q.d)).getUTCDay()) + ')' : ''; }
    function moWd(s) { var q = parts(s); return q ? q.mo + '월 ' + q.d + '일(' + WD.charAt(new Date(Date.UTC(q.y, q.mo - 1, q.d)).getUTCDay()) + ')' : ''; }
    function hm(s) { var q = parts(s); return q && q.h != null ? p2(q.h) + ':' + p2(q.mi) : ''; }
    function dur(a, b) { var m = Math.round((utc(b) - utc(a)) / 60000); if (!(m > 0)) return ''; var h = Math.floor(m / 60), r = m % 60; return (h ? h + '시간' : '') + (h && r ? ' ' : '') + (r ? r + '분' : ''); }

    // ---------- 업데이트 ----------
    function upData() { return Array.isArray(window.NTE_UPDATES) ? window.NTE_UPDATES : []; }
    function upId(v) { return String(v == null ? '' : v).replace(/\./g, '-'); }
    function upFind(id, list) { list = list || upData(); for (var i = 0; i < list.length; i++) if (upId(list[i].v) === String(id)) return list[i]; return null; }
    function upStatus(v, now) {   // 글로벌 출시일 기준: 아직이면 '출시 예정 · D-n'
      var g = utc(v && v.gl), t = utc(iso(now || new Date())); if (isNaN(g)) return { k: '', t: '' };
      var n = Math.round((g - t) / 86400000);
      return n > 0 ? { k: 'soon', t: '출시 예정 · D-' + n } : n === 0 ? { k: 'today', t: '오늘 출시' } : { k: 'done', t: '출시됨' };
    }
    function ytLink(x) {
      var id = String(x && x.id || ''); if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return '';
      return '<a class="up-yt" href="https://youtu.be/' + id + '" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>' + esc(x.k || '영상') + '<span class="sr-only"> (유튜브, 새 창)</span></a>';
    }
    // 칸 글자 → 안전한 HTML. [신규] · [복각] 만 작은 꼬리표로 바꿔요(esc 를 먼저 거치므로 다른 태그는 글자로만 보여요).
    function upTxt(t) { return esc(t).replace(/\[(신규|복각)\]/g, function (m, k) { return '<em class="up-tg ' + (k === '신규' ? 'nw' : 'rr') + '">' + k + '</em>'; }); }
    function upCell(c) { return Array.isArray(c) ? c.map(function (x) { return '<span class="up-cl">' + upTxt(x) + '</span>'; }).join('') : upTxt(c); }
    function upTable(t) {
      if (!t || !Array.isArray(t.head) || !Array.isArray(t.rows) || !t.rows.length) return '';
      return '<div class="up-tw"><table class="up-tb' + (t.head.length > 2 ? ' wide' : '') + '"><thead><tr>' + t.head.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        t.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i === 0 ? '<th scope="row">' + upTxt(c) + '</th>' : '<td data-l="' + esc(t.head[i] || '') + '">' + upCell(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    }
    function upParas(a) { return (Array.isArray(a) ? a : []).map(function (x) { return '<p>' + upTxt(x) + '</p>'; }).join(''); }
    function upBlk(b) {
      return '<section class="up-blk' + (b.soon ? ' soon' : '') + '"><h4>' + esc(b.h) + '</h4>' + upParas(b.p) + upTable(b.t) + upParas(b.after) + '</section>';
    }
    function upHtml(id, now) {
      var list = upData(); if (!list.length) return '<p class="count">등록된 업데이트가 아직 없어요.</p>';
      var cur = upFind(id, list) || list[0], st = upStatus(cur, now);
      var tabs = list.map(function (v) {
        var s = upStatus(v, now), on = v === cur;
        return '<a class="up-tab' + (on ? ' on' : '') + '" href="#업데이트-' + upId(v.v) + '"' + (on ? ' aria-current="page"' : '') + '><b>' + esc(v.v) + '</b>' + (s.k === 'soon' ? '<small>예정</small>' : '') + '</a>';
      }).join('');
      var vids = (cur.vids || []).map(ytLink).join('');
      return '<div class="up-tabs" role="group" aria-label="버전 선택">' + tabs + '</div>' +
        '<article class="up-ver" aria-labelledby="up-vt">' +
          '<header class="up-head"><div class="up-num" aria-hidden="true">' + esc(cur.v) + '</div><div class="up-ttl"><h3 id="up-vt"><span class="sr-only">' + esc(cur.v) + ' 버전 </span>「' + esc(cur.title) + '」</h3>' +
          '<p class="up-dt"><span>중국 <b>' + esc(dotted(cur.cn)) + '</b></span><span>글로벌 <b>' + esc(dotted(cur.gl)) + '</b></span>' + (st.t ? '<span class="up-st ' + st.k + '">' + esc(st.t) + '</span>' : '') + '</p>' +
          (vids ? '<p class="up-vids">' + vids + '</p>' : '') + '</div></header>' +
          (cur.quote && cur.quote.length ? '<blockquote class="up-quote">' + cur.quote.map(function (q) { return '<p>' + esc(q) + '</p>'; }).join('') + '</blockquote>' : '') +
          '<div class="up-body">' + (cur.blocks || []).map(upBlk).join('') + '</div>' +
        '</article>';
    }
    window.upRender = function (id) { var b = $('up-box'); if (b) b.innerHTML = upHtml(id); };

    // ---------- 공지 ----------
    var CATS = ['추가', '개선', '점검', '안내'], ntCat = '';
    function ntData() { return Array.isArray(window.NTE_NOTICES) ? window.NTE_NOTICES : []; }
    function ntSorted(list) { return (list || ntData()).slice().sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0); }); }   // 고정 글만 위로(나머지는 적힌 순서 = 최신순)
    function ntMt(m) {
      if (!m || !parts(m.from) || !parts(m.to)) return '';
      var same = String(m.from).slice(0, 10) === String(m.to).slice(0, 10), d = dur(m.from, m.to);
      return '<div class="nt-mt"><b>점검 시간</b><span>' + esc(moWd(m.from) + ' ' + hm(m.from) + ' ~ ' + (same ? '' : moWd(m.to) + ' ') + hm(m.to)) + ' <small>(한국 시간' + (d ? ' · ' + esc(d) : '') + ')</small></span>' + (m.note ? '<em>' + esc(m.note) + '</em>' : '') + '</div>';
    }
    function ntOne(n, open) {
      var cat = CATS.indexOf(n.cat) >= 0 ? n.cat : '안내', body = (n.body || []).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join(''), ls = (n.list || []).length ? '<ul>' + n.list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '';
      return '<details class="nt-it c' + CATS.indexOf(cat) + '" id="nt-' + esc(n.id) + '"' + (open ? ' open' : '') + '><summary><span class="nt-cat">' + esc(cat) + '</span><b class="nt-ti">' + (n.pin ? '<span class="nt-pin">고정</span>' : '') + esc(n.title) + '</b><time datetime="' + esc(n.date) + '">' + esc(dotWd(n.date)) + (n.time ? ' ' + esc(n.time) : '') + '</time></summary><div class="nt-bd">' + ntMt(n.mt) + body + ls + '</div></details>';
    }
    function ntHtml(id, cat) {
      var all = ntSorted(), hit = cat ? all.filter(function (n) { return n.cat === cat; }) : all;
      var chips = ['전체'].concat(CATS).map(function (c) {
        var k = c === '전체' ? all.length : all.filter(function (n) { return n.cat === c; }).length, on = (c === '전체' && !cat) || c === cat;
        return '<button type="button" class="chip" data-nc="' + (c === '전체' ? '' : c) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + c + ' <small>' + k + '</small></button>';
      }).join('');
      var want = id && all.some(function (n) { return String(n.id) === String(id); }) ? String(id) : '';
      var body = hit.length ? hit.map(function (n, i) { return ntOne(n, want ? String(n.id) === want : i === 0); }).join('') : '<p class="nt-none">' + (cat === '점검' ? '등록된 점검 공지가 아직 없어요. 점검이 있으면 시작·종료 시각과 함께 이곳에 올려요.' : '이 분류의 공지가 아직 없어요.') + '</p>';
      return '<div class="nt-filter" role="group" aria-label="공지 분류">' + chips + '</div><div class="nt-list">' + body + '</div>';
    }
    window.ntRender = function (id) {
      var b = $('nt-box'); if (!b) return;
      var all = ntData(), want = id && all.filter(function (n) { return String(n.id) === String(id); })[0];
      if (want && ntCat && want.cat !== ntCat) ntCat = '';   // 다른 분류 글 주소로 들어오면 전체로
      b.innerHTML = ntHtml(id, ntCat);
      if (want) { var el = document.getElementById('nt-' + want.id); if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'start' }); } catch (e) {} } }
    };
    if ($('nt-box')) $('nt-box').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-nc]') : null; if (!b) return;
      ntCat = b.getAttribute('data-nc') || ''; var box = $('nt-box'); if (box) box.innerHTML = ntHtml('', ntCat);
    });
    window.NT_TEST = { upHtml: upHtml, upTxt: upTxt, upStatus: upStatus, upFind: upFind, upId: upId, ntHtml: ntHtml, ntMt: ntMt, dur: dur };   // 시험용
  })();
