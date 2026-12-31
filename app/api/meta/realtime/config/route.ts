import { NextRequest, NextResponse } from 'next/server'
import { ERP_BASE_URL, ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

// Socket.io connection parameters for the realtime client. The namespace/path
// come from the ERP; the socket origin is derived server-side from ERP_BASE_URL
// so no ERP host is ever hardcoded in client code.
//
// Frappe's socket server listens on its own port (conf.socketio_port). The web
// port in local dev (e.g. Werkzeug :8000) does not serve /socket.io, so when
// ERP_BASE_URL carries an explicit non-standard port we rewrite it to the real
// socket port — same hostname means Frappe's origin check passes and the sid
// cookie (port-agnostic) authenticates the connection. Production uses a
// standard-port ERP origin behind a reverse proxy and is left untouched.
export async function GET(request: NextRequest) {
  const upstream = await proxyErpJson<Record<string, unknown>>(request, ERP_METHODS.metaRealtimeSocketConfig, {
    method: 'GET',
    roles: ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst'],
  })
  if (!upstream.ok) return upstream

  const body = (await upstream.json().catch(() => null)) as { message?: Record<string, unknown> } | null
  const message = { ...(body?.message ?? {}), socketUrl: resolveSocketUrl(body?.message) }
  return NextResponse.json({ message }, { headers: { 'Cache-Control': 'no-store' } })
}

function resolveSocketUrl(erpMessage: Record<string, unknown> | undefined): string {
  const socketioPort = Number(erpMessage?.socketioPort ?? 0)
  if (!socketioPort) return ERP_BASE_URL
  try {
    const url = new URL(ERP_BASE_URL)
    // Only rewrite when the ERP origin itself uses an explicit non-standard
    // port (local dev); standard 80/443 origins stay as-is for production.
    if (url.port && url.port !== '80' && url.port !== '443') {
      return ERP_BASE_URL.replace(/:\d+\/?$/, `:${socketioPort}`).replace(/\/$/, '')
    }
    return ERP_BASE_URL.replace(/\/$/, '')
  } catch {
    return ERP_BASE_URL
  }
}