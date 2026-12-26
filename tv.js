(function(){
 const code=document.getElementById('peerCode'),qr=document.getElementById('qrCode'),status=document.getElementById('status'),welcome=document.getElementById('welcome'),stage=document.getElementById('pokemonStage');
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
 if(!window.Peer){status.textContent='연결 모듈을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';return}
 const id='johto-'+Math.random().toString(36).slice(2,8),sprites=new Map();
 let sequence=0;
 const peer=new Peer(id);
 peer.on('open',function(){
  code.textContent=id;
  if(window.QRCode)new QRCode(qr,{text:id,width:196,height:196,colorDark:'#23372c',colorLight:'#ffffff',correctLevel:QRCode.CorrectLevel.M});
  status.textContent='앱에서 QR 코드를 스캔해 주세요.';
 });
 peer.on('connection',function(conn){
  status.textContent='태블릿과 연결 중...';
  conn.on('open',function(){status.textContent='✓ 연결됐어요! 색칠한 포켓몬을 기다리는 중이에요.'});
  conn.on('data',function(data){
   if(!data||data.type!=='pokemon-frame'||!data.image)return;
   const key='pokemon-'+(++sequence);
   const sprite=document.createElement('div');sprite.className='pokemon-sprite';
   const img=document.createElement('img');img.alt=data.name||'포켓몬';img.src=data.image;
   const label=document.createElement('span');label.className='sprite-name';label.textContent=data.name||'포켓몬';
   sprite.append(img,label);stage.appendChild(sprite);sprites.set(key,sprite);
   img.classList.add('arriving');
   welcome.classList.add('hidden');stage.classList.remove('hidden');
   window.setTimeout(function(){
    const item=sprites.get(key);
    if(item){item.remove();sprites.delete(key)}
    if(sprites.size===0){stage.classList.add('hidden');welcome.classList.remove('hidden')}
   },60000);
  });
  conn.on('close',function(){status.textContent='연결이 끊어졌어요. QR 코드를 다시 스캔할 수 있어요.'});
 });
 peer.on('error',function(e){status.textContent='연결 오류: '+e.type+' · 새로고침해 주세요.'});
})();