'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, KeyRound, MessageSquare, RefreshCw, Rocket, Webhook, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SectionCard } from '@/components/section-card'
import { PanelTabs } from '@/components/meta/panel-tabs'
import { getApiErrorMessage } from '@/lib/api/client'
import { useCompanyContext } from '@/hooks/use-company-context'
import { metaApi } from '@/lib/meta/client'
import type { GoliveStatus, GoliveTemplate, GoliveWhatsappNumber } from '@/lib/types'

function asFlag(value?: number | boolean | null | undefined): boolean {
  return value === true || value === 1
}

const DEFAULT_WEBHOOK_FIELDS = 'messages,message_status,messaging_postbacks,leadgen,feed'

/** Compact tabbed sections: only one is visible at a time to avoid long scrolls. */
const GOLIVE_SECTIONS = [
  { id: 'readiness', label: 'Readiness', icon: Rocket },
  { id: 'webhooks', label: 'Webhooks', icon: Webhook },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { id: 'token', label: 'System User token', icon: KeyRound },
]

/**
 * Go-Live Control: production-readiness checklist plus one-click actions for
 * webhook subscription, WhatsApp number/template verification, and the
 * System User token. Secrets stay server-side — this surface only shows booleans.
 */
export function GoliveControl() {
  const [status, setStatus] = useState<GoliveStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  // Action feedback (never contains secret values).
  const [verifyDetail, setVerifyDetail] = useState<{ ok: boolean; detail: string } | null>(null)
  const [webhookFields, setWebhookFields] = useState('')
  const [webhookResult, setWebhookResult] = useState<string | null>(null)
  const [subscriptionFields, setSubscriptionFields] = useState<string[] | null>(null)
  const [numbers, setNumbers] = useState<GoliveWhatsappNumber[] | null>(null)
  const [templates, setTemplates] = useState<GoliveTemplate[] | null>(null)
  const [tokenInput, setTokenInput] = useState('')
  const [tokenResult, setTokenResult] = useState<string | null>(null)
  const [tokenScope, setTokenScope] = useState<'company' | 'platform'>('company')
  // Compact tabbed sections so the page fits the viewport without long scrolls.
  const [section, setSection] = useState('readiness')
  // Reactive company context: follows the sidebar switcher everywhere.
  const companyContext = useCompanyContext()

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setStatus(await metaApi.goliveStatus())
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load() }, 0)
    return () => clearTimeout(timer)
  }, [load])

  const ready = asFlag(status?.ready)
  const checks = status?.checks ?? []
  const passed = checks.filter((check) => asFlag(check.ok)).length

  async function run(key: string, action: () => Promise<void>, after?: () => void) {
    setBusy(key)
    setError('')
    try {
      await action()
      after?.()
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  async function verifyCredentials() {
    await run('verify', async () => {
      const result = await metaApi.goliveVerify()
      setVerifyDetail({ ok: asFlag(result.ok), detail: (result.detail ?? '').trim() || (asFlag(result.ok) ? 'App credentials valid.' : 'Meta rejected the credentials.') })
      void load()
    })
  }

  async function registerWebhook() {
    await run('webhook', async () => {
      const result = await metaApi.goliveRegisterWebhook({ fields: webhookFields.trim() })
      setWebhookResult((result.fields ?? []).join(', ') || 'Subscribed.')
      setSubscriptionFields(null)
      void load()
    })
  }

  async function loadSubscriptions() {
    await run('subs', async () => {
      const result = await metaApi.goliveSubscriptions()
      setSubscriptionFields(result.fields ?? [])
    })
  }

  async function loadNumbers() {
    await run('numbers', async () => {
      const result = await metaApi.goliveWhatsappNumbers()
      setNumbers(result.numbers ?? [])
    })
  }

  async function loadTemplates() {
    await run('templates', async () => {
      const result = await metaApi.goliveTemplates()
      setTemplates(result.templates ?? [])
    })
  }

  async function saveSystemUserToken(token: string) {
    await run('token', async () => {
      // Company scope: omit the company key so the BFF injects the selected
      // company context. Platform scope: send company:'' explicitly.
      const body = tokenScope === 'company' ? { token } : { token, company: '' }
      const result = await metaApi.goliveSaveSystemUserToken(body)
      const scope = result.scope === 'company' ? `company “${result.company ?? companyContext}”` : 'platform-wide'
      setTokenResult(asFlag(result.configured) ? `System User token stored for ${scope}.` : `System User token cleared for ${scope}.`)
      setTokenInput('')
      void load()
    })
  }

  async function clearSystemUserToken() {
    await saveSystemUserToken('')
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {ready ? (
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="mr-1 size-3.5" /> Ready for go-live
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-amber-50 text-amber-700">
              <XCircle className="mr-1 size-3.5" /> {loading ? 'Checking…' : `${passed}/${checks.length} checks passed`}
            </Badge>
          )}
          {status?.graph_api_version ? (
            <Badge variant="outline">Graph {status.graph_api_version}</Badge>
          ) : null}
          {status?.counts ? (
            <Badge variant="outline">
              {status.counts.channels ?? 0} channel(s) · {status.counts.whatsapp_channels ?? 0} WhatsApp
            </Badge>
          ) : null}
        </div>
        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
          {loading ? 'Loading…' : 'Refresh'}
        </Button>
      </div>

      <PanelTabs tabs={GOLIVE_SECTIONS} active={section} onChange={setSection} />

      {section === 'readiness' ? (
      <SectionCard title="Production readiness" description="Credentials, channels, and billing. Secrets are only reported as set/unset — never as values." icon={Rocket}>
        {loading && !status ? (
          <p className="py-2 text-sm text-slate-500">Loading checklist…</p>
        ) : checks.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">No checklist data available.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {checks.map((check) => {
              const ok = asFlag(check.ok)
              return (
                <li key={check.key} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="flex items-center gap-2 text-sm text-slate-700">
                    {ok ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" /> : <XCircle className="size-4 shrink-0 text-rose-500" />}
                    {check.label}
                  </span>
                  {check.detail ? (
                    <span className="max-w-[40%] truncate font-mono text-xs text-slate-500" title={check.detail}>{check.detail}</span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </SectionCard>
      ) : null}

      {section === 'webhooks' ? (
        <SectionCard title="App credentials & webhooks" description="Validate the Meta app pair and subscribe it to webhook fields." icon={Webhook}>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" className="bg-slate-950 text-white hover:bg-slate-800" onClick={() => void verifyCredentials()} disabled={busy === 'verify'}>
                {busy === 'verify' ? 'Verifying…' : 'Verify app credentials'}
              </Button>
              {verifyDetail ? (
                <Badge variant="outline" className={verifyDetail.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}>
                  {verifyDetail.ok ? 'Valid' : 'Invalid'}
                </Badge>
              ) : null}
            </div>
            {verifyDetail?.detail ? (
              <p className={`text-xs ${verifyDetail.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{verifyDetail.detail}</p>
            ) : null}

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="golive-webhook-fields">
                Webhook fields
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="golive-webhook-fields"
                  value={webhookFields}
                  onChange={(event) => setWebhookFields(event.target.value)}
                  placeholder={DEFAULT_WEBHOOK_FIELDS}
                  className="h-8 text-xs"
                  disabled={busy === 'webhook'}
                />
                <Button size="sm" variant="outline" onClick={() => void registerWebhook()} disabled={busy === 'webhook'}>
                  {busy === 'webhook' ? 'Subscribing…' : 'Subscribe app'}
                </Button>
              </div>
              <p className="text-xs text-slate-500">Leave empty to use the default field set.</p>
              {webhookResult ? <p className="text-xs font-medium text-emerald-700">Subscribed: {webhookResult}</p> : null}
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active subscriptions</span>
                <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => void loadSubscriptions()} disabled={busy === 'subs'}>
                  {busy === 'subs' ? 'Loading…' : 'Refresh'}
                </Button>
              </div>
              {subscriptionFields === null ? (
                <p className="mt-1.5 text-xs text-slate-500">Not loaded yet.</p>
              ) : subscriptionFields.length === 0 ? (
                <p className="mt-1.5 text-xs text-amber-700">No webhook fields are subscribed.</p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {subscriptionFields.map((field) => (
                    <Badge key={field} variant="outline" className="bg-slate-50 font-mono text-xs">{field}</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </SectionCard>
      ) : null}

      {section === 'whatsapp' ? (
        <SectionCard title="WhatsApp numbers & templates" description="Live registration and template status for the selected company's WABA channels." icon={KeyRound}>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" className="bg-slate-950 text-white hover:bg-slate-800" onClick={() => void loadNumbers()} disabled={busy === 'numbers'}>
                {busy === 'numbers' ? 'Checking…' : 'Check phone numbers'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void loadTemplates()} disabled={busy === 'templates'}>
                {busy === 'templates' ? 'Loading…' : 'List templates'}
              </Button>
            </div>

            {numbers !== null ? (
              numbers.length === 0 ? (
                <p className="text-xs text-amber-700">No WhatsApp numbers found for this company&apos;s channels.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold">Number</th>
                        <th className="px-2 py-1.5 font-semibold">Verified name</th>
                        <th className="px-2 py-1.5 font-semibold">Verification</th>
                        <th className="px-2 py-1.5 font-semibold">Quality</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {numbers.map((row, idx) => (
                        <tr key={row.id ?? row.display_number ?? `number-${idx}`}>
                          <td className="px-2 py-1.5 font-mono text-slate-900">{row.display_number || '—'}</td>
                          <td className="px-2 py-1.5 text-slate-700">{row.verified_name || '—'}</td>
                          <td className="px-2 py-1.5">
                            <Badge variant="outline" className={row.code_verification_status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}>
                              {row.code_verification_status || 'UNKNOWN'}
                            </Badge>
                          </td>
                          <td className="px-2 py-1.5 text-slate-700">{row.quality_rating || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <p className="text-xs text-slate-500">Number check requires a connected WhatsApp Business channel for the selected company.</p>
            )}

            {templates !== null ? (
              templates.length === 0 ? (
                <p className="text-xs text-amber-700">No WhatsApp templates found for this company&apos;s channels.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold">Name</th>
                        <th className="px-2 py-1.5 font-semibold">Status</th>
                        <th className="px-2 py-1.5 font-semibold">Category</th>
                        <th className="px-2 py-1.5 font-semibold">Language</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {templates.map((row) => (
                        <tr key={`${row.name}-${row.language}`}>
                          <td className="px-2 py-1.5 font-mono text-slate-900">{row.name || '—'}</td>
                          <td className="px-2 py-1.5">
                            <Badge variant="outline" className={row.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}>
                              {row.status || 'UNKNOWN'}
                            </Badge>
                          </td>
                          <td className="px-2 py-1.5 text-slate-700">{row.category || '—'}</td>
                          <td className="px-2 py-1.5 text-slate-700">{row.language || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}
          </div>
        </SectionCard>
      ) : null}

      {section === 'token' ? (
      <SectionCard title="System User token" description="Graph automation token per company. Write-only: stored server-side and never returned to this page." icon={KeyRound}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Token scope">
            <Button
              size="sm"
              variant={tokenScope === 'company' ? 'default' : 'outline'}
              className={tokenScope === 'company' ? 'bg-slate-950 text-white hover:bg-slate-800' : ''}
              onClick={() => setTokenScope('company')}
              disabled={busy === 'token'}
            >
              Selected company
              {companyContext ? <span className="ml-1 font-normal opacity-70">· {companyContext}</span> : null}
            </Button>
            <Button
              size="sm"
              variant={tokenScope === 'platform' ? 'default' : 'outline'}
              className={tokenScope === 'platform' ? 'bg-slate-950 text-white hover:bg-slate-800' : ''}
              onClick={() => setTokenScope('platform')}
              disabled={busy === 'token'}
            >
              Platform-wide fallback
            </Button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              type="password"
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
              placeholder="Paste System User access token (empty clears it)"
              autoComplete="off"
              className="h-8 font-mono text-xs"
              disabled={busy === 'token'}
            />
            <Button size="sm" className="shrink-0 bg-slate-950 text-white hover:bg-slate-800" onClick={() => void saveSystemUserToken(tokenInput.trim())} disabled={busy === 'token'}>
              {busy === 'token' ? 'Saving…' : 'Save'}
            </Button>
            <Button size="sm" variant="outline" className="shrink-0" onClick={() => void clearSystemUserToken()} disabled={busy === 'token'}>
              Clear
            </Button>
          </div>
          {tokenResult ? <p className="text-xs font-medium text-emerald-700">{tokenResult}</p> : null}
          <p className="text-xs text-slate-500">
            Create the token in Meta Business Settings → System Users, then paste it here. Per-company tokens let each company onboard its assets without OAuth; the platform-wide token is the fallback. Stored in a Frappe password field and only used for server-side Graph calls.
          </p>
        </div>
      </SectionCard>
      ) : null}
    </div>
  )
}