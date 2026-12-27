import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Lead stage analytics: counts per stage, total, conversion rate. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaLeadAnalytics, {
    method: 'GET',
    roles: ['Meta Manager', 'Meta Agent'],
    includeCompany: true,
  })
}