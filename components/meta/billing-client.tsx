'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CreditCard, Gauge, KeyRound, RefreshCw, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SectionCard } from '@/components/section-card'
import { useToaster } from '@/components/ui/toaster'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaBillingStatus } from '@/lib/types'

function asBool(value?: boolean | number | null): boolean {
  return value === true || value === 1
}

function asNumber(value?: number | string | null): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** Stripe prices are money amounts; fall back to the raw value when the currency is unknown. */
function formatPrice(price: number | string | null | undefined, currency?: string | null): string {
  const amount = asNumber(price)
  if (amount === null) return '—'
  const code = (currency ?? '').trim().toUpperCase()
  if (code) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: code, maximumFractionDigits: amount % 1 === 0 ? 0 : 2 }).format(amount)
    } catch {
      // Unknown/invalid currency code: render the amount with the raw code.
    }
  }
  return `${amount.toLocaleString()}${code ? ` ${code}` : ''}`
}

/** Usage vs limit row. Degrades to "Not metered yet" when either side is missing. */
function UsageRow({ label, used, limit }: { label: string; used?: number | null; limit?: number | null }) {
  const usedValue = typeof used === 'number' && Number.isFinite(used) ? used : null
  const limitValue = typeof limit === 'number' && Number.isFinite(limit) && limit > 0 ? limit : null
  const pct = usedValue !== null && limitValue !== null ? Math.min(100, Math.round((usedValue / limitValue) * 100)) : 0
  const over = limitValue !== null && usedValue !== null && usedValue >= limitValue

  return (
    <div className="border-b border-slate-100 py-3 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-slate-500">{label}</span>
        {usedValue === null ? (
          <span className="text-xs text-slate-400">Not metered yet</span>
        ) : (
          <span className="font-semibold text-slate-900">
            {usedValue.toLocaleString()}
            {limitValue !== null ? <span className="font-normal text-slate-500"> / {limitValue.toLocaleString()}</span> : <span className="font-normal text-slate-400"> (no limit)</span>}
          </span>
        )}
      </div>
      {usedValue !== null && limitValue !== null ? (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={over ? 'h-full rounded-full bg-rose-500' : 'h-full rounded-full bg-indigo-500'}
            style={{ width: `${Math.max(pct, 2)}%` }}
          />
        </div>
      ) : null}
    </div>
  )
}

/**
 * P-F billing surface: current plan, usage vs limits, Stripe checkout/portal actions,
 * and the write-only Stripe credential entry panel. Secrets typed here are sent once
 * to the ERP (encrypted at rest) and never returned — the panel shows readiness flags only.
 */
export function BillingClient() {
  const [status, setStatus] = useState<MetaBillingStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const toaster = useToaster()

  // Stripe credential entry. Secrets stay uncontrolled-in-state but are write-only:
  // blank means "keep whatever the ERP already has".
  const [mode, setMode] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')
  const [publishableKey, setPublishableKey] = useState('')
  const [plansText, setPlansText] = useState('')
  const [settingsSaving, setSettingsSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setStatus(await metaApi.billingStatus())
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

  const stripeConfigured = asBool(status?.stripe_configured)
  const checkoutUrl = (status?.checkout_url ?? '').trim()
  const portalUrl = (status?.portal_url ?? '').trim()
  const plan = status?.plan
  const usage = status?.usage
  const limits = status?.limits

  function openExternal(url: string) {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  async function startCheckout() {
    setBusy('checkout')
    setError('')
    try {
      // Prefer a freshly minted session URL; fall back to the one from get_status.
      const planId = (plan?.id ?? '').trim()
      const fresh = planId ? (await metaApi.billingCheckout({ plan_id: planId })).url : ''
      const target = (fresh ?? '').trim() || checkoutUrl
      if (target) openExternal(target)
      else setError('No checkout URL was returned. Contact your administrator.')
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  async function openPortal() {
    setBusy('portal')
    setError('')
    try {
      const fresh = (await metaApi.billingPortal({})).url
      const target = (fresh ?? '').trim() || portalUrl
      if (target) openExternal(target)
      else setError('No billing portal URL was returned. Contact your administrator.')
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  async function saveSettings() {
    setSettingsSaving(true)
    setError('')
    try {
      const payload: Record<string, unknown> = {}
      const modeValue = mode || (status?.stripe_mode ?? '').trim() || 'test'
      payload.stripeMode = modeValue === 'live' ? 'live' : 'test'
      if (secretKey.trim()) payload.stripeSecretKey = secretKey.trim()
      if (webhookSecret.trim()) payload.stripeWebhookSecret = webhookSecret.trim()
      if (publishableKey.trim()) payload.stripePublishableKey = publishableKey.trim()
      const plansRaw = plansText.trim()
      if (plansRaw) {
        try {
          const parsed: unknown = JSON.parse(plansRaw)
          if (!Array.isArray(parsed)) throw new Error('not an array')
          payload.plans = parsed
        } catch {
          toaster.push({ id: 'billing-plans', title: 'Plans JSON is invalid', body: 'Plans must be a JSON array of objects, or leave it blank.', tone: 'error' })
          setSettingsSaving(false)
          return
        }
      }
      const result = await metaApi.billingSaveSettings(payload)
      setSecretKey('')
      setWebhookSecret('')
      setPublishableKey('')
      setPlansText('')
      setMode('')
      toaster.push({
        id: 'billing-settings',
        title: 'Stripe billing settings saved',
        body: asBool(result?.stripe_configured) ? 'Stripe is configured and ready for checkout.' : 'Saved — add a secret key to enable checkout.',
        tone: 'success',
      })
      await load()
    } catch (err) {
      setError(getApiErrorMessage(err))
      toaster.push({ id: 'billing-settings', title: 'Could not save Stripe settings', body: getApiErrorMessage(err), tone: 'error' })
    } finally {
      setSettingsSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}

      {!loading && !stripeConfigured ? (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-semibold">Stripe is not configured for this site.</p>
            <p className="mt-0.5 text-amber-700">
              Subscription checkout and the customer portal stay disabled until Stripe keys are saved in the billing settings below.
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex items-center justify-end">
        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
          {loading ? 'Loading…' : 'Refresh'}
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Current plan" description="Subscription for this company." icon={CreditCard}>
          {loading && !status ? (
            <p className="py-2 text-sm text-slate-500">Loading billing…</p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold text-slate-950">{plan?.name || 'No active plan'}</span>
                {stripeConfigured ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700">Stripe connected</Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700">Billing disabled</Badge>
                )}
              </div>
              <dl className="grid gap-1 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Price</dt>
                  <dd className="font-semibold text-slate-900">{formatPrice(plan?.price_monthly, plan?.currency)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Interval</dt>
                  <dd className="text-slate-900">{plan?.interval || '—'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Plan ID</dt>
                  <dd className="font-mono text-xs text-slate-900">{plan?.id || '—'}</dd>
                </div>
                {usage?.period_start || usage?.period_end ? (
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current period</dt>
                    <dd className="text-slate-900">{usage?.period_start || '—'} → {usage?.period_end || '—'}</dd>
                  </div>
                ) : null}
              </dl>
              <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
                <Button size="sm" className="bg-slate-950 text-white hover:bg-slate-800" onClick={() => void startCheckout()} disabled={!stripeConfigured || busy === 'checkout'}>
                  {busy === 'checkout' ? 'Opening…' : 'Upgrade'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => void openPortal()} disabled={!stripeConfigured || busy === 'portal'}>
                  {busy === 'portal' ? 'Opening…' : 'Manage subscription'}
                </Button>
              </div>
              {!stripeConfigured ? (
                <p className="text-xs text-slate-500">Checkout and portal actions are disabled until Stripe is configured server-side.</p>
              ) : !checkoutUrl && !portalUrl ? (
                <p className="text-xs text-slate-500">No Stripe links were returned for this company yet.</p>
              ) : null}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Usage this period" description="Metered counters against plan limits." icon={Gauge}>
          <UsageRow label="Messages sent" used={usage?.messages_sent} limit={limits?.messages} />
          <UsageRow label="Broadcasts sent" used={usage?.broadcasts_sent} limit={limits?.broadcasts} />
          <UsageRow label="Calls initiated" used={usage?.calls_initiated} limit={limits?.calls} />
          <UsageRow label="AI requests" used={usage?.ai_requests} limit={limits?.ai_requests} />
          {!usage ? <p className="pt-2 text-xs text-slate-500">Usage metering has not reported for this company yet.</p> : null}
        </SectionCard>
      </div>

      <SectionCard title="Stripe credentials" description="Site-wide keys stored encrypted in Frappe. Secrets are write-only: leave a field blank to keep the current value." icon={KeyRound}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="billing-mode">Mode</Label>
              <select
                id="billing-mode"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs"
                value={mode || (status?.stripe_mode ?? '').trim() || 'test'}
                onChange={(e) => setMode(e.target.value === 'live' ? 'live' : 'test')}
              >
                <option value="test">Test</option>
                <option value="live">Live</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="billing-publishable">Publishable key</Label>
              <Input id="billing-publishable" type="password" placeholder={asBool(status?.stripe_configured) ? 'Leave blank to keep the current value' : 'pk_test_… or pk_live_…'} value={publishableKey} onChange={(e) => setPublishableKey(e.target.value)} autoComplete="off" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="billing-secret">Secret key</Label>
            <Input id="billing-secret" type="password" placeholder={asBool(status?.stripe_configured) ? 'Leave blank to keep the current value' : 'sk_test_… or sk_live_…'} value={secretKey} onChange={(e) => setSecretKey(e.target.value)} autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="billing-webhook">Webhook signing secret</Label>
            <Input id="billing-webhook" type="password" placeholder={asBool(status?.webhook_configured) ? 'Leave blank to keep the current value' : 'whsec_…'} value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="billing-plans">Plans (JSON array, optional)</Label>
            <textarea
              id="billing-plans"
              className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs shadow-xs"
              placeholder={'[{"id": "price_…", "name": "Pro", "price_monthly": 19, "currency": "USD", "interval": "month"}]'}
              value={plansText}
              onChange={(e) => setPlansText(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <Button size="sm" className="bg-slate-950 text-white hover:bg-slate-800" onClick={() => void saveSettings()} disabled={settingsSaving}>
              {settingsSaving ? 'Saving…' : 'Save Stripe settings'}
            </Button>
            <p className="text-xs text-slate-500">
              {asBool(status?.stripe_configured) ? 'Secret key is stored on the server.' : 'No secret key stored yet — checkout stays disabled until one is saved.'}
            </p>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}