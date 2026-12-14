  // 화면 주소: #캐릭터-목록 · #버전-캘린더-일정 · #갤러리 · #파티-구성 · #NAPS · #연주 · #핑크퍼스 · #업데이트 · #공지 (이름의 공백은 -, 홈은 #home 이나 주소 없음).
  // 코드 안쪽에서는 예전 이름(list · calendar · gallery · party · naps · play · pinkpus · updates · notice)을 그대로 써요.
  // 예전 영문 주소(#list · #party-12 · #play-3 …)도 그대로 열리고, 열리면 주소창은 한국어로 바로잡혀요.
  var RT_NAME = { list: '캐릭터-목록', calendar: '버전-캘린더-일정', gallery: '갤러리', party: '파티-구성', partyhub: '파티-편성', karma: '궤도너머-침묵의고리', illusion: '과거의-잔상', utilhub: '유틸리티', naps: 'NAPS', play: '연주', pinkpus: '핑크퍼스', pcontest: '대회', customParty: '나만의-조합', updates: '업데이트', notice: '공지' };
  var RT_SUB = { party: 1, karma: 1, illusion: 1, play: 1, pinkpus: 1, customParty: 1, updates: 1, notice: 1 };   // 끝에 -<글 번호>(업데이트는 -1-6 처럼 버전)를 붙여 그 글로 바로 갈 수 있는 화면
  function rtDecode(h) { var s = String(h == null ? '' : h).replace(/^#/, ''); try { s = decodeURIComponent(s); } catch (e) {} return s.normalize('NFC'); }
  // 주소(#…)를 안쪽 이름으로: '#버전-캘린더-일정' → 'calendar', '#파티-구성-12' → 'party-12', '#연주-3' → 'play-3'. 화면 이름이 아니면 풀어 쓴 글자 그대로(예: 캐릭터 이름·예전 영문 주소).
  function rtInner(h) {
    var s = rtDecode(h), low = s.toLowerCase(), k, n;
    for (k in RT_NAME) { n = RT_NAME[k].toLowerCase(); if (low === n) return k; if (RT_SUB[k] && low.indexOf(n + '-') === 0) return k + s.slice(n.length); }
    return s;
  }
  // 안쪽 이름 → 주소: rtHash('calendar') = '#버전-캘린더-일정', rtHash('party', 'abc') = '#파티-구성-abc'
  function rtHash(name, id) { return '#' + (RT_NAME[name] || name) + (id ? '-' + id : ''); }
  // 안쪽 이름 주소('list' · 'party-12')를 한국어 주소로. 화면 주소가 아니면 ''.
  function rtOuter(inner) { var m = /^(list|calendar|gallery|party|partyhub|karma|illusion|utilhub|naps|play|pinkpus|pcontest|customParty|updates|notice)(?:-(.+))?$/.exec(String(inner == null ? '' : inner)); return !m || (m[2] && !RT_SUB[m[1]]) ? '' : rtHash(m[1], m[2] || ''); }
