import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z
  .object({
    conversation: z.string().min(1),
    company: z.string().optional(),
    message: z.string().max(5000).optional(),
    template_name: z.string().optional(),
    language_code: z.string().optional(),
    components: z.array(z.unknown()).optional(),
  })
  .refine((value) => Boolean(value.message || value.template_name), {
    message: 'message or template_name is required',
  })

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxSendMessage, { method: 'POST', roles: ['Meta Manager', 'Meta Agent'], schema, includeCompany: true })
}
