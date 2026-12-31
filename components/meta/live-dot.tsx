'use client'

import type { PulseTransport } from '@/lib/meta/socket'

/**
 * Push-vs-poll transport indicator shared by the inbox and Meta workspace:
 * green pulsing dot on the socket, grey pill on the polling fallback,
 * amber while the transport is still being established.
 */
export function LiveDot({ transport }: { transport: PulseTransport | null }) {
  if (transport === 'socket') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
        </span>
        Live
      </span>
    )
  }
  if (transport === 'polling') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
        <span className="size-2 rounded-full bg-slate-400" />
        Polling
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
      <span className="size-2 animate-pulse rounded-full bg-amber-400" />
      Connecting…
    </span>
  )
}