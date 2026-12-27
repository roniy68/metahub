import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Call log list: company/page/page_size/search/direction/status query params. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaListCalls, { method: 'GET', roles: ['Meta Manager', 'Meta Agent', 'Meta Analyst'], includeCompany: true })
}