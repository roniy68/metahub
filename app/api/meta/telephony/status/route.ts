import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** VoIP/SIP provider readiness (enabled, configured, provider, caller id). */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.telephonyConfigurationStatus, { method: 'GET', roles: ['Meta Manager', 'Meta Agent'] })
}