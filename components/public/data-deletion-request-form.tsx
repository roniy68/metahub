'use client'

import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { apiRequest, getApiErrorMessage } from '@/lib/api/client'
import { dataDeletionRequestSchema, firstSchemaMessage } from '@/lib/schemas/data-deletion-request'
import type { MetaDeletionTicket } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Spinner } from '@/components/ui/spinner'

const MAX_MESSAGE = 2000

export function DataDeletionRequestForm() {
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ticket, setTicket] = useState<MetaDeletionTicket | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const parsed = dataDeletionRequestSchema.safeParse({
      email: email.trim(),
      phone: phone.trim(),
      message: message.trim(),
      consent,
    })

    if (!parsed.success) {
      setError(firstSchemaMessage(parsed.error))
      return
    }

    setSubmitting(true)
    try {
      const result = await apiRequest<MetaDeletionTicket>('/api/meta/data-deletion-request', {
        method: 'POST',
        body: {
          email: parsed.data.email,
          phone: parsed.data.phone || undefined,
          message: parsed.data.message || undefined,
          consent: true,
        },
      })
      setTicket(result)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (ticket) {
    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 sm:px-5"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-emerald-900">
              Deletion request received{ticket.ticket ? ` — ticket ${ticket.ticket}` : ''}
            </p>
            <p className="text-sm leading-6 text-emerald-800">
              We have logged your request{ticket.ticket ? ' with the ticket number above' : ''}. Keep the ticket
              number for follow-up. Our team will verify your identity and process the erasure; you will be
              notified when it completes.
            </p>
            {ticket.notes ? (
              <p className="text-sm leading-6 text-emerald-800">{ticket.notes}</p>
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="deletion-email">
          Email <span className="text-destructive">*</span>
        </Label>
        <Input
          id="deletion-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          maxLength={320}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          aria-describedby="deletion-error"
        />
        <p className="text-xs text-muted-foreground">
          The email associated with your Meta/WhatsApp account, so we can verify the erasure request.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="deletion-phone">Phone (optional)</Label>
        <Input
          id="deletion-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={32}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="+8801XXXXXXXXX"
        />
        <p className="text-xs text-muted-foreground">
          Your WhatsApp number, if your request concerns WhatsApp messages.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="deletion-message">Message (optional)</Label>
        <Textarea
          id="deletion-message"
          name="message"
          maxLength={MAX_MESSAGE}
          rows={4}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Anything that helps us identify your data: Page name, conversation reference, lead form, etc."
        />
        <p className="text-xs text-muted-foreground">
          {message.length}/{MAX_MESSAGE} characters
        </p>
      </div>

      <div className="flex items-start gap-2.5">
        <input
          id="deletion-consent"
          name="consent"
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1 size-4 shrink-0 rounded border-input accent-indigo-600"
          aria-describedby="deletion-error"
        />
        <Label htmlFor="deletion-consent" className="cursor-pointer text-sm leading-6 font-normal">
          I confirm I am requesting deletion of <strong className="font-semibold">my own</strong> personal
          data, and I understand the request will be verified before erasure is completed.
        </Label>
      </div>

      {error ? (
        <p id="deletion-error" role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <>
            <Spinner className="size-4" /> Submitting…
          </>
        ) : (
          'Request deletion'
        )}
      </Button>
    </form>
  )
}