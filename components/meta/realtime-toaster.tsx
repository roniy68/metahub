'use client'

import { useRouter } from 'next/navigation'
import { useToaster } from '@/components/ui/toaster'
import { useMetaRealtime } from '@/hooks/use-meta-realtime'

/** Friendly labels for the watermark signals published by the ERP. */
const SIGNAL_LABELS: Record<string, string> = {
  interactions: 'chat interactions',
  conversations: 'conversations',
  leadEvents: 'new leads',
  calls: 'calls',
  notifications: 'notifications',
  webhookEvents: 'webhook events',
}

function signalLabel(signal: string): string {
  return SIGNAL_LABELS[signal] ?? signal.replace(/([A-Z])/g, ' $1').toLowerCase()
}

/**
 * Facebook-style notification toasts for Meta realtime activity.
 *
 * Mount once inside the protected layout: it subscribes to the shared
 * watermark pulse and coalesces changes into one toast per company
 * (re-pushing the same id replaces the previous toast, so a burst of
 * webhooks never spams the stack).
 */
export function RealtimeToaster() {
  const router = useRouter()
  const toaster = useToaster()

  useMetaRealtime({
    enabled: true,
    onChange: (changes, companies) => {
      for (const change of changes) {
        const counts = companies?.[change.company] ?? {}
        const parts = change.signals.map((signal) => {
          const count = counts[signal]?.count
          return typeof count === 'number' ? `${count} ${signalLabel(signal)}` : signalLabel(signal)
        })
        const body = parts.length ? parts.join(' · ') : 'Something moved on Meta.'
        toaster.push({
          id: `meta-activity-${change.company}`,
          title: `New activity — ${change.company}`,
          body,
          tone: 'info',
          durationMs: 7_000,
          actionLabel: 'Open MetaHub',
          onAction: () => router.push('/meta'),
        })
      }
    },
  })

  return null
}