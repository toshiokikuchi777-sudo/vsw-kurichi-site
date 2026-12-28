'use strict'
const by=id=>document.getElementById(id)
const {films,chapters}=library
const dialog=by('player'),v=by('v'),q=by('q'),grid=by('grid')
const icon=i=>'<svg aria-hidden="true"><use href="#'+i+'"/></svg>'
const key='vsw.english.1'
let state={}
try{state=JSON.parse(localStorage.getItem(key))||{}}catch{}
const saved=new Set(state.saved||[]),watched=new Set(state.watched||[])
const remember=()=>{try{localStorage.setItem(key,JSON.stringify({saved:[...saved],watched:[...watched]}))}catch{}}
const clean=s=>s.toLowerCase().normalize('NFKC').replace(/[’']/g,'').replace(/é/g,'e')
let tab='shorts',order='asc',chapter=0,visible=[],playlist=[],i=0,audioMode=false,token=0,noteTimer,gesture
const text=new Map(films.map(e=>[e.n,clean([e.n,e.name,e.ename,e.arc,chapters[e.chapter-1],...e.say,e.meaning].join(' '))]))
function tile(e,set){
 const b=document.createElement('button')
 b.className='tile'+(!set&&watched.has(e.n)?' done':'')
 b.dataset.episode=e.n
 const number=set?'Vol. '+e.chapter:'#'+e.n
 const label=set?chapters[e.chapter-1]:e.ename
 b.innerHTML='<span class="picture"><img alt="" width="240" height="300" loading="lazy" src="art/'+e.n+'.webp?v=kurichi"><span class="number">'+number+'</span><span class="focus" lang="en"></span><span class="duration">'+(set?'10 本':'0:16')+'</span></span><strong lang="en"></strong><small></small>'
 b.querySelector('.focus').textContent=e.gloss
 b.querySelector('strong').textContent=label
 b.querySelector('small').textContent=set?e.arc:e.name
 b.setAttribute('aria-label',label+'　'+(set?e.arc:e.name))
 b.onclick=()=>{
  if(set){chapter=e.chapter;render();return}
  launch(visible,visible.indexOf(e),false)
 }
 return b
}
function render(){
 const list=tab==='series'&&!chapter
 by('filters').hidden=list
 by('group').hidden=!chapter
 if(chapter)by('group').querySelector('h2').textContent=chapters[chapter-1]
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',tab===b.dataset.view))
 document.querySelectorAll('[data-sort]').forEach(b=>b.setAttribute('aria-pressed',order===b.dataset.sort))
 const terms=clean(q.value.trim()).split(/\s+/)
 visible=films.filter(e=>(!chapter||chapter===e.chapter)&&(tab!=='saved'||saved.has(e.n))&&terms.every(t=>text.get(e.n).includes(t)))
 if(order==='desc')visible.reverse()
 if(order==='shuffle')for(let a=visible.length-1;a>0;a--){
  const r=Math.floor(Math.random()*(a+1))
  ;[visible[r],visible[a]]=[visible[a],visible[r]]
 }
 grid.classList.toggle('sets',list)
 grid.replaceChildren(...(list?films.filter((e,j)=>j%10===0):visible).map(e=>tile(e,list)))
 by('nothing').hidden=visible.length>0
 by('nothing').textContent=tab==='saved'&&!saved.size?'再生画面の♡から、好きな話を保存できます。':'一致する動画がありません。'
}
function select(name){
 tab=name;order='asc';chapter=0;q.value='';render()
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>select(b.dataset.view))
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{order=b.dataset.sort;render()})
by('back').onclick=()=>select('series')
q.oninput=()=>{chapter=0;tab='shorts';render()}
by('search').onsubmit=ev=>{
 ev.preventDefault();q.blur();by('tabs').scrollIntoView({block:'start'})
}
function menu(show){
 by('drawer').hidden=!show;by('menu').setAttribute('aria-expanded',show)
}
by('menu').onclick=()=>menu(by('drawer').hidden)
document.addEventListener('click',ev=>{if(!ev.target.closest('#drawer,#menu'))menu(false)})
function notify(message){
 clearTimeout(noteTimer)
 by('message').textContent=message;by('message').hidden=false
 noteTimer=setTimeout(()=>by('message').hidden=true,2600)
}
function setMode(value){
 audioMode=value
 by('radio').hidden=!value
 by('mode').innerHTML=icon(value?'mobile':'ear')
 by('mode').setAttribute('aria-label',value?'動画を見る':'聞き流しに切り替え')
 by('start').hidden=!v.paused||value
 updateLine()
}
function updateLine(){
 if(!audioMode||!playlist[i])return
 const e=playlist[i],t=v.currentTime
 by('line').textContent=t<e.start?e.ename:t<12?e.say[Math.floor(t/4)]:e.eng
 by('gloss').textContent=t<12?'':e.gloss+'　'+e.meaning
}
function soundState(){
 by('start').hidden=!v.paused||audioMode
 by('toggle').innerHTML=v.paused?icon('play'):'<svg viewBox="0 0 24 24" style="stroke-width:5"><path d="M7 5v14M17 5v14"/></svg>'
 by('toggle').setAttribute('aria-label',v.paused?'再生':'一時停止')
}
function play(){
 const id=token
 v.play().catch(err=>{if(id===token&&err.name!=='AbortError'){soundState();if(v.error)notify('再生できません。もう一度お試しください。')}})
}
function show(j,autoplay=true){
 const e=playlist[j]
 if(!e)return
 i=j;token++
 if(!dialog.open)dialog.showModal()
 v.pause()
 by('message').hidden=true
 by('prev').disabled=j===0
 by('next').disabled=j===playlist.length-1
 by('like').setAttribute('aria-pressed',saved.has(e.n))
 by('counter').textContent='#'+e.n+'　'+(j+1)+' / '+playlist.length
 by('radio').querySelector('h2').textContent=chapters[e.chapter-1]
 by('radio').querySelector('img').src='art/'+e.n+'.webp?v=kurichi'
 v.setAttribute('aria-label',e.ename)
 v.poster='art/'+e.n+'.webp?v=kurichi'
 v.src='v/'+e.n+'.mp4?v=kurichi'
 v.preload='metadata'
 setMode(audioMode)
 if(autoplay)play()
 else soundState()
}
function launch(queue,j,audio,autoplay=true){
 playlist=queue.slice();audioMode=audio;show(j,autoplay)
}
by('watch').onclick=()=>launch(films,0,false)
by('listen').onclick=()=>launch(films,0,true)
by('mode').onclick=()=>setMode(!audioMode)
by('toggle').onclick=()=>v.paused?play():v.pause()
by('start').onclick=play
by('prev').onclick=()=>show(i-1)
by('next').onclick=()=>show(i+1)
by('like').onclick=()=>{
 const n=playlist[i].n
 if(saved.has(n))saved.delete(n)
 else saved.add(n)
 by('like').setAttribute('aria-pressed',saved.has(n))
 remember()
}
by('copy').onclick=async()=>{
 const url=new URL('./?v='+playlist[i].n,location.href).href
 try{await navigator.clipboard.writeText(url);notify('URLをコピーしました')}catch{prompt('動画のURL',url)}
}
by('close').onclick=()=>dialog.close()
dialog.onclick=ev=>{if(ev.target===dialog)dialog.close()}
dialog.onclose=()=>{
 token++;v.pause();v.removeAttribute('src');v.removeAttribute('poster');v.load()
 if(tab==='saved')render()
 if(location.search)history.replaceState(null,'',location.pathname)
}
v.onplay=v.onpause=soundState
v.ontimeupdate=updateLine
v.onended=()=>{
 if(!dialog.open||!v.ended)return
 const n=playlist[i].n
 watched.add(n);remember()
 if(tab!=='series')grid.querySelector('[data-episode="'+n+'"]')?.classList.add('done')
 if(i+1<playlist.length)show(i+1)
 else soundState()
}
document.onkeydown=ev=>{
 if(ev.key==='Escape')menu(false)
 if(!dialog.open)return
 if(ev.key==='ArrowUp'||ev.key==='ArrowDown'){ev.preventDefault();show(i+(ev.key==='ArrowUp'?-1:1))}
}
by('screen').addEventListener('touchstart',ev=>{gesture=ev.touches[0]},{passive:true})
by('screen').addEventListener('touchend',ev=>{
 if(!gesture)return
 const dy=ev.changedTouches[0].clientY-gesture.clientY,dx=ev.changedTouches[0].clientX-gesture.clientX
 gesture=null
 if(Math.abs(dy)>58&&Math.abs(dy)>Math.abs(dx)*1.7)show(i-Math.sign(dy))
},{passive:true})
render()
const direct=Number(new URLSearchParams(location.search).get('v'))
if(films.some(e=>e.n===direct))launch(films,direct-51,false,false)
