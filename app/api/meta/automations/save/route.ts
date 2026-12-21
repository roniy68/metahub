import { NextRequest } from 'next/server'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'
export const dynamic = 'force-dynamic'
export async function POST(request: NextRequest) { return proxyErpJson(request, ERP_METHODS.metaAutomationSave, { method: 'POST', roles: ['Meta Manager'], includeCompany: true }) }
