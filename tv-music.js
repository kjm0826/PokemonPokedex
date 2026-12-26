// 배경 음악: 외부 연결 없이 TV에서 직접 연주 (저작권이 끝난 클래식) + 기기에 있는 음악 파일 재생
(function(){
 const buttons=document.querySelectorAll('[data-music]'),picker=document.getElementById('musicFiles'),note=document.getElementById('musicNote');
 const Ctx=window.AudioContext||window.webkitAudioContext;
 let ctx=null,out=null,timer=0,audio=null,url='',request=0;

 const midi=name=>{const m=name.match(/^([A-G])(#?)(\d)$/);return 12*(+m[3]+1)+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]?1:0)};
 const list=text=>text.split(' ').map(midi);

 // 바흐 「평균율 1번 전주곡」 (앞 18마디 + 으뜸화음 마무리): 한 마디 = 다섯 음
 const BACH=['C4 E4 G4 C5 E5','C4 D4 A4 D5 F5','B3 D4 G4 D5 F5','C4 E4 G4 C5 E5','C4 E4 A4 E5 A5','C4 D4 F#4 A4 D5','B3 D4 G4 D5 G5','B3 C4 E4 G4 C5','A3 C4 E4 G4 C5','D3 A3 D4 F#4 C5','G3 B3 D4 G4 B4','G3 A#3 E4 G4 C#5','F3 A3 D4 A4 D5','F3 G#3 D4 F4 B4','E3 G3 C4 G4 C5','E3 F3 A3 C4 F4','D3 F3 A3 C4 F4','G2 D3 G3 B3 F4','C3 E3 G3 C4 E4'].map(list);
 // 파헬벨 「캐논」: 반복되는 저음 8음 위에 바이올린 선율을 차례로 올림
 const BASS=list('D3 A2 B2 F#2 G2 D2 G2 A2');
 const LINES=[list('F#5 E5 D5 C#5 B4 A4 B4 C#5'),list('D5 C#5 B4 A4 G4 F#4 G4 E4'),list('D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4')];

 // [시작(초), 음, 길이(초), 세기]
 function score(key){
  const notes=[];let t=0;
  if(key==='piano'){
   const step=.21;
   BACH.forEach(bar=>{for(let half=0;half<2;half++){
    [0,1,2,3,4,2,3,4].forEach((n,i)=>notes.push([t+i*step,bar[n],step*(n<2?8-i:2.5),n<2?.2:.14]));
    t+=step*8;
   }});
  }else{
   const beat=1.1;
   [[],[0],[1],[2],[0,1],[0,2]].forEach(parts=>BASS.forEach((bass,i)=>{
    notes.push([t,bass,beat,.2],[t,bass+12,beat,.07]);
    parts.forEach(p=>{const per=LINES[p].length/BASS.length;for(let j=0;j<per;j++)notes.push([t+j*beat/per,LINES[p][i*per+j],beat/per,.11])});
    t+=beat;
   }));
  }
  return{notes:notes.sort((a,b)=>a[0]-b[0]),length:t+1.5};
 }

 function tone(key,at,pitch,length,volume){
  const piano=key==='piano',gain=ctx.createGain(),end=at+length+(piano?.5:.25);
  gain.gain.setValueAtTime(0,at);
  if(piano){gain.gain.linearRampToValueAtTime(volume,at+.008);gain.gain.exponentialRampToValueAtTime(volume*.3,at+length);}
  else{gain.gain.linearRampToValueAtTime(volume,at+Math.min(.14,length*.4));gain.gain.setValueAtTime(volume,at+length);}
  gain.gain.exponentialRampToValueAtTime(.0001,end);gain.connect(out);
  // 피아노는 배음을 섞고, 현악은 살짝 어긋난 두 음을 겹침
  const voices=piano?[['triangle',1,0,1],['sine',2,0,.25],['sine',3,0,.08]]:[['sawtooth',1,-5,.35],['sawtooth',1,5,.35],['sine',1,0,.6]];
  voices.forEach(([type,ratio,detune,level])=>{
   const osc=ctx.createOscillator(),mix=ctx.createGain();osc.type=type;mix.gain.value=level;
   osc.frequency.value=440*Math.pow(2,(pitch-69)/12)*ratio;osc.detune.value=detune;
   osc.connect(mix).connect(gain);osc.start(at);osc.stop(end);
  });
 }

 function playScore(key){
  ctx=new Ctx();ctx.resume();
  out=ctx.createBiquadFilter();out.type='lowpass';out.frequency.value=key==='piano'?3500:2200;
  const master=ctx.createGain();master.gain.value=.8;out.connect(master).connect(ctx.destination);
  const song=score(key);let start=ctx.currentTime+.1,index=0;
  const schedule=()=>{
   for(;;){
    if(index===song.notes.length){index=0;start+=song.length}
    const n=song.notes[index];if(start+n[0]>ctx.currentTime+1.5)break;
    tone(key,start+n[0],n[1],n[2],n[3]);index++;
   }
  };
  schedule();timer=setInterval(schedule,250);
 }

 // 고른 음악 파일은 이 기기 안에만 저장해서 다음에도 바로 재생
 function store(mode,work){
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open('tv-music',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('files');
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{const db=open.result,tx=db.transaction('files',mode),req=work(tx.objectStore('files'));
    tx.oncomplete=()=>{db.close();resolve(req.result)};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error)}};
  });
 }
 function playFiles(files){
  let i=0;audio=new Audio();
  const next=()=>{if(url)URL.revokeObjectURL(url);const file=files[i++%files.length];url=URL.createObjectURL(file);audio.src=url;note.textContent='♪ '+file.name;audio.play().catch(()=>{note.textContent='이 파일은 재생할 수 없어요.'})};
  audio.onended=next;next();
 }

 function stop(){
  request++;clearInterval(timer);
  if(ctx){ctx.close();ctx=null}
  if(audio){audio.onended=null;audio.pause();audio=null}
  if(url){URL.revokeObjectURL(url);url=''}
  note.textContent='';
 }
 const press=key=>buttons.forEach(b=>{if(b.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',String(b.dataset.music===key))});

 let saved=[];store('readonly',s=>s.get('list')).then(files=>{saved=files||[]}).catch(()=>{});
 buttons.forEach(button=>button.addEventListener('click',()=>{
  const key=button.dataset.music;
  if(key==='change'){picker.click();return}
  stop();press(key);
  if(key==='files'){
   if(saved.length)playFiles(saved);else{press('off');picker.click()}
  }else if(key!=='off'&&Ctx){
   playScore(key);note.textContent=key==='piano'?'♪ 바흐 · 평균율 1번 전주곡':'♪ 파헬벨 · 캐논';
  }
  document.querySelector('[data-music=change]').classList.toggle('hidden',key!=='files');
 }));
 picker.addEventListener('change',()=>{
  const files=Array.from(picker.files);picker.value='';if(!files.length)return;
  saved=files;stop();press('files');playFiles(files);
  document.querySelector('[data-music=change]').classList.remove('hidden');
  store('readwrite',s=>s.put(files,'list')).catch(()=>{});
 });
})();
