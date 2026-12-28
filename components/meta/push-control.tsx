'use client'

import { useCallback, useEffect, useState } from 'react'
import { BellRing, BellOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getCompanyContext } from '@/lib/api/client'
import { useCompanyContext } from '@/hooks/use-company-context'
import { disablePushNotifications, enablePushNotifications, getPushState } from '@/lib/push'
import type { PushState } from '@/lib/types'

/**
 * Web push control (P-G): enables/disables browser notifications.
 * Subscription JSON is stored server-side only (Frappe via BFF) — never in
 * browser storage. Gracefully no-ops when unsupported, blocked, or VAPID disabled.
 */
export function PushControl() {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setState(await getPushState())
    } catch {
      setState({ supported: false, permission: 'unsupported', subscribed: false, vapidEnabled: false })
    }
  }, [])

  // Refresh on mount and whenever the company context changes.
  const companyContext = useCompanyContext()
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void refresh() }, [refresh, companyContext])

  async function toggle() {
    setBusy(true)
    setMessage(null)
    try {
      const company = getCompanyContext()
      const result = state?.subscribed
        ? await disablePushNotifications(company)
        : await enablePushNotifications(company)
      if (result === 'blocked') setMessage('Notifications are blocked in browser settings.')
      else if (result === 'unsupported') setMessage('This browser does not support web push.')
      else if (result === 'disabled') setMessage('Web push is disabled on the server.')
      else if (result === 'failed') setMessage('Push setup failed. Try again later.')
      else setMessage(null)
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  if (!state) return null

  if (!state.supported) {
    return <p className="border-t border-slate-100 px-3 py-2 text-[11px] text-slate-400">Web push is not supported in this browser.</p>
  }

  if (state.permission === 'denied') {
    return <p className="border-t border-slate-100 px-3 py-2 text-[11px] text-slate-400">Notifications are blocked. Enable them in browser site settings.</p>
  }

  if (!state.vapidEnabled && !state.subscribed) {
    return <p className="border-t border-slate-100 px-3 py-2 text-[11px] text-slate-400">Web push is not configured for this workspace yet.</p>
  }

  return (
    <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
      <p className="text-[11px] text-slate-500">
        {message || (state.subscribed ? 'Push notifications are enabled.' : 'Get Meta alerts on this device.')}
      </p>
      <Button size="sm" variant="outline" className="h-7 shrink-0 px-2 text-xs" onClick={() => void toggle()} disabled={busy}>
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : state.subscribed ? <BellOff className="size-3.5" /> : <BellRing className="size-3.5" />}
        {state.subscribed ? 'Disable push' : 'Enable push'}
      </Button>
    </div>
  )
}