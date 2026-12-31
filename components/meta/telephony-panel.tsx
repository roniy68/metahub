'use client'

import { useCallback, useEffect, useState } from 'react'
import { Phone, PhoneCall, PhoneOff, RefreshCw, Settings2, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import { useSessionUser } from '@/components/auth/session-provider'
import type { TelephonyConfigurationStatus, TelephonyHistoryRow, TelephonySettingsDetail } from '@/lib/types'

function formatDuration(secs: number): string {
  if (!secs || secs < 0) return '—'
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return m ? `${m}m ${s}s` : `${s}s`
}

/**
 * VoIP/SIP calling surface: provider status, click-to-originate dialer,
 * provider call-history lookup, and (manager-only) provider settings.
 * All secrets stay in ERP Password fields — this panel never displays them.
 */
export function TelephonyPanel() {
  const user = useSessionUser()
  const isManager = !!user && (user.isAdministrator || user.isWorkshopAdmin || user.roles.includes('Meta Manager'))

  const [status, setStatus] = useState<TelephonyConfigurationStatus | null>(null)
  const [statusError, setStatusError] = useState('')
  const [statusLoading, setStatusLoading] = useState(true)

  const [dialNumber, setDialNumber] = useState('')
  const [dialExtension, setDialExtension] = useState('')
  const [originating, setOriginating] = useState(false)
  const [dialError, setDialError] = useState('')
  const [dialResult, setDialResult] = useState<{ id: string; status: string } | null>(null)

  const [historyPhone, setHistoryPhone] = useState('')
  const [historyRows, setHistoryRows] = useState<TelephonyHistoryRow[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

  const [settings, setSettings] = useState<TelephonySettingsDetail | null>(null)
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({})
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [settingsError, setSettingsError] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)

  const loadStatus = useCallback(async () => {
    setStatusLoading(true)
    setStatusError('')
    try {
      setStatus(await metaApi.telephonyStatus())
    } catch (err) {
      setStatusError(getApiErrorMessage(err))
    } finally {
      setStatusLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => void loadStatus(), 0)
    return () => clearTimeout(timer)
  }, [loadStatus])

  const loadSettings = useCallback(async () => {
    if (!isManager) return
    setSettingsLoading(true)
    setSettingsError('')
    try {
      const detail = await metaApi.telephonySettings()
      setSettings(detail)
      setSettingsForm({
        provider: detail.provider || '',
        baseUrl: detail.baseUrl || '',
        apiPath: detail.apiPath || '',
        username: detail.username || '',
        authType: detail.authType || 'Basic',
        outboundEndpoint: detail.outboundEndpoint || '',
        outboundContext: detail.outboundContext || 'from-internal',
        defaultExtension: detail.defaultExtension || '',
        callerId: detail.callerId || '',
        requestTimeoutSecs: String(detail.requestTimeoutSecs || 15),
        notes: detail.notes || '',
      })
    } catch (err) {
      setSettingsError(getApiErrorMessage(err))
    } finally {
      setSettingsLoading(false)
    }
  }, [isManager])

  useEffect(() => {
    const timer = setTimeout(() => void loadSettings(), 0)
    return () => clearTimeout(timer)
  }, [loadSettings])

  async function originate() {
    const to = dialNumber.trim()
    if (to.replace(/\D/g, '').length < 6) {
      setDialError('Enter a valid destination number.');
      return
    }
    setOriginating(true)
    setDialError('')
    setDialResult(null)
    try {
      const record = await metaApi.originateCall({
        to,
        ...(dialExtension.trim() ? { extension: dialExtension.trim() } : {}),
        customerName: user?.name || undefined,
      })
      setDialResult({ id: record.id, status: record.status || 'Queued' })
    } catch (err) {
      setDialError(getApiErrorMessage(err))
    } finally {
      setOriginating(false)
    }
  }

  async function lookupHistory() {
    const phone = historyPhone.trim()
    if (!phone) return
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const result = await metaApi.telephonyHistory({ customerPhone: phone, page: 1, pageSize: 20 })
      setHistoryRows(result.data ?? [])
    } catch (err) {
      setHistoryError(getApiErrorMessage(err))
      setHistoryRows([])
    } finally {
      setHistoryLoading(false)
    }
  }

  async function saveSettings() {
    setSavingSettings(true)
    setSettingsError('')
    setSettingsNotice('')
    try {
      await metaApi.saveTelephonySettings({
        ...settingsForm,
        enabled: settings?.enabled ?? false,
        requestTimeoutSecs: Number(settingsForm.requestTimeoutSecs || 15),
        verifyTls: settings?.verifyTls ?? true,
        ...(settingsForm.password ? { password: settingsForm.password } : {}),
        ...(settingsForm.webhookSecret ? { webhookSecret: settingsForm.webhookSecret } : {}),
      })
      setSettingsNotice('Provider settings saved.')
      setSettingsForm((prev) => ({ ...prev, password: '', webhookSecret: '' }))
      await loadStatus()
      await loadSettings()
    } catch (err) {
      setSettingsError(getApiErrorMessage(err))
    } finally {
      setSavingSettings(false)
    }
  }

  async function revokeToken() {
    if (!window.confirm('Revoke the stored provider token at the provider? The ERP token field will be cleared.')) return
    setSettingsError('')
    setSettingsNotice('')
    try {
      await metaApi.revokeTelephonyToken()
      setSettingsNotice('Provider token revoked and cleared.')
      await loadSettings()
    } catch (err) {
      setSettingsError(getApiErrorMessage(err))
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><PhoneCall className="size-4 text-indigo-500" /> VoIP / SIP dialer</CardTitle>
            <CardDescription>Originates a telephone call through the configured provider (Asterisk ARI or SIP trunk).</CardDescription>
          </div>
          <Badge variant={status?.configured ? 'default' : 'outline'} className={status?.configured ? 'bg-emerald-600 text-white' : ''}>
            {statusLoading ? 'Checking…' : status?.configured ? 'Provider ready' : 'Not configured'}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          {statusError ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{statusError}</p> : null}
          {status && !status.configured ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              A Telephony Manager must configure the provider settings below before calls can originate.
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="space-y-1">
              <Label htmlFor="dial-number" className="text-xs">Destination number</Label>
              <Input
                id="dial-number"
                inputMode="tel"
                placeholder="+8801XXXXXXXXX"
                value={dialNumber}
                onChange={(e) => setDialNumber(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void originate() }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dial-ext" className="text-xs">Extension (optional)</Label>
              <Input id="dial-ext" value={dialExtension} onChange={(e) => setDialExtension(e.target.value)} placeholder="from-internal" />
            </div>
          </div>
          {dialError ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{dialError}</p> : null}
          {dialResult ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Call queued — record <span className="font-mono text-xs">{dialResult.id}</span>, status {dialResult.status}.
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => void originate()} disabled={originating || (status !== null && !status.configured)}>
              <PhoneCall className="mr-1.5 size-4" /> {originating ? 'Originating…' : 'Call'}
            </Button>
            <Button variant="outline" onClick={() => { setDialNumber(''); setDialExtension(''); setDialResult(null); setDialError('') }} disabled={originating}>
              <PhoneOff className="mr-1.5 size-4" /> Reset
            </Button>
            {status ? (
              <span className="text-xs text-slate-500">
                Provider: {status.provider || '—'} · Caller ID: {status.callerId || '—'}
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Phone className="size-4 text-indigo-500" /> Provider call history</CardTitle>
          <CardDescription>Look up recent provider-side calls for a phone number (BOL IPTSP provider).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              inputMode="tel"
              placeholder="Phone number, e.g. +88017..."
              value={historyPhone}
              onChange={(e) => setHistoryPhone(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void lookupHistory() }}
            />
            <Button variant="outline" onClick={() => void lookupHistory()} disabled={historyLoading || !historyPhone.trim()}>
              <RefreshCw className={historyLoading ? 'size-4 animate-spin' : 'size-4'} />
            </Button>
          </div>
          {historyError ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{historyError}</p> : null}
          {historyRows.length ? (
            <ul className="max-h-72 space-y-2 overflow-y-auto">
              {historyRows.map((row, index) => (
                <li key={`${row.externalCallId || index}`} className="flex items-center gap-3 rounded-lg border border-slate-100 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-slate-900">{row.destination || row.extension || '—'}</span>
                    <span className="block truncate text-xs text-slate-500">{row.startedAt || '—'} · {formatDuration(row.durationSecs)}</span>
                  </span>
                  <Badge variant="outline">{row.status || '—'}</Badge>
                  {row.recordingUrl ? (
                    <a href={row.recordingUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-indigo-600 hover:underline">rec</a>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : !historyError && !historyLoading ? (
            <p className="text-sm text-slate-500">Search a number to load provider history.</p>
          ) : null}
        </CardContent>
      </Card>

      {isManager ? (
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2"><Settings2 className="size-4 text-indigo-500" /> Provider settings</CardTitle>
              <CardDescription>
                Telephony Manager only. Secrets are write-only: the ERP stores them in Password fields and never echoes them back.
              </CardDescription>
            </div>
            {settings ? (
              <div className="flex items-center gap-2">
                <Badge variant="outline">{settings.provider}</Badge>
                <Badge variant={settings.enabled ? 'default' : 'secondary'} className={settings.enabled ? 'bg-emerald-600 text-white' : ''}>
                  {settings.enabled ? 'Enabled' : 'Disabled'}
                </Badge>
              </div>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-3">
            {settingsLoading ? <p className="text-sm text-slate-500">Loading settings…</p> : null}
            {settingsError ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{settingsError}</p> : null}
            {settingsNotice ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{settingsNotice}</p> : null}
            {settings ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Provider</Label>
                    <Input value={settingsForm.provider ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, provider: e.target.value }))} placeholder="Asterisk ARI" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Base URL</Label>
                    <Input value={settingsForm.baseUrl ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, baseUrl: e.target.value }))} placeholder="https://provider.example/api" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Auth type</Label>
                    <Input value={settingsForm.authType ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, authType: e.target.value }))} placeholder="Basic" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Username</Label>
                    <Input value={settingsForm.username ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, username: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Password / API token {settings.passwordConfigured || settings.tokenConfigured ? '(configured — leave blank to keep)' : ''}</Label>
                    <Input type="password" autoComplete="new-password" value={settingsForm.password ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, password: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Webhook secret {settings.webhookSecretConfigured ? '(configured — leave blank to keep)' : ''}</Label>
                    <Input type="password" autoComplete="new-password" value={settingsForm.webhookSecret ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, webhookSecret: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Caller ID</Label>
                    <Input value={settingsForm.callerId ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, callerId: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Default extension</Label>
                    <Input value={settingsForm.defaultExtension ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, defaultExtension: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Outbound context</Label>
                    <Input value={settingsForm.outboundContext ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, outboundContext: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Outbound endpoint</Label>
                    <Input value={settingsForm.outboundEndpoint ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, outboundEndpoint: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">API path</Label>
                    <Input value={settingsForm.apiPath ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, apiPath: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Request timeout (secs)</Label>
                    <Input inputMode="numeric" value={settingsForm.requestTimeoutSecs ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, requestTimeoutSecs: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Notes</Label>
                  <Input value={settingsForm.notes ?? ''} onChange={(e) => setSettingsForm((p) => ({ ...p, notes: e.target.value }))} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={() => void saveSettings()} disabled={savingSettings}>
                    {savingSettings ? 'Saving…' : 'Save provider settings'}
                  </Button>
                  <ToggleEnabledButton enabled={settings.enabled} onToggle={async (enabled) => {
                    try {
                      await metaApi.saveTelephonySettings({ enabled })
                      setSettingsNotice(enabled ? 'Telephony enabled.' : 'Telephony disabled.')
                      await loadStatus()
                      await loadSettings()
                    } catch (err) {
                      setSettingsError(getApiErrorMessage(err))
                    }
                  }} />
                  {settings.provider === 'BOL IPTSP API' && settings.tokenConfigured ? (
                    <Button variant="outline" onClick={() => void revokeToken()}>
                      <ShieldAlert className="mr-1.5 size-4" /> Revoke provider token
                    </Button>
                  ) : null}
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

function ToggleEnabledButton({ enabled, onToggle }: { enabled: boolean; onToggle: (enabled: boolean) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <Button variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await onToggle(!enabled) } finally { setBusy(false) } }}>
      <Phone className="mr-1.5 size-4" /> {enabled ? 'Disable telephony' : 'Enable telephony'}
    </Button>
  )
}