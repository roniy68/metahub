import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'
const schema = z.object({ channel: z.string().min(1), comment_id: z.string().min(1), message: z.string().min(1).max(5000) })
export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaReplyComment, { method: 'POST', roles: ['Meta Manager','Meta Agent'], schema })
}
