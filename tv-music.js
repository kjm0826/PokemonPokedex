// 배경 음악: YouTube 공식 플레이어로 연주곡(노래 없는 버전)만 재생
(function(){
 const tracks={
  // Johto Odyssey · 하트골드/소울실버 오케스트라 편곡 (Kunning Fox)
  orchestra:{embed:'videoseries?list=PLXTBVUDwK1VzwETArh7jniUc-ek0Yqlch&',link:'https://www.youtube.com/playlist?list=PLXTBVUDwK1VzwETArh7jniUc-ek0Yqlch'},
  // 관동·성도·호연 피아노 메들리
  piano:{embed:'9XsqwdGE5z0?playlist=9XsqwdGE5z0&',link:'https://www.youtube.com/watch?v=9XsqwdGE5z0'}
 };
 const player=document.getElementById('musicPlayer'),frame=document.getElementById('musicFrame'),link=document.getElementById('musicLink');
 const buttons=document.querySelectorAll('[data-music]');
 buttons.forEach(button=>button.addEventListener('click',()=>{
  const key=button.dataset.music,track=tracks[key];
  buttons.forEach(b=>{if(b.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',String(b===button))});
  frame.textContent='';player.classList.toggle('hidden',!track);
  if(!track)return;
  const iframe=document.createElement('iframe');
  iframe.title='배경 음악';iframe.allow='autoplay; encrypted-media';
  iframe.src='https://www.youtube.com/embed/'+track.embed+'autoplay=1&loop=1&playsinline=1';
  frame.appendChild(iframe);link.href=track.link;
 }));
})();
