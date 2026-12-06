  function arkKey(nm) { return String(nm || '').replace(/[「」]/g, '').trim(); }
  function arkTypeIcon(nm) { var t = ARKT[arkKey(nm)]; return t && ARKTY[t] ? '<img class="ark-ty" src="' + ARKTY[t] + '" alt="' + t + '" title="' + t + '">' : ''; }
  function arkIcon(nm) { var u = ARKI[String(nm || '').replace(/[「」]/g, '').trim()]; return u ? '<div class="ark-box"><img class="ark-ic" src="' + u + '" alt="" loading="lazy"></div>' : ''; }
