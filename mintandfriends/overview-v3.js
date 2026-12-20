for(const track of document.querySelectorAll('.slide-track')){
 const bar=track.previousElementSibling.querySelector('.slide-controls');
 const slides=Array.from(track.querySelectorAll('.slide'));
 const [prev,next]=bar.querySelectorAll('button'); const counter=bar.querySelector('output');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 function update(){
   const max=track.scrollWidth-track.clientWidth;
   let i=0;for(let k=1;k<slides.length;k++)
     if(Math.abs(slides[k].offsetLeft-track.scrollLeft)<Math.abs(slides[i].offsetLeft-track.scrollLeft))i=k;
   prev.disabled=track.scrollLeft<2;
   next.disabled=max-track.scrollLeft<2;
   bar.hidden=max<2;
   const label=(next.disabled ? slides.length : i+1)+' / '+slides.length;
   if(counter.textContent!==label)counter.textContent=label;
 }
 function move(dir){
   const delta=slides.length>1?slides[1].offsetLeft-slides[0].offsetLeft:track.clientWidth;
   track.scrollBy({left:dir*delta,behavior:reduced.matches?'auto':'smooth'});
 }
 prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
 track.addEventListener('scroll',update,{passive:true});
 track.addEventListener('keydown',e=>{if(e.target!==track)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}});
 if('ResizeObserver' in window)new ResizeObserver(update).observe(track);
 else window.addEventListener('resize',update,{passive:true});
 update();
}

const dialog=document.getElementById('shot-zoom');
if(typeof dialog.showModal==='function'){
 let origin;
 for(const btn of document.querySelectorAll('.zoom-shot')){
   btn.addEventListener('click',()=>{origin=btn;const img=btn.previousElementSibling, large=dialog.querySelector('img');large.src=img.src;large.alt=img.alt;dialog.showModal();});
 }
 dialog.querySelector('button').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(origin)origin.focus();dialog.querySelector('img').removeAttribute('src');});
}else for(const btn of document.querySelectorAll('.zoom-shot'))btn.hidden=true;
