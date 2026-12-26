// TV 배경 맵 선택: 고른 맵은 다음에 열어도 유지
(function(){
 const scene=document.querySelector('.scene'),buttons=[...document.querySelectorAll('[data-map]')];
 const show=name=>{
  if(!buttons.some(b=>b.dataset.map===name))name='field';
  scene.dataset.map=name;
  // 들판은 원래 화면 그대로
  scene.style.backgroundImage=name==='field'?'':'url(./maps/'+name+'.svg)';
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.map===name)));
  try{localStorage.setItem('tv-map',name)}catch{}
 };
 buttons.forEach(b=>b.addEventListener('click',()=>show(b.dataset.map)));
 let saved;try{saved=localStorage.getItem('tv-map')}catch{}
 show(saved||'field');
})();
