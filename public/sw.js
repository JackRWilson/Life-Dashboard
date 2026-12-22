/*
 * Orbit's service worker: opens on the phone without a connection, and never holds back an update.
 *
 * Pages: the network first, so each visit gets the newest version; the last one seen when offline.
 * Built files (assets/) never change once published, as their names carry a hash: kept once fetched.
 * Everything else from Orbit's own address: the network, with the saved copy as a fallback.
 * Other addresses (Supabase, Garmin, the weather) are never stored here.
 */
const CACHE = 'orbit-v1'
const SHELL = new URL('./', self.location).href

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(SHELL)) return

  if (request.mode === 'navigate') {
    // GitHub Pages answers app addresses such as /tempo with 404.html, which is the app itself.
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        if (response.headers.get('content-type')?.includes('text/html')) {
          const cache = await caches.open(CACHE)
          await cache.put(SHELL, new Response(await response.clone().blob(), { headers: { 'content-type': 'text/html' } }))
        }
        return response
      } catch {
        return (await caches.match(SHELL)) ?? Response.error()
      }
    })())
    return
  }

  const kept = url.pathname.includes('/assets/')
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    if (kept) {
      const hit = await cache.match(request)
      if (hit) return hit
    }
    try {
      const response = await fetch(request)
      if (response.ok) await cache.put(request, response.clone())
      return response
    } catch {
      return (await cache.match(request)) ?? Response.error()
    }
  })())
})
