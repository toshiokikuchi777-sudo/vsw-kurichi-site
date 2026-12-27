import { startMic } from './mic.js?v=talk2'
import { faq, audioFiles, audioFor } from './faq.js?v=talk2'

const api = 'https://vsw-kurichi-talk.toshio-kikuchi-777.workers.dev/'
const standalone = document.documentElement.hasAttribute('data-kurichi-offline')
const host = document.createElement('kurichi-chat')
const ui = host.attachShadow({ mode: 'open' })
/** @param {number} n */
const pose = n => '/characters/assets/kurichi-0' + n + '.webp?talk=1'
/** @param {string} path */
const icon = path => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + path + '"/></svg>'
const arrow = icon('M4 12h16m-7-7 7 7-7 7')
const mic = icon('M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4M9 22h6')
const stop = icon('M6 6h12v12H6z')
const muted = icon('M11 5 6 9H3v6h3l5 4zM16 10l5 5m0-5-5 5')
const sound = icon('M11 5 6 9H3v6h3l5 4zM15 9q3 3 0 6m3-9q6 6 0 12')
const prompts = ['初めてならどの味がおすすめ？', 'ウーピーの食べ方は？', 'どこで買える？',
  'クリチちゃんの好きな味は何？', 'ウーピーのおすすめは？', 'クリチちゃんってだれ？',
  'おいしい食べ方は？', 'クリチって何？', 'こんにちは', 'ありがとう', '大阪のお店はどんなお店？']

ui.innerHTML = `
  <link rel="stylesheet" href="/kurichi-ai/widget.css?v=talk2">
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
      <p class="mode" role="status" hidden>オフラインです。文字で質問してね。</p>
      <p class="status" role="status" hidden></p>
      <div class="controls">
        <button class="choices" hidden>質問一覧</button>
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
/** @param {string} selector */
const $ = selector => /** @type {HTMLElement} */ (ui.querySelector(selector))
/** @param {string} selector */
const button = selector => /** @type {HTMLButtonElement} */ ($(selector))
const panel = $('.panel')
const input = /** @type {HTMLInputElement} */ ($('input'))
const launch = button('.launch')
const log = $('.log')
const scroll = $('.scroll')
const suggestion = $('.suggest')
const status = $('.status')
const handsButton = button('.hands')
const micButton = button('.mic')
const speakButton = button('.sound')
host.toggleAttribute('standalone', standalone)
const info = $('.note')
const onlineNote = info.innerHTML
let offline = !navigator.onLine || standalone
let network = new AbortController()
let capturing = false
let preparingVoice = false
let session = crypto.randomUUID()
let operation = new AbortController()
/** @type {AudioContext | null} */
let context = null
/** @type {AudioBufferSourceNode | null} */
let playback = null
/** @type {(() => void) | null} */
let cancelMic = null
let active = false
let hands = false
let readAloud = false

function message(text = '') {
  status.textContent = text
  status.hidden = !text
}
function refresh() {
  host.toggleAttribute('offline', offline)
  $('.mode').hidden = !offline
  button('.choices').hidden = !offline
  button('.choices').disabled = active
  micButton.disabled = offline && !active
  handsButton.disabled = offline
  handsButton.hidden = offline
  if (standalone) button('.close').hidden = !navigator.onLine
  if (offline) info.textContent = '読み上げをオンにすると、質問一覧の答えが声で聞けるよ。'
  else info.innerHTML = onlineNote
  button('.send').disabled = active || !input.value.trim()
  for (const choice of suggestion.querySelectorAll('button')) choice.disabled = active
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
  capturing = false
  preparingVoice = false
  playback?.stop()
  playback = null
  hands = false
  active = false
  message(text)
  refresh()
}
function unlock() {
  const Audio = window.AudioContext || Reflect.get(window, 'webkitAudioContext')
  if (!Audio) return false
  context ??= new Audio()
  if (context && context.state !== 'running') context.resume().catch(() => {})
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
/** @param {ReturnType<typeof faq>} data */
function addAnswer(data) {
  const row = document.createElement('div')
  row.className = 'bot'
  const image = new Image()
  image.alt = ''
  image.onerror = () => {
    image.onerror = null
    image.src = pose(1)
  }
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
  while (log.childElementCount > 41) log.firstElementChild?.remove()
  scroll.scrollTop = Math.min(scroll.scrollHeight, scroll.scrollTop + row.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12)
  return row
}
/** @param {string} path @param {ArrayBuffer | object} body @param {AbortSignal} signal */
async function request(path, body, signal, timeoutMs = 29000) {
  if (offline) throw new Error('Offline')
  const pcm = body instanceof ArrayBuffer
  const timeout = AbortSignal.timeout(path === 'voice' ? 44000 : timeoutMs)
  const response = await fetch(api + path, {
    method: 'POST', referrerPolicy: 'strict-origin', credentials: 'omit',
    headers: { 'X-Talk': session, 'Content-Type': pcm ? 'application/octet-stream' : 'application/json' },
    body: pcm ? body : JSON.stringify(body), signal: AbortSignal.any([signal, timeout, network.signal])
  })
  if (!response.ok) throw new Error(String(response.status))
  return path === 'voice' ? response.arrayBuffer() : response.json()
}
// The service worker keeps only published files. On unsupported browsers keep
// the same small set of clips in memory for the lifetime of this tab.
const memory = new Map()
/** @param {string} path @param {AbortSignal} [signal] */
async function localAudio(path, signal) {
  if (memory.has(path)) return memory.get(path).slice(0)
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error('Recording unavailable')
  return response.arrayBuffer()
}
async function prepareOffline() {
  try {
    if (!navigator.serviceWorker) throw new Error('No service worker')
    const existing = await navigator.serviceWorker.getRegistration('/')
    if (existing?.active && new URL(existing.active.scriptURL).pathname !== '/kurichi-sw.js') {
      throw new Error('Other service worker')
    }
    await navigator.serviceWorker.register('/kurichi-sw.js', { updateViaCache: 'none' })
  } catch {
    await Promise.allSettled(audioFiles.map(async path => {
      memory.set(path, await localAudio(path))
    }))
  }
}

/** @param {ReturnType<typeof faq>} data @param {HTMLElement} row @param {AbortSignal} signal */
async function speak(data, row, signal) {
  const path = audioFor(data.answer)
  const tickets = data.voiceParts?.length ? data.voiceParts : [data.ticket]
  if (!context) throw new Error('Audio unavailable')
  const device = context

  /** @param {number} index */
  const load = async index => {
    if (signal.aborted || !readAloud) return
    // Prefer the matching public MP3 on the device. A missing file can still use its live ticket.
    if (path && tickets.length === 1) {
      try {
        const local = await localAudio(path, signal)
        return await device.decodeAudioData(local)
      } catch { /* Cache storage may be unavailable or evicted. */ }
    }
    const ticket = tickets[index]
    if (signal.aborted || !readAloud) return
    if (!ticket || offline) throw new Error('No matching recording')
    const bytes = await request('voice', { ticket }, signal)
    return device.decodeAudioData(bytes)
  }

  preparingVoice = true
  message('声を準備中…')
  let buffer = await load(0)
  for (let i = 0; buffer && !signal.aborted && readAloud; i++) {
    if (device.state !== 'running') throw new Error('Audio suspended')
    const node = device.createBufferSource()
    node.buffer = buffer
    node.connect(device.destination)
    playback = node
    preparingVoice = false
    message('お話し中…')
    row.classList.add('speaking')
    try {
      const ended = new Promise(resolve => {
        node.onended = resolve
        node.start()
      })
      // Only request the next part during playback. Stop/close aborts that request.
      const more = i + 1 < tickets.length
      const next = more ? load(i + 1).catch(() => null) : null
      await ended
      if (!more || signal.aborted || !readAloud) break
      preparingVoice = true
      message('声を準備中…')
      const ready = await next
      if (!ready) throw new Error('Speech interrupted')
      buffer = ready
    } finally {
      node.disconnect()
      row.classList.remove('speaking')
      if (playback === node) playback = null
    }
  }
}
/** @param {string} question */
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
  const local = faq(question)
  let data = local
  if (!offline) {
    try {
      const live = await request('answer', { question, voiceParts: readAloud }, signal, local.audio ? 6500 : 29000)
      if (live?.answer && Array.isArray(live.sources)) data = live
    } catch { /* The FAQ is already loaded, even if the service has gone away. */ }
  }
  if (signal.aborted) return
  const reply = addAnswer(data)
  const fallback = data === local
  if (fallback) {
    hands = false
    refresh()
  }
  if (readAloud && (!fallback || local.audio)) {
    try { await speak(data, reply, signal) }
    catch {
      if (!signal.aborted) finish('読み上げができなかったよ。文字で読んでね。')
      return
    }
  }
  if (signal.aborted) return
  if (fallback) {
    if (readAloud && !local.audio) return finish('この回答は文字だけで案内するよ。')
    return finish(offline ? '' : 'ただいま公式FAQから案内しています。')
  }
  if (hands && !offline) listen()
  else finish()
}
function listen() {
  if (offline) return finish()
  capturing = true
  active = true
  const { signal } = operation
  refresh()
  message('マイクを準備中…')
  cancelMic = startMic({
    audioContext: context ?? undefined,
    quietSeconds: 0.78,
    onReady: () => message('どうぞ、話しかけてね。'),
    onSpeech: () => message('聞いているよ…'),
    onError: finish,
    async onAudio(pcm) {
      message('聞き取り中…')
      try {
        const { text } = await request('asr', pcm, signal)
        if (signal.aborted) return
        if (/^(会話を終了|会話終了|終了|おしまい|ストップ|もういいよ)[。！!、 ]*$/.test(text)) return finish('マイクをオフにしたよ。')
        capturing = false
        cancelMic = null
        await ask(text)
      } catch (error) {
        if (!signal.aborted) finish(error instanceof Error && error.message === '422' ? 'もう一度話しかけてね。' : '今は音声が使えないよ。文字で聞いてね。')
      }
    }
  })
}
/** @param {string} text */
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
  if (standalone) return finish()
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
  if (!standalone) button('.close').focus({ preventScroll: true })
}
button('.close').onclick = closeChat
button('.reset').onclick = () => {
  finish()
  if (!offline) void request('clear', {}, operation.signal).catch(() => {})
  session = crypto.randomUUID()
  welcome()
}
button('.choices').onclick = () => {
  suggestion.hidden = false
  scroll.scrollTop += suggestion.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12
  suggestion.querySelector('button')?.focus({ preventScroll: true })
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')) closeChat()
})
input.oninput = () => { button('.send').disabled = active || !input.value.trim() }
$('form').onsubmit = event => { event.preventDefault(); submit(input.value) }
;suggestion.querySelectorAll('button').forEach((button, i) => { button.onclick = () => submit(prompts[i]) })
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
  if (readAloud && (playback || hands || preparingVoice)) finish()
  readAloud = !readAloud && unlock()
  refresh()
}
window.visualViewport?.addEventListener('resize', fit)
window.visualViewport?.addEventListener('scroll', fit)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active) finish('画面を離れたため、会話を止めたよ。')
})
window.addEventListener('pagehide', () => finish())
function connectionChanged() {
  offline = !navigator.onLine
  if (offline) {
    network.abort()
    hands = false
    if (capturing) finish()
  } else {
    network = new AbortController()
    if (!active) message()
    void prepareOffline()
  }
  refresh()
}
window.addEventListener('offline', connectionChanged)
window.addEventListener('online', connectionChanged)
window.addEventListener('pageshow', event => { if (event.persisted) connectionChanged() })
if (!offline) void prepareOffline()
welcome()
host.style.display = 'none'
$('link').onload = () => {
  host.style.display = ''
  if (standalone) launch.click()
}
if (standalone) {
  const reload = button('.close')
  reload.setAttribute('aria-label', '元のページを再読み込みしてサイトへ戻る')
  reload.title = 'サイトを再読み込み'
  reload.textContent = 'サイトへ戻る'
  reload.onclick = () => {
    if (location.pathname === '/kurichi-ai/offline.html') location.assign('/')
    else location.reload()
  }
}
document.body.append(host)
