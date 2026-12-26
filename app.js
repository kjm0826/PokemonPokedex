const API="https://pokeapi.co/api/v2";
const NAMES_CSV="https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv";
const $=s=>document.querySelector(s);
const input=$("#searchInput"), results=$("#results"), statusEl=$("#status");
let all=[], filtered=[], shown=0, deferredInstall=null, searchTimer, selectedType='', typePokemonIds={};
const PAGE=40;
const typeKo={normal:"노말",fire:"불꽃",water:"물",electric:"전기",grass:"풀",ice:"얼음",fighting:"격투",poison:"독",ground:"땅",flying:"비행",psychic:"에스퍼",bug:"벌레",rock:"바위",ghost:"고스트",dragon:"드래곤",dark:"악",steel:"강철",fairy:"페어리"};
function cacheGet(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch{return null}}
function cacheSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
async function getNames(){
 const saved=cacheGet("ko-pokemon-index-v1");
 if(saved?.length){all=saved;statusEl.textContent=`한글 도감 ${all.length.toLocaleString()}종 준비 완료`;return}
 statusEl.textContent="한글 이름 목록을 가져오는 중...";
 const res=await fetch(NAMES_CSV); if(!res.ok) throw Error("한글 이름 데이터 요청 실패");
 const csv=await res.text();
 const lines=csv.split(/\r?\n/); const map=new Map();
 for(let i=1;i<lines.length;i++){
   const c=lines[i].split(","); if(c.length<3||c[1]!=="3")continue;
   const id=Number(c[0]), name=c.slice(2).join(",").replace(/^"|"$/g,"").replace(/""/g,'"');
   if(id&&name)map.set(id,{id,name,english:"",url:`${API}/pokemon/${id}/`});
 }
 all=[...map.values()].sort((a,b)=>a.id-b.id);
 const list=await fetch(`${API}/pokemon-species?limit=2000`).then(r=>r.json());
 const byId=new Map(list.results.map(x=>[Number(x.url.match(/\/(\d+)\/?$/)?.[1]),x.name]));
 all.forEach(x=>x.english=byId.get(x.id)||"");
 cacheSet("ko-pokemon-index-v1",all);
 statusEl.textContent=`한글 도감 ${all.length.toLocaleString()}종 준비 완료`;
}
function render(reset=true){
 if(reset){shown=0;results.innerHTML=""}
 const chunk=filtered.slice(shown,shown+PAGE); shown+=chunk.length;
 if(!chunk.length&&shown===0){results.innerHTML='<div class="empty"><div class="empty-ball">⌕</div><b>검색 결과가 없습니다</b><span>다른 이름으로 검색해 보세요.</span></div>';return}
 chunk.forEach(p=>{
  const card=document.createElement("button");card.className="pokemon";
  const cardTypes=Object.keys(typeKo).filter(t=>(typePokemonIds[t]||[]).includes(p.id));
  card.innerHTML=`<div class="art"><img loading="lazy" src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png" alt="${p.name}" onerror="this.src='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png'"></div><div class="pokemon-info"><div class="number">NO. ${String(p.id).padStart(4,"0")}</div><div class="pokemon-name-box"><span class="info-label">포켓몬 이름</span><div class="pname">${p.name}</div></div><div class="pokemon-type-box"><span class="info-label">타입</span><div class="card-types">${cardTypes.map(t=>`<span class="type type-${t}">${typeKo[t]}</span>`).join("")||'<span class="type">정보 없음</span>'}</div></div></div>`;
  card.addEventListener("click",()=>showDetail(p));results.appendChild(card);
 });
 $("#resultCount").textContent=`${filtered.length.toLocaleString()}종`;
}
function search(){
 const q=input.value.trim().toLocaleLowerCase("ko");
 if(!q&&!selectedType){filtered=[];$("#resultTitle").textContent="포켓몬 검색";$("#resultCount").textContent="이름 또는 타입을 선택해 주세요.";results.innerHTML='<div class="empty"><div class="empty-ball">◎</div><b>포켓몬을 검색하거나 타입을 선택해 보세요</b><span>한글 이름 · 영문 이름 · 도감 번호 · 타입 검색</span></div>';return}
 filtered=all.filter(p=>(!q||p.name.toLocaleLowerCase("ko").includes(q)||p.english.includes(q)||String(p.id)===q)&&(!selectedType||(typePokemonIds[selectedType]||[]).includes(p.id)));
 if($("#sortSelect").value==="name")filtered.sort((a,b)=>a.name.localeCompare(b.name,"ko"));
 else filtered.sort((a,b)=>a.id-b.id);
 $("#resultTitle").textContent=(q?`"${input.value}" 검색 결과`:`${typeKo[selectedType]} 타입 포켓몬`);render();
}
let writingObserver;
function setupWritingPractice(name){
 const area=$('#writingCells'),clearBtn=$('#clearWritingBtn');if(!area)return;area.innerHTML='';const resetters=[];
 const chars=[...name].filter(ch=>ch.trim());
 // 글자 수에 맞춰 칸 배치: 4글자까지 한 줄, 그 이상은 두 줄
 area.style.setProperty('--cols',chars.length<=4?Math.max(chars.length,2):Math.ceil(chars.length/2));
 writingObserver?.disconnect();
 writingObserver=new ResizeObserver(entries=>entries.forEach(e=>e.target.redraw()));
 chars.forEach(ch=>{
  const cell=document.createElement('div');cell.className='writing-cell';const pad=document.createElement('div');pad.className='writing-pad';const canvas=document.createElement('canvas');canvas.className='writing-char';
  const feedback=document.createElement('small');feedback.className='writing-feedback';feedback.textContent='천천히 따라 써 보세요';pad.appendChild(canvas);cell.append(pad,feedback);area.appendChild(cell);
  const ctx=canvas.getContext('2d');let strokes=[],current=null,last=null,distance=0,done=false,startedAt=0,w=0,h=0;
  // 획은 글자 중심 기준 비율로 저장해서, 화면을 돌려도 글자와 어긋나지 않게 함
  const size=()=>Math.min(w,h);
  const toStore=p=>({x:(p.x-w/2)/size(),y:(p.y-h/2)/size()});
  const toView=p=>({x:p.x*size()+w/2,y:p.y*size()+h/2});
  function line(a,b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#3182f6';ctx.lineWidth=Math.max(5,size()*.055);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
  canvas.redraw=()=>{w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;const dpr=devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 '+size()*.7+'px system-ui,sans-serif';ctx.fillStyle='#e5e8eb';ctx.fillText(ch,w/2,h/2);strokes.forEach(s=>s.slice(1).forEach((p,i)=>line(toView(s[i]),toView(p))))};
  function point(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left-canvas.clientLeft,y:e.clientY-r.top-canvas.clientTop}}
  const checkDone=()=>{if(!done&&startedAt&&distance>=Math.min(220,size()*1.7)&&strokes.length>=3&&Date.now()-startedAt>=2500){done=true;feedback.textContent='✓ 잘했어요!';feedback.classList.add('is-done');canvas.classList.add('is-done')}};
  canvas.onpointerdown=e=>{if(done||current)return;if(!startedAt)startedAt=Date.now();last=point(e);current={id:e.pointerId,points:[toStore(last)]};strokes.push(current.points);canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(!current||e.pointerId!==current.id||done)return;const p=point(e);distance+=Math.hypot(p.x-last.x,p.y-last.y);line(last,p);current.points.push(toStore(p));last=p;checkDone()};
  const stop=e=>{if(!current||e.pointerId!==current.id)return;current=null;if(!done)setTimeout(checkDone,Math.max(0,2500-(Date.now()-startedAt)))};
  canvas.onpointerup=stop;canvas.onpointercancel=stop;canvas.onlostpointercapture=stop;
  resetters.push(()=>{strokes=[];current=null;distance=0;startedAt=0;done=false;feedback.textContent='천천히 따라 써 보세요';feedback.classList.remove('is-done');canvas.classList.remove('is-done');canvas.redraw()});
  writingObserver.observe(canvas);
 });clearBtn.onclick=()=>resetters.forEach(fn=>fn());
}
async function showDetail(p){
 const dlg=$("#detailDialog"), box=$("#detailContent");
 dlg.showModal();box.innerHTML='<div class="empty"><b>포켓몬 정보를 불러오는 중...</b></div>';
 try{
  const data=await fetch(`${API}/pokemon/${p.id}`).then(r=>{if(!r.ok)throw Error();return r.json()});
  const types=data.types.map(t=>t.type.name);
  const abilities=data.abilities.map(a=>a.ability.name.replaceAll("-"," ")).join(", ");
  const image=data.sprites.other?.["official-artwork"]?.front_default||data.sprites.front_default;
  box.innerHTML=`<div class="detail"><div class="detail-info"><div class="detail-art"><img src="${image}" alt="${p.name}"></div><div class="detail-num">NO. ${String(p.id).padStart(4,"0")} · ${p.english}</div><h2>${p.name}</h2><div class="types">${types.map(t=>`<span class="type type-${t}">${typeKo[t]||t}</span>`).join("")}</div><div class="stats"><div class="stat"><b>${(data.height/10).toFixed(1)}m</b><small>키</small></div><div class="stat"><b>${(data.weight/10).toFixed(1)}kg</b><small>몸무게</small></div><div class="stat"><b>${data.stats.reduce((s,x)=>s+x.base_stat,0)}</b><small>종족값 합계</small></div></div><div class="abilities">특성 · ${abilities}</div></div><section class="writing-practice"><div class="writing-heading"><div><b>이름 따라쓰기</b><small>글자마다 획을 나누어 천천히 써 보세요. 충분히 연습하면 완료돼요.</small></div><button type="button" id="clearWritingBtn">전체 지우기 ↻</button></div><div id="writingCells" class="writing-cells"></div></section></div>`;
  setupWritingPractice(p.name);
 }catch{box.innerHTML='<div class="empty"><b>상세 정보를 불러오지 못했습니다.</b><span>잠시 후 다시 시도해 주세요.</span></div>'}
}
async function loadTypes(){
 const wrap=$('#typeChips');wrap.innerHTML='';const names=Object.keys(typeKo);
 await Promise.all(names.map(async key=>{try{const d=await fetch(API+'/type/'+key).then(r=>r.json());typePokemonIds[key]=d.pokemon.map(x=>Number(x.pokemon.url.match(/\/(\d+)\/?$/)?.[1])).filter(Boolean)}catch{typePokemonIds[key]=[]}}));
 names.forEach(key=>{const btn=document.createElement('button');btn.type='button';btn.className='type-chip';btn.textContent=typeKo[key];btn.dataset.type=key;btn.onclick=()=>{selectedType=selectedType===key?'':key;wrap.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x.dataset.type===selectedType));search()};wrap.appendChild(btn)});
}
input.addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,120)});
$("#clearBtn").onclick=()=>{input.value="";search();input.focus()};
$("#sortSelect").onchange=search;
$("#closeDialog").onclick=()=>$("#detailDialog").close();
const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting&&shown<filtered.length)render(false)});
observer.observe($("#sentinel"));
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("#installBtn").classList.remove("hidden")});
$("#installBtn").onclick=async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("#installBtn").classList.add("hidden")};
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
getNames().then(()=>loadTypes()).then(()=>{if(input.value||selectedType)search()}).catch(e=>{statusEl.textContent="데이터를 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.";console.error(e)});