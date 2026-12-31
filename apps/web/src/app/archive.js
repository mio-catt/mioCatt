  function setupArchive(){
    var titles={calendar:'CALENDAR',gallery:'GALLERY',partyhub:'PARTY BUILDER',party:'PARTY BOARD',karma:'KARMA',illusion:'ILLUSION',utilhub:'TOOLS',naps:'MAP',play:'MUSIC',pinkpus:'PINKPUS',checklist:'CHECKLIST',playlist:'PLAYLIST',updates:'UPDATES',notice:'NOTICE',pcontest:'CONTEST',customParty:'MY PARTY'};
    var groups={partyhub:['party','karma','illusion'],utilhub:['naps','play','pinkpus','checklist','playlist'],pcontest:['customParty']};
    var icons=[
      '<path d="M12 3l10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
      '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-42 12 12)"/><path d="M8 3a10 10 0 0 1 13 13M3 8a10 10 0 0 0 13 13"/>',
      '<path d="M12 2 2 12l10 10 10-10zM12 7l-5 5 5 5 5-5z"/>',
      '<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/>',
      '<path d="M9 17V5l12-3v12M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/>',
      '<path d="M6 18h11a4 4 0 0 0 0-8H8a3 3 0 0 1 0-6h9"/><circle cx="4" cy="18" r="2"/><path d="M15 1l3 3-3 3"/>',
      '<path d="M9 5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4M9 2h6v5H9zM7 13l3 3 6-6"/>',
      '<path d="M3 6h12M3 11h12M3 16h7M18 5v11"/><ellipse cx="15.5" cy="17.5" rx="2.5" ry="2"/><path d="M18 5l4 2"/>',
      '<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 5 5M17 5h4v2a5 5 0 0 1-5 5M12 14v6M7 21h10"/>'
    ];
    var n=0;
    Object.keys(groups).forEach(function(root){
      $(root+'-view').querySelectorAll('.ph-card').forEach(function(a,i){
        a.insertAdjacentHTML('afterbegin','<div class="arc-symbol"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n++]+'</svg><span>'+titles[groups[root][i]]+'</span></div>');
        a.insertAdjacentHTML('beforeend','<span class="arc-arrow" aria-hidden="true">↗</span>');
      });
    });
    Object.keys(titles).forEach(function(key){
      var section=$(key+'-view'),title=section.querySelector('h2'),parent=Object.keys(groups).find(function(p){return groups[p].includes(key);});
      section.classList.add('archive');
      var header=document.createElement('div');header.className='arc-head';title.before(header);header.appendChild(title);
      header.insertAdjacentHTML('beforeend','<span class="arc-en">'+titles[key]+'</span>');
      if(parent){
        var submenu=document.createElement('div');submenu.className='arc-sub';
        submenu.innerHTML='<a class="arc-back" href="'+rtHash(parent)+'">← '+TITLES[parent]+'</a>'+groups[parent].map(function(p){return '<a href="'+rtHash(p)+'"'+(key===p?' aria-current="page"':'')+'>'+TITLES[p]+'</a>';}).join('');
        header.after(submenu);
      }
    });
    function active(){
      var id=rtInner(location.hash).split('-')[0];
      var main=Object.keys(groups).find(function(k){return groups[k].includes(id);})||id;
      if(!$('detail-view').hidden)main='list';
      document.querySelectorAll('#site-nav a,#site-header a.nt-ic,.nt-sheet a').forEach(function(a){
        if(a.getAttribute('href')===rtHash(main))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
      });
    }
    window.addEventListener('hashchange',active);
    new MutationObserver(active).observe($('detail-view'),{attributes:true,attributeFilter:['hidden']});
    active();
  }
  // Character and gallery share the same skin viewer and original images.
  var skinButtons=[],skinPos=0;
  function skinControls(btn,title){
    var panel=$('vm-info'), gallery=!!btn.closest('#gal-box');
    if(!gallery)skinButtons=Array.from($('skins').querySelectorAll('[data-skin]')).filter(function(b){return !b.closest('[hidden]');});
    else skinButtons=[];
    skinPos=skinButtons.indexOf(btn);
    var chr=gallery?title.split(' · ')[0]:$('infobox').querySelector('.ib-name')?.textContent||'';
    var name=gallery?title.split(' · ').slice(1).join(' · ')||title:title;
    $('vm-title').textContent='스킨 상세';
    panel.insertAdjacentHTML('afterbegin','<div class="skin-head"><span>'+esc(chr)+'</span><h2>'+esc(name)+'</h2></div>');
    if(skinButtons.length>1)panel.insertAdjacentHTML('beforeend','<div class="skin-steps"><button type="button" data-skin-dir="-1" aria-label="이전 스킨">←</button><span>'+String(skinPos+1).padStart(2,'0')+' / '+String(skinButtons.length).padStart(2,'0')+'</span><button type="button" data-skin-dir="1" aria-label="다음 스킨">→</button></div>');
  }
  function skinMove(dir){
    if($('vmodal').hidden||!$('vm-wrap').classList.contains('skinm')||skinButtons.length<2)return;
    var b=skinButtons[(skinPos+dir+skinButtons.length)%skinButtons.length];
    openSkin(b,b.parentNode.querySelector('.vt')?.textContent||'');
    $('vm-info').querySelector('[data-skin-dir="'+dir+'"]')?.focus({preventScroll:true});
  }
  $('vm-info').addEventListener('click',function(e){var b=e.target.closest('[data-skin-dir]');if(b)skinMove(Number(b.dataset.skinDir));});
  document.addEventListener('keydown',function(e){if(!e.defaultPrevented && (e.key==='ArrowRight'||e.key==='ArrowLeft'))skinMove(e.key==='ArrowRight'?1:-1);});
  setupArchive();
