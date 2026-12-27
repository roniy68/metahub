import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
import type { Role } from '@/lib/types'

export const dynamic = 'force-dynamic'

const ROLES: Role[] = ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst']

/** In-app notification center list: company/page/page_size/unread_only query params. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaNotifications, { method: 'GET', roles: ROLES, includeCompany: true })
}