/* MetaHub web push service worker (P-G).
 * Served from /public so Next.js ships it verbatim at /sw.js (scope: "/").
 * Handles: push (display notification), notificationclick (focus/open app).
 * No tokens or credentials are stored here; subscription JSON lives server-side in Frappe.
 */

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let title = 'MetaHub'
  let body = ''
  let url = '/dashboard'

  try {
    const data = event.data ? event.data.json() : null
    if (data && typeof data === 'object') {
      if (typeof data.title === 'string' && data.title) title = data.title
      if (typeof data.body === 'string' && data.body) body = data.body
      if (typeof data.url === 'string' && data.url) url = data.url
    } else if (event.data) {
      body = String(event.data.text() || '')
    }
  } catch {
    // Payload was not JSON; fall back to defaults.
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: 'metahub-notification',
      data: { url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url =
    event.notification && event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/dashboard'

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of clientList) {
        if ('focus' in client) {
          await client.focus()
          try {
            if (typeof client.navigate === 'function' && client.url !== url) {
              await client.navigate(url)
            }
          } catch {
            // Navigation across origins can fail; focusing is enough.
          }
          return
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(url)
      }
    })(),
  )
})