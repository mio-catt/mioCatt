  // 캐릭터 상세 주소: #<한국어 이름> (예: #잔홍 · 이름에 공백이 있으면 -로 이어요: #아카네-린).
  // 예전 주소(#character-p23 · #character-잔홍)와 번호(#p23)·영문 이름(#Zankou)도 그대로 열리고, 열리면 주소창은 #잔홍 으로 바로잡혀요.
  // 다른 화면 주소(#홈 · #갤러리 · #파티-구성-12 · 예전 #list · #calendar · #캐릭터-목록 …)와 플랫폼이 쓰는 주소(#settings · #comment-… 등)는 캐릭터 이름으로 보지 않아요.
  var CH_NOT = /^(?:home|list|calendar|gallery|party|naps|play|pinkpus|checklist|playlist|utilhub|updates|notice|guitar|settings|sidebar|customize|upgrade|downloads|홈|캐릭터-목록|버전-캘린더-일정|갤러리|파티-구성|연주|핑크퍼스|체크리스트|유틸리티|업데이트|공지)(?:-.*)?$|^comment-/i;
  function charSlug(c) { return String(c && c.name != null ? c.name : '').normalize('NFC').trim().replace(/[\s_]+/g, '-').replace(/[#?\/\\%]/g, ''); }
  function charHash(c) { return '#' + (charSlug(c) || String(c && c.id || '')); }
  // 주소(#…)에서 캐릭터 키(이름·번호)를 꺼내요. 한글은 주소에서 %EC… 로 인코딩돼 있을 수 있어서 풀어 줘요. 캐릭터 주소가 아니면 ''.
  function charKey(h) {
    var s = String(h == null ? '' : h).replace(/^#/, ''); if (!s) return '';
    try { s = decodeURIComponent(s); } catch (e) {}
    s = s.normalize('NFC');
    var m = /^character-(.+)$/.exec(s); if (m) return m[1];
    return CH_NOT.test(s) ? '' : s;
  }
  // 키(번호 · 한국어 이름 · 영문 이름)로 캐릭터를 찾아요. 없으면 null.
  function charFind(key, list) {
    list = Array.isArray(list) ? list : (typeof store !== 'undefined' && Array.isArray(store) ? store : []); key = String(key == null ? '' : key).normalize('NFC').trim();
    if (!key) return null;
    var low = key.toLowerCase(), i, c;
    for (i = 0; i < list.length; i++) if (list[i] && list[i].id === key) return list[i];
    for (i = 0; i < list.length; i++) { c = list[i]; if (c && (charSlug(c).toLowerCase() === low || String(c.name || '').normalize('NFC').toLowerCase() === low)) return c; }
    for (i = 0; i < list.length; i++) { c = list[i]; if (c && c.nameAlt && String(c.nameAlt).replace(/[\s_]+/g, '-').toLowerCase() === low) return c; }
    return null;
  }
  // 지금 보고 있는 캐릭터의 번호(저장 키 등에 써요). 못 찾았을 때는 예전 #character-… 형식이면 키 그대로, 아니면 ''.
  function charIdFromHash(h) { var k = charKey(h); if (!k) return ''; var c = charFind(k); return c ? c.id : (/^#?character-/.test(String(h)) ? k : ''); }
