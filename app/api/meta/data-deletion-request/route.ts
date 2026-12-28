import { NextRequest, NextResponse } from 'next/server'
import { CSRF_HEADER, ERP_METHODS } from '@/lib/config'
import { errorResponse, parseFrappeError, readMessage } from '@/lib/api/errors'
import { forwardSetCookies, frappeFetch, getServerCsrfToken, requireSameOrigin } from '@/lib/api/frappe'
import { dataDeletionRequestSchema, firstSchemaMessage } from '@/lib/schemas/data-deletion-request'
import type { MetaDeletionTicket } from '@/lib/types'

export const dynamic = 'force-dynamic'

/**
 * PUBLIC data-deletion request BFF (GDPR/PDPA + Meta App Review).
 *
 * Intentionally unauthenticated: any member of the public can request erasure
 * of their own data. This route does NOT sit behind requireApiRole (the shared
 * proxyErpJson helper requires a session); it follows the same public pattern
 * as app/api/auth/login/route.ts — same-origin origin check, Zod validation,
 * explicit cookie forwarding, CSRF token fetched server-side, ERP errors parsed
 * via lib/api/errors helpers.
 *
 * Upstream contract (backend P-H implements):
 *   workshop.api.meta_deletion.request_user(data)
 *   data = { company?, email, phone?, message?, consent: true }
 *   → { ok, ticket, notes? }
 *
 * Rate limiting and identity verification are enforced ERP-side. Anonymous
 * requesters send no company; logged-in requesters' `sid` cookie is forwarded
 * so the ERP can correlate and verify where possible.
 */
export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)

    const parsed = dataDeletionRequestSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: firstSchemaMessage(parsed.error) }, { status: 400 })
    }

    const cookieHeader = request.headers.get('cookie') ?? ''
    const csrfToken = await getServerCsrfToken(cookieHeader)

    const upstream = await frappeFetch(ERP_METHODS.metaDeletionRequestUser, {
      method: 'POST',
      cookieHeader,
      body: {
        data: {
          email: parsed.data.email,
          phone: parsed.data.phone || undefined,
          message: parsed.data.message || undefined,
          consent: true,
        },
      },
      headers: csrfToken ? { [CSRF_HEADER]: csrfToken } : undefined,
    })

    if (!upstream.ok) {
      throw await parseFrappeError(upstream, 'Could not submit your deletion request')
    }

    const message = await readMessage<MetaDeletionTicket>(upstream)
    const response = NextResponse.json({ message }, { headers: { 'Cache-Control': 'no-store' } })
    forwardSetCookies(upstream, response)
    return response
  } catch (error) {
    return errorResponse(error)
  }
}