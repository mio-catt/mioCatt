  // ── 파일 (스킬 아래) ──
  // 캐릭터 데이터 항목(모두 선택): profileInfo = [ {title:'항목', text:'내용'}, … ], voiceLines = { daily: [ {title:'첫 만남', text:'대사', audio:'https://…(선택)'} ], battle: [ … ] }
  var flState = {}, flAudio = null, flAudioChar = '';
  function stopVoice() { if (flAudio) { try { flAudio.pause(); } catch (e) {} flAudio = null; } }   // 탭·캐릭터·화면이 바뀌거나 다른 재생이 시작되면 음성 미리듣기를 멈춤
  var FLI = { profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/></svg>', voice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 9v6M9 6v12M13 3v18M17 8v8M21 10v4"/></svg>' };
  function flGet(id) { return flState[id] || (flState[id] = { tab: 'profile', vt: 'daily', sel: null, ps: null }); }
  function fileHtml(c) {
    var st = flGet(c.id), out = '<h3>파일</h3><div class="media-body"><div class="bd-cards">' +
      '<button type="button" class="bd-card' + (st.tab === 'profile' ? ' on' : '') + '" data-bd="profile"><span class="sk-ic">' + FLI.profile + '</span>프로필 정보</button>' +
      '<button type="button" class="bd-card' + (st.tab === 'voice' ? ' on' : '') + '" data-bd="voice"><span class="sk-ic">' + FLI.voice + '</span>음성 기록</button></div>';
    if (c.infoSource && safeUrl(c.infoSource)) {
      out += '<p class="file-ref">' + (st.tab === 'profile' ? '프로필 요약' : '한국어 음성 · 항목을 누르면 재생됩니다') +
        ' · <a href="' + esc(safeUrl(c.infoSource)) + '" target="_blank" rel="noopener noreferrer">에버니스 원문 ↗</a></p>';
    }
    if (st.tab === 'profile') {
      var pi = Array.isArray(c.profileInfo) ? c.profileInfo : [], li = '', pn = 0;
      var paras = function (t) { return '<p style="white-space:pre-line">' + esc(String(t || '').trim()) + '</p>'; };
      pi.forEach(function (p, idx) {
        var ti = typeof p === 'string' ? '' : (p && p.title) || '', tx = typeof p === 'string' ? p : (p && p.text) || '';
        if (!ti && !String(tx).trim()) return;
        var open = st.ps === idx;
        li += '<li style="padding:0;border:0;background:none"><button type="button" class="bd-line' + (open ? ' on' : '') + '" data-bdp="' + idx + '" aria-expanded="' + open + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>' + esc(ti || '항목 ' + (++pn)) + '</button>' +
          (open && tx ? '<div class="bd-say bd-prof">' + paras(tx) + '</div>' : '') + '</li>';
      });
      out += li ? '<ul class="bd-list">' + li + '</ul>' : '<p class="bd-none">아직 공개되지 않았어요.</p>';
    } else {
      var vl = c.voiceLines && typeof c.voiceLines === 'object' ? c.voiceLines : {}, arr = Array.isArray(vl[st.vt]) ? vl[st.vt] : [];
      out += '<div class="bd-tabs" role="tablist"><button type="button" data-bdv="daily" class="' + (st.vt === 'daily' ? 'on' : '') + '">일상</button><button type="button" data-bdv="battle" class="' + (st.vt === 'battle' ? 'on' : '') + '">전투</button></div>';
      if (arr.length) {
        out += '<ul class="bd-list">' + arr.map(function (l, i) {
          return '<li style="padding:0;border:0;background:none"><button type="button" class="bd-line' + (st.sel === i ? ' on' : '') + '" data-bdl="' + i + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>' + esc((l && l.title) || '대사 ' + (i + 1)) + '</button>' + (st.err === i ? '<p class="bd-none" role="alert">음성을 재생하지 못했어요. 다시 눌러 보세요.</p>' : '') + (st.sel === i && l && l.text ? '<div class="bd-say" style="margin-top:6px"><p>' + (l.audio && c.infoSource ? '내용 요약 · ' : '') + esc(l.text) + '</p></div>' : '') + '</li>';
        }).join('') + '</ul>';
      } else out += '<p class="bd-none">아직 공개되지 않았어요.</p>';
      var cv = (c.voiceKr || '').trim();
      if (cv && cv !== '—') out += '<p class="bd-cv">CV: ' + esc(cv) + '</p>';
    }
    return out + '</div>';
  }
  function fileUpdate(c) { if (!c || c.id !== flAudioChar) stopVoice(); $('filebox').hidden = !c; $('filebox').innerHTML = c ? fileHtml(c) : ''; }
  $('filebox').addEventListener('click', function (e) {
    var id = awCur(), t = e.target.closest ? e.target : null; if (!id || !t) return;
    var cur = store.filter(function (x) { return x.id === id; })[0]; if (!cur) return;
    var st = flGet(id), a = t.closest('[data-bd]'), v = t.closest('[data-bdv]'), l = t.closest('[data-bdl]'), pp0 = t.closest('[data-bdp]');
    if (pp0) { var pi0 = +pp0.getAttribute('data-bdp'); st.ps = st.ps === pi0 ? null : pi0; }
    else if (a) { stopVoice(); st.tab = a.getAttribute('data-bd'); st.sel = null; st.err = null; }
    else if (v) { stopVoice(); st.vt = v.getAttribute('data-bdv'); st.sel = null; st.err = null; }
    else if (l) {
      var i = +l.getAttribute('data-bdl'), arr = cur.voiceLines && Array.isArray(cur.voiceLines[st.vt]) ? cur.voiceLines[st.vt] : [], it = arr[i];
      var wasOpen = st.sel === i; st.sel = wasOpen ? null : i;
      st.err = null;
      if (wasOpen) { stopVoice(); fileUpdate(cur); return; }
      stopVoice();
      var au = it && safeUrl(it.audio);
      if (au) {
        bgm.pause(); flAudioChar = id; var fa = flAudio = new Audio(au);
        var bad = function () { if (flAudio !== fa) return; st.err = i; fileUpdate(cur); };   // 재생이 거부·실패하면 조용히 넘기지 않고 알려 줌
        fa.addEventListener('error', bad); var pp = fa.play(); if (pp && pp.catch) pp.catch(bad);
      }
    } else return;
    fileUpdate(cur);
  });
