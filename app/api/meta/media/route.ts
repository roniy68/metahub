import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/**
 * Fetch a remote Meta attachment through the ERP, which enforces the host
 * allowlist and the 8 MB cap. The browser never talks to Meta directly and
 * never sees ERP credentials.
 */
const schema = z.object({
  url: z.string().url(),
  company: z.string().optional(),
})

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxFetchMedia, {
    method: 'POST',
    roles: ['Meta Manager', 'Meta Agent'],
    schema,
    includeCompany: true,
  })
}