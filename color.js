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
 root.innerHTML=`<div class="color-stage"><div class="color-board"><canvas class="color-paint" width="${COLOR_SIZE}" height="${COLOR_SIZE}" aria-label="${name} 색칠 그림"></canvas><canvas class="color-lines" width="${COLOR_SIZE}" height="${COLOR_SIZE}"></canvas><p class="color-msg">밑그림을 만드는 중...</p></div><button type="button" class="send-tv-fab" aria-label="TV로 전송"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m0 0L7 8m5-5 5 5M4 14v6h16v-6"/></svg><span>TV로 보내기</span></button><div class="send-tv-hint">그림을 꾹 누르고 위로 올려보세요 ↑</div></div>
 <div class="color-panel"><div class="swatches">${PALETTE.map(([n,c],i)=>`<button type="button" class="swatch${i===0?' active':''}" style="--s:${c}" data-color="${c}" aria-label="${n}"></button>`).join('')}</div>
 <div class="color-tools"><button type="button" data-tool="fill" class="active">칸 채우기</button><button type="button" data-tool="brush">붓</button><button type="button" data-tool="erase">지우개</button><button type="button" data-act="undo">되돌리기</button><button type="button" data-act="clear">전체 지우기</button><button type="button" data-act="save">저장하기</button><button type="button" data-act="tv">TV QR 연결</button></div></div>`;
 const paint=root.querySelector('.color-paint'),lines=root.querySelector('.color-lines'),msg=root.querySelector('.color-msg');
 const tvBtn=root.querySelector('[data-act=tv]');
 const tvState=window.__pokemonTvState||(window.__pokemonTvState={peer:null,conn:null,render:null});
 if(tvState.conn&&tvState.conn.open)tvBtn.textContent='TV 연결됨';
 const sendTvFrame=()=>{
  if(!tvState.conn||!tvState.conn.open)return false;
  const frame=document.createElement('canvas');frame.width=frame.height=COLOR_SIZE;
  const fctx=frame.getContext('2d',{willReadFrequently:true});
  const pixels=ctx.getImageData(0,0,COLOR_SIZE,COLOR_SIZE);
  // 칠하지 않은 흰 바탕은 투명하게 바꾸고, 색칠한 부분과 밑그림 선만 보냅니다.
  for(let i=0;i<pixels.data.length;i+=4){
   if(pixels.data[i]>248&&pixels.data[i+1]>248&&pixels.data[i+2]>248)pixels.data[i+3]=0;
   else pixels.data[i+3]=255;
  }
  fctx.putImageData(pixels,0,0);fctx.drawImage(lines,0,0);
  try{tvState.conn.send({type:'pokemon-frame',id:String(id),image:frame.toDataURL('image/png'),name})}
  catch(e){console.warn('TV 전송 실패',e);return false}
  return true;
 };
 const sendFab=root.querySelector('.send-tv-fab');
 const animateSend=()=>{
  if(!tvState.conn||!tvState.conn.open){
   sendFab.classList.add('need-connect');
   sendFab.querySelector('span').textContent='먼저 TV 연결';
   setTimeout(()=>{sendFab.classList.remove('need-connect');sendFab.querySelector('span').textContent='TV로 보내기'},1600);
   return;
  }
  sendTvFrame();
  const rect=paint.getBoundingClientRect(),ghost=document.createElement('canvas');
  ghost.width=COLOR_SIZE;ghost.height=COLOR_SIZE;ghost.className='pokemon-send-flight';
  ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';
  ghost.style.width=rect.width+'px';ghost.style.height=rect.height+'px';
  const g=ghost.getContext('2d');g.drawImage(paint,0,0);g.drawImage(lines,0,0);
  document.body.appendChild(ghost);
  requestAnimationFrame(()=>ghost.classList.add('is-flying'));
  ghost.addEventListener('animationend',()=>ghost.remove(),{once:true});
  sendFab.classList.add('sent');
  sendFab.querySelector('span').textContent='전송했어요!';
  setTimeout(()=>{sendFab.classList.remove('sent');sendFab.querySelector('span').textContent='TV로 보내기'},1300);
 };
 sendFab.onclick=animateSend;
 tvState.render=sendTvFrame;
 let tvTimer=null;
 const queueTvFrame=()=>{clearTimeout(tvTimer);tvTimer=setTimeout(()=>{if(tvState.render)tvState.render()},450)};
 const stopScanner=(overlay,stream,raf)=>{
  if(raf)cancelAnimationFrame(raf);
  if(stream)stream.getTracks().forEach(t=>t.stop());
  if(overlay)overlay.remove();
 };
 const connectToTv=target=>{
  if(!window.Peer){alert('연결 모듈을 불러오지 못했어요.');return}
  tvBtn.disabled=true;tvBtn.textContent='TV 연결 중...';
  const peer=new Peer();tvState.peer=peer;
  peer.on('open',()=>{
   const conn=peer.connect(String(target).trim(),{reliable:true});tvState.conn=conn;
   conn.on('open',()=>{tvBtn.disabled=false;tvBtn.textContent='TV 연결됨';if(tvState.render)tvState.render()});
   conn.on('error',()=>{tvBtn.disabled=false;tvBtn.textContent='TV QR 연결';alert('TV 연결에 실패했어요. TV 화면의 QR을 다시 스캔해 주세요.')});
   conn.on('close',()=>{tvBtn.disabled=false;tvState.conn=null;tvBtn.textContent='TV QR 연결'});
  });
  peer.on('error',e=>{tvBtn.disabled=false;tvBtn.textContent='TV QR 연결';alert('연결 오류: '+e.type)});
 };
 const openQrScanner=async()=>{
  const overlay=document.createElement('div');
  overlay.style.cssText='position:fixed;inset:0;z-index:99999;background:#111e;display:flex;align-items:center;justify-content:center;padding:18px';
  overlay.innerHTML='<div style="width:min(100%,440px);background:#fff;border-radius:22px;padding:18px;color:#222;text-align:center"><b style="font-size:20px">TV 연결 QR 스캔</b><p style="font-size:14px;color:#667085">TV 화면의 QR 코드를 카메라에 비춰주세요.</p><video autoplay playsinline style="width:100%;border-radius:14px;background:#111"></video><p class="scan-status" style="font-size:13px;color:#667085">카메라를 준비하고 있어요...</p><button type="button" class="scan-close" style="border:0;border-radius:12px;padding:12px 22px;background:#eef1f5;font-weight:700">닫기</button></div>';
  document.body.appendChild(overlay);
  const video=overlay.querySelector('video'),status=overlay.querySelector('.scan-status');
  let stream=null,raf=0,closed=false;
  const close=()=>{closed=true;stopScanner(overlay,stream,raf)};
  overlay.querySelector('.scan-close').onclick=close;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('카메라를 사용할 수 없는 브라우저예요.');
   if(!window.jsQR)throw new Error('QR 스캔 모듈을 불러오지 못했어요. 새로고침해 주세요.');
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(closed){stream.getTracks().forEach(t=>t.stop());return}
   video.srcObject=stream;await video.play();
   const canvas=document.createElement('canvas'),scanCtx=canvas.getContext('2d',{willReadFrequently:true});
   const scan=()=>{
    if(closed)return;
    if(video.readyState===video.HAVE_ENOUGH_DATA){
     canvas.width=video.videoWidth;canvas.height=video.videoHeight;
     scanCtx.drawImage(video,0,0,canvas.width,canvas.height);
     const frame=scanCtx.getImageData(0,0,canvas.width,canvas.height);
     const result=window.jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});
     if(result&&result.data){
      const target=result.data.trim();
      if(/^johto-[a-z0-9]+$/i.test(target)){close();connectToTv(target);return}
      status.textContent='올바른 TV 연결 QR이 아니에요.';
     }
    }
    raf=requestAnimationFrame(scan);
   };
   status.textContent='QR 코드를 화면 안에 맞춰주세요.';scan();
  }catch(e){status.textContent=e.message||'카메라를 시작하지 못했어요.';if(stream)stream.getTracks().forEach(t=>t.stop())}
 };
 tvBtn.onclick=()=>{
  if(tvState.conn&&tvState.conn.open){tvState.conn.close();tvState.conn=null;tvBtn.textContent='TV QR 연결';return}
  openQrScanner();
 };
 const ctx=paint.getContext('2d',{willReadFrequently:true});
 let color=PALETTE[0][1],tool='fill',mask=null,active=null,history=[];
 // 그림을 길게 누른 뒤 위로 밀면 TV로 전송
 const board=root.querySelector('.color-board');let sendGesture=null;
 // 캡처 단계에서 추적해 Android 터치 스크롤/캔버스 이벤트와 충돌하지 않게 처리
 board.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  sendGesture={id:e.pointerId,x:e.clientX,y:e.clientY,time:Date.now(),moved:false};
  try{paint.setPointerCapture(e.pointerId)}catch{}
 },true);
 board.addEventListener('pointermove',e=>{
  if(!sendGesture||sendGesture.id!==e.pointerId)return;
  const dy=sendGesture.y-e.clientY;
  if(dy>45)sendGesture.moved=true;
 },true);
 board.addEventListener('pointerup',e=>{
  if(!sendGesture||sendGesture.id!==e.pointerId)return;
  const g=sendGesture;sendGesture=null;
  const dy=g.y-e.clientY,dx=Math.abs(g.x-e.clientX);
  if(Date.now()-g.time>=250&&dy>=55&&dy>dx*.8){
   e.preventDefault();e.stopPropagation();active=null;animateSend();
  }
 },true);
 board.addEventListener('pointercancel',()=>sendGesture=null,true);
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
 paint.onpointermove=e=>{if(sendGesture?.id===e.pointerId&&sendGesture.moved)return;if(!active||e.pointerId!==active.id)return;const p=point(e);stroke(active.last,p);active.last=p;queueTvFrame()};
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
