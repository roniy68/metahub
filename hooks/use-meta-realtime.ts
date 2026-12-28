'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiRequest } from '@/lib/api/client'

export type MetaPulseSignal = { count: number; latest: string }
export type MetaPulseCompanies = Record<string, Record<string, MetaPulseSignal>>
type PulseResponse = { companies: MetaPulseCompanies; serverTime?: string }

/** One company whose watermarks moved, with the signal keys that changed. */
export type PulseChange = { company: string; signals: string[] }

type PulseOptions = {
  /** Disable polling entirely (e.g. before the user has data to refresh). */
  enabled?: boolean
  /** Poll interval in milliseconds. Defaults to 8s — the pulse is a handful of COUNT probes. */
  intervalMs?: number
  /**
   * Fired with the companies whose watermarks moved since the previous poll.
   * The first successful poll establishes the baseline and does not fire.
   */
  onChange?: (changed: PulseChange[]) => void
}

export function movedSignals(
  changes: PulseChange[],
  signal: string,
  company?: string,
): boolean {
  return changes.some((change) => (!company || change.company === company) && change.signals.includes(signal))
}

/**
 * Near-realtime sync for Meta surfaces without websockets.
 *
 * The browser cannot hold a long-lived socket to Frappe (cross-origin, and
 * Vercel serverless cannot keep WS connections), so instead we poll a cheap
 * watermark endpoint: per-company counts + latest-modified timestamps. Heavy
 * list reloads fire only when a watermark actually moved, which makes the
 * UI feel live while keeping the wire traffic tiny.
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
  const previousRef = useRef<MetaPulseCompanies | null>(null)
  const inFlightRef = useRef(false)

  const poll = useCallback(async () => {
    if (inFlightRef.current) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    inFlightRef.current = true
    try {
      const data = await apiRequest<PulseResponse>('/api/meta/realtime/pulse', { silent: true })
      const companies = data?.companies ?? {}
      const previous = previousRef.current
      previousRef.current = companies
      setPulse(companies)
      setConnected(true)
      if (previous === null) return
      const changed: PulseChange[] = []
      for (const name of Object.keys(companies)) {
        const nextSignals = companies[name]
        const prevSignals = previous[name] ?? {}
        const moved: string[] = []
        for (const signal of Object.keys(nextSignals)) {
          const prev = prevSignals[signal]
          const next = nextSignals[signal]
          if (!prev || prev.count !== next.count || prev.latest !== next.latest) moved.push(signal)
        }
        if (moved.length > 0) changed.push({ company: name, signals: moved })
      }
      if (changed.length > 0) onChangeRef.current?.(changed)
    } catch {
      setConnected(false)
    } finally {
      inFlightRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return
    // setTimeout-0 keeps the first probe out of the effect body (lint rule).
    const kickoff = setTimeout(poll, 0)
    const id = window.setInterval(poll, intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(kickoff)
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, intervalMs, poll])

  return { pulse, connected }
}