import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { COMPANY_COOKIE_NAME, COMPANY_HEADER, CSRF_HEADER } from '@/lib/config'
import { errorResponse, parseFrappeError, readMessage } from '@/lib/api/errors'
import { forwardSetCookies, frappeFetch, getServerCsrfToken, requireSameOrigin } from '@/lib/api/frappe'
import { requireApiRole } from '@/lib/auth/guards'
import type { Role } from '@/lib/types'

type ProxyOptions = {
  method?: 'GET' | 'POST' | 'DELETE'
  roles: Role[]
  schema?: z.ZodTypeAny
  includeCompany?: boolean
}

export function requestCompany(request: NextRequest): string {
  return (
    request.nextUrl.searchParams.get('company') ||
    request.headers.get(COMPANY_HEADER.toLowerCase()) ||
    request.cookies.get(COMPANY_COOKIE_NAME)?.value ||
    ''
  )
}

export async function proxyErpJson<T = unknown>(
  request: NextRequest,
  erpPath: string,
  options: ProxyOptions,
): Promise<NextResponse> {
  try {
    const guard = await requireApiRole(options.roles)
    if (!guard.ok) return guard.response
    const method = options.method ?? (request.method === 'GET' ? 'GET' : 'POST')
    if (method !== 'GET') requireSameOrigin(request)

    const cookieHeader = request.headers.get('cookie') ?? ''
    const company = requestCompany(request)
    let payload: unknown = undefined
    if (method === 'GET') {
      const params = Object.fromEntries(request.nextUrl.searchParams.entries())
      if (options.includeCompany && company && !params.company) params.company = company
      payload = params
    } else {
      const raw = request.method === 'GET' ? {} : await request.json().catch(() => ({}))
      const body = options.schema ? options.schema.parse(raw) : raw
      payload = options.includeCompany && company && body && typeof body === 'object' && !('company' in (body as Record<string, unknown>))
        ? { ...(body as Record<string, unknown>), company }
        : body
    }

    const csrfToken = method === 'GET' ? '' : await getServerCsrfToken(cookieHeader)
    const url = method === 'GET'
      ? `${erpPath}${erpPath.includes('?') ? '&' : '?'}${new URLSearchParams(
          Object.entries((payload as Record<string, unknown>) ?? {}).flatMap(([k, v]) =>
            v === undefined || v === null || v === '' ? [] : [[k, String(v)]],
          ),
        ).toString()}`
      : erpPath

    const forwardedHost = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? ''
    const forwardedProto = request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '')
    const appOrigin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : ''
    const upstream = await frappeFetch(url, {
      method,
      cookieHeader,
      headers: {
        ...(company ? { [COMPANY_HEADER]: company } : {}),
        ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
        ...(appOrigin ? { 'X-CW-App-Origin': appOrigin } : {}),
      },
      ...(method !== 'GET' ? { body: payload } : {}),
    })

    if (!upstream.ok) throw await parseFrappeError(upstream, 'Request failed')
    const message = await readMessage<T>(upstream)
    const response = NextResponse.json({ message }, { headers: { 'Cache-Control': 'no-store' } })
    forwardSetCookies(upstream, response)
    return response
  } catch (error) {
    return errorResponse(error)
  }
}
