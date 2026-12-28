import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Live WhatsApp message-template inventory for the company's WABA channels. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaGoliveTemplates, { method: 'POST', roles: ['Meta Manager'], includeCompany: true })
}