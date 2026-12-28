import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const schema = z
  .object({
    company: z.string().max(255).optional(),
    code: z.string().max(4096).optional(),
    auth_token: z.string().max(4096).optional(),
    response_uri: z.string().max(2048).optional(),
  })
  .refine((value) => Boolean(value.code || value.auth_token), {
    message: 'code or auth_token is required',
  })

/**
 * Exchange the embedded-signup code (or auth_token) for a business token via
 * workshop.api.meta_onboarding.embedded_exchange →
 * { ok, business_id?, waba_id?, phone_number_id?, status, notes? }.
 * The code is forwarded once and never stored here.
 */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaEmbeddedExchange, {
    method: 'POST',
    roles: ['Meta Manager'],
    schema,
    includeCompany: true,
  })
}