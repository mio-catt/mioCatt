  function mediaUpdate(c) {
    synUpdate(c); elemapUpdate(c); gearUpdate(c); skUpdate(c); fileUpdate(c); bondUpdate(c); matsUpdate(c); cmUpdate(c); ptsumUpdate(c);
    $('awaken').hidden = !c; $('awaken').innerHTML = c ? awakenHtml(c) : ''; if (c) awSync();
    $('media').hidden = !c; $('media').innerHTML = c ? mediaHtml(c) : '';
    $('skins').hidden = !c; $('skins').innerHTML = c ? skinsHtml(c) : '';
  }
  function closeVideo() {
    var m = $('vmodal'); if (m.hidden) return;
    galNavSet(-1); m.hidden = true; $('vm-wrap').classList.remove('skinm'); $('vm-info').innerHTML = ''; $('vm-stage').innerHTML = ''; $('vm-stage').classList.remove('img', 'vshort'); document.body.classList.remove('vm-open');
  }
  function skinInfoHtml(b) {
    var acq = b.getAttribute('data-acq') || '', pr = b.getAttribute('data-price') || '', ds = b.getAttribute('data-desc') || '';
    var h = '';
    if (b.hasAttribute('data-bond')) h += '<p class="vi-bond">인연 Lv. 10 달성시 지급' + skIc('bond') + '</p>';
    else {
      if (acq) h += '<div class="vi-row"><span class="vi-k">획득 방법</span><span class="vi-v">' + esc(acq) + '</span></div>';
      var pj = b.getAttribute('data-prices'), pl = [];
      try { pl = pj ? JSON.parse(pj) : []; } catch (e) { pl = []; }
      if (!pl.length && pr) pl = [{ cur: skCur(acq, pr), text: pr }];
      if (pl.length) h += '<div class="vi-row' + (pl.length > 1 ? ' vi-multi' : '') + '"><span class="vi-k">가격</span><span class="vi-v">' + pl.map(function (p) { return '<span class="vi-line"><span class="vi-ico">' + (!p.cur && /주사위/.test(p.text || '') ? '<img class="pr-ic" src="'+DICE_URI+'" alt="">' : skIc(p.cur)) + '</span><span>' + esc(p.text) + '</span></span>'; }).join('') + '</span></div>';
    }
    if (ds) h += '<p class="vi-d">' + esc(ds) + '</p>';
    if (!h) h = '<p class="vi-d vi-none">획득 방법·가격·설명은 아직 정리 중이에요.</p>';
    return h;
  }
  function openVideo(kind, ref, title, yk, info) {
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
    if (!sm || sm === full) { openVideo('img', full, title, null, skinInfoHtml(btn)); return; }
    openVideo('img', sm, title, null, skinInfoHtml(btn));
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
    else if (btn.hasAttribute('data-yt')) { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; e.preventDefault(); openVideo('yt', btn.getAttribute('data-yt'), t, btn.getAttribute('data-ytk')); }
    else openVideo('file', btn.getAttribute('data-vid'), t);
  }
  $('media').addEventListener('click', mediaClick); $('skins').addEventListener('click', mediaClick); $('awaken').addEventListener('click', awakenClick);
  $('vm-close').addEventListener('click', closeVideo);
  $('vmodal').addEventListener('click', function (e) { if (e.target === this || e.target.id === 'vm-wrap') closeVideo(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeVideo(); });
