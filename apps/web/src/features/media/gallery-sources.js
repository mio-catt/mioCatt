  // ===== 갤러리: [스킨] 인게임 스킨 / [일러스트] SNS 등에 올라온 팬·공식 일러스트(원본 게시글 링크) =====
  // 일러스트 데이터: 캐릭터 문서의 illusts = [{ title:'제목', artist:'@작가', image:'https://… 미리보기 이미지(선택)', url:'https://x.com/… 원본 게시글' }]
  //   또는 전체 공용 window.NTE_ILLUSTS = [{ char:'p22 또는 레이븐(선택)', title, artist, image, url }]
  // 저작권: 이미지를 저장하지 않고 원본 주소를 그대로 불러와 보여 주며, 이미지를 다시 누르면 원본 게시글로 이동합니다.
  var galTab = 'skin', galFilter = '', galSig = '', galSort = 'new', galSeed = 1, galPage = 36, galList = [], galCard = null, galIo = null, GAL_PAGE = 36;
  // X(트위터)는 이환 공식 계정(@NTE_KO, @chuppa_kr) 게시글만 허용합니다. 공식 계정을 추가하려면 아래 목록에 계정 이름(@ 없이)을 넣으세요.
  var X_OFFICIAL = ['NTE_KO', 'chuppa_kr'];
  function xAllowed(u) {
    var m = /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})(?:[\/?#]|$)/i.exec(u || ''); if (!m) return false;
    var extra = Array.isArray(window.NTE_X_OFFICIAL) ? window.NTE_X_OFFICIAL : [];
    return X_OFFICIAL.concat(extra).some(function (h) { return String(h).replace(/^@/, '').toLowerCase() === m[1].toLowerCase(); });
  }
