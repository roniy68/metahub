import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({ company: z.string().optional(), connection: z.string().optional(), asset_ids: z.array(z.string().min(1)).min(1) })

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaImportAssets, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true })
}
