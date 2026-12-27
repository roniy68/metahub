import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const CATEGORIES = ['MARKETING', 'UTILITY', 'AUTHENTICATION'] as const

const schema = z.object({
  company: z.string().optional(),
  channel: z.string().min(1),
  name: z.string().min(1).max(512),
  language: z.string().min(2).max(20),
  category: z.enum(CATEGORIES),
  components: z.array(z.record(z.string(), z.unknown())).max(20),
})

/** Submit a WhatsApp message template for Meta review. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaCreateTemplate, {
    method: 'POST',
    roles: ['Meta Manager'],
    schema,
    includeCompany: true,
  })
}