  function mediaUpdate(c) {
    synUpdate(c); elemapUpdate(c); gearUpdate(c); infoSrcUpdate(c); skUpdate(c); fileUpdate(c); bondUpdate(c); matsUpdate(c); cmUpdate(c); ptsumUpdate(c);
    $('awaken').hidden = !c; $('awaken').innerHTML = c ? awakenHtml(c) : ''; if (c) awSync();
    $('media').hidden = !c; $('media').innerHTML = c ? mediaHtml(c) : '';
    $('skins').hidden = !c; $('skins').innerHTML = c ? skinsHtml(c) : '';
    detailSections(c);
  }
  // 모달을 열기 직전에 초점이 있던 요소. 닫으면 그 요소로, 사라졌다면 같은 화면의 알맞은 위치로 돌려줘요(키보드 사용자가 위치를 잃지 않도록)
  var vmOpener = null;
  function vmRestoreFocus() {
    var o = vmOpener; vmOpener = null;
    if (o && o.isConnected && !o.closest('[hidden]')) { try { o.focus({ preventScroll: true }); return; } catch (e) {} }
    var fb = document.querySelector('#gal-box .gal-th') || document.querySelector('#media .vframe') || document.querySelector('#skins .gal-th, #skins [data-skin]');
    if (fb && !fb.closest('[hidden]')) fb.focus({ preventScroll: true });
  }
  // noFocus: 화면 이동·데이터 갱신으로 닫을 때는 초점을 옮기지 않아요
  function closeVideo(noFocus) {
    var m = $('vmodal'); if (m.hidden) return;
    galNavSet(-1); m.hidden = true; $('vm-wrap').classList.remove('skinm'); $('vm-info').innerHTML = ''; $('vm-stage').innerHTML = ''; $('vm-stage').classList.remove('img', 'vshort'); document.body.classList.remove('vm-open');
    var src = $('vm-src'); if (src) src.remove();
    if (noFocus === true) vmOpener = null; else vmRestoreFocus();
  }
  function vmFocusables() {
    return [].slice.call($('vmodal').querySelectorAll('button, a[href], iframe, video[controls], [tabindex]:not([tabindex="-1"])')).filter(function (n) { return !n.disabled && !n.closest('[hidden]') && n.getClientRects().length; });
  }
  // 모달 안에서만 Tab 이 돌고, 밖(또는 영상 안)으로 나가면 모달 안으로 되돌려요
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab' || $('vmodal').hidden) return;
    var f = vmFocusables(), a = document.activeElement; if (!f.length) { e.preventDefault(); return; }
    if (!$('vmodal').contains(a)) { e.preventDefault(); f[0].focus(); }
    else if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  document.addEventListener('focusin', function (e) { if (!$('vmodal').hidden && !$('vmodal').contains(e.target)) { var f = vmFocusables(); if (f.length) f[0].focus(); } });
  function ytUrl(id, kind) { return (kind === 'short' ? 'https://www.youtube.com/shorts/' : 'https://www.youtube.com/watch?v=') + id; }
  function skinInfoHtml(b) {
    var acq = b.getAttribute('data-acq') || '', pr = b.getAttribute('data-price') || '', ds = b.getAttribute('data-desc') || '';
    var h = '';
    if (b.hasAttribute('data-bond')) h += '<p class="vi-bond">인연 Lv. 10 달성시 지급' + skIc('bond') + '</p>';
    else {
      if (acq) h += '<div class="vi-row"><span class="vi-k">획득 방법</span><span class="vi-v">' + esc(acq) + '</span></div>';
      var pj = b.getAttribute('data-prices'), pl = [];
      try { pl = pj ? JSON.parse(pj) : []; } catch (e) { pl = []; }
      if (!pl.length && pr) pl = [{ cur: skCur(acq, pr), text: pr }];
      if (pl.length) h += '<div class="vi-row' + (pl.length > 1 ? ' vi-multi' : '') + '"><span class="vi-k">가격</span><span class="vi-v">' + pl.map(function (p) { var ic = !p.cur && /주사위/.test(p.text || '') ? '<img class="pr-ic" src="'+DICE_URI+'" alt="">' : skIc(p.cur); return '<span class="vi-line">' + (ic ? '<span class="vi-ico">' + ic + '</span>' : '') + '<span>' + esc(p.text) + '</span></span>'; }).join('') + '</span></div>';
    }
    if (ds) h += '<p class="vi-d">' + esc(ds) + '</p>';
    if (!h) h = '<p class="vi-d vi-none">획득 방법·가격·설명은 아직 정리 중이에요.</p>';
    return h;
  }
  // 도감(아이템 도감) 정보: 시트에서 가져온 등급·획득처·설명·소개문
  function arcInfoHtml(v) {
    // 자료가 일부만 등록된 경우에도 같은 상세창을 사용해요.
    function field(value, fallback) {
      return esc(String(value || '').trim() || fallback);
    }
    v = v || {};
    return '<div class="vi-row"><span class="vi-k">등급</span><span class="vi-v">' + field(v.g, '미등록') + '</span></div>' +
      '<div class="vi-row"><span class="vi-k">획득처</span><span class="vi-v">' + field(v.src, '미등록') + '</span></div>' +
      '<p class="vi-d">' + field(v.d, '등록된 설명이 없습니다.') + '</p>' +
      '<p class="vi-d vi-bubble"><em>' + field(v.fl, '등록된 소개문이 없습니다.') + '</em></p>';
  }
  function openVideo(kind, ref, title, yk, info) {
    if ($('vmodal').hidden) vmOpener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    bgm.pause(); galNavSet(-1);
    $('vm-wrap').classList.remove('skinm', 'postm'); $('vm-info').innerHTML = '';
    var og = $('vm-go'); if (og) og.remove();
    $('vm-stage').removeAttribute('data-link'); $('vm-stage').classList.remove('noimg');
    if (info) { $('vm-info').innerHTML = info; if (info) $('vm-wrap').classList.add('skinm'); }
    var st = $('vm-stage'); st.innerHTML = ''; st.classList.remove('img', 'vshort');
    if (kind === 'yt') {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + ref + '?autoplay=1&rel=0';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.title = title || '영상';
      st.appendChild(f); if (yk === 'short') st.classList.add('vshort');
      var old = $('vm-src'); if (old) old.remove();   // 임베드가 거부되거나 안 보여도 원본으로 갈 수 있게 일반 링크를 함께 둠
      var sa = document.createElement('a'); sa.id = 'vm-src'; sa.className = 'vm-src'; sa.href = ytUrl(ref, yk); sa.target = '_blank'; sa.rel = 'noopener noreferrer'; sa.textContent = 'YouTube 에서 열기';
      $('vm-title').parentNode.insertBefore(sa, $('vm-close'));
    } else if (kind === 'img') {
      var im = document.createElement('img'); im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.src = ref; im.alt = title || '';
      st.appendChild(im); st.classList.add('img');
    } else {
      var v = document.createElement('video'); v.src = ref; v.controls = true; v.autoplay = true; v.playsInline = true;
      st.appendChild(v);
    }
    $('vm-title').textContent = title || '';
    $('vmodal').hidden = false; document.body.classList.add('vm-open');
    $('vm-close').focus();
  }
  // 스킨 크게 보기: 작은 이미지를 먼저 보여 주고 원본(2160px)은 불러오는 대로 바꿔 끼워 클릭 지연을 없앱니다
  function openSkin(btn, title) {
    var full = btn.getAttribute('data-skin'), sm = btn.getAttribute('data-th') || '';
    openVideo('img', sm || full, title, null, skinInfoHtml(btn) || '<span></span>');
    skinControls(btn, title);
    $('vm-wrap').scrollTop = $('vm-info').scrollTop = 0;
    if (!sm || sm === full) return;
    var im = $('vm-stage').querySelector('img'); if (!im) return;
    im.style.height = '60vh'; im.style.width = 'auto'; im.style.objectFit = 'contain';
    var pre = new Image(); pre.decoding = 'async'; pre.referrerPolicy = 'no-referrer';
    pre.onload = function () { if (im.isConnected && !$('vmodal').hidden) { im.src = full; im.style.height = im.style.width = im.style.objectFit = ''; } };
    pre.src = full;
  }
  function mediaClick(e) {
    var ar = e.target.closest && e.target.closest('.m-arrow');
    if (ar) { var l = ar.parentNode.querySelector('.media-list'); l.scrollBy({ left: (+ar.getAttribute('data-dir')) * l.clientWidth * 0.85, behavior: 'smooth' }); return; }
    var btn = e.target.closest && e.target.closest('[data-yt],[data-vid],[data-skin]');
    if (!btn) return;
    var t = btn.parentNode.querySelector('.vt'); t = t ? t.textContent : '';
    if (btn.hasAttribute('data-skin')) openSkin(btn, t);
    else if (btn.hasAttribute('data-yt')) {
      e.preventDefault();
      // 수정키(Ctrl·⌘·Shift)를 누르고 누르면 새 탭에서 원본을 열어요(예전엔 아무 일도 안 일어났음)
      if (e.ctrlKey || e.metaKey || e.shiftKey) { window.open(ytUrl(btn.getAttribute('data-yt'), btn.getAttribute('data-ytk')), '_blank', 'noopener,noreferrer'); return; }
      openVideo('yt', btn.getAttribute('data-yt'), t, btn.getAttribute('data-ytk')); }
    else openVideo('file', btn.getAttribute('data-vid'), t);
  }
  $('media').addEventListener('click', mediaClick); $('skins').addEventListener('click', mediaClick); $('awaken').addEventListener('click', awakenClick);
  $('vm-close').addEventListener('click', closeVideo);
  $('vmodal').addEventListener('click', function (e) { if (e.target === this || e.target.id === 'vm-wrap') closeVideo(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeVideo(); });
