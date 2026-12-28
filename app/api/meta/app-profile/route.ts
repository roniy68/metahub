import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  profileName: z.string().optional(),
  appId: z.string().min(1),
  loginConfigurationId: z.string().min(1),
  embeddedConfigId: z.string().optional(),
  graphApiVersion: z.string().optional(),
  appSecret: z.string().optional(),
  notes: z.string().optional(),
})

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaSaveAppProfile, { method: 'POST', roles: ['Meta Manager'], schema })
}
