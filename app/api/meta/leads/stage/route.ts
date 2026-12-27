import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import { META_LEAD_STAGES } from '@/lib/types'

export const dynamic = 'force-dynamic'

const schema = z.object({
  lead: z.string().min(1),
  stage: z.enum(META_LEAD_STAGES),
})

/** Move a Meta lead event to a CRM stage (crm_meta.move_lead_stage). */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaMoveLeadStage, {
    method: 'POST',
    roles: ['Meta Manager', 'Meta Agent'],
    schema,
    includeCompany: true,
  })
}