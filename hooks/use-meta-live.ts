'use client'

import { useEffect, useRef } from 'react'

type LiveOptions = {
  /** Disable polling entirely (e.g. before the user has data to refresh). */
  enabled?: boolean
  /** Poll interval in milliseconds. Defaults to 20s. */
  intervalMs?: number
}

/**
 * Lightweight live refresh for Meta surfaces. Polls on a timer while the tab is
 * visible and pauses when the document is hidden. Same-origin fetches only —
 * no websockets, no browser token storage.
 */
export function useMetaLive(onTick: () => void, options: LiveOptions = {}) {
  const enabled = options.enabled ?? true
  const intervalMs = options.intervalMs ?? 20_000
  const callbackRef = useRef(onTick)

  useEffect(() => {
    callbackRef.current = onTick
  })

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    const tick = () => {
      if (document.visibilityState === 'hidden') return
      callbackRef.current()
    }

    const id = window.setInterval(tick, intervalMs)

    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }

    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, intervalMs])
}