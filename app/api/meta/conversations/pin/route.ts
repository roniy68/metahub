import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({ conversation_id: z.string().min(1), pinned: z.union([z.boolean(), z.number(), z.string()]).optional(), company: z.string().optional() })
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaPinConversation, { method: 'POST', roles: ['Meta Manager', 'Meta Agent'], schema, includeCompany: true })
}