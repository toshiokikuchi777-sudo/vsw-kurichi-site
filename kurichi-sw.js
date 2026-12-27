// Only the Kurichi guide's public files are stored. Never cache a site visit or a conversation.
const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self))
const family = 'vsw-kurichi-talk-'
const version = family + '2'
const shell = '/kurichi-ai/offline.html'
const pages = new Set([
  '/', '/index.html', '/characters', '/characters/', '/characters/index.html',
  '/menu', '/menu/', '/menu/index.html', '/shop.html', '/how-to-eat.html'
])
const core = [
  shell, '/kurichi-ai/widget.js?v=talk2', '/kurichi-ai/widget.css?v=talk2',
  '/kurichi-ai/mic.js?v=talk2', '/kurichi-ai/faq.js?v=talk2', '/characters/assets/kurichi-01.webp?talk=1'
]
const media = [
  ...Array.from({ length: 8 }, (_, i) => '/characters/assets/kurichi-0' + (i + 2) + '.webp?talk=1'),
  ...['welcome', 'favorite', 'woopee', 'character', 'eat', 'shop', 'first', 'woopee-eat', 'thanks', 'about', 'osaka']
    .map(name => '/kurichi-ai/audio/' + name + '.mp3')
]
const files = new Set([...core, ...media])
/** @param {string} path */
const fresh = path => new Request(path, { cache: 'reload', credentials: 'omit', redirect: 'error' })

worker.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version)
    await cache.addAll(core.map(fresh))
    // If a particular recording is unavailable the text guide should still work.
    await Promise.allSettled(media.map(path => cache.add(fresh(path))))
    await worker.skipWaiting()
  })())
})

worker.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(family) && key !== version) await caches.delete(key)
    }
    await worker.clients.claim()
  })())
})

/** @param {string} path */
async function asset(path) {
  const cached = await caches.match(path, { cacheName: version }).catch(() => null)
  if (cached) return cached
  const response = await fetch(fresh(path))
  if (response.ok) {
    const copy = response.clone()
    await caches.open(version).then(cache => cache.put(path, copy)).catch(() => {})
  }
  return response
}

/** @param {Request} request */
async function navigate(request) {
  // Always prefer the actual site, including its redirects and client errors.
  if (!worker.navigator.onLine) {
    const saved = await caches.match(shell, { cacheName: version })
    if (saved) return saved
  }
  let response
  try {
    response = await fetch(request)
    if (response.status < 500) return response
  } catch { /* Network disconnected. */ }
  return await caches.match(shell, { cacheName: version }) || response || Response.error()
}

worker.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || request.headers.has('Range')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate' && request.destination === 'document' && pages.has(url.pathname)) {
    event.respondWith(navigate(request))
  } else if (files.has(url.pathname + url.search)) {
    event.respondWith(asset(url.pathname + url.search))
  }
})
