  function flat(list) { return list.map(function (n) { return { n: n }; }); }
  // 분류 4개(속성, 아크, 포지션, 소속). field는 캐릭터 데이터의 항목 이름이고,
  // tree는 항목 {n: 이름, c: [하위 항목]} 목록입니다. other가 있으면 목록에 없는 값은 그 항목('기타')으로 분류합니다.
  // 새 써클이나 가문이 생기면 해당 c 배열에 { n: '이름' }만 추가하면 됩니다.
  var GROUPS = [
    { name: '속성', field: 'element', tree: flat(['빛', '령', '주', '암', '혼', '상']) },
    { name: '아크', field: 'ark', tree: flat(['고체', '액체', '기체', '결합', '플라스마']) },
    { name: '포지션', field: 'positions', tree: flat(['메인 딜러', '서브 딜러', '버프형', '생존형']) },
    { name: '소속', field: 'affiliation', other: '기타', tree: [
      { n: '에이본 골동품 가게' },
      { n: '스테리 익스프레스' },
      { n: '써클', c: [
        { n: '이상 관리국', c: [
          { n: '연합 기동 부대/J.T.F', hidden: true }, // 플레이어블 캐릭터가 생기면 hidden을 지우세요
          { n: '수용 행동팀/C.S.U', c: [{ n: 'C.S.U 2팀' }, { n: 'C.S.U 9팀', hidden: true }] },
          { n: '단속 기동대/E.T.D', c: flat(['E.T.D 4팀', 'E.T.D 6팀']) }
        ] },
        { n: '우카슈홀' },
        { n: '영도 실험실', hidden: true } // 소속 캐릭터가 생기면 hidden을 지우세요
      ] },
      { n: '6대 가문', c: flat(['드보르자크 가문', '코델라인 가문']) },
      { n: '비취 거리 주민 협회', c: [{ n: 'StarSign' }] },
      { n: '소속 없음' },
      { n: '기타' }
    ] },
    // 출시 버전: 출시 정보가 정해지지 않은 예고 캐릭터는 '미출시'로 분류합니다. 2.n 버전에 나온다는 것만 알고 정확한 버전을 모르면 version 을 '2.n'(위 묶음 이름)으로 두고, 정해지면 '2.0' 처럼 고치세요.
    { name: '출시 버전순', field: 'version', tree: [
      { n: '1.n', c: flat(['최초 출시', '1.0', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6']) },
      { n: '2.n', c: flat(['2.0']) }, { n: '미출시' }
    ] }
  ];
  // 이름으로 전체 경로를 찾기 위한 표
  GROUPS.forEach(function (grp) {
    grp.paths = {};
    (function walk(nodes, path) {
      nodes.forEach(function (nd) {
        var p = path.concat(nd.n);
        if (!grp.paths[nd.n]) grp.paths[nd.n] = p;
        if (nd.c) walk(nd.c, p);
      });
    })(grp.tree, []);
  });

  // 캐릭터는 db의 "characters" 컬렉션에서 실시간으로 읽어옵니다.
  // 필드: order, name, nameAlt, ability, abilityTags, affiliation, birthday, element, ark,
  //       positions(배열), realName, voiceKr, voiceEn, voiceCn, voiceJp, image
  var store = [], loaded = false, failed = false, seen = {}, fresh = {};
  var sel = GROUPS.map(function () { return []; });
  var open = GROUPS.map(function () { return false; });
  var query = ''; // 캐릭터 이름 검색어(SearchField) — 분류 선택과 함께 모두 맞아야 표시
  var $ = function (id) { return document.getElementById(id); };
  function nameMatches(c, q) {
    q = q.toLowerCase();
    return (c.name && String(c.name).toLowerCase().indexOf(q) >= 0) || (c.nameAlt && String(c.nameAlt).toLowerCase().indexOf(q) >= 0);
  }

  // 한국어 조사 자동 선택: josa('감정사', '이/가') → '가', josa('엘림', '은/는') → '은' (받침 있으면 앞, 없으면 뒤; '으로/로'는 ㄹ받침 예외)
  function josa(word, pair) {
    var w = String(word == null ? '' : word).replace(/[\s"'”’)\]」』>.,!?…~·-]+$/, ''), ch = w.slice(-1), has = false, rieul = false;
    if (!ch) { has = false; }
    else if (/[가-힣]/.test(ch)) { var c = ch.charCodeAt(0) - 0xAC00, jong = c % 28; has = jong !== 0; rieul = jong === 8; }
    else if (/[0-9]/.test(ch)) { has = '013678'.indexOf(ch) >= 0; rieul = ch === '1' || ch === '7' || ch === '8'; }
    else if (/[A-Za-z]/.test(ch)) { has = 'lmnrLMNR'.indexOf(ch) >= 0; rieul = 'lrLR'.indexOf(ch) >= 0; }
    var p = String(pair).split('/');
    if (pair === '으로/로') return has && !rieul ? '으로' : '로';
    return has ? p[0] : p[1];
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  // 속성·아크 칩 앞에 붙는 공식 아이콘(홈페이지 저장소 element-icons.js·ark-icons.js 그대로). 두 분류 모두 하위 분류가 없는
  // 1단계뿐이라 parent로 가릴 필요는 없지만, 혹시 몰라 1단계에서만 붙여요.
  function chipIcon(g, name, parent) {
    if (parent) return '';
    var field = GROUPS[g].field;
    if (field === 'element' && typeof EMIMG !== 'undefined' && EMIMG[name]) {
      return '<img class="ic el" src="' + EMIMG[name] + '" alt="" loading="lazy" decoding="async">';
    }
    if (field === 'ark' && typeof ARKTY !== 'undefined' && ARKTY[name]) {
      return '<img class="ic ark" src="' + ARKTY[name] + '" alt="" loading="lazy" decoding="async">';
    }
    return '';
  }
  function levelHtml(g, nodes, parent, s) {
    var out = '<div class="level">';
    // 맨 위 단계에는 FilterChip처럼 '전체' 칩을 먼저 두어, 이 분류의 선택만 따로 지울 수 있게 해요(아무 것도 안 골랐으면 전체가 켜진 걸로 표시).
    if (!parent) out += '<button type="button" class="chip" data-allclear="' + g + '" aria-pressed="' + (!s.length) + '">전체</button>';
    nodes.forEach(function (nd) {
      if (nd.hidden) return;
      var key = parent ? parent + '>' + nd.n : nd.n;
      var on = s.indexOf(key) >= 0;
      out += '<button type="button" class="chip" data-g="' + g + '" data-key="' + esc(key) + '" aria-pressed="' + on + '">' + chipIcon(g, nd.n, parent) + esc(nd.n).replace(/\//g, ' / ') + '</button>';
      if (on && nd.c) out += levelHtml(g, nd.c, key, s);
    });
    return out + '</div>';
  }

  // 캐릭터의 해당 분류 값을 전체 경로(예: ['써클', '이상 관리국', ...])로 바꿔 줍니다.
  // 소속은 affiliationPath(배열)가 있으면 그걸 쓰고, 없으면 이름으로 찾습니다. 배열이나 | , 로 이어진 글자도 됩니다.
  function pathsOf(c, grp) {
    if (grp.field === 'affiliation' && Array.isArray(c.affiliationPath) && c.affiliationPath.length) return [c.affiliationPath];
    var v = c[grp.field];
    var list = Array.isArray(v) ? v : (typeof v === 'string' && v ? v.split(/[|,]/) : []);
    var out = [];
    list.forEach(function (x) {
      x = String(x).trim();
      if (!x) return;
      if (grp.paths[x]) out.push(grp.paths[x]);
      else if (grp.other) out.push([grp.other]);
    });
    return out;
  }
  // 한 분류 안에서는 여러 항목을 동시에 선택할 수 있습니다. 상위와 하위를 함께 고르면 가장 깊은 선택만 기준이 되고,
  // 분류끼리는 모두 맞아야 표시합니다.
  function matches(c) {
    if (query && !nameMatches(c, query)) return false;
    for (var g = 0; g < GROUPS.length; g++) {
      var s = sel[g];
      if (!s.length) continue;
      var front = s.filter(function (k) { return !s.some(function (o) { return o !== k && o.indexOf(k + '>') === 0; }); });
      var ok = pathsOf(c, GROUPS[g]).some(function (p) {
        var pk = p.join('>');
        return front.some(function (f) { return pk === f || pk.indexOf(f + '>') === 0; });
      });
      if (!ok) return false;
    }
    return true;
  }

  // 속성 아이콘(보내주신 이미지에서 그대로 벡터로 옮긴 것): 목록 카드와 상세 페이지의 원 안에 표시
