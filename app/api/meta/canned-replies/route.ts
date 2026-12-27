import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ERP_METHODS } from '@/lib/config'
import { proxyErpJson } from '@/lib/api/erp-proxy'

export const dynamic = 'force-dynamic'

const saveSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  company: z.string().optional(),
  title: z.string().min(1).max(140),
  message: z.string().min(1).max(4000),
  language: z.string().optional(),
})

const deleteSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  company: z.string().optional(),
})

export async function GET(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxCannedReplies, {
    method: 'GET',
    roles: ['Meta Manager', 'Meta Agent'],
    includeCompany: true,
  })
}

export async function POST(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxSaveCannedReply, {
    method: 'POST',
    roles: ['Meta Manager', 'Meta Agent'],
    schema: saveSchema,
    includeCompany: true,
  })
}

export async function DELETE(request: NextRequest) {
  return proxyErpJson(request, ERP_METHODS.metaInboxDeleteCannedReply, {
    method: 'DELETE',
    roles: ['Meta Manager', 'Meta Agent'],
    schema: deleteSchema,
    includeCompany: true,
  })
}