import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

/** Revokes the stored BOL provider token (manager-only). */
export async function POST() {
  return proxyErpJson(new NextRequest('http://internal/api/meta/telephony/revoke-token', { method: 'POST' }), ERP_METHODS.telephonyRevokeProviderToken, { method: 'POST', roles: ['Meta Manager'] })
}