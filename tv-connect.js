// 앱 실행 중 공유되는 TV 연결: 상세 화면을 바꿔도 연결을 유지합니다.
(function(){
 const state=window.__pokemonTvState||(window.__pokemonTvState={peer:null,conn:null});
 const dlg=document.getElementById('tvSettingsDialog'),openBtn=document.getElementById('tvSettingsBtn');
 const connectBtn=document.getElementById('tvConnectBtn'),disconnectBtn=document.getElementById('tvDisconnectBtn');
 const closeBtn=document.getElementById('tvSettingsClose'),status=document.getElementById('tvConnectionStatus');
 if(!dlg||!openBtn)return;
 function render(){const connected=!!(state.conn&&state.conn.open);
  status.textContent=connected?'✓ TV와 연결되어 있어요. 앱을 종료하기 전까지 유지됩니다.':'연결되지 않았어요. TV 화면의 QR 코드를 스캔해 주세요.';
  status.classList.toggle('connected',connected);openBtn.textContent=connected?'TV 연결됨':'TV 연결';connectBtn.textContent=connected?'다시 연결':'TV QR 스캔';disconnectBtn.disabled=!state.conn&&!state.peer;
 }
 state.render=render; const open=()=>{render();dlg.showModal()};
 // 연결 중에는 아이가 실수로 끊지 않도록 1.5초 길게 눌러야 설정이 열림
 let holdTimer=0,hintTimer=0;
 const connected=()=>!!(state.conn&&state.conn.open);
 const cancelHold=()=>{clearTimeout(holdTimer);openBtn.classList.remove('holding')};
 openBtn.addEventListener('pointerdown',e=>{if(!connected()||e.button)return;cancelHold();openBtn.classList.add('holding');holdTimer=setTimeout(()=>{cancelHold();clearTimeout(hintTimer);open()},1500)});
 ['pointerup','pointerleave','pointercancel'].forEach(t=>openBtn.addEventListener(t,cancelHold));
 openBtn.addEventListener('contextmenu',e=>e.preventDefault());
 openBtn.addEventListener('click',e=>{
  // e.detail===0 은 키보드로 누른 경우
  if(!connected()||e.detail===0){open();return}
  if(dlg.open)return;
  openBtn.textContent='길게 누르기';clearTimeout(hintTimer);hintTimer=setTimeout(render,1500);
 });
 closeBtn.addEventListener('click',()=>dlg.close());
 disconnectBtn.addEventListener('click',()=>{if(connected()&&!confirm('TV 연결을 끊을까요?'))return;try{state.conn?.close();state.peer?.destroy()}catch{}state.conn=null;state.peer=null;render()});
 function connect(target){
  if(!window.Peer){alert('연결 모듈을 불러오지 못했어요.');return}
  try{state.peer?.destroy()}catch{}state.peer=new Peer();connectBtn.disabled=true;connectBtn.textContent='연결 중...';status.textContent='TV에 연결하는 중...';
  state.peer.on('open',()=>{state.conn=state.peer.connect(String(target).trim(),{reliable:true});
   state.conn.on('open',()=>{connectBtn.disabled=false;render()});
   state.conn.on('close',()=>{state.conn=null;connectBtn.disabled=false;render()});
   state.conn.on('error',()=>{connectBtn.disabled=false;status.textContent='연결에 실패했어요. TV QR을 다시 확인해 주세요.'});
  });
  state.peer.on('error',e=>{connectBtn.disabled=false;status.textContent='연결 오류: '+e.type});
 }
 async function scan(){
  if(!window.jsQR){alert('QR 스캔 모듈을 불러오지 못했어요.');return}
  // showModal() 팝업은 z-index와 상관없이 맨 위에 뜨므로, 스캔하는 동안에는 닫아 둠
  dlg.close();
  const overlay=document.createElement('div');overlay.className='tv-scan-overlay';
  overlay.innerHTML='<div class="tv-scan-card"><b>TV 연결 QR 스캔</b><p>TV 화면의 QR 코드를 카메라에 비춰주세요.</p><video autoplay playsinline></video><small>카메라를 준비하고 있어요...</small><button type="button">닫기</button></div>';
  document.body.appendChild(overlay);const video=overlay.querySelector('video'),hint=overlay.querySelector('small');
  let stream=null,raf=0,closed=false;const close=()=>{closed=true;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());overlay.remove();render();if(!dlg.open)dlg.showModal()};
  overlay.querySelector('button').onclick=close;
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(closed){stream.getTracks().forEach(t=>t.stop());return}video.srcObject=stream;await video.play();
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
   const tick=()=>{if(closed)return;if(video.readyState>=2){canvas.width=video.videoWidth;canvas.height=video.videoHeight;ctx.drawImage(video,0,0);
    const d=ctx.getImageData(0,0,canvas.width,canvas.height),qr=jsQR(d.data,d.width,d.height,{inversionAttempts:'attemptBoth'});
    if(qr&&/^johto-[a-z0-9]+$/i.test(qr.data.trim())){const target=qr.data.trim();close();connect(target);return}}
    raf=requestAnimationFrame(tick)};
   hint.textContent='QR 코드를 화면 안에 맞춰주세요.';tick();
  }catch(e){hint.textContent=e.message||'카메라를 사용할 수 없어요.'}
 }
 connectBtn.addEventListener('click',()=>{if(state.conn?.open){render();return}scan()});
 window.addEventListener('beforeunload',()=>{try{state.conn?.close();state.peer?.destroy()}catch{}});
 render();
})();
