import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Live WhatsApp phone-number registration status for the company's WABA channels. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaGoliveWhatsappNumbers, { method: 'POST', roles: ['Meta Manager'], includeCompany: true })
}