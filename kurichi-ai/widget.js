import { startMic } from './mic.js'

const api = 'https://vsw-kurichi-talk.toshio-kikuchi-777.workers.dev/'
const host = document.createElement('kurichi-chat')
const ui = host.attachShadow({ mode: 'open' })
const pose = n => '/characters/assets/kurichi-0' + n + '.webp'
const icon = path => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + path + '"/></svg>'
const arrow = icon('M4 12h16m-7-7 7 7-7 7')
const mic = icon('M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4M9 22h6')
const stop = icon('M6 6h12v12H6z')
const muted = icon('M11 5 6 9H3v6h3l5 4zM16 10l5 5m0-5-5 5')
const sound = icon('M11 5 6 9H3v6h3l5 4zM15 9q3 3 0 6m3-9q6 6 0 12')
const prompts = ['初めてならどの味がおすすめ？', 'ウーピーの食べ方は？', 'どこで買える？']

ui.innerHTML = `
  <link rel="stylesheet" href="/kurichi-ai/widget.css">
  <button class="launch" aria-expanded="false" aria-controls="chat" aria-label="クリチちゃんAIと話す">
    <img src="${pose(1)}" alt="" width="122" height="122">
    <span>${icon('M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-6 4v-4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM7 11h.1M12 11h.1M17 11h.1')}AIと話す</span>
  </button>
  <section class="panel" id="chat" role="dialog" aria-labelledby="title" hidden>
    <header>
      <div><small>KURICHI TALK</small><h2 id="title">クリチちゃんAI</h2></div>
      <button class="reset" aria-label="会話を消して最初から" title="会話を消して最初から">${icon('M3 4v6h6M3 10a9 9 0 1 1 1 7')}</button>
      <button class="close" aria-label="閉じる">${icon('M6 6l12 12m0-12L6 18')}</button>
    </header>
    <div class="stripe"></div>
    <div class="scroll">
      <div class="log" role="log" aria-label="会話" aria-live="polite"></div>
      <div class="suggest">${prompts.map(q => '<button>' + q + arrow + '</button>').join('')}</div>
    </div>
    <footer>
      <p class="status" role="status" hidden></p>
      <div class="controls">
        <button class="hands" aria-pressed="false">${mic}ハンズフリーで話す</button>
        <button class="sound" aria-pressed="false">${muted}読み上げオフ</button>
      </div>
      <form>
        <button type="button" class="mic" aria-label="マイクで質問" aria-pressed="false">${mic}</button>
        <input type="text" aria-label="クリチちゃんへの質問" maxlength="240" autocomplete="off" placeholder="質問を入力してね" enterkeyhint="send">
        <button class="send" aria-label="送信" disabled>${icon('M12 20V4m-7 7 7-7 7 7')}</button>
      </form>
      <p class="note">AIの回答には誤りが含まれることがあります。<br>質問と音声は回答のために送信されます。個人情報は入力しないでね。</p>
    </footer>
  </section>`
const $ = selector => ui.querySelector(selector)
const panel = $('.panel')
const input = $('input')
const launch = $('.launch')
const log = $('.log')
const scroll = $('.scroll')
const suggestion = $('.suggest')
const status = $('.status')
const handsButton = $('.hands')
const micButton = $('.mic')
const speakButton = $('.sound')
let session = crypto.randomUUID()
let operation = new AbortController()
let context
let playback
let cancelMic
let active = false
let hands = false
let readAloud = false

function message(text = '') {
  status.textContent = text
  status.hidden = !text
}
function refresh() {
  $('.send').disabled = active || !input.value.trim()
  for (const choice of suggestion.children) choice.disabled = active
  micButton.setAttribute('aria-pressed', String(active))
  micButton.setAttribute('aria-label', active ? '停止' : 'マイクで質問')
  micButton.innerHTML = active ? stop : mic
  handsButton.setAttribute('aria-pressed', String(hands))
  handsButton.innerHTML = hands ? stop + '会話を終了' : mic + 'ハンズフリーで話す'
  speakButton.setAttribute('aria-pressed', String(readAloud))
  speakButton.innerHTML = readAloud ? sound + '読み上げオン' : muted + '読み上げオフ'
}
function finish(text = '') {
  operation.abort()
  operation = new AbortController()
  cancelMic?.()
  cancelMic = null
  playback?.stop()
  playback = null
  hands = false
  active = false
  message(text)
  refresh()
}
function unlock() {
  const Audio = window.AudioContext || window['webkitAudioContext']
  if (!Audio) return false
  context ??= new Audio()
  if (context.state !== 'running') context.resume().catch(() => {})
  return true
}
function welcome() {
  log.innerHTML = `<div class="bot welcome"><img alt="" src="${pose(1)}">
    <p><strong>クリチちゃんだよ！</strong>どんな味が好き？<br>ぴったりの #クリチを一緒に見つけよう！</p></div>`
  suggestion.hidden = false
  input.value = ''
  scroll.scrollTop = 0
  refresh()
}
function addAnswer(data) {
  const row = document.createElement('div')
  row.className = 'bot'
  const image = new Image()
  image.alt = ''
  image.src = pose(Number.isInteger(data.pose) && data.pose >= 1 && data.pose <= 9 ? data.pose : 1)
  const content = document.createElement('div')
  const bubble = document.createElement('p')
  bubble.textContent = data.answer
  content.append(bubble)
  const links = document.createElement('div')
  links.className = 'refs'
  for (const source of data.sources) {
    const url = new URL(source.url, location.href)
    if (url.origin !== location.origin && !['https://vsw.co.jp', 'https://kurichi.vsw.co.jp',
      'https://www.instagram.com', 'https://www.tiktok.com'].includes(url.origin)) continue
    const link = document.createElement('a')
    link.href = url.href
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.innerHTML = icon('M5 19 19 5M6 5h13v13')
    link.append(source.title)
    links.append(link)
  }
  if (links.childElementCount) content.append(links)
  row.append(image, content)
  log.append(row)
  while (log.childElementCount > 41) log.firstElementChild.remove()
  scroll.scrollTop = Math.min(scroll.scrollHeight, scroll.scrollTop + row.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12)
  return row
}
async function request(path, body, signal) {
  const pcm = path === 'asr'
  const timeout = AbortSignal.timeout(path === 'voice' ? 44000 : 29000)
  const response = await fetch(api + path, {
    method: 'POST', referrerPolicy: 'strict-origin', credentials: 'omit',
    headers: { 'X-Talk': session, 'Content-Type': pcm ? 'application/octet-stream' : 'application/json' },
    body: pcm ? body : JSON.stringify(body), signal: AbortSignal.any([signal, timeout])
  })
  if (!response.ok) throw new Error(String(response.status))
  return path === 'voice' ? response.arrayBuffer() : response.json()
}
async function speak(ticket, row, signal) {
  message('声を準備中…')
  const audio = await request('voice', { ticket }, signal)
  const buffer = await context.decodeAudioData(audio)
  if (signal.aborted || !readAloud) return
  if (context.state !== 'running') throw new Error('Audio suspended')
  const node = context.createBufferSource()
  node.buffer = buffer
  node.connect(context.destination)
  playback = node
  message('お話し中…')
  row.classList.add('speaking')
  await new Promise(resolve => {
    node.onended = resolve
    node.start()
  })
  node.disconnect()
  row.classList.remove('speaking')
  if (playback === node) playback = null
}
async function ask(question) {
  const { signal } = operation
  active = true
  refresh()
  suggestion.hidden = true
  const row = document.createElement('p')
  row.className = 'user'
  row.textContent = question
  log.append(row)
  scroll.scrollTop = scroll.scrollHeight
  message('考え中…')
  let data
  let offline = false
  try {
    data = await request('answer', { question }, signal)
    if (!data.answer) throw new Error('No answer')
  } catch {
    if (signal.aborted) return
    offline = true
    try {
      const { faq } = await import('./faq.js')
      data = faq(question)
    } catch {
      if (!signal.aborted) finish('接続できなかったよ。少し待ってもう一度試してね。')
      return
    }
  }
  if (signal.aborted) return
  const reply = addAnswer(data)
  if (offline) return finish('ただいま公式FAQから案内しています。')
  if (readAloud) {
    try { await speak(data.ticket, reply, signal) }
    catch {
      if (!signal.aborted) finish('読み上げができなかったよ。文字で読んでね。')
      return
    }
  }
  if (signal.aborted) return
  if (hands) listen()
  else finish()
}
function listen() {
  active = true
  const { signal } = operation
  refresh()
  message('マイクを準備中…')
  cancelMic = startMic({
    audioContext: context,
    onReady: () => message('どうぞ、話しかけてね。'),
    onSpeech: () => message('聞いているよ…'),
    onError: finish,
    async onAudio(pcm) {
      message('聞き取り中…')
      try {
        const { text } = await request('asr', pcm, signal)
        if (signal.aborted) return
        if (/^(会話を終了|会話終了|終了|おしまい|ストップ|もういいよ)[。！!、 ]*$/.test(text)) return finish('マイクをオフにしたよ。')
        await ask(text)
      } catch (error) {
        if (!signal.aborted) finish(error.message === '422' ? 'もう一度話しかけてね。' : '今は音声が使えないよ。文字で聞いてね。')
      }
    }
  })
}
function submit(text) {
  const question = text.trim()
  if (!question || active) return
  if (readAloud) unlock()
  input.value = ''
  input.blur()
  void ask(question)
}
function fit() {
  const viewport = window.visualViewport
  if (!viewport || panel.hidden) return
  host.toggleAttribute('compact', viewport.height < 480)
  host.style.setProperty('--available', viewport.height + 'px')
  const overlap = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
  host.style.transform = overlap ? 'translateY(-' + overlap + 'px)' : ''
}
function closeChat() {
  finish()
  panel.hidden = true
  launch.hidden = false
  launch.setAttribute('aria-expanded', 'false')
  host.style.transform = ''
  launch.focus({ preventScroll: true })
  context?.close().catch(() => {})
  context = null
}
launch.onclick = () => {
  launch.setAttribute('aria-expanded', 'true')
  launch.hidden = true
  panel.hidden = false
  fit()
  $('.close').focus({ preventScroll: true })
}
$('.close').onclick = closeChat
$('.reset').onclick = () => {
  finish()
  void request('clear', {}, operation.signal).catch(() => {})
  session = crypto.randomUUID()
  welcome()
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')) closeChat()
})
input.oninput = () => { $('.send').disabled = active || !input.value.trim() }
$('form').onsubmit = event => { event.preventDefault(); submit(input.value) }
;[...suggestion.children].forEach((button, i) => { button.onclick = () => submit(prompts[i]) })
micButton.onclick = () => {
  if (active) return finish()
  unlock()
  listen()
}
handsButton.onclick = () => {
  if (hands) return finish()
  finish()
  if (!unlock()) return message('このブラウザでは音声を利用できません。')
  hands = true
  readAloud = true
  listen()
}
speakButton.onclick = () => {
  if (readAloud && (playback || hands)) finish()
  readAloud = !readAloud && unlock()
  refresh()
}
window.visualViewport?.addEventListener('resize', fit)
window.visualViewport?.addEventListener('scroll', fit)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active) finish('画面を離れたため、会話を止めたよ。')
})
window.addEventListener('pagehide', () => finish())
welcome()
host.style.display = 'none'
$('link').onload = () => { host.style.display = '' }
document.body.append(host)
