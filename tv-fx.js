// TV의 포켓몬이 돌아다니다가 타입에 맞는 기술을 씀
(function(){
 const stage=document.getElementById('pokemonStage');if(!stage)return;
 // glyphs: 입자 모양, shape: beam(한 방향으로 발사) / zap(번개) / burst(사방으로 퍼짐)
 const MOVES={
  fire:{name:'불꽃 뿜기',shape:'beam',glyphs:['🔥'],color:'#ff7a2f'},
  water:{name:'물대포',shape:'beam',glyphs:['💧','🫧'],color:'#3d9be9'},
  electric:{name:'번개',shape:'zap',glyphs:['⚡'],color:'#f4b400'},
  grass:{name:'잎날 날리기',shape:'beam',glyphs:['🍃','🌿'],color:'#4ba35a'},
  ice:{name:'눈보라',shape:'beam',glyphs:['❄️'],color:'#62b8d8'},
  flying:{name:'회오리바람',shape:'burst',glyphs:['🌪️','💨'],color:'#7b93c9'},
  psychic:{name:'신비한 파동',shape:'burst',glyphs:['🔮','✨'],color:'#e0609a'},
  ghost:{name:'도깨비불',shape:'burst',glyphs:['👻','🟣'],color:'#7b62a8'},
  dragon:{name:'용의 숨결',shape:'beam',glyphs:['☄️','✨'],color:'#6a5ae0'},
  rock:{name:'바위 던지기',shape:'beam',glyphs:['🪨'],color:'#8d7b5a'},
  ground:{name:'모래바람',shape:'beam',glyphs:['🟤','💨'],color:'#b98a4b'},
  poison:{name:'거품 뿜기',shape:'beam',glyphs:['🫧','🟣'],color:'#9b59b6'},
  bug:{name:'실 뿜기',shape:'beam',glyphs:['🕸️'],color:'#8a9a2a'},
  fighting:{name:'연속 펀치',shape:'beam',glyphs:['👊','💥'],color:'#c8503c'},
  steel:{name:'반짝 광선',shape:'beam',glyphs:['⚙️','✨'],color:'#6f8696'},
  dark:{name:'달빛 그림자',shape:'burst',glyphs:['🌙','✨'],color:'#54486a'},
  fairy:{name:'요정의 바람',shape:'burst',glyphs:['💖','✨'],color:'#e877b8'},
  normal:{name:'반짝 별',shape:'burst',glyphs:['⭐','✨'],color:'#d99a1e'}
 };
 // 기술 켜기·끄기: 고른 값은 다음에 열어도 유지
 const toggle=document.getElementById('fxToggle');
 let enabled=true;try{enabled=localStorage.getItem('tv-fx')!=='off'}catch{}
 const showMode=()=>{toggle.textContent=enabled?'✨ 기술 켜짐':'🚫 기술 꺼짐';toggle.setAttribute('aria-pressed',String(enabled))};
 toggle.addEventListener('click',()=>{
  enabled=!enabled;showMode();try{localStorage.setItem('tv-fx',enabled?'on':'off')}catch{}
  if(!enabled)stage.querySelectorAll('.fx').forEach(el=>el.remove());
 });
 showMode();
 const cache=new Map();
 // 타입은 도감 번호로 조회. 타요·다이노처럼 번호가 없으면 반짝 별
 function typeOf(id){
  if(!/^\d+$/.test(id))return Promise.resolve('normal');
  if(!cache.has(id))cache.set(id,fetch('https://pokeapi.co/api/v2/pokemon/'+id).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
   const types=d.types.map(t=>t.type.name);
   // 노말·비행처럼 두 타입이면 비행 기술을 우선
   return types[0]==='normal'&&types[1]?types[1]:types[0];
  }).catch(()=>{cache.delete(id);return 'normal'}));
  return cache.get(id);
 }
 function particle(text,x,y,size,frames,options){
  const el=document.createElement('span');el.className='fx';el.textContent=text;el.setAttribute('aria-hidden','true');
  el.style.left=x+'px';el.style.top=y+'px';el.style.fontSize=size+'px';
  stage.appendChild(el);
  el.animate(frames,Object.assign({fill:'both',easing:'ease-out'},options)).onfinish=()=>el.remove();
 }
 const at=(x,y,scale,turn)=>'translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+scale+') rotate('+(turn||0)+'deg)';
 function cast(sprite,move,quiet){
  if(!enabled)return;
  const s=stage.getBoundingClientRect(),r=sprite.getBoundingClientRect();
  if(!r.width)return;
  const cx=r.left-s.left+r.width/2,cy=r.top-s.top+r.height*.42,size=Math.max(18,r.width*.34);
  // 화면이 더 넓은 쪽으로 발사
  const dir=cx<s.width/2?1:-1,reach=Math.min(s.width*.32,r.width*3.2);
  sprite.querySelector('img').animate([{transform:'none'},{transform:'translateX('+(-dir*8)+'px) scale(.92)'},{transform:'translateX('+(dir*10)+'px) scale(1.18)'},{transform:'none'}],{duration:700,easing:'ease-in-out'});
  const label=document.createElement('span');label.className='fx fx-name';label.textContent=move.name+'!';label.style.background=move.color;
  label.style.left=Math.min(s.width-80,Math.max(80,cx))+'px';label.style.top=Math.max(70,r.top-s.top-6)+'px';if(!quiet)stage.appendChild(label);
  label.animate([{opacity:0,transform:at(0,8,.6)},{opacity:1,transform:at(0,-6,1.08),offset:.2},{opacity:1,transform:at(0,-8,1),offset:.8},{opacity:0,transform:at(0,-20,.95)}],{duration:1600}).onfinish=()=>label.remove();
  const glyph=i=>move.glyphs[i%move.glyphs.length];
  if(move.shape==='beam'){
   for(let i=0;i<16;i++){
    const spread=(Math.random()-.5)*r.height*.8;
    particle(glyph(i),cx+dir*r.width*.3,cy,size,[{opacity:0,transform:at(0,0,.3)},{opacity:1,transform:at(dir*reach*.25,spread*.25,.8),offset:.2},{opacity:0,transform:at(dir*reach,spread,1.4,dir*180)}],{duration:850,delay:200+i*55});
   }
  }else if(move.shape==='zap'){
   for(let i=0;i<9;i++){
    const x=(Math.random()-.5)*r.width*2.4,y=(Math.random()-.5)*r.height*1.6;
    particle(glyph(i),cx+x,cy+y,size*1.3,[{opacity:0,transform:at(0,-30,.4)},{opacity:1,transform:at(0,0,1.3),offset:.2},{opacity:.2,transform:at(0,0,1),offset:.45},{opacity:1,transform:at(0,0,1.2),offset:.65},{opacity:0,transform:at(0,8,.8)}],{duration:650,delay:150+i*90});
   }
  }else{
   for(let i=0;i<14;i++){
    const a=i/14*Math.PI*2,d=r.width*1.4;
    particle(glyph(i),cx,cy,size,[{opacity:0,transform:at(0,0,.3)},{opacity:1,transform:at(Math.cos(a)*d*.5,Math.sin(a)*d*.5,1),offset:.35},{opacity:0,transform:at(Math.cos(a+.7)*d,Math.sin(a+.7)*d,1.2,200)}],{duration:1200,delay:200+i*25});
   }
  }
 }
 // 같은 타입이 3마리 이상이면 가끔 다 함께 발사
 let groupUntil=0;
 setInterval(async()=>{
  if(document.hidden||!enabled)return;
  const groups={};
  for(const sprite of stage.querySelectorAll('.pokemon-sprite')){const type=await typeOf(sprite.dataset.id||'');(groups[type]=groups[type]||[]).push(sprite)}
  const ready=Object.entries(groups).filter(([,list])=>list.length>=3);
  if(!ready.length)return;
  const [type,list]=ready[Math.floor(Math.random()*ready.length)],move=MOVES[type]||MOVES.normal;
  if(!enabled)return;
  groupUntil=Date.now()+2500;
  const banner=document.createElement('span');banner.className='fx fx-name fx-group';banner.textContent='다 함께 '+move.name+'!';banner.style.background=move.color;stage.appendChild(banner);
  banner.animate([{opacity:0,transform:'translateX(-50%) scale(.5)'},{opacity:1,transform:'translateX(-50%) scale(1.1)',offset:.2},{opacity:1,transform:'translateX(-50%) scale(1)',offset:.8},{opacity:0,transform:'translateX(-50%) scale(.95)'}],{duration:2200,fill:'both'}).onfinish=()=>banner.remove();
  list.forEach(sprite=>cast(sprite,move,true));
 },15000);
 // 도착하면 한 번, 그 뒤로는 4~10초마다 한 번씩
 function train(sprite){
  const next=delay=>setTimeout(async()=>{
   if(!sprite.isConnected)return;
   const type=await typeOf(sprite.dataset.id||'');
   // 화면이 가려졌을 때는 쉬고, 동시에 너무 많은 효과가 겹치지 않게 함
   if(sprite.isConnected&&!document.hidden&&Date.now()>groupUntil&&stage.querySelectorAll('.fx').length<60)cast(sprite,MOVES[type]||MOVES.normal);
   next(4000+Math.random()*6000);
  },delay);
  next(1200);
 }
 new MutationObserver(list=>list.forEach(m=>m.addedNodes.forEach(n=>{if(n.classList&&n.classList.contains('pokemon-sprite'))train(n)}))).observe(stage,{childList:true});
})();
