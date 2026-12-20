import { NextResponse } from 'next/server'

export class FrappeApiError extends Error {
  status: number
  code?: string
  fields: Record<string, string>

  constructor(message: string, status = 502, code?: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'FrappeApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

/**
 * Mirrors ensureOk() from workshop-builder-ui, but server-safe (no window).
 */
export async function parseFrappeError(response: Response, fallbackMessage: string): Promise<FrappeApiError> {
  let message = fallbackMessage
  let code: string | undefined
  let fields: Record<string, string> = {}

  try {
    const payload = (await response.json()) as {
      message?: unknown
      exception?: string
      _server_messages?: string
      error?: { code?: string; message?: string; fields?: Record<string, string> }
    }

    if (payload.error) {
      message = payload.error.message || message
      code = payload.error.code
      fields = payload.error.fields || {}
    } else if (payload._server_messages) {
      try {
        const serverMessages = JSON.parse(payload._server_messages) as string[]
        if (serverMessages.length > 0) {
          const parsed = JSON.parse(serverMessages[0]) as { message?: string; title?: string }
          const title = parsed.title ? `${parsed.title}: ` : ''
          if (parsed.message) message = `${title}${parsed.message.trim()}`
        }
      } catch {
        // Malformed _server_messages; keep fallback.
      }
    } else if (typeof payload.message === 'string') {
      message = payload.message
    } else if (payload.exception) {
      const colonIndex = payload.exception.indexOf(':')
      message = colonIndex > -1 ? payload.exception.slice(colonIndex + 1).trim() : payload.exception
    }
  } catch {
    // Non-JSON response; keep fallback.
  }

  return new FrappeApiError(message, response.status || 502, code, fields)
}

export async function readMessage<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as { message: T }
  return payload.message
}

export function errorResponse(error: unknown, fallbackStatus = 502): NextResponse {
  if (error instanceof FrappeApiError) {
    return NextResponse.json(
      {
        error: error.message,
        ...(error.code ? { code: error.code } : {}),
        ...(Object.keys(error.fields).length ? { fields: error.fields } : {}),
      },
      { status: error.status >= 400 && error.status < 600 ? error.status : fallbackStatus },
    )
  }

  return NextResponse.json(
    { error: error instanceof Error ? error.message : 'Request failed' },
    { status: fallbackStatus },
  )
}
