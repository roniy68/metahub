import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

// Profile stats (followers, media count, picture, biography) for the selected
// company's Instagram Professional Account channels. Tokens stay server-side.
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInstagramAccounts, { method: 'GET', roles: ['Meta Manager', 'Meta Content', 'Meta Analyst'] })
}