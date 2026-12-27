import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Agent', 'Meta Analyst']

/** Team analytics: SLA health, lead funnel, broadcast/automation ROI, calls. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaTeamAnalytics, { method: 'GET', roles: ROLES, includeCompany: true })
}