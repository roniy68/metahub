import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Call notes list: call_id/page/page_size query params (company resolved server-side). */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaCallNotes, { method: 'GET', roles: ['Meta Manager', 'Meta Agent'], includeCompany: true })
}