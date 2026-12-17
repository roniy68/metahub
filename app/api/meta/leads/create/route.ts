import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({ event_id: z.string().optional(), interaction_id: z.string().optional() }).refine((v) => v.event_id || v.interaction_id, 'event_id or interaction_id is required')
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaCreateLead, { method: 'POST', roles: ['Meta Manager','Meta Agent'], schema })
}
