import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const schema = z.object({
  channel: z.string().min(1),
  to: z.string().min(1),
})

/** Click-to-call: forwards { channel, to, company } to workshop.api.meta_calls.initiate_call. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInitiateCall, { method: 'POST', roles: ['Meta Manager', 'Meta Agent'], schema, includeCompany: true })
}