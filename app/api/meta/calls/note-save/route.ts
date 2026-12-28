import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const schema = z.object({
  company: z.string().optional(),
  call_id: z.string().min(1).max(255),
  body: z.string().min(1).max(4000),
  /** Comma- or newline-separated URLs; the ERP decides the stored shape. */
  links: z.string().max(4000).optional(),
})

/** Save a call note: forwards { company, call_id, body, links } to workshop.api.meta_calls.save_call_note. */
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaCallNoteSave, { method: 'POST', roles: ['Meta Manager', 'Meta Agent'], schema, includeCompany: true })
}