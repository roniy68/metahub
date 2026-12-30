import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

// Aggregate follower counts for the selected company's Facebook Page channels.
// Meta exposes no per-follower list for Pages; individual followers arrive via
// feed_follow webhooks and surface in the Subscriptions tab.
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaPageFollowers, { method: 'GET', roles: ['Meta Manager'] })
}