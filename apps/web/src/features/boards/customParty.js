  // 기존 4인 조합(m)은 유지하고 시즌, 부문, 장비, 영상별 작성자 입력 수치를 함께 저장한다.
  var CP_KINDS = {g:'일반', f:'예능용', pick:'논리의 인형극'};
  var CP_SUB = {g:'네 명의 개성, 하나의 완벽한 조합.', f:'클리어는 몰라도, 웃음은 확실하게.', pick:'모든 조각이 맞춰지면, 무대가 시작된다.'};
  function cpSpecial(m) { return m.some(function (s) { return ['니샤','앨리'].includes(ptNm(s[0])); }); }
  function cpArks(id) {
    var c = CAT.byId[id];
    if (!c || !c.ark) return [];
    var own = (c.arkInfo && c.arkInfo.items || []).map(function(a){ return a.name; });
    return Array.from(new Set(own.concat(Object.keys(ARKT)))).filter(function(n){ return ARKT[n] === c.ark; });
  }
  var CP_SLOTS = 4, CP_RN = 12, CP_DS = 600;
  function cpEligible(c) { return c.version === '최초 출시' || /^1\./.test(c.version); }
  function cpCopt(sel) { return '<option value="">캐릭터 선택</option>' + store.filter(cpEligible).map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join(''); }
  function cpParse(o) {
    if (!Array.isArray(o.m) || o.m.length !== CP_SLOTS) return null;
    var m = [], used = {}, i, s;
    for (i = 0; i < o.m.length; i++) {
      s = o.m[i]; if (!Array.isArray(s) || typeof s[0] !== 'string' || !s[0] || s[0].length > 40) return null;
      if (used[s[0]]) return null; used[s[0]] = 1;
      if (s[1] !== undefined && typeof s[1] !== 'string') return null;
      m.push([s[0], typeof s[1] === 'string' ? s[1].slice(0, CP_RN) : '']);
    }
    if (o.season === undefined) return {m:m, kind:'g'};
    if (o.season !== 2 || !['g','f','pick'].includes(o.kind) || (o.kind === 'pick' && !cpSpecial(m))) return null;
    if (!Array.isArray(o.gear) || o.gear.length !== 4 || !o.gear.every(function (a) {
      return Array.isArray(a) && a.length === 3 && bdInt(a[0],0,6) && bdStr(a[1],80) && bdInt(a[2],1,5);
    })) return null;
    if (!Array.isArray(o.likes) || o.likes.length !== (o.y || []).length || !o.likes.every(function (n) { return n === null || bdInt(n,0,999999999); })) return null;
    return {m:m, kind:o.kind, season:2, gear:o.gear, likes:o.likes};
  }
  // 입력하는 동안(아직 다 채우지 않았거나 중복이 있어도) 용량 표시가 깨지지 않도록 빈 칸·중복 캐릭터는 조용히 빼고 계산해요(실제 저장은 check 가 막음).
  function cpPack(o) {
    var used = {}, m = [];
    o.m.forEach(function (s) {
      if (!s[0] || used[s[0]]) return; used[s[0]] = 1;
      var r = s[1].trim(); m.push(r ? [s[0], r.slice(0, CP_RN)] : [s[0]]);
    });
    var likes = [];
    o.y.forEach(function (v,i) { if (bdYid(v.u)) likes.push(o.likes[i] === '' ? null : +o.likes[i]); });
    return {m:m, kind:o.kind, season:2, gear:o.gear, likes:likes};
  }
  function cpBlank(p) {
    var m = [], i;
    if (p) p.m.forEach(function (s) { m.push([s[0], s[1]]); });
    else for (i = 0; i < CP_SLOTS; i++) m.push(['', '']);
    var k = CUSTOMPARTY.S.flt;
    return {m:m, kind:p ? p.kind : k === 'all' ? 'g' : k,
      gear:m.map(function (_,i) { return p && p.gear ? p.gear[i].slice() : [0,'',1]; }),
      likes:[0,1].map(function (i) { return p && p.likes && p.likes[i] != null ? String(p.likes[i]) : ''; })};
  }
  function cpCheck(o) {
    var used = {}, i, c;
    for (i = 0; i < o.m.length; i++) {
      c = o.m[i][0];
      if (!c) return (i + 1) + '번째 칸의 캐릭터를 골라 주세요.';
      if (!CAT.byId[c]) return '지금 고를 수 없는 캐릭터가 들어 있어요. 캐릭터 목록을 다시 불러온 뒤 시도해 주세요.';
      if (!cpEligible(CAT.byId[c])) return '이번 대회에는 최초 출시와 1.x 버전 캐릭터만 참여할 수 있어요.';
      if (used[c]) return '같은 캐릭터를 두 번 넣을 수 없어요.';
      used[c] = 1;
    }
    if (o.gear.some(function (a,i) { return a[1] && !cpArks(o.m[i][0]).includes(a[1]); })) return '캐릭터 속성에 맞는 아크를 선택해 주세요.';
    if (o.kind === 'pick' && !cpSpecial(o.m)) return '니샤와 앨리 중 한 명 이상을 넣어 주세요.';
    if (o.likes.some(function (n,i) { return n !== '' && (!bdYid(o.y[i].u) || !/^\d{1,9}$/.test(n)); })) return '영상 링크를 확인하고 YouTube 좋아요는 9자리 이하 숫자로 적어 주세요.';
    return '';
  }
  function cpOptions(list, value, suffix) {
    return list.map(function (v) { return '<option value="'+esc(String(v))+'"'+(v === value ? ' selected' : '')+'>'+esc(v === '' ? '아크 미장착' : v + suffix)+'</option>'; }).join('');
  }
  function cpForm(o) {
    return '<fieldset class="pt-sl"><legend>참여 부문 · SEASON 2</legend><div class="cp-kinds">'+Object.keys(CP_KINDS).map(function(k){
      return '<label><input type="radio" name="cp-kind" data-f="kind" data-q="'+k+'" value="'+k+'"'+(o.kind===k?' checked':'')+'>'+CP_KINDS[k]+'</label>';
    }).join('')+'</div><small>'+({pick:'니샤와 앨리 중 한 명 이상을 포함하세요. 두 명을 함께 넣어도 좋아요.',g:'좋아요로 투표해요.',f:'재밌어요로 투표해요.'})[o.kind]+'</small></fieldset>'+
    '<div class="pt-fs">' + o.m.map(function (s, i) {
      var a=o.gear[i], arks=cpArks(s[0]), c=CAT.byId[s[0]];
      function sel(f,label,opts,off) {
        return '<select class="pt-sel" data-f="'+f+'" data-s="'+i+'" aria-label="'+(i+1)+'번째 '+label+'"'+(off?' disabled':'')+'>'+opts+'</select>';
      }
      return '<fieldset class="pt-sl"><legend>'+(i+1)+'번째 캐릭터</legend>'+
        sel('c','캐릭터',cpCopt(s[0]))+sel('d','돌파',cpOptions([0,1,2,3,4,5,6],a[0],'돌파'))+
        '<span class="cp-type">'+(c ? (c.ark ? esc(c.ark)+' 아크 · '+arks.length+'종' : '아크 속성 미공개') : '아크')+'</span>'+
        sel('ark','아크',arks.length ? cpOptions([''].concat(arks),a[1],'') : '<option>'+(c?'속성 정보 없음':'캐릭터를 먼저 선택')+'</option>',!arks.length)+sel('mix','믹싱 강도',cpOptions([1,2,3,4,5],a[2],'티어 믹싱 강도'),!a[1])+
        '<input class="pt-in" data-f="r" data-s="'+i+'" maxlength="'+CP_RN+'" placeholder="역할 (선택)" value="'+esc(s[1])+'" aria-label="'+(i+1)+'번째 역할"></fieldset>';
    }).join('')+'</div>';
  }
  function cpInput(o,t) {
    var f=t.getAttribute('data-f'), i=+t.getAttribute('data-s'), s=o.m[i], a=o.gear[i];
    if (f==='kind') { o.kind=t.value; return 2; }
    if (f==='likes') { o.likes[+t.getAttribute('data-o')]=t.value; return 1; }
    if (!s) return 0;
    if (f==='c') { s[0]=t.value; o.gear[i]=[0,'',1]; return 2; }
    if (f==='r') s[1]=t.value;
    else if (f==='ark') { a[1]=t.value; a[2]=1; return 2; }
    else if (f==='d') a[0]=+t.value;
    else if (f==='mix') a[2]=+t.value;
    else return 0;
    return 1;
  }
  function cpBody(p) {
    return '<ul class="cp-team">'+p.m.map(function(s,i) {
      var a=p.gear && p.gear[i];
      return '<li><div class="cp-face">'+ptAv(s[0])+(a && a[1] ? arkIcon(a[1]) : '')+'</div><b>'+esc(ptNm(s[0]))+'</b>'+
        (a?'<small>'+a[0]+'돌파'+(a[1]?'<br>'+a[2]+'티어 믹싱 강도':'')+'</small><small>'+esc(a[1]||'미장착')+'</small>':'')+
        (s[1]?'<small class="pt-lv">'+esc(s[1])+'</small>':'')+'</li>';
    }).join('')+'</ul>';
  }
  function cpCover(p) {
    var v=p.y[0];
    return (v ? '<button type="button" class="cp-video" data-act="yt" data-id="'+v[0]+'" data-t="'+esc(p.ti)+'" aria-label="'+esc(p.ti)+' 영상 보기"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/'+v[0]+'/hqdefault.jpg"><span>▶</span></button>' : '')+
      '<div class="cp-label"><strong>'+CP_KINDS[p.kind]+'</strong>'+(p.likes||[]).map(function(n,i){
        return n==null?'':'<small>YouTube'+(p.y.length>1?' '+(i+1):'')+' 좋아요 '+n.toLocaleString('ko-KR')+' (작성자 입력)</small>';
      }).join('')+'</div>';
  }
  function cpScore(p) { return Math.max(-1,...(p.likes||[]).filter(function(n){return n!=null;})); }
  function cpInit(B,box) {
    var bar=$('cp-srt'), lead=box.querySelector('.pt-lead'), actions=box.querySelector('.pt-tb2');
    bar.innerHTML='<select class="pt-sel" id="cp-who" aria-label="캐릭터 필터"></select>'+
      '<select class="pt-sel" id="cp-order" aria-label="정렬"><option data-s="up" value="up">인기순</option><option value="old">업로드 순 (오래된순)</option><option value="new">업로드 역순 (최신순)</option><option value="yt">YouTube 좋아요순</option></select>';
    lead.outerHTML='<div class="cp-strip"><a aria-current="page" href="#나만의-조합">SEASON 2</a><details><summary>참여 방법</summary>'+lead.outerHTML+'</details></div>'+
      '<div class="cp-hero"><i>PARTY SHOWCASE</i><h2>나만의 조합 <em>SEASON2</em></h2><p>나만의 4인 조합을 공유하고 마음에 드는 팀에 투표하세요.</p></div>';
    box.querySelector('.cp-hero').appendChild(actions);
    bar.parentNode.insertAdjacentHTML('afterend','<div id="cp-sub" aria-live="polite"></div>');
    bar.onchange=function(){ B.S.sort=$('cp-order').value; B.S.who=$('cp-who').value; B.S.shown=BD_PAGE; bdList(B); };
  }
  function cpUpdate(B,order) {
    var S=B.S, who=$('cp-who'), sig=bdCatSig();
    if (S.focus && S.fdone!==S.focus) S.who='';
    if (who.dataset.sig!==sig) { who.dataset.sig=sig; who.innerHTML=cpCopt('').replace('캐릭터 선택','모든 캐릭터'); }
    who.value=S.who||'';
    $('cp-order').value=order;
    $('cp-sub').innerHTML=CP_SUB[S.flt] ? '<strong>'+CP_SUB[S.flt]+'</strong>'+(S.flt==='pick'?'<span>니샤와 앨리 중 한 명 이상이 포함된 조합이에요.</span>':'') : '';
  }
  var CUSTOMPARTY = bdDefine({
    id: 'customParty', key: 'cp', hash: 'customParty', view: 'customParty-view', box: 'cp-box', title: '나만의 조합', ds: CP_DS, catDep: true,
    lead: '캐릭터 4명과 돌파, 아크, 믹싱 강도를 등록하세요. 영상별 YouTube 좋아요는 작성자가 입력하며, 두 영상 중 높은 수로 정렬합니다. 일반과 논리의 인형극은 좋아요, 예능용은 재밌어요로 투표해요.',
    newBtn: '조합 올리기', newTitle: '내 조합 올리기', editTitle: '내 조합 수정', tiPh: '예: 전속성 밸런스 조합', dsLabel: '설명 · 운용법', dsPh: '어떤 상황에 쓰는 조합인지, 운용 순서나 콤보, 주의할 점을 적어 주세요.',
    jail: '추천이 낮아 가려진 조합이에요. 눌러서 보기', empty: '아직 올라온 조합이 없어요. 첫 조합을 올려 보세요!', emptyFilter: '조건에 맞는 조합이 없어요.',
    flt: [{ k:'all', t:'전체' }].concat(Object.keys(CP_KINDS).map(function(k) {
      return {k:k,t:CP_KINDS[k],f:function(p){return p.kind===k;}};
    })),
    xs:[{k:'yt',t:'YouTube 좋아요순',cmp:function(a,b){return cpScore(b)-cpScore(a);}}],
    init:cpInit, update:cpUpdate, cover:cpCover, positiveOnly:true,
    match:function(B,x){
      // 원본을 보존하고 이 글만 대회 목록과 집계에서 제외한다.
      if (x.r.it.i === 'mxyv5ex3cxn5') return false;
      return !B.S.who || x.p.m.some(function(s){return s[0]===B.S.who;});
    },
    reaction:function(p){return p.kind==='f'?'재밌어요':'좋아요';},
    videoField:function(o,i){return '<input class="pt-in" data-f="likes" data-o="'+i+'" inputmode="numeric" maxlength="9" placeholder="YouTube 좋아요 (직접 입력)" aria-label="영상 '+(i+1)+' YouTube 좋아요 수" value="'+esc(o.likes[i])+'">';},
    parse: cpParse, pack: cpPack, check: cpCheck, blank: cpBlank, form: cpForm, input: cpInput, body: cpBody
  });
