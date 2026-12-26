// 색칠하기: 공식 일러스트를 흰 바탕 밑그림으로 바꾸고 채우기·붓으로 색칠
const COLOR_SIZE=600;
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

// 누른 곳에서 선을 만날 때까지 색을 채움
function floodFill(d,mask,W,H,x,y,rgb){
 const start=y*W+x;if(mask[start])return false;
 const filled=new Uint8Array(W*H),stack=[start];filled[start]=1;
 while(stack.length){const p=stack.pop(),px=p%W;
  for(const q of [px>0?p-1:-1,px<W-1?p+1:-1,p-W,p+W])if(q>=0&&q<W*H&&!filled[q]&&!mask[q]){filled[q]=1;stack.push(q)}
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
 <div class="color-tools"><button type="button" data-tool="fill" class="active">칸 채우기</button><button type="button" data-tool="brush">붓</button><button type="button" data-tool="erase">지우개</button><button type="button" data-act="undo">되돌리기</button><button type="button" data-act="clear">전체 지우기</button><button type="button" data-act="save">저장하기</button></div></div>`;
 const paint=root.querySelector('.color-paint'),lines=root.querySelector('.color-lines'),msg=root.querySelector('.color-msg');
 const tvState=window.__pokemonTvState||(window.__pokemonTvState={peer:null,conn:null});
 const composeTvImage=()=>{
  const full=document.createElement('canvas');full.width=full.height=COLOR_SIZE;
  const fctx=full.getContext('2d',{willReadFrequently:true});
  const pixels=ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE);
  // 색칠판의 흰 바탕은 제거하고 색칠된 영역만 투명 배경 위에 합성합니다.
  for(let i=0;i<pixels.data.length;i+=4){
   if(pixels.data[i]>248&&pixels.data[i+1]>248&&pixels.data[i+2]>248)pixels.data[i+3]=0;
   else pixels.data[i+3]=255;
  }
  fctx.putImageData(pixels,0,0);fctx.drawImage(lines,0,0);
  const data=fctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE).data;
  let minX=COLOR_SIZE,minY=COLOR_SIZE,maxX=-1,maxY=-1;
  for(let y=0;y<COLOR_SIZE;y++)for(let x=0;x<COLOR_SIZE;x++)if(data[(y*COLOR_SIZE+x)*4+3]>12){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
  if(maxX<0)return full;
  const pad=18;minX=Math.max(0,minX-pad);minY=Math.max(0,minY-pad);maxX=Math.min(COLOR_SIZE-1,maxX+pad);maxY=Math.min(COLOR_SIZE-1,maxY+pad);
  const cropped=document.createElement('canvas');cropped.width=maxX-minX+1;cropped.height=maxY-minY+1;
  cropped.getContext('2d').drawImage(full,minX,minY,cropped.width,cropped.height,0,0,cropped.width,cropped.height);
  return cropped;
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
  const rect=paint.getBoundingClientRect(),ghost=composeTvImage();
  ghost.className='pokemon-send-flight';
  ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';
  ghost.style.width=rect.width+'px';ghost.style.height=rect.height+'px';
  document.body.appendChild(ghost);
  requestAnimationFrame(()=>ghost.classList.add('is-flying'));
  ghost.addEventListener('animationend',()=>ghost.remove(),{once:true});
  showTvToast('TV로 포켓몬을 보냈어요!');
 };

 const queueTvFrame=()=>{};
 const ctx=paint.getContext('2d',{willReadFrequently:true});
 let color=PALETTE[0][1],tool='fill',mask=null,active=null,history=[];
 // 누른 채 잠시 기다리면 그림이 살짝 떠오르고, 위로 던져야만 TV로 전송
 const board=root.querySelector('.color-board');let sendGesture=null;
 const removeHoldCopy=()=>{board.classList.remove('is-holding');board.querySelector('.pokemon-hold-copy')?.remove()};
 const clearSendGesture=()=>{if(sendGesture?.timer)clearTimeout(sendGesture.timer);removeHoldCopy();sendGesture=null};
 board.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  clearSendGesture();const g={id:e.pointerId,x:e.clientX,y:e.clientY,armed:false,sent:false,timer:null,copy:null};sendGesture=g;
  g.timer=setTimeout(()=>{if(sendGesture!==g)return;g.armed=true;active=null;board.classList.add('is-holding');
   const copy=composeTvImage();copy.className='pokemon-hold-copy';
   board.appendChild(copy);g.copy=copy;
  },420);
 },true);
 const onGestureMove=e=>{
  const g=sendGesture;if(!g||g.id!==e.pointerId||g.sent)return;
  const dx=e.clientX-g.x,dy=g.y-e.clientY,dist=Math.hypot(dx,dy);
  if(!g.armed&&dist>16){clearSendGesture();return}
  if(g.armed){e.preventDefault();if(g.copy)g.copy.style.transform=`translate3d(${dx*.15}px,${-Math.max(0,dy)}px,0) scale(.94) rotate(${dx*.025}deg)`;
   if(dy>=82&&dy>Math.abs(dx)*1.12){g.sent=true;active=null;e.stopImmediatePropagation();removeHoldCopy();animateSend();clearSendGesture()}
  }
 };
 window.addEventListener('pointermove',onGestureMove,{capture:true,passive:false});
 const finishSendGesture=e=>{if(sendGesture&&sendGesture.id===e.pointerId)clearSendGesture()};
 window.addEventListener('pointerup',finishSendGesture,true);window.addEventListener('pointercancel',finishSendGesture,true);
 const snapshot=()=>{history.push(ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE));if(history.length>12)history.shift()};
 const white=()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,COLOR_SIZE,COLOR_SIZE)};
 white();
 // 저장해 둔 색칠이 있으면 이어서 칠하기
 try{const saved=localStorage.getItem(storeKey);if(saved){const old=new Image();old.onload=()=>ctx.drawImage(old,0,0);old.src=saved}}catch{}
 const img=new Image();img.crossOrigin='anonymous';
 img.onload=()=>{try{
   const lx=lines.getContext('2d'),scale=Math.min(560/img.width,560/img.height),w=img.width*scale,h=img.height*scale;
   lx.drawImage(img,(COLOR_SIZE-w)/2,(COLOR_SIZE-h)/2,w,h);
   const data=lx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE);
   mask=lineMask(data.data,COLOR_SIZE,COLOR_SIZE);
   for(let i=0;i<mask.length;i++){data.data.set([43,47,54,mask[i]*255],i*4)}
   lx.putImageData(data,0,0);msg.remove();queueTvFrame();
  }catch(e){console.error(e);msg.textContent='밑그림을 만들지 못했어요.'}};
 img.onerror=()=>msg.textContent='그림을 불러오지 못했어요.';
 img.src=url;
 const point=e=>{const r=paint.getBoundingClientRect();return{x:(e.clientX-r.left)*COLOR_SIZE/r.width,y:(e.clientY-r.top)*COLOR_SIZE/r.height}};
 const stroke=(a,b)=>{ctx.strokeStyle=tool==='erase'?'#ffffff':color;ctx.lineWidth=tool==='erase'?44:28;ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x+.1,b.y);ctx.stroke()};
 paint.onpointerdown=e=>{if(!mask||active)return;const p=point(e);
  if(tool==='fill'){const x=Math.floor(p.x),y=Math.floor(p.y);if(x<0||y<0||x>=COLOR_SIZE||y>=COLOR_SIZE||mask[y*COLOR_SIZE+x])return;
   snapshot();const img=ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE),n=parseInt(color.slice(1),16);floodFill(img.data,mask,COLOR_SIZE,COLOR_SIZE,x,y,[n>>16,(n>>8)&255,n&255]);ctx.putImageData(img,0,0);queueTvFrame();return}
  snapshot();active={id:e.pointerId,last:p};stroke(p,p);paint.setPointerCapture(e.pointerId)};
 paint.onpointermove=e=>{if(sendGesture?.id===e.pointerId&&sendGesture.armed)return;if(!active||e.pointerId!==active.id)return;const p=point(e);stroke(active.last,p);active.last=p;queueTvFrame()};
 paint.onpointerup=paint.onpointercancel=paint.onlostpointercapture=e=>{if(active&&e.pointerId===active.id){active=null;queueTvFrame()}};
 const choose=(selector,target)=>root.querySelectorAll(selector).forEach(b=>b.classList.toggle('active',b===target));
 root.querySelectorAll('.swatch').forEach(b=>b.onclick=()=>{color=b.dataset.color;choose('.swatch',b);if(tool==='erase')root.querySelector('[data-tool=fill]').click()});
 root.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;choose('[data-tool]',b)});
 root.querySelector('[data-act=undo]').onclick=()=>{const last=history.pop();if(last){ctx.putImageData(last,0,0);queueTvFrame()}};
 root.querySelector('[data-act=clear]').onclick=()=>{snapshot();white();queueTvFrame()};
 // 저장: 앱 안에 기억 + 그림 파일로 내보내기
 const saveBtn=root.querySelector('[data-act=save]');let timer;
 const say=text=>{saveBtn.textContent=text;clearTimeout(timer);timer=setTimeout(()=>saveBtn.textContent='저장하기',2000)};
 saveBtn.onclick=async()=>{if(!mask)return;
  try{localStorage.setItem(storeKey,paint.toDataURL('image/png'))}catch(e){console.warn(e)}
  const out=document.createElement('canvas');out.width=out.height=COLOR_SIZE;const o=out.getContext('2d');o.drawImage(paint,0,0);o.drawImage(lines,0,0);
  o.fillStyle='#191f28';o.font='700 28px system-ui,sans-serif';o.fillText(name,20,40);
  const blob=await new Promise(done=>out.toBlob(done,'image/png'));if(!blob)return say('저장 실패');
  const fileName=`${name.replace(/[\\/:*?"<>|]/g,' ')}_색칠.png`;
  // 아이폰·아이패드는 공유창의 "이미지 저장"이 사진 앱에 들어감
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const file=new File([blob],fileName,{type:'image/png'});
  if(ios&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});say('✓ 저장했어요')}catch(e){if(e.name!=='AbortError')say('저장 실패')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);say('✓ 저장했어요');
 };
}
