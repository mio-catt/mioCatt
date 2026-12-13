  // ===== 업데이트(#업데이트 · #업데이트-1-6) · 공지(#공지 · #공지-9) 화면 =====
  // 자료는 content/updates/versions.js(window.NTE_UPDATES) · content/notices/notices.js(window.NTE_NOTICES) 에 있고, 여기서는 그려 주기만 해요.
  // 글자는 모두 esc()를 거치고, 바깥 링크는 유튜브 영상 주소(youtu.be/<11글자>)만 만들어요. 업데이트·공지 글은 목차(■ 섹션 / - 소제목) · 섹션 제목 띠 · "- 항목" 리스트 · 주황색 ※ 안내 · (짝이 있는 자료만) 표 순서로 그려요.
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
        t.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i === 0 ? '<th scope="row">' + (Array.isArray(c) ? '<span class="up-rl">' + upTxt(c[0]) + '</span>' + (c[1] ? '<small class="up-pd">' + esc(c[1]) + '</small>' : '') : upTxt(c)) + '</th>' : '<td data-l="' + esc(t.head[i] || '') + '">' + upCell(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    }
    function upParas(a) { return (Array.isArray(a) ? a : []).map(function (x) { return '<p>' + upTxt(x) + '</p>'; }).join(''); }
    // "- 항목" 리스트(항목 안에 { x, l:[…] } 를 넣으면 "· 하위 항목"이 붙어요)
    function upItems(l) {
      var a = (Array.isArray(l) ? l : []).map(function (it) {
        if (it && typeof it === 'object') {
          var sub = Array.isArray(it.l) && it.l.length ? '<ul>' + it.l.map(function (x) { return '<li>' + upTxt(x) + '</li>'; }).join('') + '</ul>' : '';
          return '<li>' + upTxt(it.x) + sub + '</li>';
        }
        return '<li>' + upTxt(it) + '</li>';
      });
      return a.length ? '<ul class="up-ls">' + a.join('') + '</ul>' : '';
    }
    function upNotes(n) { return (Array.isArray(n) ? n : []).map(function (x) { return '<p class="up-note">※ ' + upTxt(x) + '</p>'; }).join(''); }   // 주황색 ※ 안내문
    function upGrp(g, id) {   // "■ 소제목" + 리스트 · 표 · ※ 안내
      var one = g.s && Array.isArray(g.l) && g.l.length === 1 && typeof g.l[0] === 'string' && g.l[0].length <= 30 && !g.p && !g.t && !g.n;   // 항목이 하나뿐이면 소제목 옆에 한 줄로
      return '<div class="up-grp' + (one ? ' one' : '') + '"' + (id ? ' id="' + id + '"' : '') + '>' + (g.s ? '<h5>' + esc(g.s) + '</h5>' : '') + upParas(g.p) + upItems(g.l) + upTable(g.t) + upNotes(g.n) + '</div>';
    }
    function upBlk(b, i) {
      var id = 'up-s' + (i + 1), gs = (Array.isArray(b.g) ? b.g : []).map(function (g, j) { return upGrp(g, id + '-g' + (j + 1)); }).join('');
      return '<section class="up-blk' + (b.soon ? ' soon' : '') + '" id="' + id + '"><h4><span>' + esc(b.h) + '</span><button type="button" class="up-top" data-to="up-toc" aria-label="목차로 이동">목차</button></h4>' +
        upParas(b.p) + upItems(b.l) + gs + upTable(b.t) + upParas(b.after) + upNotes(b.n) + '</section>';
    }
    // 목차: "■ 섹션" 아래 소제목이 둘 이상이면 "- 소제목"을 달아요. 누르면 그 자리로 부드럽게 이동(주소는 그대로).
    function upToc(blocks, href) {
      var li = (blocks || []).map(function (b, i) {
        var id = 'up-s' + (i + 1), g = Array.isArray(b.g) ? b.g : [];
        var sub = g.length > 1 ? '<ul>' + g.map(function (x, j) { return x && x.s ? '<li><a href="' + href + '" data-to="' + id + '-g' + (j + 1) + '">' + esc(x.s) + '</a></li>' : ''; }).join('') + '</ul>' : '';
        return '<li><a href="' + href + '" data-to="' + id + '">' + esc(b.h) + '</a>' + sub + '</li>';
      }).join('');
      return '<div class="up-toc" id="up-toc" role="navigation" aria-label="목차"><h4>목차</h4><ul class="up-tl">' + li + '</ul></div>';
    }
    function upArt(v) {   // 버전 맨 위 키 비주얼(없는 버전은 그리지 않아요). 이미지는 apps/web/src/shared/assets/update-art.js 의 UP_ART
      var src = typeof UP_ART !== 'undefined' && UP_ART ? UP_ART[v && v.v] : '';
      return typeof src === 'string' && /^(data:image\/(webp|png|jpeg);base64,|assets\/)/.test(src) ? '<figure class="up-art"><img src="' + esc(src) + '" width="1280" height="720" alt="' + esc(v.v) + ' 버전 「' + esc(v.title) + '」 키 비주얼" decoding="async"></figure>' : '';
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
          upArt(cur) +
          '<header class="up-head"><div class="up-num" aria-hidden="true">' + esc(cur.v) + '</div><div class="up-ttl"><h3 id="up-vt"><span class="sr-only">' + esc(cur.v) + ' 버전 </span>「' + esc(cur.title) + '」</h3>' +
          '<p class="up-dt"><span>중국 <b>' + esc(dotted(cur.cn)) + '</b></span><span>글로벌 <b>' + esc(dotted(cur.gl)) + '</b></span>' + (st.t ? '<span class="up-st ' + st.k + '">' + esc(st.t) + '</span>' : '') + '</p>' +
          '</div></header>' +
          (cur.quote && cur.quote.length ? '<div class="up-intro">' + cur.quote.map(function (q) { return '<p>' + esc(q) + '</p>'; }).join('') + '</div>' : '') +   // 버전 소개 문구: 제목·날짜 바로 아래
          (vids ? '<p class="up-vids">' + vids + '</p>' : '') +
          (cur.note ? '<div class="up-nbox">' + upTxt(cur.note) + '</div>' : '') +
          '<p class="up-hello">안녕하세요. ' + esc(cur.v) + ' 버전 「' + esc(cur.title) + '」 업데이트 내용을 정리했어요.</p>' +
          upToc(cur.blocks, '#업데이트-' + upId(cur.v)) +
          '<div class="up-body">' + (cur.blocks || []).map(upBlk).join('') + '</div>' +
        '</article>';
    }
    window.upRender = function (id) { var b = $('up-box'); if (b) b.innerHTML = upHtml(id); };
    if ($('up-box')) $('up-box').addEventListener('click', function (e) {   // 목차·「목차」 버튼: 같은 화면 안에서 해당 자리로 이동
      var a = e.target && e.target.closest ? e.target.closest('[data-to]') : null; if (!a) return;
      var el = document.getElementById(a.getAttribute('data-to')); if (!el) return;
      e.preventDefault();
      var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try { el.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'start' }); } catch (err) { el.scrollIntoView(); }
      try { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } catch (err) {}
    });

    // ---------- 공지 ----------
    var CATS = ['추가', '개선', '점검', '안내'], ntCat = '';
    function ntData() {   // 적어 둔 공지 + 정기 점검 자동 공지(예고·완료, features/maintenance/maint.js). 자동 글은 날짜에 맞는 자리에 끼워 넣어요(적어 둔 글의 순서는 그대로)
      var base = Array.isArray(window.NTE_NOTICES) ? window.NTE_NOTICES : [], api = window.NTE_MAINT_API, auto = [], out, i, j, at;
      try { auto = api && api.notices ? api.notices(api.clock()) : []; } catch (e) { auto = []; }
      if (!auto.length) return base;
      out = base.slice();
      for (i = 0; i < auto.length; i++) { at = out.length; for (j = 0; j < out.length; j++) if (String(out[j].date) <= String(auto[i].date)) { at = j; break; } out.splice(at, 0, auto[i]); }
      return out;
    }
    // 같은 날 · 같은 분류 글이 둘 이상이면 한 글로 묶고, 그 안에서 올린 시각(time) 순 소제목으로 나눠요. 고정 글·점검 형식(mt·mx) 글은 묶지 않아요.
    // 시각이 모두 적혀 있으면 이른 시각부터, 하나라도 없으면 적힌 순서의 반대(= 먼저 올린 글부터). 묶인 글의 옛 주소(#공지-<번호>)는 그 소제목 자리로 열려요.
    var NT_SUB = { '추가': '추가 사항', '개선': '개선 사항', '안내': '안내', '점검': '점검' };
    function ntGroup(list) {
      var out = [], at = {}, i, n, k, g;
      for (i = 0; i < list.length; i++) {
        n = list[i]; if (!n) continue;
        if (n.pin || n.mt || n.mx) { out.push(n); continue; }
        k = String(n.date) + '|' + String(n.cat);
        if (at[k] == null) { at[k] = out.length; out.push(n); continue; }
        g = out[at[k]];
        if (!g.grp) { g = out[at[k]] = { id: 'g' + String(n.date).replace(/\D/g, '') + '-' + Math.max(CATS.indexOf(n.cat), 0), date: n.date, cat: n.cat, grp: [out[at[k]]] }; }
        g.grp.push(n);
      }
      out.forEach(function (g) {
        if (!g.grp) return;
        var all = g.grp.every(function (m) { return /^\d{2}:\d{2}$/.test(String(m.time || '')); }), idx = g.grp.map(function (m, j) { return { m: m, j: j }; });
        idx.sort(function (a, b) { return all ? (a.m.time < b.m.time ? -1 : a.m.time > b.m.time ? 1 : b.j - a.j) : b.j - a.j; });
        g.grp = idx.map(function (x) { return x.m; });
        g.title = moWd(g.date) + ' 홈페이지 ' + (NT_SUB[g.cat] || '안내') + ' (' + g.grp.length + '건)';
      });
      return out;
    }
    function ntSorted(list) { return ntGroup(list || ntData()).sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0); }); }   // 고정 글만 위로(나머지는 적힌 순서 = 최신순)
    function ntHas(n, id) { return String(n.id) === String(id) || (Array.isArray(n.grp) && n.grp.some(function (m) { return String(m.id) === String(id); })); }
    function ntMt(m) {
      if (!m || !parts(m.from) || !parts(m.to)) return '';
      var same = String(m.from).slice(0, 10) === String(m.to).slice(0, 10), d = m.d || dur(m.from, m.to);
      return '<div class="nt-mt"><b>점검 시간</b><span>' + esc(moWd(m.from) + ' ' + hm(m.from) + ' ~ ' + (same ? '' : moWd(m.to) + ' ') + hm(m.to)) + ' <small>(한국 시간' + (d ? ' · ' + esc(d) : '') + ')</small></span>' + (m.note ? '<em>' + esc(m.note) + '</em>' : '') + '</div>';
    }
    // 점검 공지 형식(넥슨 공지처럼): 인사 → 강조색 핵심 안내(lead) → 양해 문단(sorry) → ▣ 소제목(sec) → 「- 시간」 + 「: 영향」(rows) → 마무리 문단(after)
    function ntMx(m) {
      if (!m || typeof m !== 'object') return '';
      var L = function (a) { return (Array.isArray(a) ? a : a ? [a] : []).map(function (t) { return '<span class="nt-ln">' + esc(t) + '</span>'; }).join(''); };
      var P = function (cls, a) { var h = L(a); return h ? '<p class="nt-mx' + (cls ? ' ' + cls : '') + '">' + h + '</p>' : ''; };
      var rows = Array.isArray(m.rows) ? m.rows : [];
      return P('', m.hello == null ? '안녕하세요, NTE World 방문자 여러분.' : m.hello) + P('nt-key', m.lead) + P('', m.sorry) +
        (rows.length ? (m.sec ? P('nt-sec', '▣ ' + m.sec) : '') + rows.map(function (r) {
          return '<p class="nt-mx nt-win"><span class="nt-ln nt-wt">- ' + esc(r && r.t) + '</span>' + (Array.isArray(r && r.d) ? r.d : []).map(function (d) { return '<span class="nt-ln nt-wd">: ' + esc(d) + '</span>'; }).join('') + '</p>';
        }).join('') : '') + (Array.isArray(m.after) ? m.after : []).map(function (t) { return P('', t); }).join('');
    }
    var NT_ART_OF = { '추가': ['patch', '패치 노트'], '개선': ['patch', '패치 노트'], '점검': ['maint', '점검 안내'], '안내': ['notice', '공지'] };
    function ntArt(cat) {   // 분류에 맞는 배너: 추가·개선 → 패치 노트, 점검 → 점검 안내, 안내 → 공지 (이미지는 shared/assets/notice-art.js 의 NT_ART)
      var k = NT_ART_OF[cat], src = k && typeof NT_ART !== 'undefined' && NT_ART ? NT_ART[k[0]] : '';
      return typeof src === 'string' && /^(data:image\/(webp|png|jpeg);base64,|assets\/)/.test(src) ? '<figure class="nt-art"><img src="' + esc(src) + '" width="1280" height="400" alt="' + esc(k[1]) + '" loading="lazy" decoding="async"></figure>' : '';
    }
    function ntBody(n) { return (n.body || []).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + upItems(n.list) + (Array.isArray(n.g) ? n.g : []).map(function (g) { return upGrp(g, ''); }).join('') + upNotes(n.n); }
    function ntSub(m, date) {   // 묶음 안의 한 건: 올린 시각 + 제목 소제목 아래에 본문
      var t = /^\d{2}:\d{2}$/.test(String(m.time || '')) ? '<time datetime="' + esc(m.date || date) + 'T' + esc(m.time) + '">' + esc(m.time) + '</time>' : '';
      return '<section class="nt-sub" id="nt-' + esc(m.id) + '"><h4 class="nt-sh">' + t + '<span>' + esc(m.title) + '</span></h4>' + ntBody(m) + '</section>';
    }
    function ntOne(n, open) {
      var cat = CATS.indexOf(n.cat) >= 0 ? n.cat : '안내', ls = Array.isArray(n.grp) ? n.grp.map(function (m) { return ntSub(m, n.date); }).join('') : ntBody(n);
      return '<details class="nt-it c' + CATS.indexOf(cat) + '" id="nt-' + esc(n.id) + '"' + (open ? ' open' : '') + '><summary><span class="nt-cat">' + esc(cat) + '</span><b class="nt-ti">' + (n.pin ? '<span class="nt-pin">고정</span>' : '') + esc(n.title) + '</b><time datetime="' + esc(n.date) + '">' + esc(dotWd(n.date)) + (n.time ? ' ' + esc(n.time) : '') + '</time></summary><div class="nt-bd">' + ntArt(cat) + ntMt(n.mt) + ntMx(n.mx) + ls + '</div></details>';
    }
    function ntHtml(id, cat) {
      var all = ntSorted(), hit = cat ? all.filter(function (n) { return n.cat === cat; }) : all;
      var chips = ['전체'].concat(CATS).map(function (c) {
        var k = c === '전체' ? all.length : all.filter(function (n) { return n.cat === c; }).length, on = (c === '전체' && !cat) || c === cat;
        return '<button type="button" class="chip" data-nc="' + (c === '전체' ? '' : c) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + c + ' <small>' + k + '</small></button>';
      }).join('');
      var wn = id ? all.filter(function (n) { return ntHas(n, id); })[0] : null, want = wn ? String(wn.id) : '';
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
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('nte-maint-change', function () { if ($('nt-box') && $('nt-box').innerHTML) window.ntRender(); });   // 관리자가 점검 관리에서 시각·미리보기를 바꾸면 공지(자동 점검 글)도 다시 그려요
    if ($('nt-box')) $('nt-box').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-nc]') : null; if (!b) return;
      ntCat = b.getAttribute('data-nc') || ''; var box = $('nt-box'); if (box) box.innerHTML = ntHtml('', ntCat);
    });
    window.NT_TEST = { ntGroup: ntGroup, ntArt: ntArt, upArt: upArt, upToc: upToc, upItems: upItems, upHtml: upHtml, upTxt: upTxt, upStatus: upStatus, upFind: upFind, upId: upId, ntHtml: ntHtml, ntMt: ntMt, ntMx: ntMx, dur: dur };   // 시험용
  })();
