import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  conversation: z.string().min(1),
  company: z.string().optional(),
  status: z.enum(['Open', 'Pending', 'Resolved', 'Archived']),
})

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxConversationStatus, { method: 'POST', roles: ['Meta Manager', 'Meta Agent'], schema, includeCompany: true })
}
