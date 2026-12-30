import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  channel: z.string().min(1),
  object_id: z.string().min(1),
  action: z.enum(['comment', 'like', 'hide', 'delete']),
  message: z.string().max(2000).optional(),
  reason: z.string().max(500).optional(),
  confirm: z.boolean().optional(),
})
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaFeedAction, { method: 'POST', roles: ['Meta Manager'], schema })
}