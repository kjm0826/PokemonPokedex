(function(){
 const code=document.getElementById('peerCode'),qr=document.getElementById('qrCode'),status=document.getElementById('status'),welcome=document.getElementById('welcome'),stage=document.getElementById('pokemonStage');
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
 if(!window.Peer){status.textContent='연결 모듈을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';return}
 const id='johto-'+Math.random().toString(36).slice(2,8),sprites=new Map();
 let sequence=0;
 const peer=new Peer(id);
 function wander(sprite){
  if(!sprite.isConnected)return;
  const maxX=Math.max(0,stage.clientWidth-sprite.offsetWidth);
  const maxY=Math.max(0,stage.clientHeight-sprite.offsetHeight);
  const x=Math.random()*maxX,y=Math.random()*maxY;
  const left=parseFloat(sprite.style.left)||0,top=parseFloat(sprite.style.top)||0;
  const dx=x-left,dy=y-top;
  const duration=5500+Math.random()*6500;
  const rotation=(Math.random()*12-6);
  const motion=sprite.animate([
   {transform:'translate3d(0,0,0) rotate(0deg)'},
   {transform:'translate3d('+dx+'px,'+dy+'px,0) rotate('+rotation+'deg)'}
  ],{duration:duration,easing:'ease-in-out',fill:'forwards'});
  motion.onfinish=()=>{
   if(!sprite.isConnected)return;
   motion.cancel();
   sprite.style.left=x+'px';sprite.style.top=y+'px';sprite.style.transform='none';
   wander(sprite);
  };
 }
 function addPokemon(data){
  const key='pokemon-'+(++sequence);
  const sprite=document.createElement('div');sprite.className='pokemon-sprite';sprite.dataset.id=data.id||'';
  const img=document.createElement('img');img.alt=data.name||'포켓몬';img.src=data.image;
  const label=document.createElement('span');label.className='sprite-name';label.textContent=data.name||'포켓몬';
  sprite.append(img,label);
  const w=stage.clientWidth,h=stage.clientHeight;
  const itemW=Math.min(110,Math.max(52,w*(w>h?.075:.16)));
  const itemH=Math.min(125,Math.max(62,h*.14));
  sprite.style.width=itemW+'px';sprite.style.height=itemH+'px';
  sprite.style.left=Math.max(0,Math.random()*(w-itemW))+'px';
  sprite.style.top=Math.max(0,Math.random()*(h-itemH))+'px';
  sprite.style.zIndex=String(2+Math.floor(Math.random()*5));
  stage.appendChild(sprite);sprites.set(key,sprite);
  img.classList.add('arriving');
  welcome.classList.add('hidden');stage.classList.remove('hidden');
  wander(sprite);
  window.setTimeout(function(){
   const item=sprites.get(key);
   if(item){item.getAnimations().forEach(a=>a.cancel());item.remove();sprites.delete(key)}
   if(sprites.size===0){stage.classList.add('hidden');welcome.classList.remove('hidden')}
  },180000);
 }
 peer.on('open',function(){
  code.textContent=id;
  if(window.QRCode)new QRCode(qr,{text:id,width:196,height:196,colorDark:'#23372c',colorLight:'#ffffff',correctLevel:QRCode.CorrectLevel.M});
  status.textContent='앱에서 QR 코드를 스캔해 주세요.';
 });
 peer.on('connection',function(conn){
  status.textContent='태블릿과 연결 중...';
  conn.on('open',function(){status.textContent='✓ 연결됐어요! 색칠한 포켓몬을 기다리는 중이에요.'});
  conn.on('data',function(data){if(data&&data.type==='pokemon-frame'&&data.image)addPokemon(data)});
  conn.on('close',function(){status.textContent='연결이 끊어졌어요. QR 코드를 다시 스캔할 수 있어요.'});
 });
 peer.on('error',function(e){status.textContent='연결 오류: '+e.type+' · 새로고침해 주세요.'});
})();
