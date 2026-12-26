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
 <div class="color-tools"><button type="button" data-tool="fill" class="active">칸 채우기</button><button type="button" data-tool="brush">붓</button><button type="button" data-tool="erase">지우개</button><button type="button" data-act="undo">되돌리기</button><button type="button" data-act="clear">전체 지우기</button><button type="button" data-act="save">저장하기</button><button type="button" data-act="tv">TV로 그림 보내기</button></div></div>`;
 const paint=root.querySelector('.color-paint'),lines=root.querySelector('.color-lines'),msg=root.querySelector('.color-msg');
 const tvBtn=root.querySelector('[data-act=tv]');
 const tvState=window.__pokemonTvState||(window.__pokemonTvState={peer:null,conn:null});\n if(tvState.conn&&tvState.conn.open)tvBtn.textContent='TV 연결 끊기';
 const sendTvFrame=()=>{
  if(!tvState.conn||!tvState.conn.open)return;
  const frame=document.createElement('canvas');frame.width=frame.height=COLOR_SIZE;
  const fctx=frame.getContext('2d');fctx.fillStyle='#fff';fctx.fillRect(0,0,COLOR_SIZE,COLOR_SIZE);
  fctx.drawImage(paint,0,0);fctx.drawImage(lines,0,0);
  try{tvState.conn.send({type:'pokemon-frame',id:String(id),image:frame.toDataURL('image/jpeg',.78),name})}
  catch(e){console.warn('TV 전송 실패',e)}
 };
 tvState.render=sendTvFrame;
 let tvTimer=null;
 const queueTvFrame=()=>{clearTimeout(tvTimer);tvTimer=setTimeout(()=>{if(tvState.render)tvState.render()},450)};
 const sayTv=t=>{tvBtn.textContent=t;setTimeout(()=>{if(tvState.conn&&tvState.conn.open)tvBtn.textContent='TV 연결 끊기';else if(tvBtn.textContent===t)tvBtn.textContent='TV로 그림 보내기'},2200)};
 tvBtn.onclick=()=>{
  if(tvState.conn&&tvState.conn.open){tvState.conn.close();tvState.conn=null;tvBtn.textContent='TV로 그림 보내기';sayTv('TV 연결을 끊었어요');return}
  const target=prompt('TV 화면에 표시된 연결 코드를 입력하세요.');if(!target)return;
  if(!window.Peer){alert('연결 모듈을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');return}
  tvBtn.disabled=true;tvBtn.textContent='연결 중...';
  const peer=new Peer();tvState.peer=peer;
  peer.on('open',()=>{
   const conn=peer.connect(target.trim(),{reliable:true});tvState.conn=conn;
   conn.on('open',()=>{tvBtn.disabled=false;sayTv('TV 연결 완료');if(tvState.render)tvState.render()});
   conn.on('error',()=>{tvBtn.disabled=false;tvBtn.textContent='TV로 그림 보내기';alert('TV 연결에 실패했어요. 연결 코드를 확인해 주세요.')});
   conn.on('close',()=>{tvBtn.disabled=false;tvState.conn=null;tvBtn.textContent='TV로 그림 보내기'});
  });
  peer.on('error',e=>{tvBtn.disabled=false;tvBtn.textContent='TV로 그림 보내기';alert('연결 오류: '+e.type)});
 };
 const ctx=paint.getContext('2d',{willReadFrequently:true});
 let color=PALETTE[0][1],tool='fill',mask=null,active=null,history=[];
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
 paint.onpointermove=e=>{if(!active||e.pointerId!==active.id)return;const p=point(e);stroke(active.last,p);active.last=p;queueTvFrame()};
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
