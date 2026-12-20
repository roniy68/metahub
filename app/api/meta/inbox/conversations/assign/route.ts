import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  conversation: z.string().min(1),
  company: z.string().optional(),
  assigned_to: z.string().optional(),
  note: z.string().optional(),
})

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxAssignConversation, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true })
}
