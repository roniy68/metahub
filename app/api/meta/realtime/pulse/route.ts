import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

// Lightweight watermark pulse for near-realtime sync. No company injection:
// the backend returns watermarks for every company the session may reach,
// and clients compare per-company keys to decide what to reload.
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaRealtimePulse, {
    method: 'GET',
    roles: ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst'],
  })
}