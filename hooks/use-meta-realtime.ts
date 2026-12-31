'use client'

import { useEffect, useRef, useState } from 'react'
import {
  subscribeMetaRealtime,
  type MetaPulseCompanies,
  type PulseChange,
  type PulseTransport,
} from '@/lib/meta/socket'

export type { MetaPulseCompanies, MetaPulseSignal, PulseChange, PulseTransport } from '@/lib/meta/socket'

type PulseOptions = {
  /** Disable realtime tracking entirely (e.g. before the user has data to refresh). */
  enabled?: boolean
  /**
   * Poll interval in milliseconds, used only for the fallback transport when
   * the socket cannot connect. Defaults to 8s.
   */
  intervalMs?: number
  /**
   * Fired with the companies whose watermarks moved since the previous pulse,
   * plus the full fresh watermark map (useful for counts). The first pulse
   * establishes the baseline and does not fire.
   */
  onChange?: (changed: PulseChange[], companies: MetaPulseCompanies) => void
}

export function movedSignals(
  changes: PulseChange[],
  signal: string,
  company?: string,
): boolean {
  return changes.some((change) => (!company || change.company === company) && change.signals.includes(signal))
}

function diffChanges(previous: MetaPulseCompanies | null, next: MetaPulseCompanies): PulseChange[] {
  if (previous === null) return []
  const changed: PulseChange[] = []
  for (const name of Object.keys(next)) {
    const nextSignals = next[name]
    const prevSignals = previous[name] ?? {}
    const moved: string[] = []
    for (const signal of Object.keys(nextSignals)) {
      const prev = prevSignals[signal]
      const nextSignal = nextSignals[signal]
      if (!prev || prev.count !== nextSignal.count || prev.latest !== nextSignal.latest) moved.push(signal)
    }
    if (moved.length > 0) changed.push({ company: name, signals: moved })
  }
  return changed
}

/**
 * Realtime sync for Meta surfaces.
 *
 * Primary transport is Frappe's socket.io: Meta webhook ingestion writes
 * documents on the ERP, doc_events publish watermark pulses after commit, and
 * this hook receives them push-style — no constant API polling. If the socket
 * cannot connect at all (blocked origin in local dev, offline), the shared
 * manager degrades to the cheap watermark poll so the UI stays live.
 */
export function useMetaRealtime(options: PulseOptions = {}) {
  const enabled = options.enabled ?? true
  const intervalMs = options.intervalMs ?? 8_000
  const onChangeRef = useRef(options.onChange)
  useEffect(() => {
    onChangeRef.current = options.onChange
  })

  const [pulse, setPulse] = useState<MetaPulseCompanies | null>(null)
  const [connected, setConnected] = useState(false)
  const [transport, setTransport] = useState<PulseTransport | null>(null)
  const previousRef = useRef<MetaPulseCompanies | null>(null)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return
    const unsubscribe = subscribeMetaRealtime(
      {
        onPulse: (companies) => {
          const changed = diffChanges(previousRef.current, companies)
          previousRef.current = companies
          setPulse(companies)
          setConnected(true)
          if (changed.length > 0) onChangeRef.current?.(changed, companies)
        },
        onTransport: (next) => {
          setTransport(next)
          setConnected(next !== null)
        },
      },
      intervalMs,
    )
    return unsubscribe
  }, [enabled, intervalMs])

  return { pulse, connected, transport }
}