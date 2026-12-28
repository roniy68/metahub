import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Go-Live readiness checklist: DB-only status of credentials, channels, billing. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaGoliveStatus, { method: 'GET', roles: ['Meta Manager'], includeCompany: true })
}