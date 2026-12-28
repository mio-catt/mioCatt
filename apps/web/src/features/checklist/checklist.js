  function mountChecklist(){
    const host=document.getElementById("checklist-root");
    if(host.shadowRoot)return;
    const root=host.attachShadow({mode:"open"});
    root.append(document.getElementById("checklist-template").content.cloneNode(true));
    // 체크 기록의 키는 원래 주기 번호와 항목 순서에 따라 정해지므로 새 항목은 각 배열 끝에 추가한다.
    const lists=[
  [
    "매일",
    "매일 오전 5시 · 자연 회복과 개별 대기시간은 별도",
    [
      [
        "탐색 안내서 활약도 100",
        "일일 과제를 골라 완료하고 단계별 환석 받기",
        1
      ],
      [
        "본성 픽셀 사용",
        "키우는 캐릭터의 돌파·스킬·아크·드라이브 재료부터 파밍. 자연 회복분은 하루 240",
        1
      ],
      [
        "출석·우편·이벤트",
        "접속 보상, 일일 이벤트 미션과 만료 임박 우편 확인. 월정액 이용자는 당일 보상도 받기",
        1
      ],
      [
        "시즌 패스 일일 임무",
        "달성한 임무 경험치와 패스 레벨 보상 수령",
        1
      ],
      [
        "별미 카페",
        "매출 회수, 재고 채우기, 운영 상태와 점장 특제 확인"
      ],
      [
        "자택 이상 가구",
        "일괄 수령 후 나무 상자 등 상호작용이 남은 가구 확인"
      ],
      [
        "인연 선물",
        "선물 가능 횟수 확인 후 인연을 올릴 캐릭터부터 주기"
      ],
      [
        "도시 산책·영화관",
        "오늘의 데이트와 영화 관람 호감도 보상 확인"
      ],
      [
        "민트 사무실",
        "민트 인연 7레벨을 달성했다면 호감도 대화 2회"
      ],
      [
        "일로이·링코·치즈",
        "보유한 경우 동물 쓰다듬기 3회, 콜라주 제작 최대 3회, 치즈 강공으로 폰즈 수집"
      ],
      [
        "나쿠펜다의 연못·복나무",
        "연못에 소원을 빌고 저녁에는 복나무 명패 확인. 복나무는 재사용 시간 확인"
      ],
      [
        "마녀의 집",
        "점술에서 일화·축복·보물찾기 확인"
      ],
      [
        "999일 야화",
        "단추 상점에서 필요한 이성질 유닛 교환 확인"
      ],
      [
        "베이글",
        "게시물 조회 5회, 좋아요 3회, 댓글 3회로 좋아요잼 챙기기"
      ],
      [
        "낚시·어획물 시장",
        "오늘의 추천 어종과 판매 조건 확인"
      ],
      [
        "지도 순회",
        "수갑 표시 단속 활동, 시민 분실물 반환, 필요한 필드 재료와 상점 재고 확인"
      ]
    ]
  ],
  [
    "주간",
    "매주 월요일 오전 5시 · 개별 콘텐츠의 마감 표기 우선",
    [
      [
        "이상 순례 보상 3회",
        "육성 중인 캐릭터에게 필요한 주간 보스 재료부터 받기",
        1
      ],
      [
        "도시 활력제 소진",
        "배달·낚시·점장 특제 등 원하는 도시 일상에 나눠 쓰기",
        1
      ],
      [
        "시즌 패스 주간 임무",
        "남은 목표와 주간 경험치, 미수령 보상 확인",
        1
      ],
      [
        "특수 시내 배송",
        "우편함에서 활력제 없이 진행할 수 있는 특수 배송 찾기"
      ],
      [
        "마몬·집사",
        "자택 마몬의 폰즈 던전과 집사 소탕 잔여 횟수 확인"
      ],
      [
        "주거지 수익",
        "몽몽솜과 햄스터볼 보상, 들녘의 별장 수확물, 에이본 기숙사 옆 창고 확인"
      ],
      [
        "에비스 경매장·주간 상점",
        "필요한 가구와 성장 재료를 골라 입찰·교환"
      ],
      [
        "배구 스타 주간 리그",
        "주간 리그 보상 확인. 지원금은 격주 통합 한도에 포함"
      ],
      [
        "필드 수집",
        "단자부로의 장난 회수, 금고 순회, DSD 매장 보상 확인"
      ]
    ]
  ],
  [
    "격주",
    "타이쿤과 궤도 너머는 마감일이 다릅니다",
    [
      [
        "타이쿤 프로젝트 지원금",
        "격주 월요일 오전 6시 기준. 핑크퍼스를 털어라·배구 스타 주간 리그·땅땅땅 방치 수익의 합계 확인. 기본 100만 폰즈에 푸카 단계 보너스가 더해짐",
        1
      ],
      [
        "궤도 너머",
        "격주 목요일 오전 6시 기준. 이번 고리의 도전 목표와 단계별 보상 수령 확인",
        1
      ]
    ]
  ],
  [
    "월간",
    "매월 1일 오전 5시 · 한정 재고 우선",
    [
      [
        "마켓 교환 뽑기권",
        "방향치 기물로 교환할 수 있는 한정·상시 보드와 아크 모집권 재고 확인",
        1
      ],
      [
        "마켓 교환 나머지 재고",
        "여유 재화로 필요한 폰즈·호감도 아이템·성장 재료 교환"
      ]
    ]
  ],
  [
    "시즌",
    "버전이나 이벤트마다 다릅니다. 진행 중인 항목만 확인하세요",
    [
      [
        "시즌 패스 마감",
        "시즌 임무와 레벨별 미수령 보상 확인",
        1
      ],
      [
        "기간 한정 전투",
        "과거의 잔상·이상 결투 등 진행 중인 도전의 점수와 누적 보상 확인",
        1
      ],
      [
        "이벤트 상점·헌터 거래소",
        "마감 시간이 표시된 재화와 교환 품목부터 확인",
        1
      ],
      [
        "기간 한정 출석·미니게임",
        "7일 출석, 기간 임무, 도시 이벤트와 추가 보상 행사 확인"
      ],
      [
        "캐릭터 체험·동행",
        "진행 중인 체험과 동행 임무 완료 보상 확인"
      ],
      [
        "웹 이벤트·교환 코드",
        "공식 이벤트 참여 후 우편 수령, 만료 전 쿠폰 등록"
      ]
    ]
  ],
  [
    "상시",
    "한 번만 받거나 진행도에 따라 열리는 보상",
    [
      [
        "스토리·의뢰",
        "메인, 번외, 이상 의뢰, 조사와 숨겨진 일화"
      ],
      [
        "지역 탐색",
        "상자·퍼즐·수집물과 지역별 달성 보상"
      ],
      [
        "계정 성장",
        "탐색 안내서 누적 목표, 튜토리얼, 업적, 도감"
      ],
      [
        "도시 타이쿤",
        "도시 일상 최초 기록 및 단계 보상, 가구 컬렉션 등록"
      ],
      [
        "인연·개인 콘텐츠",
        "캐릭터별 인연 단계, 초대, 관련 스토리 보상"
      ],
      [
        "미니게임 누적 보상",
        "999일 야화 진룡의 시련과 단추 상점, 베이글 누적 우편 확인"
      ],
      [
        "기타 해금 보상",
        "푸카 멤버십·파라다이스 골드 카드 단계, 보유 차량 클럽 혜택, 공식 계정 연동 보상 확인"
      ]
    ]
  ]
];
function validRecord(d){
 if(!d||d.format!=='nte-checklist-v1'||!Array.isArray(d.versions)||!d.versions.length||
 !d.versions.every(v=>typeof v==='string'&&/^[0-9]{1,2}\.[0-9]{1,2}$/.test(v))||
 !d.marked||typeof d.marked!=='object'||Array.isArray(d.marked))return false;
 return Object.entries(d.marked).every(([id,value])=>typeof value==='boolean'&&
 /^(?:0-(?:[0-9]|1[0-5])|1-[0-8]|[23]-[01]|4-[0-5]|5-[0-6]|v[0-9]{1,2}\.[0-9]{1,2}-[0-5])$/.test(id));
}
const $=id=>root.getElementById(id);
$('mascot').src=MT_ART;
const paths={
 all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 day:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19',
 week:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 15l2.5 2.5L16 13',
 two:'M3 10a9 9 0 0 1 15-4l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 4l-3-3m0 6v-6h6',
 month:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 14h.1M12 14h.1M16 14h.1M8 17h.1M12 17h.1',
 version:'M3 3h9l10 10-9 9L3 12ZM8.5 8a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0',
 always:'M12 12C8 5 2 6 2 12s6 7 10 0 10-6 10 0-6 7-10 0Z',
 star:'M12 2l3 6.3 7 .9-5.1 5 1.35 7-6.25-3.4-6.25 3.4 1.35-7-5.1-5 7-.9Z',
 left:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM7.5 12l3 3L17 9',
 down:'M6 9l6 6 6-6',reset:'M3 11a9 9 0 1 0 2.5-5L3 9M3 3v6h6',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11'
};
const icon=name=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
const storage='nte-checklist-local-1';
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function statusText(message,error=false){
 $('state').textContent=message;$('state').classList.toggle('error',error)
}
const marked=read(storage,{}),versions=read(storage+'-versions',['1.6']);
function snapshot(){return {format:'nte-checklist-v1',marked,versions}}
function backupFileName(){
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return '체크리스트 백업본 ('+date+').json';
}
let diskHandle=null,writing=Promise.resolve(),pending=0;
function save(key,value){
 try{localStorage.setItem(key,JSON.stringify(value))}
 catch{statusText('브라우저 저장 실패 · 백업을 받아 주세요.',true)}
 if(diskHandle)writeBackup();
}
function writeBackup(){
 const file=diskHandle;
 const payload=JSON.stringify(snapshot(),null,2);
 pending++;
 statusText('파일에 저장 중…');
 writing=writing.then(async()=>{
  const stream=await file.createWritable();
  await stream.write(payload);
  await stream.close();
  if(pending===1)statusText('파일 저장 완료 · 이 페이지를 닫으면 연결이 끝나요.');
 }).catch(()=>{
  diskHandle=null;
  $('disk').textContent='파일 자동 저장 연결';
  statusText('파일 저장 실패 · 백업을 받아 주세요.',true);
 }).finally(()=>pending--);
}
if(typeof window.showSaveFilePicker==='function'&&window.isSecureContext&&!window.claude){
 $('disk').hidden=false;
 $('disk').onclick=async()=>{
  if(pending)return;
  if(diskHandle){
   diskHandle=null;
   $('disk').textContent='파일 자동 저장 연결';
   statusText('자동 저장 연결을 해제했어요. 이전 파일은 유지돼요.');
   return;
  }
  try{
   diskHandle=await window.showSaveFilePicker({suggestedName:backupFileName(),types:[{description:'체크리스트 백업',accept:{'application/json':['.json']}}]});
   $('disk').textContent='파일 자동 저장 해제';
   writeBackup();
  }catch(e){if(e.name!=='AbortError')statusText('파일에 연결할 수 없어요. 백업 받기를 이용해 주세요.',true)}
 };
 window.addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=''}});
}

let version=versions.at(-1),period=-1,alpha=false,core=false,left=false,query='';
const names=['일간','주간','격주','월간','버전별','상시'];
const icons=['day','week','two','month','version','always'];
const desc=['매일 오전 5시 초기화 · 자연 회복은 별도','매주 월요일 오전 5시 초기화','타이쿤은 격주 월요일, 궤도 너머는 격주 목요일 오전 6시','매월 1일 오전 5시 초기화','진행 중인 이벤트와 버전 마감 보상을 확인하세요.','진행도에 따라 열리는 보상과 최초 보상'];
const cmp=new Intl.Collator('ko-KR',{numeric:true,ignorePunctuation:true});
const groups=lists.map(([, ,items],i)=>items.map(([title,info,important],j)=>({
 title,info,important,i,get id(){return i===4&&version!=='1.6'?'v'+version+'-'+j:i+'-'+j}
})).sort((a,b)=>cmp.compare(a.title,b.title)));
const all=groups.flat(),done=rows=>rows.filter(r=>marked[r.id]).length;
// 아티팩트 안에서는 <a download>·confirm·alert 가 동작하지 않아서, 저장은 downloads 기능으로 하고 확인은 화면 안에서 받아요.
const saver=window.claude&&window.claude.use?window.claude.use('downloads').catch(()=>null):null;
async function saveInClaude(){
 const downloads=await saver;
 if(!downloads){statusText('여기서는 파일을 저장할 수 없어요. 홈페이지(nteworld.cloud)에서 백업해 주세요.',true);return}
 try{
  await downloads.save({filename:backupFileName(),data:JSON.stringify(snapshot(),null,2)});
  statusText('백업 파일을 저장했어요.');
 }catch(e){
  if(e&&e.code==='declined')statusText('백업 저장을 취소했어요.');
  else if(e&&e.code==='rate_limited')statusText('잠시 후 다시 눌러 주세요.',true);
  else statusText('여기서는 파일을 저장할 수 없어요. 홈페이지(nteworld.cloud)에서 백업해 주세요.',true);
 }
}
function askImport(){
 const text='백업의 체크 기록을 현재 기록에 추가할까요? 기존 체크는 유지돼요.';
 if(!window.claude)return Promise.resolve(confirm(text));
 return new Promise(done=>{
  root.querySelector('.ck-ask')?.remove();
  const box=document.createElement('div'),p=document.createElement('p'),row=document.createElement('div');
  box.className='ck-ask';box.setAttribute('role','group');box.setAttribute('aria-label',text);
  p.textContent=text;row.className='backups';
  for(const [label,yes] of [['추가',true],['취소',false]]){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onclick=()=>{box.remove();done(yes)};row.append(b);
  }
  box.append(p,row);$('import').parentNode.after(box);row.firstChild.focus();
 });
}
$('export').onclick=()=>{
 if(window.claude){saveInClaude();return}
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));
 a.download=backupFileName();
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
};
$('import').onclick=()=>$('backupFile').click();
$('backupFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 try{
  if(file.size>65536)throw Error('size');
  const incoming=JSON.parse(await file.text());
  if(!validRecord(incoming))throw Error('format');
  if(!await askImport())return;
  for(const [id,checked] of Object.entries(incoming.marked))if(checked)marked[id]=true;
  const joined=[...new Set([...versions,...incoming.versions])];
  version=incoming.versions.at(-1);
  versions.splice(0,versions.length,...joined.filter(v=>v!==version),version);
  save(storage,marked);save(storage+'-versions',versions);
  if(!diskHandle&&!$('state').classList.contains('error'))statusText('백업을 이 브라우저에 불러왔어요.');
  render();
 }catch{
  const text='이환 체크리스트에서 받은 JSON 백업 파일을 선택해 주세요.';
  if(window.claude)statusText(text,true);else alert(text);
 }
};
const folded=new Set();
const btn=(id,flag)=>$(id).setAttribute('aria-pressed',flag);
$('star').insertAdjacentHTML('afterbegin',icon('star'));
$('left').insertAdjacentHTML('afterbegin',icon('left'));
const nav=$('periods'),board=$('board');
const buttons=['전체',...names].map((label,n)=>{
 const el=document.createElement('button');
 el.innerHTML=icon(n?icons[n-1]:'all')+label+'<span class="num"></span>';
 el.onclick=()=>{period=n-1;alpha=false;folded.clear();render();if(innerWidth>850)window.scrollTo(0,0)};
 nav.append(el);return el;
});
function update(){
 const pct=Math.round(100*done(all)/all.length);
 $('pct').textContent=pct;root.querySelector('.meter div').style.width=pct+'%';
 buttons.forEach((el,n)=>{
  const rows=n?groups[n-1]:all;
  el.setAttribute('aria-pressed',period===n-1);
  el.querySelector('.num').textContent=done(rows)+' / '+rows.length;
 });
 for(const card of board.children)if(card.rows){
  const count=done(card.rows);
  card.querySelector('.num').textContent=count+' / '+card.rows.length;
  card.querySelector('.reset').disabled=!count;
 }
}
function clearRows(rows,label){
 const modal=$('confirm');
 $('prompt').textContent=label+' 체크 해제';
 $('explain').textContent='선택한 '+done(rows)+'개 항목의 체크를 해제할까요?';
 modal.returnValue='';
 modal.onclose=()=>{if(modal.returnValue!=='ok')return;rows.forEach(r=>delete marked[r.id]);save(storage,marked);render()};
 modal.showModal();
}
function section(index,rows){
 const title=index<0?'전체 가나다순':names[index];
 const card=document.createElement('article'),hasVersion=index===4||index===-1&&rows.some(r=>r.i===4);
 card.rows=rows;
 card.innerHTML='<div class="bar"><div><div class="section-title">'+icon(index<0?'list':icons[index])+'<h2>'+title+'</h2><span class="num"></span>'+
 (hasVersion?'<button class="ver" aria-label="버전 선택"><span></span>'+icon('down')+'</button>':'')+
 '</div><p>'+(index<0?'모든 주기의 숙제를 이름순으로 표시합니다.':desc[index])+
 '</p></div><div class="tools"><button class="reset" aria-label="'+title+' 체크 해제">'+icon('reset')+'<span>체크 해제</span></button><button class="fold">'+icon('down')+'</button></div></div><div class="tasks"></div>';
 if(hasVersion){card.querySelector('.ver span').textContent='Ver. '+version;card.querySelector('.ver').onclick=openVersion}
 const tasks=card.querySelector('.tasks'),fold=card.querySelector('.fold');
 const toggle=()=>{
  tasks.hidden=folded.has(index);card.classList.toggle('shut',tasks.hidden);
  fold.setAttribute('aria-expanded',!tasks.hidden);fold.setAttribute('aria-label',title+(tasks.hidden?' 펼치기':' 접기'));
 };
 fold.onclick=()=>{if(folded.has(index))folded.delete(index);else folded.add(index);toggle()};
 toggle();
 card.querySelector('.reset').onclick=()=>clearRows(rows,title);
 for(const item of rows){
  const row=document.createElement('label');row.className='task';
  row.innerHTML='<input type="checkbox"><span><span class="task-title">'+(index<0?'<span class="tag">'+names[item.i]+'</span>':'')+
  '<span class="name"></span>'+(item.important?'<span class="priority">'+icon('star')+'우선</span>':'')+'</span><small></small></span>';
  row.querySelector('.name').textContent=item.title;
  row.querySelector('small').textContent=item.info;
  const cb=row.firstChild;cb.checked=!!marked[item.id];
  cb.onchange=()=>{
   if(cb.checked)marked[item.id]=true;else delete marked[item.id];
   save(storage,marked);
   if(left)render();else update();
  };
  tasks.append(row)
 }
 board.append(card)
}
function render(){
 board.replaceChildren();
 btn('grouped',!alpha);btn('alpha',alpha);btn('star',core);btn('left',left);
 const visible=r=>(!core||r.important)&&(!left||!marked[r.id])&&(!query||(r.title+' '+r.info).toLowerCase().includes(query));
 if(alpha){
  const rows=all.filter(visible).sort((a,b)=>cmp.compare(a.title,b.title));
  if(rows.length)section(-1,rows);
 }else groups.forEach((group,i)=>{
  if(period!==-1&&period!==i)return;
  const rows=group.filter(visible);
  if(rows.length)section(i,rows);
 });
 if(!board.children.length){
  board.innerHTML='<article class="empty">'+(left&&!query&&!core?'남은 숙제가 없어요.':'조건에 맞는 숙제가 없어요.')+'<button>필터 해제</button></article>';
  board.querySelector('button').onclick=()=>{left=core=false;query=$('query').value='';render()};
 }
 update();
}
$('grouped').onclick=()=>{alpha=false;period=-1;folded.clear();render()};
$('alpha').onclick=()=>{alpha=true;period=-1;folded.clear();render()};
$('star').onclick=()=>{core=!core;folded.clear();render()};
$('left').onclick=()=>{left=!left;folded.clear();render()};
const releases=['1.6','1.5','1.4','1.3','1.2','1.1','1.0'];
function selectVersion(v){
 const custom=!releases.includes(v);
 $('versionInput').hidden=!custom;
 $('versionInput').value=v;
 for(const button of $('presets').children){
  button.setAttribute('aria-pressed',button.dataset.version===(custom?'':v));
 }
}
for(const v of [...releases,'']){
 const option=document.createElement('button');
 option.type='button';option.dataset.version=v;
 option.textContent=v||'직접 입력';
 if(v===releases[0])option.insertAdjacentHTML('beforeend','<small>현재</small>');
 option.onclick=()=>{
  selectVersion(v||(releases.includes(version)?'':version));
  if(!v)$('versionInput').focus();
 };
 $('presets').append(option);
}
function openVersion(){
 $('known').replaceChildren(...versions.map(v=>new Option(v,v)));
 selectVersion(version);$('edit').showModal();$('presets').querySelector('[aria-pressed=true]').focus();
}
$('stop').onclick=()=>$('edit').close();
$('edit').querySelector('form').onsubmit=e=>{
 e.preventDefault();version=$('versionInput').value;
 const old=versions.indexOf(version);if(old>=0)versions.splice(old,1);versions.push(version);
 save(storage+'-versions',versions);$('edit').close();render();
};
$('find').onclick=()=>{$('searchBar').hidden=false;$('query').focus()};
$('query').oninput=e=>{query=e.target.value.trim().toLowerCase();folded.clear();render()};
$('cancelSearch').onclick=()=>{$('searchBar').hidden=true;query=$('query').value='';render();$('find').focus()};
const mobile=matchMedia('(max-width:850px)');
function hint(){root.querySelector(mobile.matches?'.workspace':'aside').append($('note'))}
mobile.addEventListener('change',hint);hint();render();

  }
