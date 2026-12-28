import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const schema = z.object({
  company: z.string().optional(),
  plan_id: z.string().min(1).max(255),
})

/** Stripe Checkout session: forwards { company, plan_id } to workshop.api.meta_billing.create_checkout. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaBillingCheckout, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true })
}