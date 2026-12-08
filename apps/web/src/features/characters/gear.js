  // ── 아크 · 콘솔 (각성 위) ──
  // 캐릭터 데이터(모두 선택): arkInfo = { name, image, level:'80/80', stars:6, stats:[{label,value}], effectName:'아크 효과 이름', effects:[{title, text}] }
  //                          consoleInfo = { name, image, level:'진급 등 부제', stats:[{label,value}], effectName:'세트 효과 이름', effects:[{title, text}] }
  // (※ 기존 ark 필드는 필터용 '아크' 분류라서 이름을 따로 썼어요.)
  var GRI = {
    ark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="12" height="16" rx="2"/><path d="M9 21h10a1 1 0 0 0 1-1V8M9 7h4M9 11h4"/></svg>',
    console: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><rect x="8.500" y="5" width="7" height="7" rx="1"/><circle cx="12" cy="16.500" r="1.800"/></svg>'
  };
  // 나무위키 기반 정리형: arkInfo = { items:[{tier,name,text}] }, consoleInfo = { trait, traitText, rows:[{label,value}], tips:[문단] }
  var CGRID = {
    '메인 딜러': ['##.##', '#####', '#####', '.###.', '.###.'],
    '서브 딜러': ['.####', '#####', '###.#', '##..#', '####.'],
    '버프형': ['####.', '####.', '##.##', '.####', '.####'],
    '생존형': ['.....', '#####', '#####', '#####', '#####']
  };
  var OPT_IC = { '음속 블루 고슴도치': 'efficiency', '잃어버린 빛': 'cosmos', '숲속 반딧불의 마음': 'nature', '디아볼로스': 'chaos', '스트리트 복서': 'lakshana', '진홍: 쌍둥이 나비': 'incantation', '악마의 피: 저주': 'psyche', '왕국 수호자': 'shield', '티아의 심야 선술집': 'heal' };
  function optChips(val, pc) {
    return String(val || '').split('/').map(function (grp) {
      return '<span class="opt-g">' + grp.split(',').map(function (t) {
        t = t.trim(); if (!t) return '';
        var k = OPT_IC[t];
        return '<span class="opt-c">' + (k ? '<i class="opt-i oi-' + k + '" aria-hidden="true"></i>' : '') + esc(t) + '</span>';
      }).join('') + '</span>';
    }).join('<span class="opt-s">/</span>');
  }
  // 나무위키 「이환/콘솔」 배치 유형: 7×7 콘솔 칸(# = 드라이브 장착 가능)과 유형별 캐릭터
  var CTYPE = {
    1: { g: ['.......', '.##.##.', '.#####.', '.#####.', '..###..', '..###..', '.......'], n: ['사키리', '아들러', '하니엘', '호토리', '일로이', 'Exe'] },
    2: { g: ['.......', '..####.', '.#####.', '.###.#.', '.##..#.', '.####..', '.......'], n: ['민트', '백장', '스키아', '치즈', '카오스', '잔홍', '링코'] },
    3: { g: ['.......', '.####..', '.####..', '.##.##.', '..####.', '..####.', '.......'], n: ['감정사', '다포딜', '우미츠키', '파디아', '하토르'] },
    4: { g: ['.......', '.......', '.#####.', '.#####.', '.#####.', '.#####.', '.......'], n: ['구원', '에드가', '나나리', '라크리모사', '신쿠'] }
  };
  var CROLE = { '메인 딜러': 1, '서브 딜러': 2, '버프형': 3, '생존형': 4 };
  // 배치 유형은 캐릭터 문서의 consoleType(1~4)으로 ID 기준 지정할 수 있어요(이름·별칭을 고쳐도 유형·같은 유형 링크·추정 여부가 안 바뀜). 지정이 없으면 예전처럼 명단의 이름으로 찾고, 그것도 없으면 포지션으로 추정해요.
  function consoleExplicit(c) { var n = c ? parseInt(c.consoleType != null ? c.consoleType : c.consoleInfo && c.consoleInfo.type, 10) : NaN; return CTYPE[n] ? n : 0; }
  function consoleType(c) {
    var nm = c && c.name, t, guess = false, ex = consoleExplicit(c);
    if (ex) return { t: ex, guess: false };
    for (t in CTYPE) if (CTYPE[t].n.indexOf(nm) >= 0) return { t: +t, guess: false };
    var roles = [];
    if (c && Array.isArray(c.positions) && CROLE[c.positions[0]]) roles.push(c.positions[0]);
    ((c && c.positionText) || []).forEach(function (x) {
      x = String(x);
      if (/버프형$/.test(x)) roles.push('버프형'); else if (/^생존형$/.test(x)) roles.push('생존형'); else if (/^메인 딜러형$/.test(x)) roles.push('메인 딜러'); else if (/^서브 딜러형$/.test(x)) roles.push('서브 딜러');
    });
    return roles.length ? { t: CROLE[roles[0]], guess: true } : null;
  }
  function consoleGrid(c) {
    var ty = consoleType(c);
    if (!ty) return '';
    var d = CTYPE[ty.t], pc = (typeof EMV !== 'undefined' && EMV[c.element]) || '#6a7080', cells = '';
    for (var r = 0; r < 7; r++) for (var q = 0; q < 7; q++) cells += '<rect class="cg-c' + (d.g[r].charAt(q) === '#' ? ' on' : '') + '" x="' + (q * 20 + 2) + '" y="' + (r * 20 + 2) + '" width="17" height="17" rx="3.500"/>';
    var mem = d.n.map(function (n) { return { n: n, o: store.filter(function (x) { return x.name === n; })[0] || null }; });
    store.forEach(function (x) { if (consoleExplicit(x) === ty.t && !mem.some(function (m) { return m.o && m.o.id === x.id; })) { var nmIx = -1; mem.forEach(function (m, i) { if (!m.o && m.n === x.name) nmIx = i; }); if (nmIx >= 0) mem[nmIx].o = x; else mem.push({ n: x.name || x.id, o: x }); } }); // ID 로 유형을 지정한 캐릭터도 같은 유형 목록에 링크됨
    var chips = mem.map(function (m) {
      var me = m.o ? m.o.id === c.id : m.n === c.name;
      return m.o && !me ? '<a class="cg-chip" href="' + esc(charHash(m.o)) + '">' + esc(m.n) + '</a>' : '<span class="cg-chip' + (me ? ' me' : '') + '">' + esc(m.n) + '</span>';
    }).join('');
    return '<div class="cg-wrap cg7" style="--pc:' + pc + '"><div class="cg-one"><svg class="cg-svg" viewBox="0 0 144 144" role="img" aria-label="배치 유형 ' + ty.t + ' 콘솔 칸"><title>배치 유형 ' + ty.t + '</title>' + cells + '</svg><div class="cg-cap"><b>배치 유형 ' + ty.t + (ty.guess ? ' <small>(포지션 기준 추정)</small>' : '') + '</b><span>콘솔 드라이브 장착 가능 칸</span><div class="cg-chips">' + chips + '</div></div></div></div>';
  }
  // 콘솔 세트(카트리지) 정보 12종 — 게임 화면 기준(2026-12-08). coin = 코인 그림(에셋 id) · emb = 조합 시너지 줄의 동그란 테두리 안에 들어가는 흰색 세트 문양(에셋 id) · fx2/fx4 = 2세트/4세트 효과 글 · syn = 조합 시너지(필수 드라이브 모양, 1 = 블록, . = 빈칸)
  var CART_FX = {
    '그림자 신조': { coin: '86ab07f4bdf4f98149d7191498137bc6', emb: 'd949890015bcbf7d2d2c1fdb70d57bc2', fx2: '공격력+10%', fx4: '착용자가 「바이레일 스킬」 시전 시 공격력이 25% 증가한다. (20초간 지속)',
      syn: { label: 'Ⅱ형(2칸)×2 · Ⅳ형(4칸)×2', shapes: [['11'], ['1', '1'], ['1111'], ['.1', '11', '1.']] } },
    '디아볼로스': { coin: 'f8376237324556f0830c449465d12c7e', emb: 'f34f3d203d5d2293426c00a4895105c5', fx2: '암속성 이능력 피해+10%', fx4: '적의 암속성 이능력 저항을 12% 무시한다. 착용자가 「노바」 또는 「스코치」 반응 발동 참여 시 암속성 저항 무시 비율이 24%로 변경된다. (20초간 지속)',
      syn: { label: 'Ⅱ형(2칸) · Ⅲ형(3칸)×2 · Ⅳ형(4칸)', shapes: [['1', '1'], ['11', '1.'], ['.1', '11'], ['1111']] } },
    '잃어버린 빛': { coin: '6c820d5811901ab32673673c6041ad19', emb: '3216021b9cf1e8ef1f197cdea18cc26d', fx2: '빛속성 이능력 피해+10%', fx4: '착용자가 「울티메이트」 시전 후 주는 피해가 공격 대상 방어력의 25%를 무시한다. (20초간 지속, 해당 효과 중첩 불가)',
      syn: { label: 'Ⅱ형(2칸) · Ⅲ형(3칸)×2 · Ⅳ형(4칸)', shapes: [['11'], ['1.', '11'], ['11', '.1'], ['1', '1', '1', '1']] } },
    '음속 블루 고슴도치': { coin: '5798253f5216b9ea7d751ad1a07054d4', emb: 'd874928294fd8b64626d45839c8a55ad', fx2: '에너지 충전 효율+12%', fx4: '착용자가 「울티메이트」 시전 시, 전체 파티원의 공격력이 15% 증가한다. (20초간 지속, 해당 효과 중첩 불가)',
      syn: { label: 'Ⅲ형 드라이브 ×4 (3칸)', shapes: [['1.', '11'], ['11', '1.'], ['11', '.1'], ['.1', '11']] } },
    '티아의 심야 선술집': { coin: '0163d2e6e214b8fb9f078830ff6d3b61', emb: '0676cb2e31f0ed8c9a865a69d4986def', fx2: 'HP+10%', fx4: '착용자의 치료 효율+20%',
      syn: { label: 'Ⅲ형 드라이브 ×4 (3칸)', shapes: [['111'], ['1', '1', '1'], ['1.', '11'], ['11', '1.']] } },
    '진홍: 쌍둥이 나비': { coin: '7f9087f7b85543a161c09de9cced6f3e', emb: 'e53b1c004dd59362625ba42914695bd2', fx2: '주속성 이능력 피해+10%', fx4: '근처의 적이 주속성 피해를 받을 때마다 착용자의 공격력이 6% 증가한다(최대 6중첩, 1중첩당 10초간 지속, 중복 발동 시 지속 시간 갱신). 필드 밖에서도 해당 효과가 유지된다.',
      syn: { label: 'Ⅱ형(2칸) · Ⅲ형(3칸)×2 · Ⅳ형(4칸)', shapes: [['1', '1'], ['111'], ['.1', '11'], ['.11', '11.']] } },
    '스트리트 복서': { coin: '749767e5629240c4aee9c4f6229e46bf', emb: '5d790f3036d9f361ec6f5bfff37e1343', fx2: '상속성 이능력 피해+10%', fx4: '치명 확률+14%. 아군 파티원이 「레모라」 또는 「스테인」을 발동 후, 치명 확률이 추가로 14% 상승한다. (20초간 지속)',
      syn: { label: 'Ⅱ형(2칸) · Ⅲ형(3칸)×2 · Ⅳ형(4칸)', shapes: [['11'], ['111'], ['11', '.1'], ['.11', '11.']] } },
    '작은 대모험': { coin: '1837672365401d70afaf4e8849615097', emb: '0c56b09f1ba29058881c60a381e3d4e8', fx2: 'HP+10%', fx4: '착용자의 HP가 감소할 때마다 HP 상한이 4% 상승한다. (최대 10중첩, 1중첩당 10초간 지속, 「울티메이트」 시전 시 바로 10중첩 획득)',
      syn: { label: 'Ⅱ형(2칸)×2 · Ⅳ형(4칸)×2', shapes: [['11'], ['1', '1'], ['1111'], ['.11', '11.']] } },
    '숲속 반딧불의 마음': { coin: '09b48dbb56e2dc281a99c9fb1983f8f9', emb: '0139d7aea95d780852395d156cb66024', fx2: '령속성 이능력 피해+10%', fx4: '파티원이 근처의 적에게 령속성 이능력 피해를 줄 때마다 착용자의 치명 피해가 8% 증가한다(최대 7중첩, 1중첩당 10초간 지속, 중복 발동 시 지속 시간 갱신). 필드 밖에서도 해당 효과가 유지된다.',
      syn: { label: 'Ⅱ형(2칸) · Ⅲ형(3칸)×2 · Ⅳ형(4칸)', shapes: [['11'], ['1', '1', '1'], ['1.', '11'], ['.1', '11', '1.']] } },
    '악마의 피: 저주': { coin: 'c831784fdad8a28040a830aba8547171', emb: '91557a3221614a7038856fbf476dbf99', fx2: '혼속성 이능력 피해+10%', fx4: '주는 피해가 18% 증가한다. 「노바」 또는 「스테인」의 영향을 받은 유닛 공격 시 피해 증가 효과가 36%로 변경된다.',
      syn: { label: 'Ⅱ형(2칸) · Ⅲ형(3칸)×2 · Ⅳ형(4칸)', shapes: [['1', '1'], ['1', '1', '1'], ['11', '1.'], ['.1', '11', '1.']] } },
    '고요한 산장': { coin: '25e0216f2368ba0c30a9eee74931c263', emb: '76da7f6deca64a27d9717634ce8d8c8a', fx2: '정신 피해+10%', fx4: '착용자가 일반 공격 시 주는 정신 피해가 12% 증가한다(최대 3중첩, 1중첩당 6초간 지속).',
      syn: { label: 'Ⅱ형(2칸)×2 · Ⅳ형(4칸)×2', shapes: [['11'], ['1', '1'], ['1', '1', '1', '1'], ['.1', '11', '1.']] } },
    '왕국 수호자': { coin: 'a0413581b0b04979284ba16c8363c4ae', emb: '3a2ba7c232777812df115390def11bb2', fx2: '방어력+15%', fx4: '착용자의 방어막 효과+20%',
      syn: { label: 'Ⅲ형 드라이브 ×4 (3칸)', shapes: [['111'], ['1', '1', '1'], ['11', '.1'], ['.1', '11']] } }
  };
  function fxCoin(id) { return typeof assetUrl === 'function' ? assetUrl(id) : '/_blob/' + id; } // 정적 사이트는 이름표의 파일 주소, 아티팩트는 /_blob/<id>
  function fxLines(f) { return '<dl class="fx-ln"><div><dt>2세트</dt><dd>' + esc(f.fx2) + '</dd></div><div><dt>4세트</dt><dd>' + esc(f.fx4) + '</dd></div></dl>'; }
  function setFxHtml(cart) { var f = CART_FX[cart]; return f ? fxLines(f) : ''; } // 캐릭터 카트리지 칸 아래: 2세트·4세트 효과
  // 배치 그리드: g = 그 외 블록, . = 장착 불가 칸, 숫자 = 같은 숫자끼리 한 드라이브(시너지 필수 블록)
  function pieceGrid(rows, sz, cls) {
    var ring = cls === 'ring', R = rows.length, C = rows[0].length, sw = ring ? 0 : cls === 'sm' ? 1.2 : 2, h = sw / 2, fill = '', line = '', inner = '';
    var at = function (rr, qq) { return rr >= 0 && rr < R && qq >= 0 && qq < C ? rows[rr].charAt(qq) : '.'; };
    for (var r = 0; r < R; r++) for (var q = 0; q < C; q++) {
      var ch = rows[r].charAt(q), x = q * sz, y = r * sz;
      if (ch === '.') { if (cls !== 'sm' && !ring) fill += '<rect x="' + (x + 1.5) + '" y="' + (y + 1.5) + '" width="' + (sz - 3) + '" height="' + (sz - 3) + '" fill="#ece6ec"/>'; continue; }
      var num = /\d/.test(ch), st = num ? '#8a5415' : '#6f6a74';
      if (ring) { fill += '<rect x="' + x + '" y="' + y + '" width="' + (sz + (at(r, q + 1) !== '.' ? .6 : 0)) + '" height="' + (sz + (at(r + 1, q) !== '.' ? .6 : 0)) + '" fill="#f6c453"/>'; continue; }   // ring: 칸 구분선·바깥 테두리 없이 매끈한 금색 한 덩어리(이웃 칸과는 살짝 겹쳐서 이음새 없음)
      fill += '<rect x="' + x + '" y="' + y + '" width="' + (sz + .6) + '" height="' + (sz + .6) + '" fill="' + (num ? '#e9a32f' : '#928e96') + '"/>';
      var ln = function (ax, ay, bx, by) { line += '<path d="M' + ax + ' ' + ay + 'L' + bx + ' ' + by + '" stroke="' + st + '"/>'; };
      var same = function (rr, qq) { return num ? at(rr, qq) === ch : false; };
      if (num && same(r, q + 1)) inner += '<path d="M' + (x + sz) + ' ' + y + 'L' + (x + sz) + ' ' + (y + sz) + '"/>';
      if (num && same(r + 1, q)) inner += '<path d="M' + x + ' ' + (y + sz) + 'L' + (x + sz) + ' ' + (y + sz) + '"/>';
      if (!same(r - 1, q)) ln(x, y, x + sz, y);
      if (!same(r + 1, q)) ln(x, y + sz, x + sz, y + sz);
      if (!same(r, q - 1)) ln(x, y, x, y + sz);
      if (!same(r, q + 1)) ln(x + sz, y, x + sz, y + sz);
    }
    return '<svg class="pg ' + (cls || '') + '" width="' + (C * sz + sw) + '" height="' + (R * sz + sw) + '" viewBox="' + (-h) + ' ' + (-h) + ' ' + (C * sz + sw) + ' ' + (R * sz + sw) + '" role="img" aria-hidden="true">' + fill + (ring ? '' : '<g fill="none" stroke="#b87a1e" stroke-width="' + (cls === 'sm' ? .7 : 1) + '" shape-rendering="crispEdges">' + inner + '</g><g fill="none" stroke-width="' + sw + '" stroke-linecap="square" shape-rendering="crispEdges">' + line + '</g>') + '</svg>';
  }
  // 조합 시너지 블록 아이콘(게임 그림): 모양('1' 칸·'.' 빈칸을 행마다 '/'로 이은 글자) → 에셋 id. 목록에 없는 모양은 직접 그린 금색 블록으로 대신해요
  var SHARD = {
    '11': '0d462f3cdeaa8e3d846f7656307d9cf5',
    '1/1': '13f37e1c43232d993f87ec1b0822bd5e',
    '11./.11': 'b096ed3618e072d2dcdbbbd2db49c12d',
    '.11/11.': '0e8464bd1fecdc07e42c4ee0ef82351b',
    '.1/11/1.': '5082c7b8930814beef1c37e69c09528b',
    '1./11/.1': '8a105e21b0ab4c44af7143e42da1ccb1',
    '1111': 'd8513ff1c44ee638fc4de127d945c0c7',
    '1/1/1/1': '15ef21435f15115d3824a340216cb875',
    '111': '879df7b2b1c3653d55b0859bc9c3c8c1',
    '1/1/1': '82c1e8e6842d16b48c88c83d811e046a',
    '1./11': '33100f003302a8624f31924a2aaf0b49',
    '11/1.': '62773d940e8bcfd598645535798ba8d5',
    '11/.1': 'a60c5c3a1dc821c164479bc5f2688c06',
    '.1/11': 'ed593c66f44a1b9f8ef0751c9d643b0f'
  };
  function shardHtml(sh) { var id = SHARD[sh.join('/')]; return id ? '<img class="syn-sh" src="' + esc(fxCoin(id)) + '" alt="" loading="lazy" decoding="async">' : pieceGrid(sh, 8, 'ring'); }
  function synHtml(cart, syn) {
    syn = syn || (CART_FX[cart] && CART_FX[cart].syn);
    if (!syn || !syn.label || !Array.isArray(syn.shapes) || !syn.shapes.every(function (sh) { return Array.isArray(sh) && sh.length && sh.every(function (rw) { return typeof rw === 'string' && rw.length; }); })) return '<div class="syn-h"><b>조합 시너지</b><span>아직 공개되지 않았어요</span></div>';
    // 게임 화면처럼 한 줄: 「코인」+「필요한 드라이브 모양들」 모두 같은 크기의 동그란 칸(금색 테두리·어두운 바닥) 안에 넣어요.
    // 코인 칸에는 흰색 세트 문양(emb)을 금색으로 칠해서, 문양 그림이 없으면 코인 그림을 넣어요
    var f = CART_FX[cart], inner = f && f.emb ? '<img class="syn-emb" src="' + esc(fxCoin(f.emb)) + '" alt="" loading="lazy" decoding="async">' : f && f.coin ? '<img class="syn-cn" src="' + esc(fxCoin(f.coin)) + '" alt="" loading="lazy" decoding="async">' : '';
    var coin = inner ? '<span class="syn-ring" aria-hidden="true">' + inner + '</span><b class="syn-plus" aria-hidden="true">+</b>' : '';
    return '<div class="syn-h"><b>조합 시너지</b><span>' + esc(syn.label) + '</span></div><div class="syn-row">' + coin + '<div class="syn-shapes">' + syn.shapes.map(function (sh) { return '<span class="syn-ring" aria-hidden="true">' + shardHtml(sh) + '</span>'; }).join('') + '</div></div>';
  }
  function layOk(l) { // 추천 배치 한 줄: 1~9칸의 같은 너비 문자열 행(. 장착 불가 · g 그 외 블록 · 숫자 시너지 블록)만 인정
    var r = l && l.rows; if (!Array.isArray(r) || !r.length || r.length > 9 || typeof r[0] !== 'string') return false;
    var w = r[0].length; return w >= 1 && w <= 9 && r.every(function (x) { return typeof x === 'string' && x.length === w && /^[.g0-9]+$/.test(x); });
  }
  function layoutHtml(lays) {
    lays = Array.isArray(lays) ? lays.filter(layOk) : [];
    if (!lays.length) return '';
    return '<div class="syn-h"><b>추천 배치</b><span class="lg"><i class="o"></i>시너지 필요 블록 <i class="g"></i>그 외 블록 <i class="x"></i>장착 불가 칸</span></div><div class="lay-row">' + lays.map(function (l) {
      return '<figure class="lay">' + pieceGrid(l.rows, 26, '') + '<figcaption>' + esc(l.name || '배치') + '</figcaption></figure>';
    }).join('') + '</div>';
  }
  // 아크 효과 글(「효과 이름」 설명\n…)을 읽기 좋은 조각으로: 효과 이름 머리글 · 줄마다 문단 · 믹싱 1티어 수치 강조 · 괄호(믹싱 증가량/지속 조건)는 작고 연하게 · 변형 아크 줄 · 「키워드」 강조
  function arkRich(text) {
    var lines = String(text == null ? '' : text).split('\n').map(function (l) { return l.trim(); }).filter(Boolean), head = '';
    var body = lines.map(function (ln, i) {
      var h = esc(ln), m, vt = '';
      if (i === 0 && (m = /^「([^」]+)」\s*/.exec(h))) { head = '<p class="ak-hd"><span class="ak-k">효과</span><b>' + m[1] + '</b></p>'; h = h.slice(m[0].length); if (!h) return ''; }
      if ((m = /^(변형 아크·「[^」]+」)\s*[:：]\s*/.exec(h))) { vt = '<b class="ak-vt">' + m[1] + '</b> '; h = h.slice(m[0].length); }
      h = h.replace(/\((?!믹싱 1티어마다)([^()]+)\)/g, '<span class="ak-cd">($1)</span>')
        .replace(/(\d[\d,]*(?:\.\d+)?%?)\s*\((믹싱 1티어마다[^)]*)\)/g, '<b class="ak-v">$1</b> <span class="ak-mx">($2)</span>')
        .replace(/「([^」]+)」/g, '<span class="ak-t">「$1」</span>');
      return '<p class="ak-l' + (vt ? ' ak-var' : '') + '">' + vt + h + '</p>';
    }).join('');
    return head + (body ? '<div class="ak-bd">' + body + '</div>' : '');   // 머리글(효과 이름) 밑 설명 문단은 옅은 안쪽 칸 하나로 묶어요
  }
  // 아크 기본 능력치 줄(`stats: ["공격력 512", "공격력 27.50%"]`) — "이름 값" 꼴 문자열을 이름은 옅게·값은 굵게 칩으로 보여요
  function arkStats(st) {
    var arr = (Array.isArray(st) ? st : []).map(function (t) { return String(t == null ? '' : t).trim(); }).filter(Boolean);
    if (!arr.length) return '';
    return '<p class="ak-st"><span class="ak-k">능력치</span>' + arr.map(function (t) {
      var m = /^(.*\S)\s+(\d[\d,]*(?:\.\d+)?%?)$/.exec(t);
      return '<span class="ak-sv">' + (m ? '<em>' + esc(m[1]) + '</em> <b>' + esc(m[2]) + '</b>' : '<b>' + esc(t) + '</b>') + '</span>';
    }).join('') + '</p>';
  }
  function gearNew(kind, title, d, c) {
    var out = '<h3>' + title + '</h3><div class="media-body gr-body">';
    if (kind === 'ark') {
      out += '<div class="gr-list">' + (Array.isArray(d.items) ? d.items : []).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) {
        var tr = x.tier ? String(x.tier) : '';
        return '<div class="gr-card' + (x.own ? ' own' : ' common') + '"><div class="ark-row">' + arkIcon(x.name) + '<div class="ark-main"><div class="gr-ch">' + (tr ? '<span class="gr-tier t-' + esc(tr.charAt(0)) + '">' + esc(tr) + '</span>' : '') + arkTypeIcon(x.name) + '<b>' + esc(x.name || '') + '</b>' + (x.rank ? '<span class="gr-rank" title="아카라이브 추천 순위">추천 ' + x.rank + '순위</span>' : '') + '</div>' +
          ((x.text || x.flavor || (Array.isArray(x.stats) && x.stats.length)) ? '<div class="ark-tx">' + arkStats(x.stats) + arkRich(x.text) + (x.flavor ? '<p class="ark-flv">' + esc(x.flavor) + '</p>' : '') + '</div>' : '') + '</div><span class="ark-tags">' + (x.own ? '<span class="gr-own" title="이 캐릭터 전용 아크">★ 전용</span>' : (x.pct ? '<span class="gr-pct" title="전용 아크 대비 효율">' + esc(x.pct) + '</span>' : '') + '<span class="gr-com">공용·대체</span>') + '</span></div></div>';
      }).join('') + '</div>' + ((Array.isArray(d.items) ? d.items : []).some(function (x) { return x && x.pct; }) ? '<p class="gr-note">전용 아크 = 100% 기준 · 수치가 확인된 대체 아크만 효율순으로 표기</p>' : '');
    } else {
      out += consoleGrid(c);
      if (d.trait || d.traitText) out += '<div class="gr-trait"><span class="gr-tag">콘솔 특성</span>' + (d.trait ? '<b>' + esc(d.trait) + '</b>' : '') + (d.traitText ? '<p>' + esc(d.traitText) + '</p>' : '') + '</div>';
      var pcv = (typeof EMV !== 'undefined' && c && EMV[c.element]) || '#6a7080', LB = { '메인 옵션': '주속성', '부옵션': '부속성' };
      var rowOf = function (lb) { return (d.rows || []).filter(function (x) { return x && x.label === lb && x.value; })[0]; };
      var sets = Array.isArray(d.sets) ? d.sets.filter(function (x) { return x && x.cartridge; }) : [], shared = null;
      if (!sets.length) {
        var cr = rowOf('카트리지'), mr = rowOf('메인 옵션'), sr = rowOf('부옵션');
        if (cr) {
          var cs = String(cr.value).split('/').map(function (x) { return x.trim(); }).filter(Boolean);
          var ms = mr ? String(mr.value).split('/').map(function (x) { return x.trim(); }) : [], ss = sr ? String(sr.value).split('/').map(function (x) { return x.trim(); }) : [];
          if (cs.length === 1) sets = [{ cartridge: cs[0], main: mr ? mr.value : '', sub: sr ? sr.value : '' }];
          else if ((ms.length === cs.length || ms.length === 1) && (ss.length === cs.length || ss.length === 1)) sets = cs.map(function (x, i) { return { cartridge: x, main: ms[ms.length === 1 ? 0 : i] || '', sub: ss[ss.length === 1 ? 0 : i] || '' }; });
          else { sets = cs.map(function (x) { return { cartridge: x }; }); shared = { main: mr ? mr.value : '', sub: sr ? sr.value : '' }; }
        }
      }
      var others = (d.rows || []).filter(function (x) { return x && x.value && !/^(카트리지|메인 옵션|부옵션)$/.test(x.label || ''); });
      if (shared) out += '<ul class="gr-stats gr-rows" style="--pc:' + pcv + '"><li><span>주속성</span><b>' + esc(shared.main || '-') + '</b></li><li><span>부속성</span><b>' + esc(shared.sub || '-') + '</b></li></ul>';
      if (sets.length) out += '<div class="gr-sets" style="--pc:' + pcv + '">' + sets.map(function (st) {
        return '<div class="gr-set"><ul class="gr-stats gr-rows"><li><span>카트리지</span><b class="opt-b">' + optChips(st.cartridge) + '</b></li>' + (shared ? '' : '<li><span>주속성</span><b>' + esc(st.main || '-') + '</b></li><li><span>부속성</span><b>' + esc(st.sub || '-') + '</b></li>') + '</ul>' + setFxHtml(st.cartridge) + synHtml(st.cartridge, st.syn) + layoutHtml(st.layouts) + '</div>';
      }).join('') + '</div>';
      if (others.length) out += '<ul class="gr-stats gr-rows" style="--pc:' + pcv + '">' + others.map(function (x) { return '<li><span>' + esc(LB[x.label] || x.label || '') + '</span><b>' + esc(x.value) + '</b></li>'; }).join('') + '</ul>';
      var tips = (d.tips || []).filter(Boolean);
      if (tips.length) out += '<div class="gr-fx gr-tips"><h5>운용 메모</h5>' + tips.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>';
      if (d.source) out += '<p class="gr-note">' + esc(d.source) + '</p>';
    }
    return out + '</div>';
  }
  function gearIsNew(kind, d) { // 신구 형식 공통 판정: 표시할 새 형식 자료가 하나라도 있으면 새 화면(세트만·팁만·특성만 있어도)
    if ((Array.isArray(d.items) && d.items.length) || (Array.isArray(d.rows) && d.rows.length)) return true;
    return kind !== 'ark' && ((Array.isArray(d.sets) && d.sets.some(function (x) { return x && x.cartridge; })) || (Array.isArray(d.tips) && d.tips.some(Boolean)) || !!(d.trait || d.traitText));
  }
  function gearHtml(kind, title, c) {
    var d = c[kind === 'ark' ? 'arkInfo' : 'consoleInfo'];
    d = d && typeof d === 'object' ? d : {};
    var has = d.name || d.image || (d.stats && d.stats.length) || (d.effects && d.effects.length);
    if (gearIsNew(kind, d)) return gearNew(kind, title, d, c);
    var out = '<h3>' + title + '</h3><div class="media-body">';
    if (!has) return out + '<p class="media-empty">아직 공개되지 않았어요.</p></div>';
    var img = safeUrl(d.image), n = Math.max(0, Math.min(6, parseInt(d.stars, 10) || 0));
    out += '<div class="gr-top"><div class="gr-pic">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(d.name || title) + '" loading="lazy">' : GRI[kind]) + '</div><div class="gr-hd"><h4>' + esc(d.name || title) + '</h4>' +
      (d.level ? '<p>' + (kind === 'ark' ? 'Lv. ' : '') + esc(d.level) + '</p>' : '') + (n ? '<p class="gr-star" aria-label="' + n + '성">' + '★'.repeat(n) + '</p>' : '') + '</div></div>';
    var st = Array.isArray(d.stats) ? d.stats.filter(function (x) { return x && (x.label || x.value); }) : [];
    if (st.length) out += '<ul class="gr-stats">' + st.map(function (x) { return '<li><span>' + esc(x.label || '') + '</span><b>' + esc(x.value || '') + '</b></li>'; }).join('') + '</ul>';
    var fx = Array.isArray(d.effects) ? d.effects.filter(function (x) { return x && (x.title || x.text); }) : [];
    if (fx.length || d.effectName) out += '<div class="gr-fx"><h5>' + (kind === 'ark' ? '아크 효과' : '콘솔 효과') + (d.effectName ? ' · ' + esc(d.effectName) : '') + '</h5>' +
      fx.map(function (x) { return '<div class="sk-row">' + (x.title ? '<b class="gr-t">' + esc(x.title) + '</b>' : '') + (x.text ? '<p>' + esc(x.text) + '</p>' : '') + '</div>'; }).join('') + '</div>';
    return out + '</div>';
  }
  function gearUpdate(c) {
    $('arkbox').hidden = !c; $('arkbox').innerHTML = c ? gearHtml('ark', '아크', c) : '';
    $('consolebox').hidden = !c; $('consolebox').innerHTML = c ? gearHtml('console', '콘솔', c) : '';
  }
