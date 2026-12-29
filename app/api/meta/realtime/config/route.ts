import { NextRequest, NextResponse } from 'next/server'
import { ERP_BASE_URL, ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

// Socket.io connection parameters for the realtime client. The namespace/path
// come from the ERP; the socket origin is the server-side ERP_BASE_URL and is
// injected here so no ERP host is ever hardcoded in client code.
export async function GET(request: NextRequest) {
  const upstream = await proxyErpJson<Record<string, unknown>>(request, ERP_METHODS.metaRealtimeSocketConfig, {
    method: 'GET',
    roles: ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst'],
  })
  if (!upstream.ok) return upstream

  const body = (await upstream.json().catch(() => null)) as { message?: Record<string, unknown> } | null
  const message = { ...(body?.message ?? {}), socketUrl: ERP_BASE_URL }
  return NextResponse.json({ message }, { headers: { 'Cache-Control': 'no-store' } })
}