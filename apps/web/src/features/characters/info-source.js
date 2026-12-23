  // ── 캐릭터 상세 · 기본 능력치(레벨별 HP·공격력·방어력·치명 확률·치명 피해를 Lv.1~80 슬라이더로 바로 확인) ──
  // 콘솔 영역 바로 아래, 별도 영역으로 표시해요. c.baseStats 가 있는 캐릭터에서만 보여요(아직은 일부 캐릭터만 있어요).
  function infoSrcHtml(c) {
    var level = skGet(c.id).baseLevel || 80;
    return '<div class="sk-coef">' +
      '<label class="sk-base-level">레벨 <input type="range" min="1" max="80" value="' + level + '" aria-label="기본 능력치 레벨"><output>Lv.' + level + '</output></label>' +
      c.baseStats.map(function (r) {
        return '<div class="sk-cr"><span>' + esc(r[0]) + '</span><b>' + esc(String(r[1][level - 1])) + (r[0].indexOf('치명') === 0 ? '%' : '') + '</b></div>';
      }).join('') + '</div>';
  }
  function infoSrcUpdate(c) {
    var b = $('infosrc'); if (!b) return;
    var has = c && Array.isArray(c.baseStats) && c.baseStats.length;
    b.hidden = !has;
    b.innerHTML = has ? '<h3>기본 능력치</h3><div class="media-body">' + infoSrcHtml(c) + '</div>' : '';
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
