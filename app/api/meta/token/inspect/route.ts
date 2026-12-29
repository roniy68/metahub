import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const inspectSchema = z.object({
  // Write-only probe: the token is verified against Graph and never stored or echoed.
  token: z.string().max(8192).optional(),
  company: z.string().max(140).optional().nullable(),
  appId: z.string().max(140).optional(),
  appSecret: z.string().max(256).optional(),
})

/** debug_token / /me verification of a pasted or stored access token. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInspectToken, { method: 'POST', roles: ['Meta Manager'], schema: inspectSchema, includeCompany: true })
}