import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Content']

/** Ads campaign list (P-G parity): workshop.api.meta_ads.list_campaigns.
 * Query params: company, page, page_size, search, status. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaAdsListCampaigns, { method: 'GET', roles: ROLES, includeCompany: true })
}