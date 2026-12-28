import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Billing status: plan, usage vs limits, Stripe checkout/portal URLs when configured. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaBillingStatus, { method: 'GET', roles: ['Meta Manager'], includeCompany: true })
}