// 색칠하기: 공식 일러스트를 흰 바탕 밑그림으로 바꾸고 채우기·붓으로 색칠
const COLOR_SIZE=600;
const LINE_SIZE=COLOR_SIZE*2; // 밑그림 선은 2배 해상도로 그려 또렷하게
const PALETTE=[['빨강','#f04452'],['주황','#ff8a1f'],['노랑','#ffd21f'],['연두','#8fd14f'],['초록','#1f9d55'],['하늘','#5cc8f5'],['파랑','#3182f6'],['남색','#274690'],['보라','#8b5cf6'],['분홍','#ff8fbf'],['살구','#ffd2ad'],['베이지','#f3e1a8'],['갈색','#9a6038'],['회색','#9aa3ad'],['검정','#2b2f36'],['흰색','#ffffff']];

// RGBA 픽셀에서 선(1) 위치를 뽑음: 투명 경계 + 색 경계 + 가는 어두운 선
function lineMask(d,W,H){
 const N=W*H, ch=[0,1,2].map(()=>new Float32Array(N)), solid=new Uint8Array(N);
 for(let i=0;i<N;i++){const a=d[i*4+3]/255;solid[i]=a>.5?1:0;for(let c=0;c<3;c++)ch[c][i]=d[i*4+c]*a+255*(1-a)}
 const blur=(src,r)=>{const tmp=new Float32Array(N),out=new Float32Array(N);
  for(let y=0;y<H;y++){let s=0;for(let x=-r;x<=r;x++)s+=src[y*W+Math.min(W-1,Math.max(0,x))];for(let x=0;x<W;x++){tmp[y*W+x]=s/(2*r+1);s+=src[y*W+Math.min(W-1,x+r+1)]-src[y*W+Math.max(0,x-r)]}}
  for(let x=0;x<W;x++){let s=0;for(let y=-r;y<=r;y++)s+=tmp[Math.min(H-1,Math.max(0,y))*W+x];for(let y=0;y<H;y++){out[y*W+x]=s/(2*r+1);s+=tmp[Math.min(H-1,y+r+1)*W+x]-tmp[Math.max(0,y-r)*W+x]}}
  return out};
 const soft=ch.map(c=>blur(c,1));
 const lum=new Float32Array(N);for(let i=0;i<N;i++)lum[i]=.3*soft[0][i]+.59*soft[1][i]+.11*soft[2][i];
 const around=blur(lum,5), mask=new Uint8Array(N);
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  const i=y*W+x;
  if(solid[i]!==solid[i+1]||solid[i]!==solid[i+W]){mask[i]=1;continue}
  if(!solid[i])continue;
  let g=0;for(const c of soft)g=Math.max(g,Math.hypot(c[i+1]-c[i-1],c[i+W]-c[i-W]));
  if(g>44||(lum[i]<110&&around[i]-lum[i]>14))mask[i]=1;
 }
 // 1픽셀 두껍게 해서 끊어진 틈을 메움
 const thick=Uint8Array.from(mask);
 for(let i=W;i<N-W;i++)if(mask[i])thick[i+1]=thick[i+W]=1;
 // 잡티 제거
 const seen=new Uint8Array(N);
 for(let s=0;s<N;s++){if(!thick[s]||seen[s])continue;const group=[s];seen[s]=1;
  for(let k=0;k<group.length;k++){const p=group[k];for(const q of [p-1,p+1,p-W,p+W,p-W-1,p-W+1,p+W-1,p+W+1])if(q>=0&&q<N&&thick[q]&&!seen[q]){seen[q]=1;group.push(q)}}
  if(group.length<40)group.forEach(p=>thick[p]=0);
 }
 return thick;
}

// 두꺼운 선을 끊김 없이 1픽셀 뼈대로 깎음 (Zhang-Suen). 작은 칸이 넓어져 색칠하기 쉬움
function thinMask(src,W,H){
 const m=Uint8Array.from(src);
 let points=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(m[y*W+x])points.push(y*W+x);
 for(let changed=true;changed;){
  changed=false;
  for(let step=0;step<2;step++){
   const gone=points.filter(i=>{
    const n=[m[i-W],m[i-W+1],m[i+1],m[i+W+1],m[i+W],m[i+W-1],m[i-1],m[i-W-1]];
    let count=0,turns=0;for(let k=0;k<8;k++){count+=n[k];if(!n[k]&&n[(k+1)%8])turns++}
    if(count<2||count>6||turns!==1)return false;
    const [u,,r,,d,,l]=n;
    return step?!(u&&r&&l)&&!(u&&d&&l):!(u&&r&&d)&&!(r&&d&&l);
   });
   if(gone.length){changed=true;gone.forEach(i=>m[i]=0);points=points.filter(i=>m[i])}
  }
 }
 return m;
}

// 뼈대 픽셀을 이어 2배 해상도에 가늘고 부드러운 선으로 그림
function drawSmoothLines(canvas,mask){
 const W=COLOR_SIZE,scale=LINE_SIZE/COLOR_SIZE;
 canvas.width=canvas.height=LINE_SIZE;
 const near=i=>{const list=[-1,1,-W,W].map(o=>i+o).filter(q=>mask[q]);
  // 대각선은 직각으로 이어지는 길이 없을 때만 연결
  for(const dy of [-W,W])for(const dx of [-1,1])if(mask[i+dy+dx]&&!mask[i+dy]&&!mask[i+dx])list.push(i+dy+dx);
  return list};
 const links=new Map();for(let i=0;i<mask.length;i++)if(mask[i])links.set(i,near(i));
 let pos=new Map([...links.keys()].map(i=>[i,[i%W+.5,Math.floor(i/W)+.5]]));
 // 선 중간의 점만 이웃과 평균 내어 계단 모양을 없앰
 for(let pass=0;pass<3;pass++){const next=new Map(pos);links.forEach((n,i)=>{if(n.length!==2)return;const a=pos.get(n[0]),p=pos.get(i),b=pos.get(n[1]);next.set(i,[(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4])});pos=next}
 const x=canvas.getContext('2d');x.strokeStyle='#2b2f36';x.lineWidth=2.1*scale;x.lineCap=x.lineJoin='round';x.beginPath();
 links.forEach((n,i)=>n.forEach(q=>{if(q<i)return;const a=pos.get(i),b=pos.get(q);x.moveTo(a[0]*scale,a[1]*scale);x.lineTo(b[0]*scale,b[1]*scale)}));
 x.stroke();
}

// 누른 곳에서 선을 만날 때까지 색을 채움
function floodFill(d,mask,inside,W,H,x,y,rgb){
 const start=y*W+x;if(mask[start]||!inside[start])return false;
 const filled=new Uint8Array(W*H),stack=[start];filled[start]=1;
 while(stack.length){const p=stack.pop(),px=p%W;
  for(const q of [px>0?p-1:-1,px<W-1?p+1:-1,p-W,p+W])if(q>=0&&q<W*H&&!filled[q]&&!mask[q]&&inside[q]){filled[q]=1;stack.push(q)}
 }
 const paint=p=>{d[p*4]=rgb[0];d[p*4+1]=rgb[1];d[p*4+2]=rgb[2];d[p*4+3]=255};
 // 선 밑으로 2픽셀 번지게 해서 흰 틈이 보이지 않게 함
 for(let p=0;p<W*H;p++)if(filled[p]){paint(p);for(const q of [p-1,p+1,p-W,p+W,p-2,p+2,p-2*W,p+2*W])if(q>=0&&q<W*H&&mask[q])paint(q)}
 return true;
}

function setupColoring(root,url,name,id){
 const storeKey=`pokemon-color-${id}`;
 root.innerHTML=`<div class="color-stage"><div class="color-board"><canvas class="color-paint" width="${COLOR_SIZE}" height="${COLOR_SIZE}" aria-label="${name} 색칠 그림"></canvas><canvas class="color-lines" width="${COLOR_SIZE}" height="${COLOR_SIZE}"></canvas><p class="color-msg">밑그림을 만드는 중...</p></div></div>
 <div class="color-panel"><div class="swatches">${PALETTE.map(([n,c],i)=>`<button type="button" class="swatch${i===0?' active':''}" style="--s:${c}" data-color="${c}" aria-label="${n}"></button>`).join('')}</div>
 <div class="color-tools"><button type="button" data-tool="fill" class="active">칸 채우기</button><button type="button" data-tool="brush">붓</button><button type="button" data-tool="erase">지우개</button><button type="button" data-act="undo">되돌리기</button><button type="button" data-act="clear">전체 지우기</button><details class="color-parent-tools"><summary>보호자 메뉴</summary><button type="button" data-act="save">그림 파일로 내보내기</button></details></div><button type="button" class="color-send-btn" data-act="send-tv"><span aria-hidden="true">➤</span><small>TV 전송</small></button></div>`;
 const paint=root.querySelector('.color-paint'),lines=root.querySelector('.color-lines'),msg=root.querySelector('.color-msg');
 const tvState=window.__pokemonTvState||(window.__pokemonTvState={peer:null,conn:null});
 const composeTvImage=()=>{
  const full=document.createElement('canvas');full.width=full.height=COLOR_SIZE;
  const fctx=full.getContext('2d',{willReadFrequently:true});
  const pixels=ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE);
  // 흰 색칠판 바탕만 투명하게 만들고 원래 색칠판 크기와 비율은 유지합니다.
  for(let i=0;i<pixels.data.length;i+=4){
   const red=pixels.data[i],green=pixels.data[i+1],blue=pixels.data[i+2];
   // 흰색·연회색 바탕은 투명 처리하고, 색칠된 영역과 진한 윤곽선만 전송
   const nearWhite=red>232&&green>232&&blue>232&&Math.max(red,green,blue)-Math.min(red,green,blue)<22;
   pixels.data[i+3]=nearWhite?0:255;
  }
  fctx.putImageData(pixels,0,0);fctx.drawImage(lines,0,0,COLOR_SIZE,COLOR_SIZE);
  // 자동 크롭하지 않습니다. TV 화면의 기존 포켓몬 크기/배치를 그대로 유지합니다.
  return full;
 };
 const sendTvFrame=()=>{
  if(!tvState.conn||!tvState.conn.open)return false;
  const frame=composeTvImage();
  try{tvState.conn.send({type:'pokemon-frame',id:String(id),image:frame.toDataURL('image/png'),name})}
  catch(e){console.warn('TV 전송 실패',e);return false}
  return true;
 };
 const showTvToast=text=>{
  let toast=document.querySelector('.tv-send-toast');
  if(!toast){toast=document.createElement('div');toast.className='tv-send-toast';document.body.appendChild(toast)}
  toast.textContent=text;toast.classList.add('show');
  clearTimeout(toast._timer);toast._timer=setTimeout(()=>toast.classList.remove('show'),1500);
 };
 const animateSend=()=>{
  if(!tvState.conn||!tvState.conn.open){showTvToast('먼저 TV QR을 연결해 주세요');return}
  if(!sendTvFrame()){showTvToast('전송에 실패했어요. TV를 다시 연결해 주세요');return}
  const rect=board.getBoundingClientRect(),ghost=composeTvImage();
  ghost.className='pokemon-send-flight';
  ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';
  ghost.style.width=rect.width+'px';ghost.style.height=rect.height+'px';
  // 색칠판 위에 겹쳐진 그림이 앱 상단 중앙을 향해 날아가도록 목적지를 계산합니다.
  ghost.style.setProperty('--fly-x',(window.innerWidth/2-(rect.left+rect.width/2))+'px');
  ghost.style.setProperty('--fly-y',(10-rect.top)+'px');
  document.body.appendChild(ghost);
  requestAnimationFrame(()=>ghost.classList.add('is-flying'));
  ghost.addEventListener('animationend',()=>ghost.remove(),{once:true});
  showTvToast('TV로 포켓몬을 보냈어요!');
 };

 let autosaveTimer;
 const ctx=paint.getContext('2d',{willReadFrequently:true});
 const queueTvFrame=()=>{clearTimeout(autosaveTimer);autosaveTimer=setTimeout(()=>{try{localStorage.setItem(storeKey,paint.toDataURL('image/png'))}catch(e){console.warn('자동 저장 실패',e)}},500)};
 window.addEventListener('pagehide',()=>{clearTimeout(autosaveTimer);try{localStorage.setItem(storeKey,paint.toDataURL('image/png'))}catch{}},{once:true});
 let color=PALETTE[0][1],tool='fill',mask=null,insideMask=null,active=null,history=[];
 const board=root.querySelector('.color-board');
 const sendButton=root.querySelector('[data-act=send-tv]');
 sendButton.onclick=()=>{active=null;sendButton.classList.remove('tap-feedback');void sendButton.offsetWidth;sendButton.classList.add('tap-feedback');clearTimeout(sendButton._tapTimer);sendButton._tapTimer=setTimeout(()=>sendButton.classList.remove('tap-feedback'),700);animateSend()};
 const snapshot=()=>{history.push(ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE));if(history.length>12)history.shift()};
 const white=()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,COLOR_SIZE,COLOR_SIZE)};
 white();
 // 저장해 둔 색칠이 있으면 이어서 칠하기
 try{const saved=localStorage.getItem(storeKey);if(saved){const old=new Image();old.onload=()=>ctx.drawImage(old,0,0);old.src=saved}}catch{}
 // 메뉴 썸네일은 표시돼도 원본 서버가 CORS를 허용하지 않으면
 // 캔버스 픽셀을 읽을 수 없습니다. 이 경우 onerror가 아니라 getImageData에서
 // SecurityError가 발생하므로, 픽셀 읽기 실패까지 감지해 프록시 이미지로 재시도합니다.
 const makeProxyUrl=source=>{
  try{const u=new URL(source);return "https://images.weserv.nl/?url="+encodeURIComponent(u.host+u.pathname+u.search)}
  catch{return null}
 };
 const loadOutline=(source,isProxy=false)=>{
  const img=new Image();
  img.crossOrigin='anonymous';
  img.referrerPolicy='no-referrer';
  img.onload=()=>{
   try{
    const lx=lines.getContext('2d');
    lx.clearRect(0,0,LINE_SIZE,LINE_SIZE);
    const scale=Math.min(560/img.width,560/img.height),w=img.width*scale,h=img.height*scale;
    lx.drawImage(img,(COLOR_SIZE-w)/2,(COLOR_SIZE-h)/2,w,h);
    const data=lx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE);
    insideMask=new Uint8Array(COLOR_SIZE*COLOR_SIZE);
    for(let i=0;i<insideMask.length;i++){
     const p=i*4,a=data.data[p+3],r=data.data[p],g=data.data[p+1],b=data.data[p+2];
     const nearPaper=r>242&&g>242&&b>242;
     insideMask[i]=a>12&&!nearPaper?1:0;
    }
    mask=thinMask(lineMask(data.data,COLOR_SIZE,COLOR_SIZE),COLOR_SIZE,COLOR_SIZE);
    drawSmoothLines(lines,mask);msg.remove();queueTvFrame();
   }catch(e){
    console.warn('색칠 밑그림 픽셀 처리 실패',e);
    const proxyUrl=!isProxy?makeProxyUrl(url):null;
    if(proxyUrl){loadOutline(proxyUrl,true);return}
    msg.textContent='색칠 그림을 만들지 못했어요. 다시 선택해 주세요.';
   }
  };
  img.onerror=()=>{
   const proxyUrl=!isProxy?makeProxyUrl(url):null;
   if(proxyUrl){loadOutline(proxyUrl,true);return}
   msg.textContent='이미지를 불러오지 못했어요. 잠시 후 다시 선택해 주세요.';
  };
  img.src=source;
 };
 loadOutline(url);
 const point=e=>{const r=paint.getBoundingClientRect();return{x:(e.clientX-r.left)*COLOR_SIZE/r.width,y:(e.clientY-r.top)*COLOR_SIZE/r.height}};
 const stroke=(a,b)=>{ctx.strokeStyle=tool==='erase'?'#ffffff':color;ctx.lineWidth=tool==='erase'?44:28;ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x+.1,b.y);ctx.stroke()};
 const clipPaintToPokemon=()=>{if(!insideMask)return;const im=ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE),d=im.data;for(let i=0;i<insideMask.length;i++)if(!insideMask[i]){const p=i*4;d[p]=d[p+1]=d[p+2]=255;d[p+3]=255}ctx.putImageData(im,0,0)};
 paint.onpointerdown=e=>{if(!mask||!insideMask||active)return;const p=point(e);
  if(tool==='fill'){const x=Math.floor(p.x),y=Math.floor(p.y);if(x<0||y<0||x>=COLOR_SIZE||y>=COLOR_SIZE||mask[y*COLOR_SIZE+x]||!insideMask[y*COLOR_SIZE+x])return;
   snapshot();const img=ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE),n=parseInt(color.slice(1),16);floodFill(img.data,mask,insideMask,COLOR_SIZE,COLOR_SIZE,x,y,[n>>16,(n>>8)&255,n&255]);ctx.putImageData(img,0,0);queueTvFrame();return}
  snapshot();active={id:e.pointerId,last:p};stroke(p,p);clipPaintToPokemon();paint.setPointerCapture(e.pointerId)};
 paint.onpointermove=e=>{if(sendGesture?.id===e.pointerId&&sendGesture.armed)return;if(!active||e.pointerId!==active.id)return;const p=point(e);stroke(active.last,p);clipPaintToPokemon();active.last=p;queueTvFrame()};
 paint.onpointerup=paint.onpointercancel=paint.onlostpointercapture=e=>{if(active&&e.pointerId===active.id){active=null;queueTvFrame()}};
 const choose=(selector,target)=>root.querySelectorAll(selector).forEach(b=>b.classList.toggle('active',b===target));
 root.querySelectorAll('.swatch').forEach(b=>b.onclick=()=>{color=b.dataset.color;choose('.swatch',b);if(tool==='erase')root.querySelector('[data-tool=fill]').click()});
 root.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;choose('[data-tool]',b)});
 root.querySelector('[data-act=undo]').onclick=()=>{const last=history.pop();if(last){ctx.putImageData(last,0,0);queueTvFrame()}};
 root.querySelector('[data-act=clear]').onclick=()=>{snapshot();white();queueTvFrame()};
 // 그림 파일 내보내기는 보호자 메뉴 안에서만 제공하고, 색칠 내용은 자동 저장합니다.
 const saveBtn=root.querySelector('[data-act=save]');let timer;
 const say=text=>{saveBtn.textContent=text;clearTimeout(timer);timer=setTimeout(()=>saveBtn.textContent='그림 파일로 내보내기',1800)};
 saveBtn.onclick=async()=>{if(!mask)return;
  const out=document.createElement('canvas');out.width=out.height=COLOR_SIZE;const o=out.getContext('2d');o.drawImage(paint,0,0);o.drawImage(lines,0,0,COLOR_SIZE,COLOR_SIZE);
  o.fillStyle='#191f28';o.font='700 28px system-ui,sans-serif';o.fillText(name,20,40);
  const blob=await new Promise(done=>out.toBlob(done,'image/png'));if(!blob)return say('내보내기 실패');
  const fileName=`${name.replace(/[\\/:*?"<>|]/g,' ')}_색칠.png`;
  // 아이폰·아이패드는 공유창의 "이미지 저장"이 사진 앱에 들어감
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const file=new File([blob],fileName,{type:'image/png'});
  if(ios&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});say('✓ 파일 준비됨')}catch(e){if(e.name!=='AbortError')say('내보내기 실패')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);say('✓ 파일 준비됨');
 };
}
