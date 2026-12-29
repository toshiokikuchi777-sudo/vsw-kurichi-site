'use strict';
const zh = document.documentElement.lang === 'zh-CN';
const get=id=>document.getElementById(id);
const sheets=[...document.querySelectorAll('.sheet')], number=i=>String(i+1).padStart(2,'0');
let current=0,busy=false;
const contents=get('index'),player=get('player'),video=get('film'),choices=get('choices');
const smooth=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const indexButtons=sheets.map((el,i)=>{
 const b=document.createElement('button');b.innerHTML='<span class="num">'+number(i)+'</span>'+el.dataset.name;
 b.addEventListener('click',()=>{contents.close();jump(i,true)});choices.append(b);return b;
});
const translate = get('translate');
const languagePath = translate.getAttribute('href');
function display(i){
 current=i;
 translate.href = languagePath + (i ? '#p'+(i+1) : '');
 get('caption').textContent=sheets[i].dataset.name;
 get('num').textContent=number(i);
 get('prev').disabled=i===0;get('next').disabled=i===sheets.length-1;
 get('progress').style.transform='scaleX('+((i+1)/sheets.length)+')';
 indexButtons.forEach((b,j)=>{if(j===i)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
}
function measure(){
 busy=false;
 const topEdge=get('bar').offsetHeight+parseFloat(getComputedStyle(get('sheets')).rowGap);
 const axis=Math.min((get('bar').offsetHeight+innerHeight)/2,topEdge+sheets[0].getBoundingClientRect().height/2);
 let best=Infinity,which=0;
 sheets.forEach((el,i)=>{const b=el.getBoundingClientRect();const d=Math.abs((b.top+b.bottom)/2-axis);if(d<best){best=d;which=i}});
 if(scrollY<3)which=0;
 else if(scrollY+innerHeight>=document.documentElement.scrollHeight-3)which=sheets.length-1;
 if(which!==current)display(which);
}
function jump(i,instant=false){
 i=Math.min(sheets.length-1,Math.max(0,i));
 const target=sheets[i].getBoundingClientRect();
 const y=scrollY+target.top-get('bar').offsetHeight-parseFloat(getComputedStyle(get('sheets')).rowGap);
 scrollTo({top:y,behavior:instant||!smooth?'instant':'smooth'});
 display(i);
}
function fit(){
 const s=sheets[0].getBoundingClientRect().width/1200;
 document.documentElement.style.setProperty('--s',s);
 for(const el of document.querySelectorAll('.c')){
  if(el.dataset.fit)continue;
  const range=document.createRange();range.selectNodeContents(el);
  const need=range.getBoundingClientRect().width/s;
  const size=parseFloat(el.style.fontSize);
  if(need>el.offsetWidth+1&&size>0)el.style.fontSize=(size*el.offsetWidth/need*.995)+'px';
  el.dataset.fit='1';
 }
}
const hashPage=()=>/^#p\d+$/.test(location.hash) ? Math.min(sheets.length,Math.max(1,Number(location.hash.slice(2))))-1 : 0;
display(hashPage());fit();
let lastWidth=innerWidth;
new ResizeObserver(()=>{fit();if(innerWidth!==lastWidth){lastWidth=innerWidth;jump(current,true)}}).observe(sheets[0]);
addEventListener('scroll',()=>{if(!busy){busy=true;requestAnimationFrame(measure)}},{passive:true});
get('openIndex').onclick=()=>{contents.showModal();indexButtons[current].focus({preventScroll:true});contents.scrollTop=Math.max(0,indexButtons[current].offsetTop-contents.clientHeight/2)};
get('next').onclick=()=>jump(current+1);get('prev').onclick=()=>jump(current-1);
get('expand').hidden=!document.fullscreenEnabled;
get('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){get('expand').hidden=true}};
document.addEventListener('fullscreenchange',()=>{const label=document.fullscreenElement?(zh?'退出全屏':'全画面を終了'):(zh?'全屏':'全画面');
 get('expand').setAttribute('aria-label',label);
 get('expand').title=label;requestAnimationFrame(()=>jump(current,true))});
for(const d of [contents,player]){
 d.querySelector('[data-close]').onclick=()=>d.close();
 d.addEventListener('click',event=>{if(event.target===d){const r=d.getBoundingClientRect();if(event.clientY<r.top||event.clientY>r.bottom||event.clientX<r.left||event.clientX>r.right)d.close()}});
}
const watches=[...document.querySelectorAll('.watch')];
function release(){
 video.pause();
 video.removeAttribute('src');
 video.load();
}
function playDemo(btn){
 release();
 get('filmname').textContent=btn.dataset.title;
 get('issue').hidden=true;
 player.classList.add('demo');
 video.src=btn.dataset.video;
 if(!player.open)player.showModal();
 video.play().catch(e=>{if(e.name!=='NotAllowedError'&&e.name!=='AbortError')get('issue').hidden=false});
}
video.addEventListener('error',()=>{if(player.open)get('issue').hidden=false});
watches.forEach(btn=>btn.onclick=()=>playDemo(btn));
player.addEventListener('close',release);
addEventListener('keydown',e=>{
 if(contents.open||player.open||e.altKey||e.ctrlKey||e.metaKey)return;
 const keys={ArrowRight:current+1,PageDown:current+1,ArrowLeft:current-1,PageUp:current-1,Home:0,End:sheets.length-1};
 if(e.key in keys){e.preventDefault();jump(keys[e.key])}
});
if(location.hash)requestAnimationFrame(()=>jump(hashPage(),true));
addEventListener('hashchange',()=>jump(hashPage(),true));
