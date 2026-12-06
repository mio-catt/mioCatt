  // ── 육성 재료 (캐릭터 카드·에스퍼 사이클 아래, 영상 모음 위) ──
  // 캐릭터 데이터: materials = [{ group:'레벨업', items:[{ name:'재료 이름', count:12, img:'(선택) 이미지 주소' }] }, ...]
  function matsLegacy(c) {
    var g = Array.isArray(c.materials) ? c.materials.filter(function (x) { return x && Array.isArray(x.items) && x.items.length; }) : [];
    var out = '<h3>육성 재료</h3><div class="media-body">';
    if (!g.length) return out + '<p class="mt-none">육성 재료는 아직 정리 중이에요.</p></div>';
    out += '<div class="mt-grid">' + g.map(function (x) {
      return '<div class="mt-g"><h4>' + esc(x.group || '재료') + '</h4><ul class="mt-l">' + x.items.map(function (it) {
        var im = it && it.img ? safeUrl(it.img) : '';
        return '<li>' + (im ? '<img class="mt-ic" src="' + esc(im) + '" alt="" loading="lazy" decoding="async">' : '') + '<span class="mt-n">' + esc(String(it && it.name || '')) + '</span>' +
          (it && it.count != null && it.count !== '' ? '<b class="mt-c">×' + esc(String(it.count)) + '</b>' : '') + '</li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div>';
    return out + '</div>';
  }
