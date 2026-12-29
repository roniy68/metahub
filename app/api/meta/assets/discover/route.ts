import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const discoverSchema = z.object({
  // A pasted token is used for this request only; omit it to use the company's
  // effective stored token.
  token: z.string().max(8192).optional(),
  company: z.string().max(140).optional().nullable(),
})

/** Preview-only asset discovery for Manual per-asset mode. Nothing is persisted. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaDiscoverAssets, { method: 'POST', roles: ['Meta Manager'], schema: discoverSchema, includeCompany: true })
}