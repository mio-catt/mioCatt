  // Keep the original panels mounted so that the character's level controls and forms survive view changes.
  var bSections = [
    ['infobox','프로필'], ['elemap','에스퍼 사이클'], ['infosrc','기본 능력치'], ['arkbox','아크'], ['consolebox','콘솔'],
    ['mats','육성 재료'], ['ptsum','추천 조합'], ['media','영상'], ['skins','스킨'],
    ['awaken','각성'], ['skillbox','스킬'], ['filebox','파일·음성'], ['bond','인연'], ['cmtbox','코멘트']
  ];
  function setDetailView(key) {
    var bar=$('b-links'), layout=$('b-layout');
    if (!key || (key !== 'all' && !bSections.some(function(g){return g[0]===key && !$(key).hidden;}))) key='all';
    layout.dataset.view=key;
    bSections.forEach(function(g){
      $(g[0]).classList.toggle('b-filtered',key!=='all' && key!==g[0]);
    });
    bar.querySelectorAll('button').forEach(function(btn){
      btn.setAttribute('aria-pressed',String(btn.dataset.target===key));
    });
    if(key!=='all' && key!=='filebox') stopVoice();
    var video=layout.querySelector('video.aw-anim');
    if(video && !video.hidden){
      if(key!=='all' && key!=='awaken'){
        if(!video.paused){ video.dataset.resume='true'; video.pause(); }
      }else if(video.dataset.resume){ delete video.dataset.resume; video.play().catch(function(){}); }
    }
  }
  $('b-links').addEventListener('click',function(e){
    var button=e.target.closest('button[data-target]');
    if(button) setDetailView(button.dataset.target);
  });
  $('cm-jump').addEventListener('click',function(){setDetailView('cmtbox');},true);
  function detailSections(c) {
    var select=$('b-char'), layout=$('b-layout'), bar=$('b-links');
    bar.hidden=layout.hidden=select.parentElement.hidden=!c;
    if(!c){layout.dataset.view='all';return;}
    select.innerHTML=store.map(function(k){return '<option value="'+esc(k.id)+'">'+esc(k.name)+'</option>';}).join('');
    select.value=c.id;
    function go(i){var item=store[(i+store.length)%store.length]; if(item)location.hash=charHash(item);}
    select.onchange=function(){go(select.selectedIndex);};
    $('b-prev').onclick=function(){go(select.selectedIndex-1);};
    $('b-next').onclick=function(){go(select.selectedIndex+1);};
    bar.innerHTML=[['all','전체']].concat(bSections).filter(function(g){return g[0]==='all'|| !$(g[0]).hidden;}).map(function(g){
      return '<button type="button" data-target="'+g[0]+'" aria-controls="'+(g[0]==='all'?'b-layout':g[0])+'">'+g[1]+'</button>';
    }).join('');
    setDetailView(layout.dataset.view);
  }
