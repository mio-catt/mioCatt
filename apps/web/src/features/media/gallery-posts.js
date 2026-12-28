  function siteOf(u) {
    var m = /^https:\/\/([^\/?#]+)/.exec(u || ''); if (!m) return '';
    var h = m[1].toLowerCase().replace(/^(www\.|mobile\.)/, '');
    if (/^(x|twitter)\.com$/.test(h)) return 'X'; if (/pixiv\.net$/.test(h)) return 'pixiv'; if (/instagram\.com$/.test(h)) return 'Instagram';
    if (/(^|\.)bsky\.app$/.test(h)) return 'Bluesky'; if (/arca\.live$/.test(h)) return '아카라이브'; if (/youtube\.com$|youtu\.be$/.test(h)) return 'YouTube'; return h;
  }
  // X 게시글 미리보기 이미지: 게시글 주소로 공개 미리보기 서비스(api.fxtwitter.com)에서 사진 주소를 받아 보여 줍니다(이미지를 저장하지 않고 원본 주소를 그대로 사용).
  // 게시일(글 번호에서 계산한 시각)로부터 24시간 이내면 새 글
  function postTs(u, date) {
    var m = /\/status\/(\d{10,20})/.exec(u || '');
    try { if (m && typeof BigInt === 'function') return Number((BigInt(m[1]) >> BigInt(22)) + BigInt(1288834974657)); } catch (e) {}
    var t = Date.parse((date || '') + 'T00:00:00+09:00'); return isNaN(t) ? 0 : t;
  }
  function isFreshPost(x) { var t = postTs(x.url, x.date); return t > 0 && Date.now() - t >= 0 && Date.now() - t < 86400000; }
  function xKey(u) { var m = /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/i.exec(u || ''); return m ? m[1] + '/status/' + m[2] : ''; }
  function thumbOf(u) { return /pbs\.twimg\.com\/media\//.test(u) && u.indexOf('?') < 0 ? u + '?name=small' : u; }
  function largeOf(u) { return /pbs\.twimg\.com\/media\//.test(u) && u.indexOf('?') < 0 ? u + '?name=medium' : u; }
  var xCache = null, xTm = 0;
  function xc() { if (xCache) return xCache; try { xCache = JSON.parse(localStorage.getItem('nte_xi') || '{}') || {}; } catch (e) { xCache = {}; } return xCache; }
  function xSave() { try { localStorage.setItem('nte_xi', JSON.stringify(xCache)); } catch (e) {} }
  function xApply(btn, img) {
    if (!img || !/^https:\/\//.test(img) || btn.querySelector('img')) return;
    btn.setAttribute('data-img', img);
    var im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.src = thumbOf(img);
    im.onerror = function () { im.remove(); }; btn.appendChild(im);
  }
  function xLoadThumbs() {
    var list = [].slice.call(document.querySelectorAll('#gal-box .gal-ilb')).filter(function (b) { return !b.getAttribute('data-img') && b.getAttribute('data-xk'); });
    var cache = xc(), queue = [];
    list.forEach(function (b) { var k = b.getAttribute('data-xk'); if (cache[k]) xApply(b, cache[k]); else if (cache[k] !== 0) queue.push(b); });
    if (!queue.length || !window.fetch) return;
    var run = function () {
      var b = queue.shift(); if (!b) return;
      var k = b.getAttribute('data-xk');
      fetch('https://api.fxtwitter.com/' + k).then(function (r) { return r.json(); }).then(function (j) {
        var m = j && j.tweet && j.tweet.media, ph = m && m.photos && m.photos[0], vd = m && m.videos && m.videos[0], u = (ph && ph.url) || (vd && vd.thumbnail_url) || '';
        if (u) { xc()[k] = u; xApply(b, u); clearTimeout(xTm); xTm = setTimeout(xSave, 1000); }
      }).catch(function () { /* 다음 게시물은 계속 확인 */ }).then(run);
    };
    run(); run(); run();
  }
  function verNum(v) { var m = /(\d+)\.(\d+)/.exec(String(v || '')); return m ? (+m[1]) * 100 + (+m[2]) : 0; }
  function galShuffle(arr, seed) {
    var a = arr.slice(), s = seed >>> 0 || 1;
    for (var i = a.length - 1; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; var j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function galSortItems(list) {
    if (galSort === 'rand') return galShuffle(list, galSeed);
    var dir = galSort === 'old' ? 1 : -1;
    return list.slice().sort(function (a, b) {
      var ka, kb;
      if (galTab === 'ill') { ka = postTs(a.url, a.date); kb = postTs(b.url, b.date); }
      else { ka = (a.ver || 0) * 100000 + (a.idx || 0); kb = (b.ver || 0) * 100000 + (b.idx || 0); }
      return (ka - kb) * dir;
    });
  }
