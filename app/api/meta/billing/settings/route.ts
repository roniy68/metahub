import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const schema = z.object({
  stripeMode: z.enum(['test', 'live']).optional(),
  // Secrets are write-only: the ERP stores them encrypted and never returns
  // them; the response carries readiness flags only.
  stripeSecretKey: z.string().max(500).optional(),
  stripeWebhookSecret: z.string().max(500).optional(),
  stripePublishableKey: z.string().max(255).optional(),
  plans: z.array(z.record(z.string(), z.unknown())).max(10).optional(),
})

/** Write-only Stripe credential entry: forwards to workshop.api.meta_billing.save_settings. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaBillingSaveSettings, { method: 'POST', roles: ['Meta Manager'], schema })
}