import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const tokenSchema = z.object({
  token: z.string().max(4096).optional(),
  // Explicit company scope wins; when omitted the company context cookie is injected.
  // Sending company: '' selects the platform-wide fallback token.
  company: z.string().max(140).optional().nullable(),
})

/** Write-only storage for the System User access token. Empty token clears it. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaGoliveSystemUserToken, { method: 'POST', roles: ['Meta Manager'], schema: tokenSchema, includeCompany: true })
}