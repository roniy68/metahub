import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Content']

const schema = z.object({
  company: z.string().optional(),
  campaign_id: z.string().optional(),
  objective: z.string().min(1),
  name: z.string().min(1),
  status: z.enum(['draft', 'active', 'paused']),
  daily_budget: z.union([z.number().nonnegative(), z.string()]),
  currency: z.string().optional(),
  ads: z.array(z.record(z.string(), z.unknown())).optional(),
  targeting: z.record(z.string(), z.unknown()).optional(),
})

/** Create/edit a draft campaign: workshop.api.meta_ads.save_campaign. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaAdsSaveCampaign, { method: 'POST', roles: ROLES, schema })
}