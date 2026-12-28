import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Content']

const schema = z.object({
  company: z.string().optional(),
  campaign_id: z.string().min(1),
  status: z.enum(['draft', 'active', 'paused']),
})

/** Pause/resume/activate a campaign: workshop.api.meta_ads.update_campaign_status. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaAdsUpdateCampaignStatus, { method: 'POST', roles: ROLES, schema })
}