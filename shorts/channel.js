'use strict'
const by = selector => document.querySelector(selector)
const catalog = JSON.parse(by('#catalog').textContent)
const home = by('#home'), watch = by('#watch'), player = by('video')
const all = by('#all'), likes = by('#likes'), search = by('#find')
const cards = [...document.querySelectorAll('article')]
const get = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('kurichi.' + key)) ?? fallback }
  catch { return fallback }
}
const save = (key, value) => {
  try { localStorage.setItem('kurichi.' + key, JSON.stringify(value)) } catch {}
}
const press = (el, v) => el.setAttribute('aria-pressed', String(v))
const liked = new Set(get('likes', []))
const normalize = t => t.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, x => String.fromCharCode(x.charCodeAt(0) - 96)).replace(/[\s、。「」！!？?]/g, '')
const pick = id => catalog[id - 1]
const initial = +document.body.dataset.initial
let topic = 'すべて', reverse = false, favoritesOnly = false, auto = get('auto', true)
let current = 0, queue = [], shown = [], previousFocus = null, y = 0, fromHome = false
let pointer, messageTimer
history.scrollRestoration = 'manual'
press(by('#auto'), auto)
function updateLikes() {
  by('#count').textContent = liked.size ? ' ' + liked.size : ''
  for (const b of document.querySelectorAll('[data-like]')) {
    const i = +b.dataset.like
    press(b, liked.has(i))
    b.setAttribute('aria-label', '第' + i + '話をお気に入り' + (liked.has(i) ? 'から外す' : 'に追加'))
  }
  press(by('#fav'), liked.has(current))
}
function renderList() {
  const q = normalize(search.value)
  shown = []
  const list = reverse ? [...cards].reverse() : cards
  for (const item of list) {
    const it = pick(+item.dataset.i)
    const text = [it.title, it.cat, ...it.words].map(normalize).join(' ')
    const match = !q || (q.match(/^(?:第)?\d+(?:話)?$/) ? +q.replace(/\D/g,'') === it.i : text.includes(q))
    item.hidden = !(match && (!favoritesOnly || liked.has(it.i)) && (topic === 'すべて' || it.cat === topic))
    if (!item.hidden) shown.push(it.i)
    item.style.order = String(reverse ? 31 - it.i : it.i)
  }
  press(all, !favoritesOnly)
  press(likes, favoritesOnly)
  for (const b of document.querySelectorAll('[data-topic]')) press(b, b.dataset.topic === topic)
  by('#sort span').textContent = reverse ? '第30話から' : '第1話から'
  by('#results').hidden = !q || !shown.length
  by('#results').textContent = '「' + search.value + '」の検索結果　' + shown.length + ' 本'
  by('.empty').hidden = !!shown.length
  const noLikes = favoritesOnly && !liked.size
  by('.empty h2').textContent = noLikes ? 'お気に入りはまだありません' : 'おはなしが見つかりません'
  by('.empty p').textContent = noLikes ? 'ハートを押すと、この端末にお気に入りを保存できます。' : 'キーワードやジャンルを変えてみてください。'
  updateLikes()
}
function setView(only) {
  favoritesOnly = only
  topic = 'すべて'
  search.value = ''
  renderList()
}
function heart(id) {
  if (liked.has(id)) liked.delete(id)
  else liked.add(id)
  save('likes', [...liked])
  renderList()
}
const seriesName = 'ハリチくんとクリチちゃんのおやつじかん｜#クリチ'
function changeTitle(item) {
  document.title = (item ? '第' + item.i + '話「' + item.title + '」｜' : '') + seriesName
  by('link[rel="canonical"]').href = item ? item.href : '/shorts/'
}
function showList() {
  player.pause()
  player.removeAttribute('src')
  player.replaceChildren()
  player.load()
  watch.hidden = true
  home.hidden = false
  current = 0
  changeTitle()
  renderList()
  window.scrollTo(0, y)
  if (previousFocus?.offsetParent) previousFocus.focus({preventScroll:true})
}
function closePlayer() {
  if (fromHome) history.back()
  else {
    history.replaceState({}, '', '/shorts/')
    showList()
  }
}
function openStory(id, mode) {
  const item = pick(id)
  if (!item) return
  if (!current) {
    previousFocus = document.activeElement
    y = window.scrollY
  }
  const direct = mode === 'direct'
  if (mode === 'push') {
    history.pushState({inPlayer:true}, '', item.href)
    fromHome = true
  } else if (mode === 'replace') history.replaceState({inPlayer:fromHome}, '', item.href)
  if (!queue.includes(id)) queue = catalog.map(v => v.i)
  current = id
  const at = queue.indexOf(id), last = at === queue.length - 1
  home.hidden = true
  watch.hidden = false
  by('#message').textContent = ''
  by('#now').textContent = item.title
  by('#ep').textContent = '第' + id + '話　·　' + item.cat
  by('details').open = false
  by('#words').textContent = item.words.join('\n')
  by('#prev').disabled = at === 0
  by('#next').setAttribute('aria-label', last ? '一覧に戻る' : '次の話へ')
  by('#next span').textContent = last ? '一覧に戻る' : '次の話　' + pick(queue[at+1]).title
  if (!direct) {
    player.pause()
    player.setAttribute('aria-label', item.title)
    player.poster = item.pic
    const cc = document.createElement('track')
    Object.assign(cc, {kind:'captions',srclang:'ja',label:'日本語',src:item.src.replace('.mp4','.vtt')})
    player.replaceChildren(cc)
    player.src = item.src
    player.play().catch(()=>{})
  }
  updateLikes()
  changeTitle(item)
  window.scrollTo(0,0)
  if (mode === 'push') by('#close').focus({preventScroll:true})
}
function move(dir, exit = false) {
  const id = queue[queue.indexOf(current)+dir]
  if (id) openStory(id, 'replace')
  else if (exit) closePlayer()
}
by('#close').addEventListener('click', e => {e.preventDefault();closePlayer()})
by('#prev').onclick = () => move(-1)
by('#next').onclick = () => move(1, true)
by('#auto').onclick = () => {
  auto = !auto
  save('auto',auto)
  press(by('#auto'),auto)
}
by('#fav').onclick = () => heart(current)
by('#share').onclick = async () => {
  const url = location.href
  try {
    if (navigator.share) await navigator.share({title:document.title,url})
    else {
      await navigator.clipboard.writeText(url)
      by('#message').textContent = 'リンクをコピーしました'
      clearTimeout(messageTimer)
      messageTimer = setTimeout(()=>{by('#message').textContent=''},2600)
    }
  } catch (err) { if (err.name !== 'AbortError') by('#message').textContent = url }
}
player.addEventListener('ended', () => { if (auto && current) move(1) })
watch.addEventListener('touchstart', e => {
  pointer = e.touches.length===1 && e.target===player ? e.touches[0] : null
},{passive:true})
watch.addEventListener('touchend', e => {
  if (!pointer) return
  const end=e.changedTouches[0], dy=end.clientY-pointer.clientY
  if (Math.abs(dy)>72 && Math.abs(dy)>1.6*Math.abs(end.clientX-pointer.clientX)) move(dy<0?1:-1)
  pointer=null
},{passive:true})
document.addEventListener('keydown', e => {
  if (!current || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key==='Escape') closePlayer()
  if (e.target===player) return
  if (e.key==='ArrowRight'||e.key==='ArrowLeft') {
    e.preventDefault()
    move(e.key==='ArrowRight' ? 1 : -1)
  }
})
window.addEventListener('popstate', e => {
  const match=location.pathname.match(/\/shorts\/(\d+)\/?$/)
  fromHome = Boolean(e.state?.inPlayer)
  if (match) openStory(+match[1], 'pop')
  else showList()
})
home.addEventListener('click', e => {
  const link=e.target.closest('[data-open]'), fav=e.target.closest('[data-like]'), tab=e.target.closest('[data-topic]')
  if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault()
    queue = link.classList.contains('start') ? catalog.map(v=>v.i) : [...shown]
    openStory(+link.dataset.open,'push')
  }
  if (fav) heart(+fav.dataset.like)
  if (tab) {topic=tab.dataset.topic;renderList()}
})
by('#sort').onclick = () => {reverse=!reverse;renderList()}
all.onclick = () => setView(false)
likes.onclick = () => setView(true)
by('#reset').onclick = () => setView(false)
by('form').onsubmit=e=>{e.preventDefault();renderList();search.blur();by('.tabs').scrollIntoView({block:'start'})}
search.oninput = renderList
renderList()
if (initial) openStory(initial,'direct')
