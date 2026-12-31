'use client'

import { io, type Socket } from 'socket.io-client'
import { apiRequest } from '@/lib/api/client'

export type MetaPulseSignal = { count: number; latest: string }
export type MetaPulseCompanies = Record<string, Record<string, MetaPulseSignal>>
export type PulseTransport = 'socket' | 'polling'

/** One company whose watermarks moved, with the signal keys that changed. */
export type PulseChange = { company: string; signals: string[] }

type RealtimeHandlers = {
  onPulse: (companies: MetaPulseCompanies) => void
  onTransport?: (transport: PulseTransport | null) => void
}

type SocketConfig = {
  namespace: string
  path: string
  event: string
  socketUrl: string
}

type PulseResponse = { companies: MetaPulseCompanies; serverTime?: string }

const CONFIG_PATH = '/api/meta/realtime/config'
const PULSE_PATH = '/api/meta/realtime/pulse'
const FALLBACK_ERROR_THRESHOLD = 3
const DEFAULT_POLL_INTERVAL_MS = 8_000

let configPromise: Promise<SocketConfig> | null = null
let socket: Socket | null = null
let handlers: RealtimeHandlers[] = []
let connectErrors = 0
let socketLive = false
let pollTimer: ReturnType<typeof setInterval> | null = null
let pollInFlight = false
let pollIntervalMs = DEFAULT_POLL_INTERVAL_MS

function fetchRealtimeConfig(): Promise<SocketConfig> {
  if (!configPromise) {
    configPromise = apiRequest<SocketConfig>(CONFIG_PATH, { silent: true }).catch((error) => {
      configPromise = null
      throw error
    })
  }
  return configPromise
}

function notifyTransport(transport: PulseTransport | null): void {
  for (const handler of handlers) handler.onTransport?.(transport)
}

function dispatchPulse(companies: MetaPulseCompanies): void {
  for (const handler of [...handlers]) handler.onPulse(companies)
}

async function fetchBaselinePulse(): Promise<void> {
  try {
    const data = await apiRequest<PulseResponse>(PULSE_PATH, { silent: true })
    dispatchPulse(data?.companies ?? {})
  } catch {
    // Baseline is best-effort; the next socket pulse will carry fresh watermarks.
  }
}

function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function pollOnce(): void {
  if (pollInFlight) return
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  pollInFlight = true
  fetchBaselinePulse()
    .then(() => notifyTransport('polling'))
    .catch(() => {
      /* keep the fallback timer alive; next tick retries */
    })
    .finally(() => {
      pollInFlight = false
    })
}

function startPolling(): void {
  if (pollTimer !== null || typeof window === 'undefined') return
  pollTimer = setInterval(pollOnce, pollIntervalMs)
  pollOnce()
  notifyTransport('polling')
}

function markSocketLive(): void {
  const first = !socketLive
  socketLive = true
  connectErrors = 0
  stopPolling()
  if (first) notifyTransport('socket')
  // Re-baseline on every (re)connect: subscribers diff the fetched watermarks
  // against what they have already seen, so activity that arrived while the
  // socket was down still fires their onChange.
  void fetchBaselinePulse()
}

function markSocketError(): void {
  connectErrors += 1
  // The socket keeps retrying in the background, but repeated failures mean the
  // environment blocks it (e.g. local dev origin checks): keep the UI live with
  // the cheap watermark poll instead of going dark.
  if (!socketLive && connectErrors >= FALLBACK_ERROR_THRESHOLD) startPolling()
}

function ensureSocket(): void {
  if (socket !== null) return
  fetchRealtimeConfig()
    .then((config) => {
      if (handlers.length === 0 || socket !== null) return
      const next = io(`${config.socketUrl}/${config.namespace}`, {
        path: config.path,
        withCredentials: true,
        // Transport choice matters in production: the ERP nginx rewrites the
        // Origin header on /socket.io to the ERP host, so every polling response
        // carries Access-Control-Allow-Origin for the ERP origin — never the page
        // origin — and the browser blocks the read. WebSocket handshakes are not
        // CORS-gated by browsers, and the server-side origin check passes because
        // nginx normalizes Origin to equal Host. Locally there is no nginx
        // rewrite: the browser sends Origin http://localhost:3000 and the socket
        // Host is localhost, so the same check passes on hostname equality.
        // If WebSocket is ever unavailable the watermark poll below keeps the UI live.
        transports: ['websocket'],
      })
      socket = next
      next.on('connect', markSocketLive)
      next.on('connect_error', markSocketError)
      next.on(config.event, (payload: { companies?: MetaPulseCompanies } | undefined) => {
        dispatchPulse(payload?.companies ?? {})
      })
      // disconnect needs no handling: socket.io-client reconnects automatically
      // and fires 'connect' again, which re-baselines via markSocketLive guard.
    })
    .catch(() => {
      // Config unreachable (offline / no access): fall back to polling so the
      // UI still tracks watermarks.
      if (handlers.length > 0) startPolling()
    })
}

function teardownIfEmpty(): void {
  if (handlers.length > 0) return
  if (socket) {
    socket.removeAllListeners()
    socket.io.removeAllListeners()
    socket.close()
    socket = null
  }
  stopPolling()
  socketLive = false
  connectErrors = 0
  configPromise = null
}

/**
 * Subscribe to Meta watermark pulses. One shared socket.io connection serves all
 * subscribers; if the socket cannot connect (blocked origin, offline), the
 * manager transparently degrades to the cheap watermark poll.
 */
export function subscribeMetaRealtime(handler: RealtimeHandlers, intervalMs?: number): () => void {
  if (typeof window === 'undefined') return () => undefined
  if (intervalMs && intervalMs > 0) pollIntervalMs = intervalMs
  handlers.push(handler)
  ensureSocket()
  return () => {
    handlers = handlers.filter((entry) => entry !== handler)
    teardownIfEmpty()
  }
}