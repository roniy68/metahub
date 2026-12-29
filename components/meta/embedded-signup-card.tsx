'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Loader2, MessageCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { metaApi } from '@/lib/meta/client'
import { loadFacebookSdk, startEmbeddedSignup } from '@/lib/meta-sdk'
import type { MetaEmbeddedConfig, MetaEmbeddedExchangeResult } from '@/lib/types'

type Feedback = { kind: 'error' | 'info'; text: string } | null

function errText(error: unknown): string {
  return error instanceof Error ? error.message : 'Request failed'
}

/**
 * "Connect your WhatsApp Business (Embedded Signup)" onboarding card.
 *
 * Loads the embedded-signup config from the ERP via the same-origin BFF, then
 * drives the Meta FB SDK flow client-side. The exchangeable code returned by
 * Meta is handed straight to the BFF exchange route in one POST and is never
 * stored in React state, storage, or logs.
 */
export function EmbeddedSignupCard({ company, onUpdated }: { company: string; onUpdated?: () => void }) {
  const [config, setConfig] = useState<MetaEmbeddedConfig | null>(null)
  const [configError, setConfigError] = useState<string | null>(null)
  const [configLoading, setConfigLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [starting, setStarting] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [result, setResult] = useState<MetaEmbeddedExchangeResult | null>(null)

  const loadConfig = useCallback(() => {
    setConfigLoading(true)
    setConfigError(null)
    metaApi
      .embeddedConfig()
      .then((c) => {
        setConfig(c ?? null)
        setConfigError(null)
      })
      .catch((e) => setConfigError(errText(e)))
      .finally(() => setConfigLoading(false))
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadConfig() }, [loadConfig, reloadKey])

  const enabled = Boolean(config?.enabled)

  async function handleStart() {
    if (!config?.config_id || !config.app_id) {
      setFeedback({ kind: 'error', text: 'Embedded signup needs this company\'s embedded signup configuration ID (WhatsApp variation) and App ID. These are optional for other Meta operations — add them in Setup → Step 1.' })
      return
    }
    setStarting(true)
    setFeedback(null)
    setResult(null)
    try {
      await loadFacebookSdk(config.app_id, config.version || undefined)
      const outcome = await startEmbeddedSignup(config.config_id)

      if (outcome.status === 'cancelled') {
        setFeedback({ kind: 'info', text: 'Embedded signup was cancelled. You can try again at any time.' })
        return
      }
      if (outcome.status === 'error') {
        setFeedback({ kind: 'error', text: outcome.message })
        return
      }

      // Success. The code/token is used once, here, and never persisted.
      const code = outcome.code
      const authToken = outcome.auth_token
      if (!code && !authToken) {
        setFeedback({
          kind: 'info',
          text: `Embedded signup completed${outcome.waba_id ? ` (WABA ${outcome.waba_id})` : ''}, but no exchange code was returned. Refresh status below; contact support if assets do not appear.`,
        })
        onUpdated?.()
        return
      }

      const exchange = await metaApi.embeddedExchange({
        company: company || undefined,
        code,
        auth_token: authToken,
        response_uri: typeof window !== 'undefined' ? window.location.origin : undefined,
      })
      setResult(exchange)
      if (exchange.ok === false) {
        setFeedback({ kind: 'error', text: exchange.notes || exchange.status || 'Embedded signup exchange failed.' })
      } else {
        setFeedback({ kind: 'info', text: exchange.notes || 'WhatsApp Business connected via embedded signup.' })
      }
      onUpdated?.()
    } catch (e) {
      setFeedback({ kind: 'error', text: errText(e) })
    } finally {
      setStarting(false)
    }
  }

  if (configLoading && !config) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Connect your WhatsApp Business</CardTitle>
          <CardDescription>Embedded Signup onboarding</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Checking embedded signup availability…
        </CardContent>
      </Card>
    )
  }

  if (configError && !config) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Connect your WhatsApp Business</CardTitle>
          <CardDescription>Embedded Signup onboarding</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{configError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            <RefreshCw className="size-4" /> Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!enabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Connect your WhatsApp Business</CardTitle>
          <CardDescription>Embedded Signup is not enabled for this site.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-slate-500">
          Embedded signup onboarding is disabled. Use the concierge OAuth flow (Connect Facebook) instead — your
          administrator adds client companies and assets in Frappe.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Connect your WhatsApp Business (Embedded Signup)</CardTitle>
        <CardDescription>
          Customer-owned WhatsApp Business numbers are onboarded through Meta&apos;s Embedded Signup dialog. The
          exchange code is sent once to our backend and never stored in the browser.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleStart} disabled={starting || !config?.config_id}>
            {starting ? <Loader2 className="size-4 animate-spin" /> : <MessageCircle className="size-4" />}
            {starting ? 'Waiting for Meta…' : 'Start embedded signup'}
          </Button>
          {company ? <span className="text-xs text-slate-500">Company: {company}</span> : null}
        </div>

        {feedback ? (
          <div
            className={`rounded-lg border px-3 py-2 text-sm ${
              feedback.kind === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        {result ? (
          <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-2">
            <ResultRow label="Business ID" value={result.business_id} />
            <ResultRow label="WABA ID" value={result.waba_id} />
            <ResultRow label="Phone number ID" value={result.phone_number_id} />
            <ResultRow label="Status" value={result.status} />
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function ResultRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="max-w-[70%] break-all text-right font-mono text-xs text-slate-900">{value || '—'}</span>
    </div>
  )
}