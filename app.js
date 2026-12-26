const API="https://pokeapi.co/api/v2";
const NAMES_CSV="https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv";
const $=s=>document.querySelector(s);
const input=$("#searchInput"), results=$("#results"), statusEl=$("#status");
let all=[], filtered=[], shown=0, deferredInstall=null, searchTimer, selectedType='', selectedInitial='', activeSort='name', typePokemonIds={}, activeDex='normal', megaPokemon=[], megaLoaded=false;
const PAGE=40;
let activeWorld="pokemon";
function setupWorldTabs(){
 const tabs=[...document.querySelectorAll(".world-tab")];
 const mainSections=[document.querySelector(".hero"),document.querySelector(".toolbar"),document.querySelector("#results"),document.querySelector("#sentinel")];
 const panel=$("#worldTestPanel");
 const catalogs=window.WORLD_CHARACTERS||{};
 let activeWorld="pokemon",activeGroup="전체",activeInitial="",activeMode="name";
 function openWorldColoring(item,world){
  const dlg=$("#detailDialog"),box=$("#detailContent");
  const id=world+"-"+item.name.replace(/[^a-zA-Z0-9가-힣]/g,"-");
  if(!item.image){
   box.innerHTML=`<div class="detail world-color-detail"><div class="detail-info"><div class="detail-art world-art-pending"><span>🚌</span></div><div class="detail-num">${catalogs[world].tag} · ${item.group}</div><h2>${item.name}</h2><div class="detail-genus">캐릭터는 목록에 추가됐어요. 공식 색칠 도안 이미지를 준비하고 있어요.</div></div><div class="world-art-notice">이미지 준비가 끝나면 색칠하기와 TV 전송을 사용할 수 있어요.</div></div>`;
   dlg.showModal();return;
  }
  box.innerHTML=`<div class="detail world-color-detail"><div class="detail-info"><div class="detail-art"><img src="${item.image}" alt="${item.name}"></div><div class="detail-num">${catalogs[world].tag} · ${item.group}</div><h2>${item.name}</h2><div class="detail-genus">공식 캐릭터 이미지로 만든 색칠 도안</div></div><div class="practice"><section class="coloring" id="worldColoring"></section></div></div>`;
  dlg.showModal();
  setupColoring($("#worldColoring"),item.image,item.name,id);
 }
 const recentKey=world=>"recent-world-"+world+"-v2";
 const readRecent=world=>{try{return JSON.parse(localStorage.getItem(recentKey(world))||"[]")}catch{return[]}};
 const writeRecent=(world,list)=>{try{localStorage.setItem(recentKey(world),JSON.stringify(list))}catch{}};
 function openCharacter(world,name){
  const item=catalogs[world].items.find(x=>x.name===name);if(!item)return;
  writeRecent(world,[name,...readRecent(world).filter(x=>x!==name)].slice(0,50));
  renderWorldCharacters(world);openWorldColoring(item,world);
 }
 function renderWorldCharacters(world){
  const d=catalogs[world],grid=panel.querySelector(".world-grid");
  if(!grid)return;
  const recent=readRecent(world),rank=x=>{const i=recent.indexOf(x.name);return i<0?999:i};
  const query=panel.querySelector("#worldSearchInput").value.trim().toLocaleLowerCase("ko");
  const items=d.items.filter(x=>(activeGroup==="전체"||x.group===activeGroup)&&(!activeInitial||initialOf(x.name)===activeInitial)&&(!query||x.name.toLocaleLowerCase("ko").includes(query)||x.group.toLocaleLowerCase("ko").includes(query)));
  items.sort((a,b)=>(activeMode==="recent"?rank(a)-rank(b):0)||a.name.localeCompare(b.name,"ko"));
  grid.innerHTML=(items.length?items.map(item=>`<button type="button" class="pokemon" data-character="${item.name}"><div class="art">${item.image?`<img src="${item.image}" alt="${item.name}" loading="lazy" referrerpolicy="no-referrer">`:'<span aria-hidden="true">🚌</span>'}</div><div class="pname">${item.name}</div><div class="genus">${item.image?item.group:'공식 이미지 준비 중'}</div></button>`).join(""):'<div class="empty"><div class="empty-ball">⌕</div><b>검색 결과가 없어요</b><span>다른 이름이나 팀을 골라보세요.</span></div>')+`<div class="world-test-note"><b>공식 이미지 출처</b><span>${d.source} · <a href="${d.sourceUrl}" target="_blank" rel="noopener">공식 원본 페이지</a></span></div>`;
  grid.querySelectorAll("[data-character]").forEach(card=>card.onclick=()=>openCharacter(world,card.dataset.character));
  panel.querySelectorAll("[data-group]").forEach(b=>b.classList.toggle("active",b.dataset.group===activeGroup));
  panel.querySelectorAll("[data-initial]").forEach(b=>b.classList.toggle("active",b.dataset.initial===activeInitial));
  panel.querySelectorAll("[data-mode]").forEach(b=>b.classList.toggle("active",b.dataset.mode===activeMode));
  panel.querySelector("#worldResultTitle").textContent=query?`"${query}" 검색 결과`:[activeGroup==="전체"?"전체 캐릭터":activeGroup,activeInitial&&`${activeInitial} 시작`].filter(Boolean).join(" · ");
  panel.querySelector("#worldResultCount").textContent=`${items.length}종`;
  const names=recent.filter(n=>d.items.some(x=>x.name===n)).slice(0,10),chips=panel.querySelector("#worldRecentChips");
  panel.querySelector("#worldRecentBox").classList.toggle("hidden",!names.length);
  chips.innerHTML=names.map(n=>`<button type="button" class="type-chip">${n}</button>`).join("");
  chips.querySelectorAll("button").forEach(b=>b.onclick=()=>openCharacter(world,b.textContent));
 }
 function select(world){
  activeWorld=world;activeGroup="전체";activeInitial="";activeMode="name";window.scrollTo(0,0);
  tabs.forEach(t=>{const on=t.dataset.world===world;t.classList.toggle("active",on);t.setAttribute("aria-selected",String(on))});
  mainSections.forEach(el=>el.classList.toggle("hidden",world!=="pokemon"));
  panel.classList.toggle("hidden",world==="pokemon");
  const catalog=catalogs[world];
  if(world!=="pokemon"&&catalog){
   const initials=[...new Set(INITIALS)].filter(ch=>catalog.items.some(x=>initialOf(x.name)===ch));
   panel.innerHTML=`<section class="hero"><h1>어떤 캐릭터를 <em>색칠할까요?</em></h1><div class="searchbox"><span class="search-icon">⌕</span><input id="worldSearchInput" type="search" placeholder="캐릭터 이름 검색" autocomplete="off"><button type="button" id="worldSearchClear" aria-label="검색어 지우기">×</button></div><div class="type-filter"><b>팀으로 찾기</b><div class="type-chips">${catalog.groups.map(g=>`<button type="button" class="type-chip" data-group="${g}">${g}</button>`).join("")}</div></div><div class="type-filter"><b>ㄱㄴㄷ으로 찾기</b><div class="type-chips world-initials">${initials.map(c=>`<button type="button" class="type-chip" data-initial="${c}">${c}</button>`).join("")}</div></div><div id="worldRecentBox" class="recent-box hidden"><div class="recent-head"><b>최근 작업 캐릭터</b><button type="button" id="worldRecentClear">모두 지우기</button></div><div id="worldRecentChips" class="type-chips"></div></div></section><section class="toolbar"><div><b id="worldResultTitle"></b><small id="worldResultCount"></small></div><div class="pokemon-sort-tools" role="group" aria-label="캐릭터 정렬"><button type="button" data-mode="name">가나다순</button><button type="button" data-mode="recent">최근 본 항목순</button></div></section><section class="grid world-grid"></section>`;
   const search=panel.querySelector("#worldSearchInput");
   panel.querySelectorAll("[data-group]").forEach(b=>b.onclick=()=>{activeGroup=b.dataset.group;renderWorldCharacters(world)});
   panel.querySelectorAll("[data-initial]").forEach(b=>b.onclick=()=>{activeInitial=activeInitial===b.dataset.initial?"":b.dataset.initial;renderWorldCharacters(world)});
   panel.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{activeMode=b.dataset.mode;renderWorldCharacters(world)});
   search.oninput=()=>renderWorldCharacters(world);
   panel.querySelector("#worldSearchClear").onclick=()=>{search.value="";renderWorldCharacters(world);search.focus()};
   panel.querySelector("#worldRecentClear").onclick=()=>{writeRecent(world,[]);renderWorldCharacters(world)};
   renderWorldCharacters(world);
  }
  document.querySelector(".brand b").textContent=world==="pokemon"?"포켓몬 도감":catalog?.title||"포켓몬 도감";
  document.querySelector(".brand small").textContent=world==="pokemon"?"Pokémon Search":catalog?.tag||"";
 }
 tabs.forEach(t=>t.addEventListener("click",()=>select(t.dataset.world)));
 select("pokemon");
}
const typeKo={normal:"노말",fire:"불꽃",water:"물",electric:"전기",grass:"풀",ice:"얼음",fighting:"격투",poison:"독",ground:"땅",flying:"비행",psychic:"에스퍼",bug:"벌레",rock:"바위",ghost:"고스트",dragon:"드래곤",dark:"악",steel:"강철",fairy:"페어리"};
function cacheGet(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch{return null}}
function cacheSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
async function getNames(){
 const saved=cacheGet("ko-pokemon-index-v2");
 if(saved?.length){all=saved;statusEl.textContent=`한글 도감 ${all.length.toLocaleString()}종 준비 완료`;return}
 statusEl.textContent="한글 이름 목록을 가져오는 중...";
 const res=await fetch(NAMES_CSV); if(!res.ok) throw Error("한글 이름 데이터 요청 실패");
 const csv=await res.text();
 const lines=csv.split(/\r?\n/); const map=new Map();
 for(let i=1;i<lines.length;i++){
   const c=lines[i].split(","); if(c.length<3||c[1]!=="3")continue;
   const clean=v=>v.replace(/^"|"$/g,"").replace(/""/g,'"').trim();
   // CSV 열: 번호, 언어, 이름, 분류(예: 아기새포켓몬)
   const id=Number(c[0]), name=clean(c[2]), genus=clean(c.slice(3).join(",")).replace(/\s*포켓몬$/," 포켓몬");
   if(id&&name)map.set(id,{id,name,genus,english:"",url:`${API}/pokemon/${id}/`});
 }
 all=[...map.values()].sort((a,b)=>a.id-b.id);
 const list=await fetch(`${API}/pokemon-species?limit=2000`).then(r=>r.json());
 const byId=new Map(list.results.map(x=>[Number(x.url.match(/\/(\d+)\/?$/)?.[1]),x.name]));
 all.forEach(x=>x.english=byId.get(x.id)||"");
 cacheSet("ko-pokemon-index-v2",all);
 statusEl.textContent=`한글 도감 ${all.length.toLocaleString()}종 준비 완료`;
}
function render(reset=true){
 if(reset){shown=0;results.innerHTML=""}
 const chunk=filtered.slice(shown,shown+PAGE); shown+=chunk.length;
 if(!chunk.length&&shown===0){results.innerHTML='<div class="empty"><div class="empty-ball">⌕</div><b>검색 결과가 없습니다</b><span>다른 이름으로 검색해 보세요.</span></div>';return}
 chunk.forEach(p=>{
  const card=document.createElement("button");card.className="pokemon";
  const cardTypes=Object.keys(typeKo).filter(t=>(typePokemonIds[t]||[]).includes(p.id));
  card.innerHTML=`<div class="art"><img loading="lazy" src="${p.image||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`}" alt="${p.name}" onerror="this.src='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png'"></div><div class="pokemon-info"><div class="number">NO. ${String(p.id).padStart(4,"0")}</div><div class="pokemon-name-box"><span class="info-label">포켓몬 이름</span><div class="pname">${p.name}</div><div class="genus">${p.genus}</div></div><div class="pokemon-type-box"><span class="info-label">타입</span><div class="card-types">${cardTypes.map(t=>`<span class="type type-${t}">${typeKo[t]}</span>`).join("")||'<span class="type">정보 없음</span>'}</div></div></div>`;
  card.addEventListener("click",()=>{addRecent(p.name);showDetail(p)});results.appendChild(card);
 });
 $("#resultCount").textContent=`${filtered.length.toLocaleString()}종`;
}
// 이름 첫 글자의 초성 (쌍자음은 기본 자음에 포함)
const INITIALS=[..."ㄱㄱㄴㄷㄷㄹㅁㅂㅂㅅㅅㅇㅈㅈㅊㅋㅌㅍㅎ"];
function initialOf(name){const code=name.charCodeAt(0)-0xAC00;return code>=0&&code<11172?INITIALS[Math.floor(code/588)]:""}
// 최근에 눌러 본 포켓몬 10개
const RECENT_KEY="recent-pokemon-v1";
function addRecent(word){const v=word.trim();if(!v)return;cacheSet(RECENT_KEY,[v,...(cacheGet(RECENT_KEY)||[]).filter(x=>x!==v)].slice(0,10));renderRecent()}
function renderRecent(){
 const list=cacheGet(RECENT_KEY)||[],wrap=$("#recentChips");wrap.innerHTML="";
 $("#recentBox").classList.toggle("hidden",!list.length);
 list.forEach(word=>{const btn=document.createElement("button");btn.type="button";btn.className="type-chip";btn.textContent=word;
  btn.onclick=()=>{const p=all.find(x=>x.name===word);if(p){addRecent(word);showDetail(p)}};wrap.appendChild(btn)});
}
function markChips(){
 document.querySelectorAll("#typeChips button").forEach(x=>x.classList.toggle("active",x.dataset.type==="mega"?activeDex==="mega":x.dataset.type===selectedType));
 document.querySelectorAll("#initialChips button").forEach(x=>x.classList.toggle("active",x.textContent===selectedInitial));
}
function markSortChips(){
 document.querySelectorAll("#pokemonSortChips button").forEach(x=>x.classList.toggle("active",x.dataset.sort===activeSort));
}
function setupInitials(){
 [...new Set(INITIALS)].forEach(ch=>{const btn=document.createElement("button");btn.type="button";btn.className="type-chip";btn.textContent=ch;
  btn.onclick=()=>{selectedInitial=selectedInitial===ch?"":ch;if(selectedInitial)activeSort="name";markChips();markSortChips();search()};$("#initialChips").appendChild(btn)});
}
async function loadMegaPokemon(){
 if(megaLoaded)return;
 statusEl.textContent="메가진화 포켓몬을 불러오는 중...";
 const list=await fetch(API+"/pokemon?limit=20000").then(r=>{if(!r.ok)throw Error("메가진화 목록 요청 실패");return r.json()});
 const forms=list.results.filter(x=>/-mega(?:-[xy])?$/.test(x.name));
 const entries=await Promise.all(forms.map(async form=>{
  try{
   const data=await fetch(form.url).then(r=>r.json());
   const speciesId=Number(data.species.url.match(/\/(\d+)\/?$/)?.[1]);
   const base=all.find(x=>x.id===speciesId);
   if(!base)return null;
   const suffix=form.name.endsWith("-mega-x")?" X":form.name.endsWith("-mega-y")?" Y":"";
   return {id:data.id,name:"메가"+base.name+suffix,genus:"메가진화",english:form.name,url:form.url,baseName:base.name,types:data.types.map(t=>t.type.name),image:data.sprites.other?.["official-artwork"]?.front_default||data.sprites.front_default};
  }catch{return null}
 }));
 megaPokemon=entries.filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,"ko"));
 megaLoaded=true;
 statusEl.textContent="메가진화 도감 준비 완료";
}
async function search(){
 const q=input.value.trim().toLocaleLowerCase("ko");
 if(activeDex==="mega"&&!megaLoaded){try{await loadMegaPokemon()}catch(e){statusEl.textContent="메가진화 목록을 불러오지 못했습니다.";return}}
 if(!q&&!selectedType&&!selectedInitial&&activeSort!=="recent"&&activeDex==="normal"){filtered=[];$("#resultTitle").textContent="포켓몬 검색";$("#resultCount").textContent="이름을 입력하거나 칩을 선택해 주세요.";results.innerHTML='<div class="empty"><div class="empty-ball">◎</div><b>포켓몬을 검색하거나 칩을 눌러 보세요</b><span>한글 이름 · 영문 이름 · 도감 번호 · ㄱㄴㄷ · 타입 검색</span></div>';return}
 const source=activeDex==='mega'?megaPokemon:all;
 filtered=source.filter(p=>(!q||p.name.toLocaleLowerCase("ko").includes(q)||p.english.includes(q)||String(p.id)===q||p.baseName?.toLocaleLowerCase("ko").includes(q))&&(!selectedType||(activeDex==="mega"?(p.types||[]).includes(selectedType):(typePokemonIds[selectedType]||[]).includes(p.id)))&&(!selectedInitial||initialOf(p.baseName||p.name)===selectedInitial));
 if(activeSort==="recent"){
  const recent=cacheGet(RECENT_KEY)||[];
  filtered.sort((a,b)=>{const ai=recent.indexOf(a.name),bi=recent.indexOf(b.name);return (ai<0?999:ai)-(bi<0?999:bi)||a.name.localeCompare(b.name,"ko")});
 }else filtered.sort((a,b)=>a.name.localeCompare(b.name,"ko"));
 $("#resultTitle").textContent=(activeDex==="mega"?"메가진화 · ":"")+(q?`"${input.value}" 검색 결과`:[selectedType&&`${typeKo[selectedType]} 타입`,selectedInitial&&`${selectedInitial} 시작`].filter(Boolean).join(" · ")+" 포켓몬");render();
}
// 글씨 검사: 글자 모양과 쓴 획을 120x120 격자에서 비교
// strokes: 칸 중심이 (0,0), 칸 한 변이 1인 좌표의 획 목록
const GLYPH_FONT=px=>'800 '+px+'px system-ui,sans-serif';
function gradeWriting(ch,strokes){
 const N=120,B=15;
 const mask=draw=>{const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.textAlign='center';x.textBaseline='middle';x.font=GLYPH_FONT(N*.7);x.lineCap=x.lineJoin='round';draw(x);const d=x.getImageData(0,0,N,N).data;return Uint8Array.from({length:N*N},(_,i)=>d[i*4+3]>127?1:0)};
 const trace=(x,width)=>{x.lineWidth=width;strokes.forEach(s=>{x.beginPath();s.forEach((p,i)=>x[i?'lineTo':'moveTo']((p.x+.5)*N,(p.y+.5)*N));if(s.length===1)x.lineTo((s[0].x+.5)*N+.1,(s[0].y+.5)*N);x.stroke()})};
 const glyph=mask(x=>x.fillText(ch,N/2,N/2));
 const near=mask(x=>{x.fillText(ch,N/2,N/2);x.lineWidth=N*.16;x.strokeText(ch,N/2,N/2)});
 const wide=mask(x=>trace(x,N*.17)), thin=mask(x=>trace(x,N*.045));
 let total=0,hit=0,ink=0,inside=0;const blocks={};
 for(let i=0;i<N*N;i++){
  if(glyph[i]){total++;hit+=wide[i];const k=Math.floor(i/N/B)+'-'+Math.floor(i%N/B);const b=blocks[k]||(blocks[k]=[0,0]);b[0]++;b[1]+=wide[i]}
  if(thin[i]){ink++;inside+=near[i]}
 }
 const coverage=total?hit/total:0, accuracy=ink?inside/ink:0;
 // 작은 획 하나만 빠져도 통과하지 않도록 구역별로도 확인
 const missing=Object.values(blocks).some(([n,h])=>n>=35&&h/n<.3);
 return{coverage,accuracy,ok:coverage>=.72&&!missing&&accuracy>=.62};
}
let writingObserver;
function setupWritingPractice(name,genus){
 const area=$('#writingCells'),clearBtn=$('#clearWritingBtn');if(!area)return;area.innerHTML='';const resetters=[];
 // 이름과 분류를 따로 된 행에 배치
 const groups=[['이름',name],['분류',genus]].map(([label,text])=>({label,chars:[...text].filter(ch=>ch.trim())})).filter(g=>g.chars.length);
 const cols=Math.min(7,Math.max(5,...groups.map(g=>g.chars.length)));
 area.style.setProperty('--cols',cols);
 writingObserver?.disconnect();
 writingObserver=new ResizeObserver(entries=>entries.forEach(e=>e.target.redraw()));
 groups.forEach(({label,chars})=>{
 const group=document.createElement('div');group.className='writing-group';group.style.setProperty('--lines',Math.ceil(chars.length/cols));
 const title=document.createElement('span');title.className='writing-label';title.textContent=label;
 const row=document.createElement('div');row.className='writing-row';group.append(title,row);area.appendChild(group);
 chars.forEach(ch=>{
  const cell=document.createElement('div');cell.className='writing-cell';const pad=document.createElement('div');pad.className='writing-pad';const canvas=document.createElement('canvas');canvas.className='writing-char';
  const feedback=document.createElement('small');feedback.className='writing-feedback';feedback.textContent='따라 써 보세요';pad.appendChild(canvas);cell.append(pad,feedback);row.appendChild(cell);
  const ctx=canvas.getContext('2d');let strokes=[],current=null,last=null,done=false,w=0,h=0;
  // 획은 글자 중심 기준 비율로 저장해서, 화면을 돌려도 글자와 어긋나지 않게 함
  const size=()=>Math.min(w,h);
  const toStore=p=>({x:(p.x-w/2)/size(),y:(p.y-h/2)/size()});
  const toView=p=>({x:p.x*size()+w/2,y:p.y*size()+h/2});
  function line(a,b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#3182f6';ctx.lineWidth=Math.max(5,size()*.055);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
  canvas.redraw=()=>{w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;const dpr=devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=GLYPH_FONT(size()*.7);ctx.fillStyle='#e5e8eb';ctx.fillText(ch,w/2,h/2);strokes.forEach(s=>s.slice(1).forEach((p,i)=>line(toView(s[i]),toView(p))))};
  function point(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left-canvas.clientLeft,y:e.clientY-r.top-canvas.clientTop}}
  const show=(text,state)=>{feedback.textContent=text;feedback.classList.toggle('is-done',state==='done');feedback.classList.toggle('is-retry',state==='retry');canvas.classList.toggle('is-done',state==='done')};
  const check=()=>{const r=gradeWriting(ch,strokes);
   if(r.ok){done=true;show('✓ 잘했어요!','done')}
   else if(r.accuracy<.62)show('↻ 다시 쓰기','retry');
   else show('더 써요 '+Math.min(99,Math.round(r.coverage*100))+'%')};
  canvas.onpointerdown=e=>{if(done||current)return;last=point(e);current={id:e.pointerId,points:[toStore(last)]};strokes.push(current.points);canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(!current||e.pointerId!==current.id||done)return;const p=point(e);line(last,p);current.points.push(toStore(p));last=p};
  const stop=e=>{if(!current||e.pointerId!==current.id)return;current=null;if(!done)check()};
  canvas.onpointerup=stop;canvas.onpointercancel=stop;canvas.onlostpointercapture=stop;
  const reset=()=>{strokes=[];current=null;done=false;show('따라 써 보세요');canvas.redraw()};
  // 글자 아래 문구를 누르면 그 칸만 지움
  feedback.onclick=reset;resetters.push(reset);
  writingObserver.observe(canvas);
 });
 });clearBtn.onclick=()=>resetters.forEach(fn=>fn());
}
function setupTabs(image,name,id){
 const box=$('#detailContent'),tabs=box.querySelectorAll('.practice-tabs button'),write=box.querySelector('.writing-practice'),coloring=$('#coloring');let ready=false;
 tabs.forEach(tab=>tab.onclick=()=>{const isColor=tab.dataset.tab==='color';tabs.forEach(t=>t.classList.toggle('active',t===tab));write.classList.toggle('hidden',isColor);coloring.classList.toggle('hidden',!isColor);
  if(isColor&&!ready){ready=true;setupColoring(coloring,image,name,id)}});
 // 팝업은 색칠하기부터 시작
 box.querySelector('[data-tab=color]').click();
}
async function showDetail(p){
 const dlg=$("#detailDialog"), box=$("#detailContent");
 dlg.showModal();box.innerHTML='<div class="empty"><b>포켓몬 정보를 불러오는 중...</b></div>';
 try{
  const data=await fetch(`${API}/pokemon/${p.id}`).then(r=>{if(!r.ok)throw Error();return r.json()});
  const types=data.types.map(t=>t.type.name);
  const abilities=data.abilities.map(a=>a.ability.name.replaceAll("-"," ")).join(", ");
  const image=data.sprites.other?.["official-artwork"]?.front_default||data.sprites.front_default;
  box.innerHTML=`<div class="detail"><div class="detail-info"><div class="detail-art"><img src="${image}" alt="${p.name}"></div><div class="detail-num">NO. ${String(p.id).padStart(4,"0")} · ${p.english}</div><h2>${p.name}</h2><div class="detail-genus">${p.genus}</div><div class="types">${types.map(t=>`<span class="type type-${t}">${typeKo[t]||t}</span>`).join("")}</div><div class="stats"><div class="stat"><b>${(data.height/10).toFixed(1)}m</b><small>키</small></div><div class="stat"><b>${(data.weight/10).toFixed(1)}kg</b><small>몸무게</small></div><div class="stat"><b>${data.stats.reduce((s,x)=>s+x.base_stat,0)}</b><small>종족값 합계</small></div></div><div class="abilities">특성 · ${abilities}</div></div><div class="practice"><div class="practice-tabs" role="tablist"><button type="button" role="tab" data-tab="write">따라쓰기</button><button type="button" role="tab" data-tab="color" class="active">색칠하기</button></div><section class="writing-practice hidden"><div class="writing-heading"><div><b>이름 따라쓰기</b><small>글자 전체를 선을 따라 써 주세요. 아래 문구를 누르면 그 칸만 지워져요.</small></div><button type="button" id="clearWritingBtn">전체 지우기 ↻</button></div><div id="writingCells" class="writing-cells"></div></section><section class="coloring" id="coloring"></section></div></div>`;
  setupWritingPractice(p.name,p.genus);setupTabs(image,p.name,p.id);
 }catch{box.innerHTML='<div class="empty"><b>상세 정보를 불러오지 못했습니다.</b><span>잠시 후 다시 시도해 주세요.</span></div>'}
}
async function loadTypes(){
 const wrap=$('#typeChips');wrap.innerHTML='';const names=Object.keys(typeKo);
 await Promise.all(names.map(async key=>{try{const d=await fetch(API+'/type/'+key).then(r=>r.json());typePokemonIds[key]=d.pokemon.map(x=>Number(x.pokemon.url.match(/\/(\d+)\/?$/)?.[1])).filter(Boolean)}catch{typePokemonIds[key]=[]}}));
 names.forEach(key=>{const btn=document.createElement('button');btn.type='button';btn.className='type-chip';btn.textContent=typeKo[key];btn.dataset.type=key;btn.onclick=()=>{selectedType=selectedType===key?'':key;markChips();search()};wrap.appendChild(btn)});
 const megaBtn=document.createElement("button");megaBtn.type="button";megaBtn.className="type-chip";megaBtn.textContent="메가진화";megaBtn.dataset.type="mega";megaBtn.onclick=()=>{activeDex=activeDex==="mega"?"normal":"mega";selectedType="";markChips();search()};wrap.appendChild(megaBtn);
}
input.addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,120)});
$("#clearBtn").onclick=()=>{input.value="";search();input.focus()};
$("#pokemonSortChips").querySelectorAll("button").forEach(btn=>btn.addEventListener("click",()=>{activeSort=btn.dataset.sort;markSortChips();search()}));
$("#recentClear").onclick=()=>{cacheSet(RECENT_KEY,[]);renderRecent()};
setupWorldTabs();setupInitials();renderRecent();
$("#closeDialog").onclick=()=>$("#detailDialog").close();
const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting&&shown<filtered.length)render(false)});
observer.observe($("#sentinel"));
// 앱 설치: 브라우저가 지원하면 설치창을, 아니면 방법 안내를 띄움
const installBtn=$("#installBtn"), installDialog=$("#installDialog");
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
if(!standalone)installBtn.classList.remove("hidden");
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e});
window.addEventListener("appinstalled",()=>installBtn.classList.add("hidden"));
installBtn.onclick=async()=>{if(!deferredInstall){installDialog.showModal();return}deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null};
$("#closeInstall").onclick=()=>installDialog.close();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
getNames().then(()=>loadTypes()).then(()=>{if(input.value||selectedType||selectedInitial)search()}).catch(e=>{statusEl.textContent="데이터를 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.";console.error(e)});