import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Provider call history for a phone number (BOL IPTSP only). Query: customerPhone, page, pageSize. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.telephonyCallHistory, { method: 'GET', roles: ['Meta Manager', 'Meta Agent'] })
}