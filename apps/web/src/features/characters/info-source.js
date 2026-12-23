  // ── 캐릭터 상세 · 자료 홈페이지(에버니스: 레벨별 기본 능력치·스킬 계수 등 상세 자료가 있는 외부 사이트) ──
  // 콘솔 영역 바로 아래, 별도 영역으로 표시해요. c.baseStats 가 있으면 레벨 슬라이더로 기본 능력치를 바로 보여주고,
  // c.infoSource 가 있으면 원문 링크도 함께 보여줘요(둘 다 아직은 일부 캐릭터만 있어요).
  function infoSrcHtml(c) {
    var body = '';
    if (Array.isArray(c.baseStats) && c.baseStats.length) {
      var level = skGet(c.id).baseLevel || 80;
      body += '<div class="sk-coef"><h6>기본 능력치</h6>' +
        '<label class="sk-base-level">레벨 <input type="range" min="1" max="80" value="' + level + '" aria-label="기본 능력치 레벨"><output>Lv.' + level + '</output></label>' +
        c.baseStats.map(function (r) {
          return '<div class="sk-cr"><span>' + esc(r[0]) + '</span><b>' + esc(String(r[1][level - 1])) + (r[0].indexOf('치명') === 0 ? '%' : '') + '</b></div>';
        }).join('') + '</div>';
    }
    var url = safeUrl(c.infoSource);
    if (url) body += '<p class="is-desc">레벨별 기본 능력치, 스킬 계수 등 더 자세한 자료는 <a class="is-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">에버니스에서 ↗</a> 확인할 수 있어요.</p>';
    return body;
  }
  function infoSrcUpdate(c) {
    var b = $('infosrc'); if (!b) return;
    var has = c && (Array.isArray(c.baseStats) && c.baseStats.length || safeUrl(c.infoSource));
    b.hidden = !has;
    b.innerHTML = has ? '<h3>자료 홈페이지</h3><div class="media-body">' + infoSrcHtml(c) + '</div>' : '';
  }
  $('infosrc').addEventListener('input', function (e) {
    if (!e.target.matches('.sk-base-level input')) return;
    var id = awCur(), c = store.find(function (item) { return item.id === id; });
    if (!c || !Array.isArray(c.baseStats)) return;
    var box = e.target.closest('.sk-coef'), level = Number(e.target.value);
    skGet(id).baseLevel = level;
    box.querySelector('output').textContent = 'Lv.' + level;
    box.querySelectorAll('.sk-cr b').forEach(function (el, i) {
      var r = c.baseStats[i];
      el.textContent = r[1][level - 1] + (r[0].indexOf('치명') === 0 ? '%' : '');
    });
  });
