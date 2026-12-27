import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({
  channel: z.string().min(1),
  channel_type: z.enum(['Facebook Page', 'Instagram Professional Account']),
  message: z.string().max(5000).optional(),
  caption: z.string().max(5000).optional(),
  link: z.string().url().optional(),
  image_url: z.string().url().optional(),
  video_url: z.string().url().optional(),
  media_type: z.enum(['AUTO', 'IMAGE', 'VIDEO', 'REELS', 'STORIES']).optional(),
  published: z.boolean().optional(),
  reason: z.string().min(1),
  confirm: z.boolean(),
}).refine((v) => v.message || v.caption || v.image_url || v.video_url || v.link, 'Content is required')

export async function POST(request: NextRequest) {
  // Backend contract: workshop.api.crm_meta.publish_post (documented). If missing, Frappe returns error.
  return proxyErpJson(request, ERP_METHODS.metaPublishPost, { method: 'POST', roles: ['Meta Manager', 'Meta Content'], schema })
}
