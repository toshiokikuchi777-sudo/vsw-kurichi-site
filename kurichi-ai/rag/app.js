import { documents } from './data.js'
import { createIndex } from './local.js'
import { faq, audioFor } from '../faq.js'
import { startMic } from '../mic.js'

/** @typedef {Pick<import('./local.js').Document, 'title'|'url'|'text'|'category'>} Passage */
/** @typedef {import('../faq.js').Reply & {evidence?: Passage[], mode?: string}} Answer */
/** @type {Map<string,string>} */
const embeddedAudio = new Map()
const origin = 'https://vsw.co.jp'
const api = 'https://vsw-kurichi-talk.toshio-kikuchi-777.workers.dev/'
const hosted = location.origin === origin && !embeddedAudio.size
const connected = () => hosted && navigator.onLine
const search = createIndex(documents)
const unanswered = faq('')
const byId = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id))
const button = (/** @type {string} */ id) => /** @type {HTMLButtonElement} */ (byId(id))
const input = /** @type {HTMLInputElement} */ (byId('question'))
const log = byId('log')
const status = byId('status')
const mic = button('mic')
const speak = button('speak')
const dialog = /** @type {HTMLDialogElement} */ (document.querySelector('dialog'))
const filter = /** @type {HTMLInputElement} */ (byId('filter'))
let category = 'すべて'
let previous = ''
let session = hosted ? crypto.randomUUID() : ''
let reading = false
let busy = false
let action = new AbortController()
/** @type {(() => void) | null} */
let cancelMic = null
/** @type {AudioContext | undefined} */
let context
/** @type {(() => void) | null} */
let stopPlayback = null

/** @param {string} tag @param {string} text @param {string} [name] */
function element(tag, text, name = '') {
  const node = document.createElement(tag)
  node.className = name
  node.textContent = text
  return node
}

/** @param {string} id */
function icon(id) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', '#' + id)
  svg.setAttribute('aria-hidden', 'true')
  svg.append(use)
  return svg
}

/** @param {{url:string,title:string}} doc */
function link(doc) {
  const anchor = document.createElement('a')
  const url = new URL(doc.url, origin)
  if (url.origin === origin) {
    anchor.href = url.href
    anchor.className = 'source'
    anchor.target = '_blank'
    anchor.rel = 'noopener'
    anchor.append(doc.title, icon('ext'))
  }
  return anchor
}

/** @param {Passage} doc */
function article(doc) {
  const entry = document.createElement('article')
  entry.append(element('small', doc.category), link(doc), element('p', doc.text))
  return entry
}

function showList() {
  const normalize = (/** @type {string} */ text) => text.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 96)).replace(/[＃#]/g, '')
  const terms = normalize(filter.value).trim().split(/\s+/)
  const results = documents.filter(d => {
    const full = normalize([d.title, d.category, d.text, ...d.keywords].join(' '))
    return (category === 'すべて' || category === d.category) && terms.every(word => full.includes(word))
  })
  for (const tab of byId('categories').children) tab.setAttribute('aria-pressed', String(tab.textContent === category))
  byId('total').textContent = results.length ? results.length + '件の資料' : '見つからなかったよ。別の言葉で探してみてね。'
  byId('list').replaceChildren(...results.map(article))
  byId('list').scrollTop = 0
}

byId('count').textContent = String(documents.length)
for (const title of new Set(['すべて', ...documents.map(d => d.category)])) {
  const tab = element('button', title)
  tab.onclick = () => { category = title; showList() }
  byId('categories').append(tab)
}
byId('openLibrary').onclick = () => { showList(); dialog.showModal() }
byId('closeLibrary').onclick = () => dialog.close()
filter.oninput = showList

function refresh() {
  mic.hidden = !connected() && !cancelMic
  mic.disabled = busy
  mic.setAttribute('aria-pressed', String(!!cancelMic))
  mic.setAttribute('aria-label', cancelMic ? 'マイクを止める' : 'マイクで質問')
  mic.replaceChildren(icon(cancelMic ? 'closeIcon' : 'micIcon'))
  speak.setAttribute('aria-pressed', String(reading))
  button('send').disabled = busy || !!cancelMic
  byId('mode').textContent = connected() ? '公式資料をもとに回答' : hosted ? 'オフライン · 資料検索' : '保存版 · 資料検索'
  byId('mode').classList.toggle('local', !connected())
  byId('privacy').textContent = hosted ? '質問と音声は回答のために送信されます。個人情報は入力しないでね。' : '保存版では端末内の資料を検索します。公式リンクの閲覧には通信が必要です。'
}

/** @param {string} path @param {object} body @param {AbortSignal} signal */
async function request(path, body, signal) {
  if (!connected()) throw new Error('offline')
  const pcm = body instanceof ArrayBuffer
  const response = await fetch(api + path, {
    method: 'POST', referrerPolicy: 'strict-origin', credentials: 'omit',
    headers: { 'Content-Type': pcm ? 'application/octet-stream' : 'application/json', 'X-Talk': session },
    body: pcm ? body : JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(path === 'voice' ? 44000 : 14000)])
  })
  if (!response.ok) throw new Error(String(response.status))
  return response
}

/** @param {string} question @returns {Answer} */
function localAnswer(question) {
  const cached = faq(question)
  const hits = search(question, previous)
  if (hits[0]?.id === 'osaka-stores' && cached.audio) hits.length = 1
  // Keep reviewed advice for safety and purchases. A named flavour alone
  // is not a statement about the absence or presence of an allergen.
  const flavor = /^(?:(?:レモン|いちじく|クランベリー)と)?ナッツ(?:を使った|入りの)商品(?:は)?[？?。]?$/.test(question)
  const followUp = /^(それの?)?(食べ方|解凍)/.test(question) && hits[0]?.id === 'whoopie-enjoy'
  const prepared = followUp ? faq('ウーピーの食べ方は？') : cached
  if (prepared.audio) {
    const evidence = hits.filter(d => prepared.sources.some(s => s.url === d.url))
    return { ...prepared, evidence }
  }
  if (!flavor && cached !== unanswered) return cached
  if (!hits.length) return {
    ...cached, answer: '保存した資料からは見つからなかったよ。「公式資料」で商品名や地域を探してみてね。'
  }
  const docs = hits.slice(0, /比較|違い|どう違/.test(question) ? 2 : 1)
  return {
    pose: 2, mode: 'extract', evidence: hits, sources: [],
    answer: docs.map(d => '「' + d.title + '」\n' + d.text.replace(/ JAN \d+。$/, '')).join('\n\n')
  }
}

// Unlock audio inside a user gesture, including before waiting for the answer.
function enableAudio() {
  try {
    context ??= new AudioContext()
    if (context.state !== 'running') void context.resume().catch(() => {})
    return context
  } catch {
    status.textContent = 'このブラウザでは音声を再生できません。'
    return undefined
  }
}

/** @param {Answer} answer @param {HTMLElement} container */
function addVoice(answer, container) {
  const recording = audioFor(answer.answer)
  const tickets = answer.voiceParts || (answer.ticket ? [answer.ticket] : [])
  if (!recording && !tickets.length) {
    if (reading) status.textContent = '保存版では、録音のある質問だけ声で聞けるよ。'
    return
  }
  const play = element('button', '')
  let playing = false
  const label = () => {
    playing = false
    play.replaceChildren(icon('volume'), '声で聞く')
  }
  label()
  container.append(play)
  /** @type {Map<number, ArrayBuffer>} */
  const clips = new Map()
  /** @param {number} index @param {AbortSignal} signal */
  async function load(index, signal) {
    const buffer = clips.get(index)
    if (buffer) return buffer
    if (recording) {
      try {
        const response = await fetch(embeddedAudio.get(recording) || recording, { signal })
        if (response.ok) return response.arrayBuffer()
      } catch {
        signal.throwIfAborted()
      }
    }
    if (!tickets[index]) throw new Error('unavailable')
    return (await request('voice', { ticket: tickets[index] }, signal)).arrayBuffer()
  }
  async function listen() {
    const audio = enableAudio()
    if (!audio || cancelMic) return
    stopPlayback?.()
    const controller = new AbortController()
    const { signal } = controller
    /** @type {AudioBufferSourceNode | undefined} */
    let player
    stopPlayback = () => {
      controller.abort()
      player?.stop()
      stopPlayback = null
      label()
    }
    playing = true
    play.replaceChildren(icon('closeIcon'), '停止')
    status.textContent = ''
    // Tickets are single-use and ordered. Fetch one ahead and keep clips for replay.
    const next = (/** @type {number} */ i) => load(i, signal).catch(() => null)
    try {
      let pending = next(0)
      const count = Math.max(1, tickets.length)
      for (let i = 0; i < count; i++) {
        const bytes = await pending
        if (!bytes) throw new Error('missing')
        clips.set(i, bytes)
        const decoded = await audio.decodeAudioData(bytes.slice(0))
        if (signal.aborted) return
        player = audio.createBufferSource()
        player.buffer = decoded
        player.connect(audio.destination)
        const ended = new Promise(resolve => player?.addEventListener('ended', resolve, { once:true }))
        player.start()
        if (i + 1 < count) pending = next(i + 1)
        await ended
        if (signal.aborted) return
      }
    } catch {
      if (!signal.aborted) status.textContent = 'この音声は今は再生できません。もう一度質問してね。'
    } finally {
      if (!signal.aborted) { stopPlayback = null; label() }
    }
  }
  play.onclick = () => {
    if (playing) stopPlayback?.()
    else void listen()
  }
  if (reading && !document.hidden) void listen()
}
speak.onclick = () => {
  reading = !reading
  if (reading) enableAudio()
  else stopPlayback?.()
  status.textContent = reading ? (connected() ? '次の回答から読み上げるよ。' : '録音がある回答を読み上げるよ。') : ''
  refresh()
}

/** @param {HTMLElement} box @param {Answer} result @param {boolean} local */
function render(box, result, local) {
  box.replaceChildren()
  if (local || result.mode === 'extract') {
    box.append(element('small', result.mode === 'extract' ? '公式資料から抜粋' : '保存済みの回答'))
  }
  box.append(element('p', result.answer))
  const docs = result.evidence || []
  if (docs.length) {
    const details = document.createElement('details')
    details.append(element('summary', '参考にした公式資料（' + docs.length + '件）'), ...docs.map(article))
    box.append(details)
  }
  for (const source of result.sources) {
    if (!docs.some(doc => doc.url === source.url)) box.append(link(source))
  }
  addVoice(result, box)
}

/** @param {string} value */
async function ask(value) {
  const question = value.replace(/[\s\p{Cf}]+/gu, ' ').trim().slice(0, 240)
  if (!question || busy || cancelMic) return
  stopPlayback?.()
  busy = true
  refresh()
  status.textContent = ''
  input.value = ''
  input.blur()
  if (!document.body.classList.contains('talking')) window.scrollTo(0, 0)
  byId('chat').hidden = false
  document.body.classList.add('talking')
  const turn = element('section', '', 'turn')
  const response = element('div', '', 'response')
  const avatar = document.querySelector('.chatTitle img')
  if (avatar) response.append(avatar.cloneNode())
  const box = element('div', '公式資料を調べているよ…', 'answer')
  response.append(box)
  turn.append(element('div', question, 'query'), response)
  log.append(turn)
  log.scrollTop = log.scrollHeight
  const { signal } = action
  let local = !connected()
  /** @type {Answer} */
  let result
  try {
    if (local) result = localAnswer(question)
    else {
      const reply = await request('answer', {question, voiceParts:true}, signal)
      result = await reply.json()
      if (!result.answer || !Array.isArray(result.sources)) throw new Error('invalid')
    }
  } catch {
    if (signal.aborted) return
    local = true
    result = localAnswer(question)
    status.textContent = '通信できないため、手元の資料を使ったよ。'
    session = crypto.randomUUID()
  }
  if (signal.aborted) return
  previous = question
  busy = false
  render(box, result, local)
  refresh()
  log.scrollTop = Math.min(log.scrollHeight, log.scrollTop + turn.getBoundingClientRect().top - log.getBoundingClientRect().top - 12)
}

function stopMic(message = '') {
  cancelMic?.()
  cancelMic = null
  status.textContent = message
  refresh()
}
mic.onclick = () => {
  if (cancelMic) {
    action.abort()
    action = new AbortController()
    return stopMic()
  }
  stopPlayback?.()
  const { signal } = action
  status.textContent = 'マイクを準備中…'
  cancelMic = startMic({
    audioContext: enableAudio(), quietSeconds: 0.78,
    onReady: () => { status.textContent = 'どうぞ、話しかけてね。' },
    onSpeech: () => { status.textContent = '聞いているよ…' },
    onError: stopMic,
    async onAudio(pcm) {
      status.textContent = '聞き取り中…'
      try {
        const response = await request('asr', pcm, signal)
        const {text} = await response.json()
        if (signal.aborted) return
        stopMic()
        if (text?.trim()) await ask(text)
        else status.textContent = 'もう一度話しかけてね。'
      } catch {
        if (!signal.aborted) stopMic('音声が聞き取れませんでした。文字でも聞けるよ。')
      }
    }
  })
  refresh()
}
byId('reset').onclick = () => {
  action.abort()
  action = new AbortController()
  stopMic()
  stopPlayback?.()
  if (connected()) void request('clear', {}, action.signal).catch(() => {})
  session = hosted ? crypto.randomUUID() : ''
  previous = ''
  busy = false
  input.value = ''
  log.replaceChildren()
  byId('chat').hidden = true
  document.body.classList.remove('talking')
  refresh()
  input.focus()
}
document.querySelector('form')?.addEventListener('submit', event => {
  event.preventDefault()
  if (reading) enableAudio()
  void ask(input.value)
})
for (const choice of document.querySelectorAll('.examples button')) {
  choice.addEventListener('click', () => {
    if (reading) enableAudio()
    void ask(choice.querySelector('span')?.textContent || '')
  })
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopPlayback?.()
    if (cancelMic) mic.click()
  }
})
window.addEventListener('online', refresh)
window.addEventListener('offline', () => {
  if (cancelMic) mic.click()
  refresh()
})
refresh()
