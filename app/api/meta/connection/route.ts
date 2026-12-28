import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  id: z.string().optional(),
  company: z.string().optional(),
  name: z.string().min(1).max(140),
  graphApiVersion: z.string().optional(),
  appId: z.string().optional(),
  loginConfigurationId: z.string().optional(),
  embeddedConfigId: z.string().optional(),
  appSecret: z.string().optional(),
  webhookVerifyToken: z.string().optional(),
  notes: z.string().optional(),
  enabled: z.boolean().optional(),
})

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaSaveConnection, { method: 'POST', roles: ['Meta Manager'], schema, includeCompany: true })
}
