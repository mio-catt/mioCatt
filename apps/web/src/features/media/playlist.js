  // ── Playlist(유틸리티): 이환 EP · 테마곡 · 앨범을 한 목록으로 모아 듣는 화면 ──
  // 자료: content/media/songs.js(window.NTE_SONGS) + 캐릭터 정보의 테마곡(themes). 소리는 화면 아래 플레이어(player.js 의 playerQueue)가 유튜브 공식 음원으로 재생해요.
  // 아티팩트(클로드)는 바깥 영상을 틀 수 없어서 재생 버튼 자리에 유튜브 링크가 나와요.
  // 모양을 바꿀 때: 동작은 data-pls / data-v / data-k 속성으로만 이어져 있어요. pls-* 클래스와 태그 순서는 마음대로 바꿔도 되고, 그 속성만 남겨 두면 돼요.
  //   상태 표시: 재생할 곡 줄은 .on(+ aria-current), 소리가 나는 동안은 .playing, 좋아요는 aria-pressed
  var PLS = { q: '', kind: 'all', inst: false, like: false, sort: 'new', built: false, shown: [], mark: null };
  var PLS_PLAY = !(window.claude && window.claude.use);   // 유튜브를 화면 안에서 틀 수 있는 곳인지(아티팩트는 막혀 있어요)
  var PLS_KIND = { ep: '캐릭터 EP', theme: '테마곡', album: '앨범', cover: '커버' };
  var PLS_IC = {
    play: '<svg class="i-play" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg><svg class="i-pause" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>',
    like: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5 4.6 13a4.9 4.9 0 0 1 7-6.9l.4.5.4-.5a4.9 4.9 0 0 1 7 6.9z"/></svg>'
  };
  function plsNorm(s) { return String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[\s\-_.,·!?☆★%()'’"“”…|&]+/g, ''); }
  // 자료 → 화면용 발매 목록. 캐릭터 정보에만 있고 songs.js 에 없는 곡은 캐릭터 EP 로 저절로 붙어요.
  function plsReleases(raw, chars) {
    raw = Array.isArray(raw) ? raw : []; chars = Array.isArray(chars) ? chars : [];
    var who = {}, dates = {}, known = {};
    chars.forEach(function (c) {
      (Array.isArray(c.themes) ? c.themes : []).forEach(function (t) { var id = t && ytIdOf(t.yt); if (id) (who[id] = who[id] || []).push(c); });
      (Array.isArray(c.videos) ? c.videos : []).forEach(function (v) { var id = v && ytIdOf(v.url); if (id && v.date) dates[id] = v.date; });
    });
    function whoOf(ids) { var out = []; ids.forEach(function (id) { (who[id] || []).forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); }); }); return out; }
    var out = raw.map(function (r) {
      var tr = (Array.isArray(r.tr) ? r.tr : []).map(function (t, i) {
        var y = ytIdOf(t.y), mv = ytIdOf(t.mv);
        if (y) known[y] = 1; if (mv) known[mv] = 1;
        return { key: y || mv || r.id + '.' + (i + 1), t: t.t, a: t.a || '', s: +t.s || 0, y: y, mv: mv, inst: !!t.i };
      });
      return { id: r.id, kind: PLS_KIND[r.k] ? r.k : 'ep', t: r.t, ko: r.ko || '', d: r.d || '', tr: tr, who: whoOf(tr.reduce(function (l, t) { return l.concat(t.y, t.mv); }, []).filter(Boolean)) };
    });
    var extra = {};
    chars.forEach(function (c) {
      (Array.isArray(c.themes) ? c.themes : []).forEach(function (t) {
        var id = t && ytIdOf(t.yt); if (!id || known[id]) return; known[id] = 1;
        var full = String(t.title || c.name + ' 테마곡').replace(/^.*\|\s*/, ''), inst = /\(inst(?:rumental|\.)?\)/i.test(full);
        var base = full.replace(/\s*\((?:inst(?:rumental|\.)?|[^()]*어)\)\s*$/i, ''), k = plsNorm(base) || id;
        var r = extra[k]; if (!r) { r = extra[k] = { id: 'x-' + id, kind: 'ep', t: base, ko: '', d: '', tr: [], who: [] }; out.push(r); }
        r.tr.push({ key: id, t: full, a: t.artist || '', s: 0, y: id, mv: '', inst: inst });
        if (dates[id] && (!r.d || dates[id] < r.d)) r.d = dates[id];
        whoOf([id]).forEach(function (w) { if (r.who.indexOf(w) < 0) r.who.push(w); });
      });
    });
    return out;
  }
  // 검색 · 분류 · 좋아요 · 반주곡 · 정렬을 적용한 목록(곡이 하나도 안 남은 발매는 빠져요)
  function plsFilter(rels, st, likes) {
    var q = plsNorm(st.q);
    var out = rels.filter(function (r) { return st.kind === 'all' || r.kind === st.kind; }).map(function (r) {
      var head = q && plsNorm([r.t, r.ko, PLS_KIND[r.kind]].join(' ') + ' ' + r.who.map(function (c) { return c.name; }).join(' ')).indexOf(q) >= 0;
      var tr = r.tr.filter(function (t) { return (st.inst || !t.inst) && (!st.like || likes.indexOf(t.key) >= 0) && (!q || head || plsNorm(t.t + ' ' + t.a).indexOf(q) >= 0); });
      return { id: r.id, kind: r.kind, t: r.t, ko: r.ko, d: r.d, who: r.who, tr: tr };
    }).filter(function (r) { return r.tr.length; });
    var sign = st.sort === 'old' ? 1 : -1;
    return out.map(function (r, i) { return [r, i]; }).sort(function (a, b) {   // 날짜를 모르는 새 곡은 가장 최신으로 봐요. 같은 날은 적힌 순서 그대로
      var x = a[0].d || '9999', y = b[0].d || '9999'; return x === y ? a[1] - b[1] : (x < y ? -1 : 1) * sign;
    }).map(function (p) { return p[0]; });
  }
  // 곡 목록 → 플레이어에 실을 재생 순서(주소가 없는 곡은 빠져요)
  function plsQueue(rels) {
    var out = [];
    rels.forEach(function (r) { r.tr.forEach(function (t) {
      var id = t.y || t.mv; if (!id) return;
      out.push({ key: t.key, title: t.t, artist: t.a || 'NTE10AM', album: plsNorm(r.t) === plsNorm(t.t) ? '' : r.t, yt: id, alt: t.y ? t.mv : '', cover: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg' });
    }); });
    return out;
  }
  function plsShuffle(list, rnd) { var a = list.slice(), i, j, x; for (i = a.length - 1; i > 0; i--) { j = Math.floor((rnd || Math.random)() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function plsMin(s) { var m = Math.round(s / 60); return m < 60 ? m + '분' : Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + m % 60 + '분' : ''); }
  function plsLikes() { try { var l = JSON.parse(load_('songLikes') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function plsLikeToggle(key) { var l = plsLikes(), i = l.indexOf(key); if (i < 0) l.push(key); else l.splice(i, 1); store_('songLikes', JSON.stringify(l)); return i < 0; }

  function plsTrackHtml(t, n, likes, r) {
    var id = t.y || t.mv, on = likes.indexOf(t.key) >= 0, nm = esc(t.t);
    var body = '<span class="pls-n">' + n + '</span><span class="pls-ic">' + PLS_IC.play + '</span><span class="pls-t"><b>' + nm + '</b><small>' + esc(t.a || 'NTE10AM') + '</small></span>';
    var main = !id ? '<span class="pls-play off">' + body + '</span>'
      : PLS_PLAY ? '<button type="button" class="pls-play" data-pls="play" data-v="' + esc(t.key) + '" aria-label="' + nm + ' 재생">' + body + '</button>'
      : '<a class="pls-play" href="' + ytUrl(id) + '" target="_blank" rel="noopener noreferrer" aria-label="' + nm + ' 유튜브에서 듣기">' + body + '</a>';
    return '<li class="pls-tr' + (id ? '' : ' off') + '" data-k="' + esc(t.key) + '">' +
      (r ? '<button class="pls-cover" data-pls="album" data-v="'+esc(r.id)+'" aria-label="'+esc(r.t)+' 앨범 상세">'+plsImage(r)+'</button>' : '') + main +
      (r ? '<button class="pls-alink" data-pls="album" data-v="'+esc(r.id)+'">'+esc(r.kind==='ep'?plsNames(r):r.kind==='album'?r.t:PLS_KIND[r.kind])+'</button>' : '') +
      '<span class="pls-len">' + (!id ? '준비 중' : t.s ? fmt(t.s) : '') + '</span>' +
      (t.mv && PLS_PLAY ? '<button type="button" class="pls-sub" data-pls="mv" data-v="' + t.mv + '" data-t="' + nm + '" aria-label="' + nm + ' 영상 보기">영상</button>' : '') +
      (id ? '<button type="button" class="pls-like" data-pls="fav" data-v="' + esc(t.key) + '" aria-pressed="' + on + '" aria-label="' + nm + ' 좋아요">' + PLS_IC.like + '</button>' : '') + '</li>';
  }
  // 앨범별 소개 · 커버 · 공식 영상 (수록곡과 유튜브 ID는 content/media/songs.js 기준)
  var PLS_INTRO = {
   'halfway-to-somewhere':'니샤가 당신의 퍼즐을 완성할 마지막 조각이라면, 아직 비어 있는 자리는 어떤 모양일까요? Shymie의 목소리로 니샤의 이야기를 듣고, 반주 버전에서 그 목소리가 머물던 자리를 따라가 보세요.',
   'blue-light':'Exe의 이야기를 담은 「Blue Light」. B SHARK가 참여한 보컬 트랙과 같은 길이의 반주 트랙을 한 장에 담았습니다.',
   'here-we-are-again':'엘림에게서 오랜만에 걸려 온 전화처럼, 다시 만나는 순간을 떠올리게 하는 EP입니다. CielA가 부른 타이틀곡에 이어 반주 버전이 흐릅니다.',
   'morning-star-and-the-sea':'아카네 린의 무대에 오르는 곡 「샛별과 바다」입니다. 하세가와 이쿠미의 보컬로 만나는 타이틀곡과 반주 버전을 수록했습니다.',
   'letters-to-me':'아카네 린의 캐릭터 영상에서 만난 「Letters to me」를 한 곡으로 들어보세요. 같은 날 공개된 「샛별과 바다」와 함께 들으면 두 곡에서 하세가와 이쿠미의 목소리가 어떻게 달라지는지 비교해 볼 수 있습니다.',
   'god-knows':'이환 버전으로 다시 만나는 「God knows…」. 앨범 아래에서 공식 특별 애니메이션으로 이어집니다.',
   'timetrial':'레이븐을 위한 EP 「Timetrial」입니다. DUJU가 보컬에 참여한 원곡과 목소리를 덜어낸 반주 버전, 두 트랙으로 구성했습니다.',
   'frequency-finder':'세상 만물의 전파를 듣는 링코. 그 수많은 신호 중 하나에 주파수를 맞추듯 Chae-rim이 부른 「Frequency☆Finder」를 만나보세요.',
   'seven-shades-of-red':'「붉은 접시꽃」 잔홍을 그린 캐릭터 EP입니다. sakakosmos의 목소리로 일곱 빛깔의 붉은색을 노래합니다.',
   'lullaby':'처음 만나도 오래 알고 지낸 듯 편안한 일로이의 이야기입니다. Mood & Feel이 들려주는 자장가와 반주 버전을 담았습니다.',
   'whatever-it-says':'말보다 행동이 앞서는 신쿠에게도 노래로 전할 이야기가 있습니다. Guriri의 보컬로 들려주는 신쿠의 EP로, 「BEAST!」와는 또 다른 신쿠를 만날 수 있습니다.',
   'beast':'Mia Wang이 참여한 신쿠의 싱글입니다. 「Whatever It Says」보다 하루 먼저 발매된 곡으로, 아래에서 신쿠의 하루를 그린 애니메이션 「적룡의 휴일」도 만나볼 수 있습니다.',
   'chains-of-the-dark':'E.T.D 6팀 대원 카오스를 위한 「Chains of the Dark」. Josh Paulino가 참여한 타이틀곡과 반주 버전을 수록했습니다.',
   '100-crimson-solver':'라크리모사의 두 가지 얼굴을 두 목소리로 만납니다. Mood & Feel의 「100% Crimson Solver」와 Azuki Shu의 「Crimson Lullaby」에 이어 두 곡의 반주가 차례로 흐릅니다.',
   'out-of-sync':'에이본의 점주 호토리를 그린 「어긋난 시간」입니다. 두 언어로 부른 곡을 연달아 들어보고, 마지막 트랙에서는 같은 선율을 반주로 감상할 수 있습니다.',
   'fm88-6':'주파수를 FM 88.6에 맞춰보세요. 「The Song Of Nightingale」에서 「Chandelier」까지, 헤테로 시티의 밤을 배경으로 듣기 좋은 열한 곡이 이어집니다.',
   'afterglow':'핑크퍼스 은행의 홀 매니저 치즈를 위한 EP. saewool이 부른 「Afterglow」와 그 여운을 이어 주는 반주를 함께 담았습니다.',
   'play-on':'RAON, mill, Reol, R.E.D가 한국어, 영어, 일본어, 중국어로 부른 이환의 테마곡입니다. 각 언어에 따라 달라지는 보컬을 비교한 뒤 다섯 번째 트랙에서 반주를 만나보세요.',
   'magical-lights':'콜린스 가문의 초대 가주 나나리를 소개하는 EP입니다. ELLY.K의 목소리로 빛나는 「Magical Lights」와 반주 버전을 한 장에 담았습니다.',
   'champion':'이환 정식 출시 게임 플레이 프리뷰에서 만난 테마곡입니다. Shabel Tonya가 부른 「Champion!」을 영상과 함께 감상해 보세요.',
   'round-and-round':'Shabel Tonya가 부른 이환의 테마곡입니다. 같은 보컬이 참여한 「Champion!」과 나란히 들어보세요.'
  };
  var PLS_TONES = {"halfway-to-somewhere":224,"blue-light":206,"here-we-are-again":184,"morning-star-and-the-sea":30,"letters-to-me":340,"god-knows":330,"timetrial":223,"frequency-finder":322,"seven-shades-of-red":354,"lullaby":163,"whatever-it-says":359,"beast":320,"chains-of-the-dark":238,"100-crimson-solver":346,"out-of-sync":215,"fm88-6":240,"afterglow":331,"play-on":188,"magical-lights":349,"champion":358,"round-and-round":197};
  var PLS_FIT = {
 '니샤':[172,150,.96], 'Exe':[118,121,.99], '엘림':[151,139,.99],
 '아카네 린':[132,126,1], '우미츠키':[152,140,1.06], '레이븐':[134,121,.98],
 '링코':[91,130,.99], '잔홍':[139,120,.93], '일로이':[148,123,1.04],
 '신쿠':[134,112,1], '카오스':[147,128,.87], '라크리모사':[130,124,.97],
 '호토리':[185,136,1.14], '치즈':[151,141,1.05], '나나리':[161,150,1.04]
};
  function plsCover(r) {
    if (typeof isStaticMode !== 'undefined' && isStaticMode && Object.prototype.hasOwnProperty.call(PLS_INTRO,r.id))
      return 'assets/playlist/NTE_img_AlbumCover_' + r.id + '.jpg';
    var t = r.tr.find(function(x){return x.y || x.mv;});
    return t ? 'https://i.ytimg.com/vi/' + (t.y || t.mv) + '/hqdefault.jpg' : '';
  }
  function plsImage(r) {
    var src = plsCover(r);
    return src ? '<img loading="lazy" decoding="async" alt="" src="' + esc(src) + '">' : '';
  }
  function plsNames(r) {
    return r.kind === 'ep' && r.who.length ? r.who.map(function(c){return c.name;}).join(' · ') : r.tr[0].a || 'NTE10AM';
  }
  function plsFace(c) {
    return '<span class="pls-face">' + (avatarImg(c) || esc(c.name.charAt(0))) + '</span>';
  }
  function plsCard(r) {
    return '<button class="pls-card" data-pls="album" data-k="'+esc(r.id)+'" data-v="'+esc(r.id)+'"><span>'+plsImage(r)+'</span><b>'+esc(r.ko || r.t)+'</b><small>'+esc(plsNames(r))+'</small></button>';
  }
  function plsClips(r) {
    var clips = r.tr.filter(function(t){return t.mv;}).map(function(t){return [t.mv, t.t];});
    if(r.id==='beast') clips=[['X-hhjWvGREY','신쿠 캐릭터 애니메이션 · 적룡의 휴일']];
    if(r.id==='god-knows') clips=[['elrNHEs1ulU',r.t]];
    if(!clips.length) return '';
    var label = ({'letters-to-me':'캐릭터 PV','beast':'관련 애니메이션','god-knows':'특별 애니메이션','play-on':'스튜디오 라이브','champion':'게임 플레이 프리뷰'})[r.id] || '뮤직비디오';
    return '<section class="releaseVideo"><h3>'+label+'</h3>' + clips.map(function(pair){
      var id=pair[0], text=esc(pair[1]), channel=id==='Slk45QZsn0M'?'@NevernesstoEvernessJP':'@NTE_KO';
      var frame='<span class="clipFrame"><img loading="lazy" alt="" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/'+id+'/hqdefault.jpg"><i>'+PLS_IC.play+'</i></span>';
      var url=ytUrl(id), link=' href="'+url+'" target="_blank" rel="noopener noreferrer"';
      return '<a class="clipLink"'+link+' aria-label="'+text+' YouTube에서 보기">'+frame+'<span class="clipCaption"><b>'+text+'</b>↗</span><small>YouTube · '+channel+'</small></a>';
    }).join('')+'</section>';
  }
  function plsRelHtml(r,likes) {
    var sec=r.tr.reduce(function(n,t){return n+t.s;},0);
    var time=r.tr.every(function(t){return t.s;}) ? '<span>'+Math.floor(sec/60)+'분 '+sec%60+'초</span>' : '';
    var credit=Array.from(new Set(r.tr.map(function(t){return t.a;}).filter(Boolean))).join(', ');
    var people=r.kind==='ep' ? r.who.map(function(c){return '<a href="'+esc(charHash(c))+'">'+plsFace(c)+esc(c.name)+'</a>';}).join('') : '';
    var clips=plsClips(r), intro=PLS_INTRO[r.id] || plsNames(r)+' · '+r.t;
    var actions=PLS_PLAY && plsQueue([r]).length ? '<div class="releaseActions"><button class="pls-relplay" data-pls="rel" data-v="'+esc(r.id)+'">'+PLS_IC.play+'전체 재생</button>'+plsChip('shuffle','1','셔플')+'</div>' : '';
    return '<article class="release pls-rel" data-k="'+esc(r.id)+'" style="--tint:'+(PLS_TONES[r.id]||216)+'">'+
      '<div class="releaseHero"><div class="recordCase"><div class="vinyl" aria-hidden="true">'+plsImage(r)+'</div><span class="cover">'+plsImage(r)+'</span></div>'+
      '<div class="releaseData"><div class="releaseTag">'+esc(PLS_KIND[r.kind])+'</div><h3 class="pls-name">'+esc(r.ko||r.t)+'</h3>'+
      (r.ko?'<div class="originalTitle">'+esc(r.t)+'</div>':'')+
      '<div class="credits"><strong>'+(people||'NTE10AM')+'</strong>'+(credit?'<span>'+esc(credit)+'</span>':'')+'</div>'+
      '<div class="releaseMeta">'+(r.d?'<time>'+esc(r.d.replace(/-/g,'.'))+' 발매</time>':'')+'<span>'+r.tr.length+'곡</span>'+time+'</div>'+actions+'</div></div>'+
      '<div class="releaseGrid '+(clips?'':'noMovie')+'"><div class="releaseLeft"><section><h3>수록곡 <small>'+String(r.tr.length).padStart(2,'0')+'</small></h3>'+plsRows([r],likes,true)+'</section>'+
      '<section class="releaseAbout"><h3>앨범 소개</h3><p>'+esc(intro)+'</p></section></div>'+clips+'</div></article>';
  }
  function plsRows(rels,likes,detail) {
    var n=0;
    return '<ol class="pls-tracks">'+rels.map(function(r){
      return r.tr.map(function(t){return plsTrackHtml(t,++n,likes,detail?null:r);}).join('');
    }).join('')+'</ol>';
  }
  function plsDay(){return Math.floor((Date.now()+32400000)/86400000);}
  function plsPicks(rels,day) {
    var seed=day^0x76abc3;
    function choose(max){
      seed=(seed+0x6d2b79f5)|0;
      var x=Math.imul(seed^(seed>>>15),1|seed);
      x^=x+Math.imul(x^(x>>>7),x|61);
      return Math.floor(((x^(x>>>14))>>>0)/4294967296*max);
    }
    var pool=rels.map(function(r){return {r:r,tracks:r.tr.filter(function(t){return !t.inst&&(t.y||t.mv);})};}).filter(function(x){return x.tracks.length;});
    var picks=[];
    while(pool.length && picks.length<5){
      var item=pool.splice(choose(pool.length),1)[0];
      picks.push({r:item.r,t:item.tracks[choose(item.tracks.length)]});
    }
    var ep=picks.findIndex(function(p){return p.r.kind==='ep';});
    if(ep>0)picks.unshift(picks.splice(ep,1)[0]);
    return picks;
  }
  function plsHero(){
    if(!PLS.picks.length)return '';
    var i=PLS.pick, p=PLS.picks[i], r=p.r, t=p.t;
    var c=r.kind==='ep' && (r.who.find(function(item){return r.id==='letters-to-me'&&item.name==='우미츠키';})||r.who[0]);
    var fit=c && PLS_FIT[c.name], src=fit && cardThumb(c,c.listImage||c.image);
    var pic=src?'<img class="pls-cut" style="--eye-x:'+(-fit[0]/3)+'%;--eye-y:'+(-fit[1]/4)+'%;--zoom:'+fit[2]+'" src="'+esc(src)+'" alt="">':'<span class="pls-sq">'+plsImage(r)+'</span>';
    var action=PLS_PLAY?'button data-pls="pick" data-v="'+esc(t.key)+'"':'a target="_blank" rel="noopener noreferrer" href="'+ytUrl(t.y||t.mv)+'"';
    return '<'+action+' class="pls-feature" style="--hue:'+(PLS_TONES[r.id]||216)+'">'+pic+
      '<span class="pls-tag">PICK OF THE DAY</span><span class="pls-featureTitle"><b class="'+(t.t.length>12?'long':'')+'">'+esc(t.t.replace(' (이환 Cover ver.)',''))+'</b><span>'+PLS_IC.play+esc(c?c.name+' EP':t.a||PLS_KIND[r.kind])+'</span></span></'+(PLS_PLAY?'button':'a')+'>';
  }
  function plsDaily(){
    if(!PLS.picks.length)return '';
    return '<section class="pls-daily" aria-label="오늘의 추천"><div class="pls-frame">'+plsHero()+'</div><div class="pls-dots">'+
      PLS.picks.map(function(p,i){return '<button data-pls="slot" data-v="'+i+'" aria-label="'+esc(p.t.t)+'" aria-pressed="'+(i===PLS.pick)+'"></button>';}).join('')+
      '</div><div class="pls-arrows"><button data-pls="step" data-v="-1" aria-label="이전 추천">‹</button><span class="pls-number"></span><button data-pls="step" data-v="1" aria-label="다음 추천">›</button><button data-pls="hold" aria-label="추천 자동 넘김" aria-pressed="'+!PLS.hold+'">'+(PLS.hold?'▶':'Ⅱ')+'</button></div></section>';
  }
  function plsSlide(i,dir){
    var box=$('pls-box').querySelector('.pls-daily');
    if(!box||!PLS.picks.length)return;
    var count=PLS.picks.length;
    PLS.pick=(i+count)%count;
    PLS.next=Date.now()+5200;
    var frame=box.querySelector('.pls-frame');
    if(dir){
      frame.innerHTML=plsHero();
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)frame.animate([{transform:'translateX('+(dir*70)+'%)',opacity:0},{transform:'translateX(0)',opacity:1}],{duration:480,easing:'cubic-bezier(.22,.68,.28,1)'});
    }
    box.querySelectorAll('.pls-dots button').forEach(function(b,j){b.setAttribute('aria-pressed',j===PLS.pick);});
    box.querySelector('.pls-number').textContent='0'+(PLS.pick+1)+' / 0'+count;
    plsPickState();
  }
  function plsPickState(){
    var button=$('pls-box').querySelector('[data-pls="pick"]');
    if(button)button.classList.toggle('playing',button.dataset.v===queueKey()&&!isPaused());
  }
  function plsTick(){
    if($('playlist-view').hidden){clearInterval(PLS.timer);PLS.timer=null;return;}
    if(document.hidden)return;
    if(PLS.day!==plsDay()){PLS.pick=0;plsList();return;}
    var box=$('pls-box').querySelector('.pls-daily');
    if(!box||PLS.hold||PLS.swipe||box.querySelector(':focus-visible')||box.getBoundingClientRect().bottom<0)return;
    if(Date.now()>=PLS.next)plsSlide(PLS.pick+1,1);
  }
  function plsChip(act,v,txt){return '<button type="button" data-pls="'+act+'" data-v="'+esc(String(v))+'">'+txt+'</button>';}
  function plsBuild(){
    var kinds=['all'].concat(Object.keys(PLS_KIND));
    var box=$('pls-box');
    PLS.view='home';PLS.shelf=0;PLS.pick=0;
    PLS.hold=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    PLS.recent=[];
    try{PLS.recent=JSON.parse(load_('plsRecent')||'[]');if(!Array.isArray(PLS.recent))PLS.recent=[];}catch(e){}
    box.innerHTML='<div class="pls-side"><button data-pls="page" data-v="home" class="pls-brand">◉  NTE <i>Music</i></button>'+
      '<div class="pls-nav">'+[['home','둘러보기'],['songs','전체 곡'],['albums','앨범'],['likes','좋아요'],['recent','최근 들은 곡']].map(function(item){return plsChip('page',item[0],item[1]);}).join('')+'</div>'+
      '<div class="pls-people"></div></div>'+
      '<div class="pls-feed"><div class="pls-top"><div class="pls-heading"></div>'+
      '<input type="search" id="pls-q" placeholder="곡, 앨범, 캐릭터 검색" aria-label="노래 찾기" autocomplete="off"></div>'+
      '<div class="pls-first"></div><div class="pls-body"><div class="pls-main">'+
      '<div class="pls-bar"><h3></h3><p class="pls-sum" id="pls-sum" role="status"></p>'+(PLS_PLAY?'<div class="pls-acts"><button data-pls="all">▶　전체 재생</button>'+plsChip('shuffle','1','셔플')+'</div>':'')+'</div>'+
      '<div class="pls-tools"><div role="group" aria-label="분류">'+kinds.map(function(k){return plsChip('kind',k,k==='all'?'전체':PLS_KIND[k]);}).join('')+'</div>'+
      '<div role="group" aria-label="보기">'+plsChip('like','1','좋아요')+plsChip('inst','1','반주곡 포함')+plsChip('sort','new','최신순')+plsChip('sort','old','오래된순')+'</div></div>'+
      (PLS_PLAY ? '' : '<p class="pls-note">여기에서는 바로 재생할 수 없어서 유튜브로 열려요. <a href="https://nteworld.cloud/#Playlist" target="_blank" rel="noopener noreferrer">nteworld.cloud</a> 에서는 이어서 들을 수 있어요.</p>') +
      '<div class="pls-list" id="pls-list"></div></div><div class="pls-themes"></div></div>'+
      '<p class="pls-links">공식 음원(NTE10AM): <a href="https://music.youtube.com/channel/UCSCFh5RDT1SI2Ko7t6o9Nrg" target="_blank" rel="noopener noreferrer">YouTube Music</a> · <a href="https://music.apple.com/us/artist/nte10am/1893624083" target="_blank" rel="noopener noreferrer">Apple Music</a> · <a href="https://open.spotify.com/artist/6cnMOkdJ13TeD0z4kNLP6n" target="_blank" rel="noopener noreferrer">Spotify</a></p></div>';
    $('pls-q').value=PLS.q;
    $('pls-q').addEventListener('input',function(){
      if(PLS.album){PLS.album='';history.replaceState(null,'',location.href);}
      PLS.q=this.value;plsList();
    });
    box.addEventListener('click',plsClick);
    box.addEventListener('pointerdown',function(e){if(e.target.closest('.pls-feature'))PLS.swipe=[e.clientX,e.clientY];});
    window.addEventListener('pointercancel',function(){PLS.swipe=null;});
    window.addEventListener('pointerup',function(e){
      if(!PLS.swipe)return;
      var dx=e.clientX-PLS.swipe[0],dy=e.clientY-PLS.swipe[1];PLS.swipe=null;
      if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){PLS.block=Date.now()+400;plsSlide(PLS.pick-Math.sign(dx),-Math.sign(dx));}
    });
    window.addEventListener('popstate',function(){
      if(rtInner(location.hash)!=='playlist'||$('playlist-view').hidden)return;
      PLS.album=history.state?.plsAlbum||'';plsList();
      if(!PLS.album)requestAnimationFrame(function(){window.scrollTo(0,PLS.scroll||0);});
    });
    PLS.built=true;
  }
  function plsSidebar(all){
    var chars=new Map();
    all.filter(function(r){return r.kind==='ep';}).forEach(function(r){r.who.forEach(function(c){chars.set(c.name,c);});});
    var group=$('pls-box').querySelector('.pls-people'), oldLeft=group.scrollLeft;
    group.innerHTML='<h4>캐릭터별 EP</h4>'+Array.from(chars.values()).map(function(c){
      return plsChip('who',c.name,plsFace(c)+'<span>'+esc(c.name)+'</span>');
    }).join('');
    group.scrollLeft=oldLeft;
  }
  function plsList(){
    var likes=plsLikes(), all=plsReleases(window.NTE_SONGS,store);
    var root=$('pls-box'), find=function(s){return root.querySelector(s);};
    var album=all.find(function(r){return r.id===PLS.album;});
    var home=!album&&PLS.view==='home'&&!PLS.q;
    var recent=PLS.view==='recent';
    PLS.day=plsDay();PLS.picks=plsPicks(all,PLS.day);
    if(PLS.pick>=PLS.picks.length)PLS.pick=0;
    plsSidebar(all);
    var matches=PLS.who?all.filter(function(r){return r.kind==='ep'&&r.who.some(function(c){return c.name===PLS.who;});}):all;
    var filtered=plsFilter(matches,PLS,likes);
    if(recent){
      var lookup=new Map();
      filtered.forEach(function(r){r.tr.forEach(function(t){lookup.set(t.key,Object.assign({},r,{tr:[t]}));});});
      filtered=PLS.recent.map(function(k){return lookup.get(k);}).filter(Boolean);
    }
    PLS.shown=album?[album]:filtered;
    var n=PLS.shown.reduce(function(a,r){return a+r.tr.length;},0);
    root.classList.toggle('is-home',home);
    root.classList.toggle('is-album',!!album);
    var albums=PLS.view==='albums';
    var titles={home:'최신 곡',songs:'전체 곡',albums:'앨범',recent:'최근 들은 곡',likes:'좋아요',who:PLS.who+'의 음악'};
    find('.pls-heading').innerHTML=album?'<button data-pls="return">‹　앨범 상세</button>':'플레이리스트';
    find('.pls-bar h3').textContent=PLS.q?'검색 결과':titles[PLS.view];
    $('pls-sum').textContent=albums?filtered.length+'장':n+'곡';
    var sorted=plsFilter(all,{kind:'all',sort:'new'},[]);
    var shelf=sorted.slice(PLS.shelf).concat(sorted.slice(0,PLS.shelf)).slice(0,4);
    find('.pls-first').innerHTML=home?'<section class="pls-latest"><div class="pls-rowhead"><h3>최신 앨범</h3><button data-pls="shelf" data-v="-1" aria-label="이전 앨범">‹</button><button data-pls="shelf" data-v="1" aria-label="다음 앨범">›</button></div><div class="pls-cards">'+shelf.map(plsCard).join('')+'</div></section>'+plsDaily():'';
    find('.pls-themes').innerHTML=home?'<div class="pls-rowhead"><h3>테마곡</h3><button data-pls="themes">전체 보기 ›</button></div><div>'+sorted.filter(function(r){return r.kind==='theme';}).map(plsCard).join('')+'</div>':'';
    $('pls-list').innerHTML=album?plsRelHtml(album,likes):n?(albums?'<div class="pls-cards">'+filtered.map(plsCard).join('')+'</div>':plsRows(filtered,likes,false)):'<p class="pt-empty">'+(PLS.like&&!likes.length?'아직 좋아요한 곡이 없어요.':recent?'최근 들은 곡이 없어요.':'검색어나 분류를 바꿔 보세요.')+'</p>';
    if(home)plsSlide(PLS.pick,0);
    root.querySelectorAll('[data-pls]').forEach(function(b){
      var a=b.dataset.pls,v=b.dataset.v,on=a==='kind'?PLS.kind===v:a==='sort'?PLS.sort===v:a==='like'?PLS.like:a==='inst'?PLS.inst:a==='page'?v===(album?'albums':PLS.view):a==='who'?!album&&v===PLS.who:null;
      if(on!==null){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);}
      if(a==='all'||a==='shuffle')b.disabled=!n;
    });
    PLS.mark=null;plsSync();
  }
  function plsNavigate(a,v,b){
    if(a==='page'||a==='who'||a==='themes'){
      if(PLS.album)history.replaceState(null,'',location.href);
      PLS.view=a==='page'?v:a==='who'?'who':'songs';
      PLS.album='';PLS.who=a==='who'?v:'';
      PLS.kind=a==='themes'?'theme':'all';PLS.like=v==='likes';PLS.inst=PLS.like||v==='recent';PLS.sort='new';
      $('pls-q').value=PLS.q='';plsList();window.scrollTo(0,0);
    }else if(a==='album'){
      PLS.scroll=window.scrollY;PLS.album=v;history.pushState({plsAlbum:v},'',location.href);
      plsList();window.scrollTo(0,0);$('pls-box').querySelector('[data-pls="return"]').focus({preventScroll:true});
    }else if(a==='return'){history.back();}
    else if(a==='shelf'){var count=plsReleases(window.NTE_SONGS,store).length;PLS.shelf=(PLS.shelf+Number(v)+count)%count;plsList();}
    else if(a==='slot')plsSlide(Number(v),Number(v)>=PLS.pick?1:-1);
    else if(a==='step')plsSlide(PLS.pick+Number(v),Number(v));
    else if(a==='hold'){PLS.hold=!PLS.hold;b.setAttribute('aria-pressed',!PLS.hold);b.textContent=PLS.hold?'▶':'Ⅱ';PLS.next=Date.now()+5200;}
    else if(a==='pick'){
      if(Date.now()<PLS.block)return true;
      if(queueKey()===v)playerToggle();
      else playerQueue(plsQueue(PLS.picks.map(function(p){return {t:p.r.t,tr:[p.t]};})),PLS.pick);
    }else return false;
    return true;
  }
  function plsRender() {
    if (!PLS.built) plsBuild();
    PLS.album=history.state?.plsAlbum||'';
    if (!PLS.timer) PLS.timer=setInterval(plsTick,500);
    if (PLS_PLAY) loadYT(function () {});   // 첫 곡을 눌렀을 때 바로 이어지도록 재생기를 미리 불러 둬요
    plsList();
  }
  function plsClick(e) {
    var b = e.target.closest('[data-pls]'); if (!b) return;
    var a = b.getAttribute('data-pls'), v = b.getAttribute('data-v'), q;
    if (plsNavigate(a,v,b)) return;
    if (a === 'kind') { PLS.kind = v; plsList(); }
    else if (a === 'sort') { PLS.sort = v; plsList(); }
    else if (a === 'like') { PLS.like = !PLS.like; if (PLS.view==='likes') PLS.view='songs'; plsList(); }
    else if (a === 'inst') { PLS.inst = !PLS.inst; plsList(); }
    else if (a === 'fav') { b.setAttribute('aria-pressed', plsLikeToggle(v)); if (PLS.like && !PLS.album) plsList(); }
    else if (a === 'mv') openVideo('yt', v, b.getAttribute('data-t'));
    else if (a === 'play') {
      if (queueKey() === v) { playerToggle(); return; }   // 지금 곡을 다시 누르면 일시정지·이어 듣기
      q = plsQueue(PLS.shown); playerQueue(q, Math.max(0, q.findIndex(function (t) { return t.key === v; })));
    }
    else if (a === 'rel') { q = plsQueue(PLS.shown.filter(function (r) { return r.id === v; })); if (q.length) playerQueue(q, 0); }
    else if (a === 'all' || a === 'shuffle') { q = plsQueue(PLS.shown); if (q.length) playerQueue(a === 'all' ? q : plsShuffle(q), 0); }
  }
  // 플레이어가 곡을 바꾸거나 멈출 때마다 불러요(바뀐 게 없으면 바로 끝나요)
  function plsSync() {
    if (!PLS.built || $('playlist-view').hidden) return;
    var key = queueKey(), on = !!key && !isPaused(), mark = key + '|' + on;
    if(on && PLS.recent[0]!==key){
      PLS.recent=[key].concat(PLS.recent.filter(function(k){return k!==key;})).slice(0,60);
      try{store_('plsRecent',JSON.stringify(PLS.recent));}catch(e){}
    }
    plsPickState();
    if (mark === PLS.mark) return; PLS.mark = mark;
    $('pls-list').querySelectorAll('.pls-tr').forEach(function (li) {
      var cur = !!key && li.getAttribute('data-k') === key, b = li.querySelector('button.pls-play');
      li.classList.toggle('on', cur); li.classList.toggle('playing', cur && on);
      if (cur) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
      if (b) b.setAttribute('aria-label', b.querySelector('b').textContent + (cur && on ? ' 일시정지' : ' 재생'));
    });
  }
