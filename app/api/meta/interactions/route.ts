import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInteractions, { method: 'GET', roles: ['Meta Manager','Meta Agent'], includeCompany: true })
}
