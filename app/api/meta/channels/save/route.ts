import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const channelSchema = z.object({
  company: z.string().max(140).optional().nullable(),
  id: z.string().max(140).optional(),
  name: z.string().max(140).optional(),
  channelName: z.string().max(140).optional(),
  externalId: z.string().max(255).optional(),
  // Write-only: explicit empty string clears the stored channel token; an
  // absent key leaves it untouched. App-token-shaped values are rejected ERP-side.
  accessToken: z.string().max(8192).optional(),
  type: z.string().max(60).optional(),
  channelType: z.string().max(60).optional(),
  externalName: z.string().max(255).optional().nullable(),
  enabled: z.boolean().optional(),
  status: z.string().max(60).optional(),
  connection: z.string().max(140).optional().nullable(),
  branch: z.string().max(140).optional().nullable(),
  pageId: z.string().max(140).optional().nullable(),
  instagramAccountId: z.string().max(140).optional().nullable(),
  whatsappBusinessAccountId: z.string().max(140).optional().nullable(),
  phoneNumberId: z.string().max(140).optional().nullable(),
  defaultAssignee: z.string().max(140).optional().nullable(),
  leadFormId: z.string().max(140).optional().nullable(),
  scopes: z.string().max(2000).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
})

/** Per-asset channel create/update, including Manual per-asset token storage. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaSaveChannel, { method: 'POST', roles: ['Meta Manager'], schema: channelSchema, includeCompany: true })
}