import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Live debug_token check of the configured Meta app credentials. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaGoliveVerify, { method: 'POST', roles: ['Meta Manager'] })
}