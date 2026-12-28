'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Bell, CheckCheck, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { metaApi } from '@/lib/meta/client'
import { PushControl } from '@/components/meta/push-control'
import { movedSignals, useMetaRealtime } from '@/hooks/use-meta-realtime'
import { getCompanyContext } from '@/lib/api/client'
import { useCompanyContext } from '@/hooks/use-company-context'
import type { MetaNotification } from '@/lib/types'
import { cn, timeAgo } from '@/lib/utils'

const PAGE_SIZE = 10

function isRead(item: MetaNotification) {
  return Boolean(item.read)
}

/**
 * In-app notification center: bell + unread badge in the app-shell navbar.
 * Polls the unread count on a light 60s interval while on /meta pages only;
 * the recent list is fetched when the panel opens. Same-origin fetches only.
 */
export function NotificationBell({ triggerClassName }: { triggerClassName?: string }) {
  const pathname = usePathname()
  const onMetaPages = pathname.startsWith('/meta')
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<MetaNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const refreshUnread = useCallback(async () => {
    try {
      const res = await metaApi.notifications({ page: 1, page_size: PAGE_SIZE, unread_only: 1 })
      setUnread(res?.meta?.total ?? 0)
      setError(null)
    } catch {
      // Background polling stays quiet; the panel surfaces errors when opened.
    }
  }, [])

  const refreshList = useCallback(async () => {
    setLoading(true)
    try {
      const res = await metaApi.notifications({ page: 1, page_size: PAGE_SIZE })
      setItems(res?.data ?? [])
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }, [])

  // One cheap unread fetch on mount and on every company switch.
  const companyContext = useCompanyContext()
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void refreshUnread() }, [refreshUnread, companyContext])

  // Near-realtime badge: the watermark pulse fires only when unread counts move.
  useMetaRealtime({
    enabled: onMetaPages,
    onChange: (changed) => {
      const ctx = getCompanyContext()
      if (ctx && !movedSignals(changed, 'notifications', ctx)) return
      void refreshUnread()
    },
  })

  // Close the panel on outside click or Escape.
  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    setOpen((current) => {
      const next = !current
      if (next) void refreshList()
      return next
    })
  }

  async function markRead(item: MetaNotification) {
    if (isRead(item)) return
    const previousRead = item.read
    setItems((current) => current.map((n) => (n.name === item.name ? { ...n, read: true } : n)))
    setUnread((count) => Math.max(0, count - 1))
    try {
      await metaApi.markNotificationRead({ name: item.name })
    } catch {
      setItems((current) => current.map((n) => (n.name === item.name ? { ...n, read: previousRead } : n)))
      setUnread((count) => count + 1)
    }
  }

  async function markAllRead() {
    setItems((current) => current.map((n) => ({ ...n, read: true })))
    setUnread(0)
    try {
      await metaApi.markNotificationRead({ all: true })
    } catch {
      void refreshList()
      void refreshUnread()
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className={cn(
          'relative inline-flex size-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400',
          triggerClassName ?? 'text-slate-500 hover:bg-slate-100 hover:text-slate-900',
        )}
      >
        <Bell className="size-5" />
        {unread > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
            <p className="text-sm font-bold text-slate-950">Notifications</p>
            {items.some((item) => !isRead(item)) ? (
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => void markAllRead()}>
                <CheckCheck className="size-3.5" />
                Mark all read
              </Button>
            ) : null}
          </div>

          {error ? (
            <div className="flex items-center justify-between gap-2 px-3 py-3 text-sm text-rose-600">
              <span className="min-w-0 truncate">{error}</span>
              <Button size="sm" variant="outline" className="h-7 shrink-0 px-2 text-xs" onClick={() => void refreshList()}>
                <RefreshCw className="size-3.5" />
                Retry
              </Button>
            </div>
          ) : loading && !items.length ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">Loading…</p>
          ) : items.length ? (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {items.map((item) => (
                <li key={item.name}>
                  <button
                    type="button"
                    onClick={() => void markRead(item)}
                    className={cn(
                      'block w-full px-3 py-2.5 text-left transition-colors hover:bg-slate-50',
                      !isRead(item) && 'bg-indigo-50/40',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('min-w-0 flex-1 truncate text-sm', !isRead(item) ? 'font-bold text-slate-950' : 'font-medium text-slate-700')}>
                        {item.title}
                      </p>
                      {!isRead(item) ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-indigo-500" aria-hidden /> : null}
                    </div>
                    {item.body ? <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{item.body}</p> : null}
                    <div className="mt-1 flex items-center gap-2">
                      {item.kind ? (
                        <Badge variant="outline" className="text-[10px]">{item.kind}</Badge>
                      ) : null}
                      <span className="text-[11px] text-slate-400">{timeAgo(item.created_at)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-6 text-center text-sm text-slate-500">No notifications yet.</p>
          )}

          <PushControl />
        </div>
      ) : null}
    </div>
  )
}