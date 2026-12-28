import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  // No company injection here on purpose: integration_status() returns the full
  // list of companies the session may reach only when no `company` param is sent.
  // Injecting the context cookie would pin the response to a single company and
  // permanently hide the company switcher.
  return proxyErpJson(request, ERP_METHODS.metaIntegrationStatus, { method: 'GET', roles: ['Meta Manager', 'Meta Agent', 'Meta Content', 'Meta Analyst'] })
}
