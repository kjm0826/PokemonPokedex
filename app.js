const API="https://pokeapi.co/api/v2";
const NAMES_CSV="https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv";
const $=s=>document.querySelector(s);
const input=$("#searchInput"), results=$("#results"), statusEl=$("#status");
let all=[], filtered=[], shown=0, deferredInstall=null, searchTimer;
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
  card.innerHTML=`<div class="art"><img loading="lazy" src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png" alt="${p.name}" onerror="this.src='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png'"></div><div class="number">NO. ${String(p.id).padStart(4,"0")}</div><div class="pname">${p.name}</div><div class="ename">${p.english}</div>`;
  card.addEventListener("click",()=>showDetail(p));results.appendChild(card);
 });
 $("#resultCount").textContent=`${filtered.length.toLocaleString()}종`;
}
function search(){
 const q=input.value.trim().toLocaleLowerCase("ko");
 if(!q){filtered=[];$("#resultTitle").textContent="포켓몬 검색";$("#resultCount").textContent="이름을 입력해 주세요.";results.innerHTML='<div class="empty"><div class="empty-ball">◎</div><b>포켓몬을 검색해 보세요</b><span>한글 이름으로도 찾을 수 있어요.</span></div>';return}
 filtered=all.filter(p=>p.name.toLocaleLowerCase("ko").includes(q)||p.english.includes(q)||String(p.id)===q);
 if($("#sortSelect").value==="name")filtered.sort((a,b)=>a.name.localeCompare(b.name,"ko"));
 else filtered.sort((a,b)=>a.id-b.id);
 $("#resultTitle").textContent=`"${input.value}" 검색 결과`;render();
}
function setupWritingPractice(name){
 const canvas=$("#writingCanvas"), ctx=canvas.getContext("2d"), clearBtn=$("#clearWritingBtn");
 if(!canvas||!ctx)return;
 let drawing=false,last=null;
 function paintGuide(){
  const rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
  ctx.save();ctx.textAlign="center";ctx.textBaseline="middle";
  const size=Math.min(76,rect.width/(Math.max(2,[...name].length)*0.95));
  ctx.font="800 "+size+"px system-ui, sans-serif";ctx.lineWidth=1.5;ctx.setLineDash([5,5]);
  ctx.strokeStyle="#cbd3e1";ctx.fillStyle="#edf0f5";
  ctx.strokeText(name,rect.width/2,rect.height/2);ctx.fillText(name,rect.width/2,rect.height/2);ctx.restore();
 }
 function point(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
 canvas.onpointerdown=e=>{drawing=true;last=point(e);canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drawing)return;const p=point(e);ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.strokeStyle="#ef5350";ctx.lineWidth=5;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();last=p};
 const stop=()=>{drawing=false;last=null};
 canvas.onpointerup=stop;canvas.onpointercancel=stop;canvas.onlostpointercapture=stop;
 clearBtn.onclick=paintGuide;requestAnimationFrame(paintGuide);
}
async function showDetail(p){
 const dlg=$("#detailDialog"), box=$("#detailContent");
 dlg.showModal();box.innerHTML='<div class="empty"><b>포켓몬 정보를 불러오는 중...</b></div>';
 try{
  const data=await fetch(`${API}/pokemon/${p.id}`).then(r=>{if(!r.ok)throw Error();return r.json()});
  const types=data.types.map(t=>typeKo[t.type.name]||t.type.name);
  const abilities=data.abilities.map(a=>a.ability.name.replaceAll("-"," ")).join(", ");
  const image=data.sprites.other?.["official-artwork"]?.front_default||data.sprites.front_default;
  box.innerHTML=`<div class="detail"><div class="detail-art"><img src="${image}" alt="${p.name}"></div><div class="detail-num">NO. ${String(p.id).padStart(4,"0")} · ${p.english}</div><h2>${p.name}</h2><div class="types">${types.map(t=>`<span class="type">${t}</span>`).join("")}</div><div class="stats"><div class="stat"><b>${(data.height/10).toFixed(1)}m</b><small>키</small></div><div class="stat"><b>${(data.weight/10).toFixed(1)}kg</b><small>몸무게</small></div><div class="stat"><b>${data.stats.reduce((s,x)=>s+x.base_stat,0)}</b><small>종족값 합계</small></div></div><div class="abilities">특성 · ${abilities}</div><section class="writing-practice"><div class="writing-heading"><div><b>이름 따라쓰기</b><small>연한 글씨를 따라 손가락으로 써 보세요.</small></div><button type="button" id="clearWritingBtn">지우기 ↻</button></div><canvas id="writingCanvas" aria-label="${p.name} 이름 따라쓰기"></canvas></section></div>`;
  setupWritingPractice(p.name);
 }catch{box.innerHTML='<div class="empty"><b>상세 정보를 불러오지 못했습니다.</b><span>잠시 후 다시 시도해 주세요.</span></div>'}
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
getNames().then(()=>{if(input.value)search()}).catch(e=>{statusEl.textContent="데이터를 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.";console.error(e)});