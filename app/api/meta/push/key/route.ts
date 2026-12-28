import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** All Meta roles may subscribe to web push. */
const ROLES: Role[] = ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst']

/** VAPID public key + enabled flag: workshop.api.meta_push.vapid_public_key. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaPushVapidPublicKey, { method: 'GET', roles: ROLES })
}