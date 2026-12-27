import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** WhatsApp onboarding status (display name, verification, phone number). */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaWhatsAppOnboarding, {
    method: 'GET',
    roles: ['Meta Manager'],
    includeCompany: true,
  })
}