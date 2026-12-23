  // ── 캐릭터 상세 · 자료 홈페이지(에버니스: 레벨별 기본 능력치·스킬 계수 등 상세 자료가 있는 외부 사이트) ──
  // 콘솔 영역 바로 아래, 별도 영역으로 표시해요. c.infoSource 가 있는 캐릭터에서만 보여요(아직은 일부 캐릭터만 있어요).
  function infoSrcUpdate(c) {
    var b = $('infosrc'); if (!b) return;
    var url = c && safeUrl(c.infoSource);
    b.hidden = !url;
    if (!url) { b.innerHTML = ''; return; }
    b.innerHTML = '<h3>자료 홈페이지</h3><div class="media-body">' +
      '<p class="is-desc">레벨별 기본 능력치, 스킬 계수 등 더 자세한 자료는 에버니스에서 확인할 수 있어요.</p>' +
      '<a class="is-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">에버니스에서 보기 ↗</a></div>';
  }
