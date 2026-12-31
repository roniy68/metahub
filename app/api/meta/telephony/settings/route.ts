import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const settingsSchema = z.object({
  enabled: z.boolean().optional(),
  provider: z.string().max(120).optional(),
  baseUrl: z.string().max(500).optional(),
  apiPath: z.string().max(500).optional(),
  username: z.string().max(255).optional(),
  authType: z.string().max(60).optional(),
  outboundEndpoint: z.string().max(500).optional(),
  outboundContext: z.string().max(120).optional(),
  defaultExtension: z.string().max(120).optional(),
  callerId: z.string().max(120).optional(),
  requestTimeoutSecs: z.coerce.number().int().min(1).max(300).optional(),
  verifyTls: z.boolean().optional(),
  notes: z.string().max(2000).optional(),
  /** Write-only secrets; the ERP stores them in Password fields and never echoes them. */
  password: z.string().max(500).optional(),
  webhookSecret: z.string().max(500).optional(),
})

/** GET: manager-only provider settings detail (no secrets). POST: save provider settings. */
export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.telephonySettingsDetail, { method: 'GET', roles: ['Meta Manager'] })
}

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.telephonySaveSettings, { method: 'POST', roles: ['Meta Manager'], schema: settingsSchema })
}