  var calVer = '';
  function cY(md) { var s = String(md); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; var a = s.split('/'), m = +a[0], d = +a[1]; return '2026-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d; }
  function calKey(y, m, d) { return y + '-' + (m < 9 ? '0' : '') + (m + 1) + '-' + (d < 10 ? '0' : '') + d; }
  function calLabel(k) { return k.slice(5, 7) + '.' + k.slice(8, 10); }
  function calDay(k) { return Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 86400000); }
  var CALVL = CALV.flatMap(function (g) { return g[1]; }).filter(function (v) { return CALD[v]; });
  var CAL_DONE = "#7b8294";
  // The selected day is a Korean game date. Event end dates denote the 05:00 reset.
  function calToday() { return new Date(bnToday() * 86400000).toISOString().slice(0, 10); }
  function calVersion(key) {
    var version = CALVL[0];
    CALVL.forEach(function (v) {
      if (calStart(v) <= key) version = v;
    });
    return version;
  }
  // '곧 시작하는 일정'에 보여 줄 마지막 시작일: 고른 날짜(고르지 않았으면 오늘)에서 CAL_SOON 일 뒤까지
  var CAL_SOON = 15;
  function calSoonEnd(key) { return new Date((calDay(key) + CAL_SOON) * 86400000).toISOString().slice(0, 10); }
  function calAll() {
    var list = [], seenPickups = new Set();
    CALVL.forEach(function (ver) {
      var d = CALD[ver];
      if (!d) return;
      d.ev.forEach(function (row) {
        var name = row[1], s = cY(row[2]), e = cY(row[3]), pickup = row[0] === 'c';
        var ch = pickup ? bnFind(name) : null, match = pickup && /\(([^)]+)\)\s*$/.exec(name);
        var who = ch ? ch.name : (match ? match[1] : '');
        var debut = pickup && who && !seenPickups.has(who) && (!ch || !ch.version || String(ch.version).trim() === ver);
        if (pickup && who) seenPickups.add(who);
        var arc = row[0] === 'w' && CALW[name] || null; // 아크 픽업: 이름 자리에 아크 이름, 제목 자리에 특간 이름
        if (arc) who = arc[0];
        list.push({ id: list.length, v: ver, t: row[0], n: name, s: s, e: e, ch: ch, who: who, arc: arc, debut: debut,
          note: (d.estimates || {})[name] || '', title: who ? name.replace(/\s*\([^()]+\)\s*$/, '') : name });
      });
    });
    return list;
  }
  function calArtKey(x) { return BN_CAL[x.n + '@' + x.v] ? x.n + '@' + x.v : x.n; } // 버전마다 그림이 다른 이벤트(시즌 선물)는 '이름@버전'
  function calArt(x, thumb) {
    var own = BN_CAL[calArtKey(x)];
    if (own && !(x.who && thumb)) return own;
    if (x.arc) return ARKI[x.arc[0]] || '';
    if (!x.who) return BN_EVT[x.t === 'p' ? '궤도 너머' : BN_CALS[x.n] || x.n] || '';
    var src = x.ch && (x.ch.listImage || x.ch.image);
    if (!/^(\/_blob\/|assets\/|data:image\/)/.test(src || '')) return '';
    return (thumb ? faceThumb(src) : cardThumb(x.ch, src)) || src;
  }
  function calAvatar(x, src) {
    var portrait = x.who && !x.arc && typeof avatarImg === 'function' && avatarImg(x.ch);
    return portrait || (src ? '<img loading="lazy" alt="" src="' + esc(src) + '"' + calPos(x) + '>' : x.ch ? iconSvg(x.ch.element) : '◇');
  }
  function calPos(x) {
    var p = BN_CALP[calArtKey(x)]; if (p == null) return '';
    var zoom = Array.isArray(p) ? ';transform:scale(' + p[1] + ');transform-origin:' + p[2] + '% ' + p[3] + '%' : '';
    return ' style="object-position:' + (zoom ? p[0] : p) + '% 50%' + zoom + '"';
  }
  function calKind(x) { return x.t === 'w' ? 'c' : x.t; } // 아크 픽업은 '픽업' 단추·점에 같이 묶어요
  function calStatus(x) {
    var t = bnToday(), a = calDay(x.s), b = calDay(x.e);
    if (t < a) return calLabel(x.s) + ' 시작';
    if (a === b && a === t) return '오늘';
    return b <= t ? '종료' : 'D-' + (b - t);
  }
  function calSpan(x) { return calLabel(x.s) + (x.e === x.s ? '' : ' – ' + calLabel(x.e)); }
  function calEntry(x, key, future) {
    var img = calAvatar(x, calArt(x, true));
    var days = Math.max(1, calDay(x.e) - calDay(x.s));
    var pct = Math.min(100, (calDay(key) - calDay(x.s) + 1) / days * 100);
    return '<button type="button" class="sc-entry" data-cevent="' + x.id + '" data-t="' + x.t + '">' +
      '<span class="sc-ava' + (x.who && !x.arc ? ' sc-face' : '') + '">' + img + '</span>' +
      '<span><b class="sc-ename">' + esc((x.who ? x.who + ' · ' : '') + x.title) + '</b>' +
      '<span class="sc-desc">' + CALT[x.t][0] + '　' + calSpan(x) + (x.note ? ' · ' + esc(x.note) : '') + '</span>' +
      (future ? '' : '<span class="sc-meter"><u style="width:' + pct.toFixed(2) + '%"></u></span>') +
      '</span><span class="sc-count">' + (future ? calLabel(x.s) : calStatus(x)) + '</span></button>';
  }
  function calPickup(x) {
    // 캐릭터는 얼굴 확대 그림(BN_CALH), 아크는 기본 아크 그림 + 픽업 그림의 배경색(BN_CALB)
    var face = BN_CALH[x.n], art = face || (x.arc ? ARKI[x.arc[0]] : calArt(x, false)), el = x.ch && x.ch.element, tone = BN_CALB[x.n];
    var poster = face && face === BN_CAL[calArtKey(x)];
    var image = art ? '<img alt="" src="' + esc(art) + '">' : iconSvg(el);
    if (x.arc) image = '<span class="sc-arcbox">' + image + '</span>';
    return '<button type="button" class="sc-hero' + (x.arc ? ' sc-arc' + (x.arc[0].length > 8 ? ' sc-long' : '') : poster ? ' sc-close sc-poster' : face ? ' sc-close' : art ? '' : ' sc-phase') + '" data-cevent="' + x.id + '" data-element="' + esc(el || '') + '"' +
      (tone ? ' style="--base:' + tone[0] + ';--mid:' + tone[1] + ';--edge:' + tone[2] + '"' : '') + '>' +
      image + '<em>' + (x.arc ? 'ARC ' : '') + 'PICK UP</em><b>' + esc(x.who || x.title) + '</b><small>' + esc(x.title) + '</small>' +
      '<span class="sc-badge">' + (x.note ? esc(x.note) + ' · ' + calSpan(x) : calStatus(x)) + '</span></button>';
  }
  function calGuide(x) {
    var info = (CAL_GUIDE_INFO[x.v] || {})[x.n] || {};
    var overview = CAL_X_OVERVIEW[x.v], base = 'https://x.com/NTE_KO/status/';
    var links = [];
    function link(url, label) {
      links.push('<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + label + ' ↗</a>');
    }
    if (info.post) {
      link(base + info.post, x.v === '2.0' ? '공식 X 캐릭터 소개' : '공식 X 게시물');
    } else {
      var query = x.title.replace(/^블라인드 박스 〈(.+)〉$/, '$1').replace(/[「」]/g, '').replace(/\s*\(교환 코드 사용 기한\)$/, '');
      link('https://x.com/search?q=' + encodeURIComponent('from:NTE_KO "' + query + '"') + '&f=live', '공식 X에서 검색');
    }
    if (info.news) link('https://nte.perfectworld.com/kr/article/news/' + info.news + '.html', '공식 공지');
    if (!info.post && overview) link(base + overview, 'X 버전 일정표');
    if (!info.post && !info.news && overview) {
      links.push('<a href="#업데이트-' + esc(x.v.replace('.', '-')) + '">버전 업데이트 ↗</a>');
    }
    function date(key, time) {
      return '<span>' + key.replace(/-/g, '.') + (time ? ' ' + esc(time) : '') + '</span>';
    }
    function row(label, value) {
      return '<div><dt>' + esc(label) + '</dt><dd>' + value + '</dd></div>';
    }
    var period = date(x.s, info.open);
    if (x.s !== x.e) period += ' ~ ' + date(x.e, info.end);
    if (info.open) period += info.server ? ' (서버 시간)' : ' (KST)';
    var kind = {c:'픽업 기간', w:'모집 기간', p:'이벤트 기간'}[x.t] || '이벤트 기간';
    var details = row(kind, period);
    if (x.note) details += row('일정 안내', esc(x.note) + ' · 공식 발표에 따라 변경될 수 있습니다.');
    Object.keys(info.fields || {}).forEach(function (label) {
      details += row(label, esc(info.fields[label]));
    });
    var outfits = '';
    if (x.debut) {
      var bySource = (CAL_COSTUMES[x.v] || {})[x.who] || {};
      var count = Object.values(bySource).flat().length;
      if (count) {
        outfits = '<h4 class="sc-costumes">' + esc(x.who) + ' 코스튬 · ' + count + '벌</h4>' +
          '<dl class="sc-facts">' + Object.keys(bySource).map(function (label) {
            return row(label, bySource[label].map(function (title) {
              return '<span class="sc-outfit">' + esc(title) + '</span>';
            }).join(' '));
          }).join('') + '</dl>';
      } else {
        details += row('코스튬', '공개된 코스튬 정보를 확인 중입니다.');
      }
    }
    var heading = info.intro ? (info.post ? '공식 X 소개' : '공식 공지 소개') : '일정 요약';
    return '<section class="sc-guide"><h4>' + heading + '</h4>' +
      (info.intro ? '<p class="sc-intro">' + esc(info.intro) + '</p>' : '') +
      '<dl class="sc-facts">' + details + '</dl>' + outfits +
      '<div class="sc-sources">' + links.join('') + '</div></section>';
  }
  function calDetail(x) {
    var dialog = $('sc-dialog'), src = calArt(x, false), own = x.arc ? bnFind('(' + x.arc[1] + ')') : null;
    var art = src ? '<img class="' + (BN_CAL[calArtKey(x)] ? 'sc-whole' : x.who ? 'sc-facepic' : '') + '" src="' + esc(src) + '" alt="">' :
      x.ch ? '<div class="sc-emblem">' + iconSvg(x.ch.element) + '</div>' : '';
    dialog.innerHTML = '<div class="sc-dhead"><h3 id="sc-dialog-title">' + esc(x.n) + '</h3>' +
      '<button type="button" data-cclose aria-label="닫기">×</button></div>' +
      '<div class="sc-details" data-t="' + x.t + '">' + art + '<div class="sc-entry"><b>VER. ' + x.v + '　' + CALT[x.t][0] +
      '</b><span class="sc-count">' + calStatus(x) + '</span></div>' +
      (BN_CALD[x.n] && BN_CALD[x.n] !== x.v ? '<p>그림에 적힌 기간은 ' + BN_CALD[x.n] + ' 버전 첫 픽업 때 기간이에요.</p>' : '') +
      calGuide(x) +
      '<div class="sc-tools"><button type="button" class="sc-jump" data-cday="' + x.s + '">시작일로 이동 ↗</button>' +
      (x.ch ? '<a href="' + esc(charHash(x.ch)) + '">' + esc(x.who) + ' 상세 보기 ↗</a>' : own ? '<a href="' + esc(charHash(own)) + '">' + esc(own.name) + ' 상세 보기 ↗</a>' : '') + '</div></div>';
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  var calSelected = '', calFilter = 'all';
  function calAgenda(rows, key, today) {
    var selected = new Date(key + 'T00:00:00Z'), y = selected.getUTCFullYear(), m = selected.getUTCMonth();
    var first = Date.UTC(y, m, 1), offset = new Date(first).getUTCDay(), dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var active = rows.filter(function (x) {
      return (calFilter === 'all' || calKind(x) === calFilter) && (x.s === key || (x.s < key && key < x.e));
    }).sort(function (a, b) { return a.e.localeCompare(b.e); });
    var limit = calSoonEnd(key), future = rows.filter(function (x) { return x.s > key && x.s <= limit; }).sort(function (a, b) { return a.s.localeCompare(b.s); });
    var week = '일월화수목금토';
    function dot(t) { return '<span class="sc-dot" data-t="' + t + '"></span>'; }
    var start = cY(CALD[CALVL[0]].period[0]).slice(0, 7);
    var end = rows.reduce(function (last, x) { return x.e > last ? x.e : last; }, today).slice(0, 7);
    var grid = week.split('').map(function (w) { return '<b>' + w + '</b>'; }).join('');
    for (var i = 0; i < Math.ceil((offset + dim) / 7) * 7; i++) {
      var d = new Date(first + (i - offset) * 86400000).toISOString().slice(0, 10);
      var outside = d.slice(0, 7) < start || d.slice(0, 7) > end;
      var types = new Set(rows.filter(function (x) { return x.s === d; }).map(calKind));
      grid += '<button type="button"' + (outside ? ' disabled' : '') + ' class="sc-tiny' + (i % 7 === 0 ? ' sc-sun' : i % 7 === 6 ? ' sc-sat' : '') +
        (d === today ? ' sc-current' : '') + (d === key ? ' sc-chosen' : '') + (i < offset || i >= offset + dim ? ' sc-muted' : '') +
        '" data-cday="' + d + '" aria-label="' + d + ' 일정" aria-pressed="' + (d === key) + '"' + (d === today ? ' aria-current="date"' : '') +
        '><i>' + Number(d.slice(8)) + '</i><span class="sc-dots">' + Array.from(types, dot).join('') + '</span></button>';
    }
    var marks = [];
    CALVL.forEach(function (v) {
      var D = CALD[v]; if (!D) return;
      (D.servers || [{ start: D.period[0], end: D.period[1] }]).forEach(function (sv) {
        if (key === cY(sv.start) || key === cY(sv.end)) marks.push((sv.name ? sv.name + ' · ' : '') + v + ' 버전 ' +
          (key === cY(sv.start) ? '시작' : '종료' + (D.estimatedEnd ? ' 예상' : '')));
      });
    });
    return '<div class="sc-two"><aside><div class="sc-card"><div class="sc-mhead"><button type="button" data-cal="-1" aria-label="이전 달"' +
      (key.slice(0, 7) <= start ? ' disabled' : '') + '>‹</button><h3>' + y + '년 ' + (m + 1) + '월</h3>' +
      '<button type="button" data-cal="1" aria-label="다음 달"' + (key.slice(0, 7) >= end ? ' disabled' : '') + '>›</button></div>' +
      '<div class="sc-mini">' + grid + '</div></div>' +
      (future.length ? '<div class="sc-card sc-upcoming"><h3 class="sc-sub">곧 시작하는 일정 <small>' + future.length + '개</small></h3>' +
      '<div class="sc-agenda">' + future.map(function (x) { return calEntry(x, key, true); }).join('') + '</div></div>' : '') +
      '</aside><div class="sc-card"><div class="sc-dayhead"><h3 aria-live="polite">' + (m + 1) + '월 ' + selected.getUTCDate() + '일 ' +
      week[selected.getUTCDay()] + '요일<span>일정 ' + active.length + '개</span></h3><button type="button" data-cnow>오늘로 이동 ↗</button></div>' +
      calTabs(calFilter, 'data-cfilter') + (marks.length ? '<p class="sc-periodtag">' + esc(marks.join(' · ')) + '</p>' : '') +
      '<div class="sc-pair">' + ['c', 'w'].map(function (t) { return active.filter(function (x) { return x.t === t; }).map(calPickup).join(''); }).join('') + '</div>' +
      '<div class="sc-agenda">' + active.filter(function (x) { return calKind(x) !== 'c'; }).map(function (x) { return calEntry(x, key, false); }).join('') +
      '</div>' + (active.length ? '' : '<p class="cal-empty">선택한 날짜에 해당하는 일정이 없어요.</p>') +
      '</div></div>';
  }

  var calFull = false, calShort = false, calOffset = 0, calTimelineFilter = 'all';
  function calStart(v) {
    var D = CALD[v], kr = (D.servers || []).find(function (s) { return s.tz === CALTZ; });
    return cY(kr ? kr.start : D.period[0]);
  }
  function calTabs(filter, attr) {
    var names = { all:'전체', c:'픽업', e:'이벤트', p:'궤도 너머', m:'커뮤니티' };
    return '<div class="sc-filters">' + Object.keys(names).map(function (t) {
      return '<button type="button" ' + attr + '="' + t + '" data-t="' + t + '" aria-pressed="' + (filter === t) + '" class="' +
        (filter === t ? 'sc-on' : '') + '">' + (t === 'all' ? '' : '<span class="sc-dot" data-t="' + t + '"></span>') + names[t] + '</button>';
    }).join('') + '</div>';
  }
  function calTimeline(rows, key, today) {
    var begin = calDay(calStart(calVer)), until = calDay(cY(CALD[calVer].period[1]));
    var size = until - begin, count = calShort ? Math.min(14, size) : size;
    calOffset = calShort ? Math.min(Math.max(0, calOffset), size - count) : 0;
    var first = begin + calOffset, end = first + count;
    function iso(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
    var list = rows.filter(function (x) {
      return (calTimelineFilter === 'all' || calKind(x) === calTimelineFilter) &&
        calDay(x.s) < end && Math.max(calDay(x.s) + 1, calDay(x.e)) > first;
    }).sort(function (x,y) { return 'cwepm'.indexOf(x.t) - 'cwepm'.indexOf(y.t) || x.s.localeCompare(y.s); });
    var range = calLabel(iso(first)) + ' – ' + calLabel(iso(end));
    var html = '<div class="sc-timeline sc-card"><div class="sc-topline"><div class="sc-tools">' +
      (calShort ? '<button type="button" data-cweek="-7" aria-label="이전 주"' + (first === begin && calVer === CALVL[0] ? ' disabled' : '') + '>‹</button>' : '') +
      '<b>' + range + '</b>' +
      (calShort ? '<button type="button" data-cweek="7" aria-label="다음 주"' + (end === until && calVer === CALVL[CALVL.length - 1] ? ' disabled' : '') + '>›</button>' : '') +
      '<button type="button" class="sc-jump" data-czoom>' + (calShort ? '버전 전체' : '2주 보기') + '</button>' +
      '</div>' + calTabs(calTimelineFilter, 'data-ctfilter') + '</div>';
    var head = '', shade = '';
    for (var j = 0; j < count; j++) {
      var date = iso(first+j), dow = new Date((first+j)*86400000).getUTCDay();
      head += '<button type="button" data-cday="' + date + '" aria-label="' + date + ' 일정" class="sc-col' +
        (date === today ? ' sc-current' : '') + (date === key ? ' sc-selected' : '') + (dow === 0 ? ' sc-sun' : dow === 6 ? ' sc-sat' : '') +
        '"><small>' + (j === 0 || date.slice(8) === '01' ? Number(date.slice(5,7)) + '월' : '일월화수목금토'[dow]) +
        '</small><i>' + Number(date.slice(8)) + '</i></button>';
      if (date === today || date === key) shade += '<i class="sc-trackmark' + (date === today ? ' sc-now' : '') + '" style="grid-column:' + (j+1) + '"></i>';
    }
    html += '<div class="sc-scroll" tabindex="0" role="region" aria-label="버전별 일정표"><div class="sc-lines" style="--days:' + count + '">' +
      '<div class="sc-line sc-head"><b class="sc-pin">일정 ' + list.length + '개</b><div class="sc-track">' + head + '</div></div>';
    list.forEach(function (x) {
      var a = calDay(x.s), b = Math.max(a + 1, calDay(x.e)), col = Math.max(first,a)-first+1, len = Math.min(end,b)-Math.max(first,a);
      var src = calArt(x, true), name = (x.who ? x.who + ' · ' : '') + x.title;
      var info = esc(name + '　' + calSpan(x) + (x.note ? ' · ' + x.note : ''));
      var props = ' type="button" data-cevent="' + x.id + '" title="' + info + '" aria-label="' + info + '"';
      html += '<div class="sc-line" data-t="' + x.t + '"><button class="sc-pin"' + props + '>' +
        '<span class="sc-ava' + (x.who && !x.arc ? ' sc-face' : '') + '">' + calAvatar(x, src) +
        '</span><span>' + esc(name) + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</span></button>' +
        '<div class="sc-track">' + shade + '<button' + props + ' class="sc-bar' + (a < first ? ' sc-left' : '') + (b > end ? ' sc-right' : '') +
        (b <= calDay(today) ? ' sc-past' : '') + '" style="grid-column:' + col + ' / span ' + len + '">' +
        '<span>' + (len >= 5 ? calSpan(x) : len >= 3 ? calLabel(x.s) : '') + '</span>' +
        (len >= 9 ? '<b>' + calStatus(x) + '</b>' : '') + '</button></div></div>';
    });
    return html + '</div></div>' + (!list.length ? '<p class="cal-empty">이 기간에는 해당 일정이 없어요.</p>' : '') +
      '<div class="sc-foot">날짜를 누르면 그날의 일정이 열려요. 막대의 종료일은 오전 5시 기준이에요.</div></div>';
  }
  function calRender() {
    var box = $('cal-box'); if (!box) return;
    var todayK = calToday(), key = calSelected || todayK;
    calVer = calVersion(key);
    var rows = calAll();
    var verBar = '<div class="cal-vers">';
    CALV.forEach(function (g) {
      verBar += '<div class="cal-vrow"><span class="cal-vg">' + g[0] + '</span>';
      g[1].forEach(function (v) { var vd = CALD[v] && calEnded(CALD[v].period[1]); verBar += '<button type="button" data-calv="' + v + '" class="' + (v === calVer ? 'on' : vd ? 'done' : '') + '" aria-pressed="' + (v === calVer) + '"' + (vd ? ' title="' + v + ' 버전은 종료됐어요"' : '') + '>' + v + '</button>'; });
      verBar += '</div>';
    });
    verBar += '<button type="button" class="sc-toggle" aria-pressed="' + calFull + '" data-cview>' +
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 2v16h16M5 5h8M8 9h10M5 13h6"/></svg>' +
      (calFull ? '날짜별 보기' : '버전 전체 일정') + '</button></div>';
    var D = CALD[calVer];
    if (!D) { box.innerHTML = verBar + '<p class="cal-empty">' + calVer + ' 버전 일정이 아직 없어요.</p>'; return; }
    var svs = (D.servers || []).map(function (x) { return { name: x.name, tz: x.tz, s: cY(x.start), e: cY(x.end), color: x.color }; });
    var ps = cY(D.period[0]), pe = cY(D.period[1]), pdone = calEnded(pe);
    var out = verBar + '<p class="cal-per"><b>' + calVer + ' 버전</b> ' + (svs.length ? svs.map(function (sv) { var sd = calEnded(sv.e); return '<span class="' + (sd ? 'cal-pdone' : '') + '"><b class="cal-sv" style="--c:' + (sd ? CAL_DONE : sv.color) + '">' + esc(sv.name) + '</b>' + (sv.tz ? ' <small class="cal-tz">' + esc(sv.tz) + '</small>' : '') + ' ' + calLabel(sv.s) + ' ~ ' + calLabel(sv.e) + (sd ? ' <b class="cal-endtag">종료</b>' : '') + '</span>'; }).join(' <em>/</em> ') : '<span class="' + (pdone ? 'cal-pdone' : '') + '">' + calLabel(ps) + ' ~ ' + calLabel(pe) + (pdone ? ' <b class="cal-endtag">종료</b>' : '') + '</span>') + (D.estimatedEnd ? ' · 종료일 예상' : '') + ' <span>한국 시간 기준 · 매일 오전 5시 갱신</span></p>';
    out += calFull ? calTimeline(rows, key, todayK) : calAgenda(rows, key, todayK);
    var lastScroll = box.querySelector('.sc-scroll');
    var pos = lastScroll && [lastScroll.scrollLeft, lastScroll.scrollTop];
    box.innerHTML = out + '<dialog id="sc-dialog" aria-labelledby="sc-dialog-title"></dialog>';
    var scroller = box.querySelector('.sc-scroll');
    if (scroller && pos) { scroller.scrollLeft = pos[0]; scroller.scrollTop = pos[1]; }
  }
  document.addEventListener('click', function (e) {
    var target = e.target.closest && e.target.closest('button,a,dialog');
    if (!target) return;
    if (target.matches('a[data-cal-target],a.pu-all')) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
      var day = target.dataset.calTarget;
      calFull = false;
      calSelected = !day || day === calToday() ? '' : day;
      calFilter = 'all';
      return;
    }
    if (!target.closest('#cal-box')) return;
    var dialog = $('sc-dialog'), data = target.dataset, today = calToday(), focus;
    if (target === dialog) {
      if (e.target === dialog) dialog.close();
      return;
    }
    if (target.matches('a[target="_blank"]')) return;
    if (target.matches('a,[data-cclose]')) { dialog.close(); return; }
    if (data.cevent != null) { calDetail(calAll()[+data.cevent]); return; }
    if (dialog && dialog.open) dialog.close();
    if (data.cview != null) {
      calFull = !calFull;
      calShort = false; calTimelineFilter = 'all';
      focus = '[data-cview]';
    } else if (data.czoom != null) {
      calShort = !calShort;
      calOffset = calDay(calSelected || today) - calDay(calStart(calVer)) - 3;
      focus = '[data-czoom]';
    } else if (data.cweek) {
      // 버전의 처음·끝에서 더 넘기면 이웃 버전의 일정으로 이어져요
      var turn = +data.cweek, size = calDay(cY(CALD[calVer].period[1])) - calDay(calStart(calVer));
      var next = CALVL[CALVL.indexOf(calVer) + (turn < 0 ? -1 : 1)];
      if (next && (turn < 0 ? calOffset <= 0 : calOffset + 14 >= size)) {
        calSelected = calVersion(today) === next ? '' : calStart(next);
        calOffset = turn < 0 ? 9999 : 0; // 큰 값은 calTimeline 이 마지막 2주로 맞춰요
      } else calOffset += turn;
      focus = '[data-cweek="' + data.cweek + '"]';
    } else if (data.ctfilter) {
      calTimelineFilter = data.ctfilter;
      focus = '[data-ctfilter="' + calTimelineFilter + '"]';
    } else if (data.calv) {
      calSelected = calStart(data.calv);
      calFilter = calTimelineFilter = 'all'; calOffset = 0;
      focus = '[data-calv="' + data.calv + '"]';
    } else if (data.cfilter) {
      calFilter = data.cfilter;
      focus = '[data-cfilter="' + data.cfilter + '"]';
    } else if (data.cal) {
      var key = calSelected || today, y = +key.slice(0,4), m = +key.slice(5,7)-1 + Number(data.cal);
      var d = Math.min(+key.slice(8), new Date(Date.UTC(y,m+1,0)).getUTCDate());
      calSelected = calKey(new Date(Date.UTC(y,m,d)).getUTCFullYear(), (m+12)%12, d);
      focus = '[data-cal="' + data.cal + '"]';
    } else if (data.cnow != null || data.cday) {
      calFull = false;
      calSelected = !data.cday || data.cday === today ? '' : data.cday;
      if (target.closest('dialog')) calFilter = 'all';
    } else return;
    calRender();
    var scroll = $('cal-box').querySelector('.sc-scroll');
    if (scroll && (data.calv || data.czoom != null || data.cweek)) scroll.scrollTo(0,0);
    if (scroll && data.cview != null) {
      var marker = scroll.querySelector('.sc-selected');
      if (marker) scroll.scrollLeft = marker.getBoundingClientRect().left - scroll.getBoundingClientRect().left - (scroll.clientWidth + scroll.querySelector('.sc-pin').offsetWidth) / 2;
    }
    var el = $('cal-box').querySelector(focus || '.sc-chosen');
    if (el) el.focus({ preventScroll: true });
    if (target.closest('dialog')) $('cal-box').scrollIntoView({block:'start'});
  });
