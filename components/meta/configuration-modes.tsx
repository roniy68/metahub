'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Circle, Search, ShieldCheck, Terminal } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { metaApi } from '@/lib/meta/client'
import type { MetaChannel, MetaConfigurationModeOption, MetaConnection, MetaDiscoveredAsset, MetaInspectTokenResult } from '@/lib/types'

function err(error: unknown) { return error instanceof Error ? error.message : 'Request failed' }

export const FALLBACK_CONFIGURATION_MODES: MetaConfigurationModeOption[] = [
  { id: 'app_credentials', label: 'App credentials' },
  { id: 'system_user_token', label: 'System user token' },
  { id: 'manual_assets', label: 'Manual per-asset tokens' },
]

/** Mirrors ERP crm_meta.MANUAL_ASSET_TYPES — the accepted asset types for manual registration. */
const MANUAL_ASSET_TYPES = ['Facebook Page', 'WhatsApp Business Account', 'Ad Account', 'Instagram Professional Account', 'Catalogue', 'Pixel', 'Meta Lead Form', 'Dataset'] as const

const MODE_DESCRIPTIONS: Record<string, string> = {
  app_credentials: 'OAuth “Login with Facebook” through this company’s Meta app. The app must be in Live mode for the consent dialog to appear.',
  system_user_token: 'Paste a system user token generated in Business Settings. Works while the app is still in Development mode and covers every asset the system user can access.',
  manual_assets: 'Paste individual access tokens per asset — page, WhatsApp number, Instagram, ad account. Best for one-off imports and debugging.',
}

/** Top-level “choose how you want to configure MetaHub” selector. DB-backed per company. */
export function ConfigurationModeSelector({ modes, value, onChange, disabled }: {
  modes: MetaConfigurationModeOption[]
  value: string
  onChange: (mode: string) => void
  disabled?: boolean
}) {
  const [override, setOverride] = useState<string | null>(null)
  // Once the server reload catches up with the optimistic pick, drop the override.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (override !== null && override === value) setOverride(null) }, [value, override])
  const active = override ?? value
  const options = modes.length ? modes : FALLBACK_CONFIGURATION_MODES

  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((option) => {
          const selected = active === option.id
          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => { setOverride(option.id); onChange(option.id) }}
              className={`rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${selected ? 'border-indigo-300 bg-indigo-50/70 ring-1 ring-indigo-200' : 'border-slate-200 bg-white hover:border-slate-300'}`}
            >
              <div className="flex items-center gap-1.5">
                {selected ? <CheckCircle2 className="size-4 text-indigo-600" /> : <Circle className="size-4 text-slate-300" />}
                <p className="text-sm font-semibold text-slate-900">{option.label}</p>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{MODE_DESCRIPTIONS[option.id] || 'Choose how this company authenticates to Meta.'}</p>
            </button>
          )
        })}
      </div>
      {disabled ? <p className="text-xs text-amber-600">Select a company first — the configuration mode is stored per company.</p> : null}
    </div>
  )
}

/** Per-section status of the three credential types — each is stored in its own field/section server-side. */
export function CredentialSectionStatus({ company, connections, channels, configurationMode }: {
  company: string
  connections: MetaConnection[]
  channels: MetaChannel[]
  configurationMode: string
}) {
  const conn = connections.find((c) => c.company === company)
  const companyChannels = channels.filter((c) => c.company === company)
  const tokenedChannels = companyChannels.filter((c) => c.tokenConfigured).length
  const sections: Array<{ id: string; label: string; configured: boolean; detail: string }> = [
    {
      id: 'app_credentials',
      label: 'App credentials (OAuth)',
      configured: !!(conn?.appId || conn?.tokenConfigured),
      detail: conn?.appId ? `App ${conn.appId}${conn.tokenConfigured ? ' · OAuth token saved server-side' : ' · no OAuth token yet'}` : 'No app ID saved for this company',
    },
    {
      id: 'system_user_token',
      label: 'System user token',
      configured: !!conn?.systemTokenConfigured,
      detail: conn?.systemTokenConfigured ? 'Saved in its own write-only field — static until rotated' : 'Not set',
    },
    {
      id: 'manual_assets',
      label: 'Manual per-asset tokens',
      configured: tokenedChannels > 0,
      detail: companyChannels.length ? `${tokenedChannels} of ${companyChannels.length} channel rows have a token` : 'No channel rows yet',
    },
  ]

  return (
    <div className="mt-3 grid gap-1.5 sm:grid-cols-3">
      {sections.map((section) => {
        const active = configurationMode === section.id
        return (
          <div key={section.id} className={`rounded-lg border px-3 py-2 ${active ? 'border-indigo-200 bg-indigo-50/60' : 'border-slate-100 bg-white'}`}>
            <div className="flex items-center gap-1.5">
              <ConfigChip done={section.configured} label={section.label} />
              {active ? <Badge variant="outline" className="text-[10px]">active mode</Badge> : null}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{section.detail}</p>
          </div>
        )
      })}
    </div>
  )
}

/** debug_token verification widget shared by the token-based modes. */
export function TokenInspector({ company, token, onInspectResult }: {
  company: string
  token: string
  onInspectResult?: (result: MetaInspectTokenResult | null) => void
}) {
  const [inspecting, setInspecting] = useState(false)
  const [result, setResult] = useState<MetaInspectTokenResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function inspect() {
    setInspecting(true); setError(null)
    try {
      const r = await metaApi.inspectToken({ token: token.trim() || undefined, company })
      setResult(r); onInspectResult?.(r)
    } catch (e) { setError(err(e)); setResult(null); onInspectResult?.(null) } finally { setInspecting(false) }
  }

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={inspect} disabled={inspecting}>
          {inspecting ? 'Inspecting…' : 'Inspect token (debug_token)'}
        </Button>
        <p className="text-xs text-slate-500">With a token pasted above, verifies that exact token. With the field empty, verifies the token MetaHub currently resolves for {company || 'this company'}.</p>
      </div>
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p> : null}
      {result ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            <ConfigChip done={result.valid !== false} label={result.valid === false ? 'Token invalid' : 'Token valid'} />
            {result.appId ? <ConfigChip done label={`App ${result.appId}`} /> : null}
            {result.tokenType ? <ConfigChip done label={`Type: ${result.tokenType}`} /> : null}
            {result.neverExpires ? <ConfigChip done label="Never expires" /> : result.expiresAt ? <ConfigChip done label={`Expires ${result.expiresAt}`} /> : null}
            {result.userId ? <ConfigChip done label={`User ${result.userId}`} /> : null}
            {result.scopes?.length ? <ConfigChip done label={`${result.scopes.length} scopes`} /> : null}
            {result.inspectedWithoutAppCredentials ? <ConfigChip done={false} label="Inspected without app credentials" /> : null}
          </div>
          {result.name ? <p className="text-xs text-slate-600">Name: {result.name}</p> : null}
          {result.scopes?.length ? <p className="break-all text-[11px] text-slate-400">Scopes: {result.scopes.join(', ')}</p> : null}
          {result.error ? <p className="text-xs text-red-600">{result.error}</p> : null}
        </div>
      ) : null}
    </div>
  )
}

const SYSTEM_USER_GUIDE_STEPS = [
  'Open Meta Business Settings → Users → System Users (business.facebook.com/settings). You need admin access to the business portfolio.',
  'Add a system user and assign it the Admin role.',
  'Under Assets, add every asset this company needs (pages, WhatsApp accounts, Instagram accounts, ad accounts, catalogs) and give the system user access.',
  'Generate new token → select this company’s Meta app → copy the token. Meta shows it only once.',
  'Paste it above and save. Tokens that look like “app id|app secret” are app tokens, not user tokens — MetaHub rejects them for channels.',
]

const DEFAULT_AUTOMATION_PERMISSIONS = 'ads_management,ads_read,business_management,pages_messaging,pages_read_engagement,whatsapp_business_messaging,whatsapp_business_management,catalog_management,read_insights'

type ParamRow = { key: string; value: string }

type GraphPreset = { label: string; method: string; path: string; params?: ParamRow[]; generate?: boolean }

/** Quick-fill request shapes, Graph API Explorer style. Paths with {placeholders} are editable after fill. */
const GRAPH_PRESETS: GraphPreset[] = [
  { label: 'GET /me', method: 'GET', path: '/me' },
  { label: 'GET /me/permissions', method: 'GET', path: '/me/permissions' },
  { label: 'GET /me/businesses', method: 'GET', path: '/me/businesses' },
  { label: 'GET /me/accounts', method: 'GET', path: '/me/accounts' },
  { label: 'GET /me/adaccounts', method: 'GET', path: '/me/adaccounts', params: [{ key: 'fields', value: 'id,name,account_status,currency' }] },
  { label: 'GET system users', method: 'GET', path: '/{business_id}/system_users', params: [{ key: 'fields', value: 'id,name,role' }] },
  { label: 'DELETE system user', method: 'DELETE', path: '/{business_id}/system_users/{system_user_id}' },
  { label: 'Generate system user token', method: 'POST', path: '', generate: true },
]

/** Graph API Explorer-style console: method + path + params rows, run server-side, redacted response viewer. */
function SystemUserAutomationConsole({ company, onGenerated }: { company: string; onGenerated: (message: string) => void }) {
  const [open, setOpen] = useState(false)
  const [useSavedCredentials, setUseSavedCredentials] = useState(true)
  const [bootstrap, setBootstrap] = useState('')
  const [method, setMethod] = useState('GET')
  const [path, setPath] = useState('/me')
  const [paramRows, setParamRows] = useState<ParamRow[]>([])
  const [version, setVersion] = useState('')
  const [generateMode, setGenerateMode] = useState(false)
  const [systemUserId, setSystemUserId] = useState('')
  const [permissions, setPermissions] = useState(DEFAULT_AUTOMATION_PERMISSIONS)
  const [storeForCompany, setStoreForCompany] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setBootstrap(''); setError(null); setResult(null) }, [company])

  function applyPreset(preset: GraphPreset) {
    setGenerateMode(!!preset.generate)
    setMethod(preset.method)
    setPath(preset.path)
    setParamRows(preset.params ? preset.params.map((row) => ({ ...row })) : [])
    setError(null); setResult(null)
  }

  function paramsJson(): string | null {
    const rows = paramRows.filter((row) => row.key.trim())
    if (!rows.length) return null
    const obj: Record<string, string> = {}
    for (const row of rows) obj[row.key.trim()] = row.value
    return JSON.stringify(obj)
  }

  const needsBootstrap = !useSavedCredentials || !company

  async function run() {
    setBusy(true); setError(null); setResult(null)
    try {
      const body: Record<string, unknown> = {}
      if (!useSavedCredentials && bootstrap.trim()) body.bootstrapToken = bootstrap.trim()
      if (version.trim()) body.graphApiVersion = version.trim()
      if (generateMode) {
        body.action = 'generate_token'
        body.systemUserId = systemUserId.trim()
        if (permissions.trim()) body.permissions = permissions.trim()
        if (storeForCompany && company) body.company = company
      } else {
        body.action = 'raw'
        body.method = method
        body.path = path.trim()
        const params = paramsJson()
        if (params) body.params = params
        if (company) body.company = company
      }
      const r = await metaApi.systemUserAutomation(body)
      setResult(JSON.stringify(r, null, 2))
      if (!useSavedCredentials) setBootstrap('')
      if (generateMode) onGenerated(`System user token generated${storeForCompany && company ? ` and saved for ${company}` : ' (platform scope)'} — not shown here, stored server-side only.`)
    } catch (e) { setError(err(e)); setResult(null) } finally { setBusy(false) }
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Terminal className="size-4" /> Graph API console (admin)
      </Button>
    )
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">Graph API console</p>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Close</Button>
      </div>
      <p className="text-xs text-slate-500">
        Runs Graph API calls server-side like Meta&apos;s Graph API Explorer. Requests are executed by the ERP, token values in responses are redacted, and nothing is stored in the browser.
      </p>

      {/* Auth source */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="radio" name="console-auth" checked={useSavedCredentials} onChange={() => setUseSavedCredentials(true)} />
          Saved credentials{company ? ` for ${company}` : ''}
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="radio" name="console-auth" checked={!useSavedCredentials} onChange={() => setUseSavedCredentials(false)} />
          Pasted token
        </label>
        {!useSavedCredentials ? (
          <Input className="h-8 w-full sm:w-72" type="password" value={bootstrap} onChange={(e) => setBootstrap(e.target.value)} placeholder="EAAG… (used for this request only)" />
        ) : null}
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5">
        {GRAPH_PRESETS.map((preset) => (
          <Button key={preset.label} size="sm" variant="outline" onClick={() => applyPreset(preset)}>{preset.label}</Button>
        ))}
      </div>

      {generateMode ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>System user ID</Label>
            <Input value={systemUserId} onChange={(e) => setSystemUserId(e.target.value)} placeholder="e.g. 122120823489556263" />
          </div>
          <div className="space-y-2">
            <Label>Permissions (comma-separated)</Label>
            <Input value={permissions} onChange={(e) => setPermissions(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={storeForCompany} onChange={(e) => setStoreForCompany(e.target.checked)} disabled={!company} />
            Store generated token for {company || 'this company'} (unchecked = platform default)
          </label>
          <p className="text-xs text-slate-500">Generates a token for the system user, stores it server-side, and never returns it to the browser.</p>
        </div>
      ) : (
        <>
          {/* Request bar: method + path + version */}
          <div className="flex flex-wrap items-center gap-2">
            <select className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus-visible:ring-1 focus-visible:ring-indigo-300" value={method} onChange={(e) => setMethod(e.target.value)}>
              {['GET', 'POST', 'DELETE', 'PUT', 'PATCH'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <Input className="min-w-0 flex-1 font-mono text-xs" value={path} onChange={(e) => setPath(e.target.value)} placeholder="/me or /{business_id}/system_users/{system_user_id}" />
            <Input className="h-9 w-28" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="v27.0" title="Graph API version (optional override)" />
          </div>

          {/* Params builder */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">Query params</p>
            {paramRows.length === 0 ? <p className="text-xs text-slate-400">No params — add one below or use a preset.</p> : null}
            {paramRows.map((row, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input className="h-8 w-40" value={row.key} onChange={(e) => setParamRows((prev) => prev.map((r, i) => i === index ? { ...r, key: e.target.value } : r))} placeholder="param" />
                <Input className="h-8 flex-1" value={row.value} onChange={(e) => setParamRows((prev) => prev.map((r, i) => i === index ? { ...r, value: e.target.value } : r))} placeholder="value" />
                <Button size="sm" variant="ghost" onClick={() => setParamRows((prev) => prev.filter((_, i) => i !== index))}>Remove</Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setParamRows((prev) => [...prev, { key: '', value: '' }])}>Add param</Button>
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={run} disabled={busy || (needsBootstrap && !bootstrap.trim()) || (!generateMode && !path.trim()) || (generateMode && !systemUserId.trim())}>
          {busy ? 'Running…' : 'Send request'}
        </Button>
        {needsBootstrap && !bootstrap.trim() ? <p className="text-xs text-amber-600">Paste a token to authenticate this request.</p> : null}
        {error ? <p className="flex items-center gap-1 text-xs text-red-600"><AlertTriangle className="size-3.5" />{error}</p> : null}
      </div>
      {result ? <pre className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700">{result}</pre> : null}
    </div>
  )
}

/** Discovery → load & subscribe block shared by the system-token and manual modes. */
function AssetDiscoveryBlock({ company, channels, showTokenInputs, onSaved, onError }: {
  company: string
  channels: MetaChannel[]
  /** Manual mode shows per-asset token inputs; system-token mode resolves tokens server-side. */
  showTokenInputs: boolean
  onSaved: (message: string) => void
  onError: (message: string | null) => void
}) {
  const [discoveryToken, setDiscoveryToken] = useState('')
  const [discovering, setDiscovering] = useState(false)
  const [discovered, setDiscovered] = useState<MetaDiscoveredAsset[] | null>(null)
  const [rowTokens, setRowTokens] = useState<Record<string, string>>({})
  const [savingRow, setSavingRow] = useState<string | null>(null)
  const [loadingIds, setLoadingIds] = useState<string[]>([])

  // A discovery token typed for one company must never leak into another.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setDiscoveryToken(''); setDiscovered(null); setRowTokens({}); setSavingRow(null); setLoadingIds([]) }, [company])

  function existingChannelId(externalId: string) {
    return channels.find((c) => c.externalId === externalId)?.id
  }

  async function discover() {
    setDiscovering(true); onError(null)
    try {
      const r = await metaApi.discoverAssets({ company, token: discoveryToken.trim() || undefined })
      setDiscovered(r.assets ?? [])
      onSaved(r.count != null ? `Discovery found ${r.count} assets for ${company || 'this company'}.` : 'Discovery complete.')
    } catch (e) { onError(err(e)); setDiscovered(null) } finally { setDiscovering(false) }
  }

  /** Import discovered assets as channel rows, then subscribe them so webhooks start flowing. */
  async function loadAndSubscribe(assetIds: string[]) {
    if (!assetIds.length || !company) return
    setLoadingIds(assetIds); onError(null)
    try {
      await metaApi.importAssets({ company, asset_ids: assetIds })
      const status = await metaApi.status(company)
      const rows = (status.channels ?? []).filter((c) => c.company === company)
      const wanted = new Set(assetIds)
      const fresh = rows.filter((c) => wanted.has(c.externalId || ''))
      const targets = fresh.length ? fresh : rows
      let subscribed = 0
      for (const channel of targets) {
        try { await metaApi.subscribeChannel({ channel: channel.id }); subscribed += 1 } catch { /* one channel failing must not stop the rest */ }
      }
      onSaved(`${assetIds.length} asset${assetIds.length === 1 ? '' : 's'} loaded for ${company || 'this company'} — ${subscribed} channel${subscribed === 1 ? '' : 's'} subscribed.`)
    } catch (e) { onError(err(e)) } finally { setLoadingIds([]) }
  }

  async function saveToken(key: string, externalId: string, channelName: string, clear: boolean) {
    setSavingRow(key); onError(null)
    try {
      await metaApi.saveChannel({
        company,
        id: existingChannelId(externalId),
        name: channelName,
        externalId,
        accessToken: clear ? '' : rowTokens[key]?.trim(),
      })
      setRowTokens((prev) => { const next = { ...prev }; delete next[key]; return next })
      onSaved(clear ? `Token cleared for ${channelName}.` : `Token saved for ${channelName} (${externalId}).`)
    } catch (e) { onError(err(e)) } finally { setSavingRow(null) }
  }

  const busy = loadingIds.length > 0

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1 space-y-2">
          <Label>Discovery token (optional — write-only)</Label>
          <Input type="password" value={discoveryToken} onChange={(e) => setDiscoveryToken(e.target.value)} placeholder="Leave empty to discover with the saved token for this company" />
        </div>
        <Button variant="outline" onClick={discover} disabled={discovering || !company}>
          <Search className="size-4" />{discovering ? 'Discovering…' : 'Discover assets'}
        </Button>
        {discovered && discovered.length ? (
          <Button onClick={() => loadAndSubscribe(discovered.map((asset) => asset.id))} disabled={busy || !company}>
            {busy ? 'Loading…' : 'Load all & subscribe'}
          </Button>
        ) : null}
      </div>
      {discovered !== null ? (
        discovered.length ? (
          <div className="max-h-72 space-y-2 overflow-auto rounded-lg border border-slate-100 p-2">
            {discovered.map((asset) => {
              const key = `${asset.type || 'asset'}:${asset.id}`
              const imported = channels.some((c) => c.externalId === asset.id)
              const rowBusy = loadingIds.includes(asset.id)
              return (
                <div key={key} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-white px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{asset.name || asset.id}</p>
                    <p className="text-xs text-slate-500">{asset.type || 'asset'} · {asset.id}{imported ? ' · loaded as channel' : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {showTokenInputs ? (
                      <>
                        <Input className="w-48" type="password" value={rowTokens[key] ?? ''} onChange={(e) => setRowTokens((prev) => ({ ...prev, [key]: e.target.value }))} placeholder="Access token" />
                        <Button size="sm" onClick={() => saveToken(key, asset.id, String(asset.name || asset.id), false)} disabled={savingRow === key || !(rowTokens[key] ?? '').trim()}>{savingRow === key ? 'Saving…' : 'Save token'}</Button>
                        <Button size="sm" variant="outline" onClick={() => saveToken(key, asset.id, String(asset.name || asset.id), true)} disabled={savingRow === key}>Clear</Button>
                      </>
                    ) : null}
                    <Button size="sm" variant={imported ? 'outline' : 'default'} onClick={() => loadAndSubscribe([asset.id])} disabled={busy || !company}>
                      {rowBusy ? 'Loading…' : imported ? 'Re-load & subscribe' : 'Load & subscribe'}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : <p className="text-sm text-slate-500">Discovery returned no assets. The token may lack permissions, or the app may not be configured for the asset types you own. Register assets manually below.</p>
      ) : null}
    </div>
  )
}

/** Manual asset registration form shared by the system-token and manual modes. */
function ManualAssetForm({ company, onSaved, onError }: {
  company: string
  onSaved: (message: string) => void
  onError: (message: string | null) => void
}) {
  const [manualId, setManualId] = useState('')
  const [manualName, setManualName] = useState('')
  const [manualToken, setManualToken] = useState('')
  const [manualType, setManualType] = useState<string>(MANUAL_ASSET_TYPES[0])
  const [manualWabaId, setManualWabaId] = useState('')
  const [manualPhoneId, setManualPhoneId] = useState('')
  const [registering, setRegistering] = useState(false)

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setManualId(''); setManualName(''); setManualToken(''); setManualType(MANUAL_ASSET_TYPES[0]); setManualWabaId(''); setManualPhoneId('') }, [company])

  async function saveManualAsset() {
    const id = manualId.trim()
    if (!id) { onError('Enter the Meta asset ID (external ID).'); return }
    setRegistering(true); onError(null)
    try {
      const r = await metaApi.registerManualAsset({
        company,
        assetType: manualType,
        assetId: id,
        name: manualName.trim() || undefined,
        token: manualToken.trim() || undefined,
        wabaId: manualType === 'WhatsApp Business Account' && manualWabaId.trim() ? manualWabaId.trim() : undefined,
        phoneNumberId: manualType === 'WhatsApp Business Account' && manualPhoneId.trim() ? manualPhoneId.trim() : undefined,
      })
      setManualId(''); setManualName(''); setManualToken(''); setManualWabaId(''); setManualPhoneId('')
      const verified = r?.verified !== false
      onSaved(verified
        ? `${manualType} ${id} registered and verified against Graph for ${company || 'this company'}${r?.count && r.count > 1 ? ` (${r.count} channels created)` : ''}.`
        : `${manualType} ${id} saved but Graph verification failed — it is stored as Pending until a token with access is saved.`)
    } catch (e) { onError(err(e)) } finally { setRegistering(false) }
  }

  return (
    <details className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <summary className="cursor-pointer text-sm font-semibold text-slate-900">Register an asset manually (when discovery misses it)</summary>
      <p className="mt-1 text-xs text-slate-500">Discovery only sees assets the token is attached to. If you know an asset&apos;s Graph ID — e.g. a WhatsApp Business Account the system user is not a member of — register it here. MetaHub verifies the ID against Graph when a token can access it, and expands WABA IDs into their phone numbers.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-4">
        <div className="space-y-2">
          <Label>Asset type</Label>
          <select className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus-visible:ring-1 focus-visible:ring-indigo-300" value={manualType} onChange={(e) => setManualType(e.target.value)}>
            {MANUAL_ASSET_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label>Meta asset ID</Label>
          <Input value={manualId} onChange={(e) => setManualId(e.target.value)} placeholder={manualType === 'WhatsApp Business Account' ? 'WABA ID, e.g. 1224…' : 'Page / ad account / asset ID'} />
        </div>
        <div className="space-y-2">
          <Label>Name (optional)</Label>
          <Input value={manualName} onChange={(e) => setManualName(e.target.value)} placeholder="Shown in channel list" />
        </div>
        <div className="space-y-2">
          <Label>Access token (write-only)</Label>
          <Input type="password" value={manualToken} onChange={(e) => setManualToken(e.target.value)} placeholder="EAAG… — optional; verifies the asset via Graph" />
        </div>
        {manualType === 'WhatsApp Business Account' ? (
          <>
            <div className="space-y-2">
              <Label>WABA ID (optional — overrides the asset ID above)</Label>
              <Input value={manualWabaId} onChange={(e) => setManualWabaId(e.target.value)} placeholder="Business portfolio WABA ID" />
            </div>
            <div className="space-y-2">
              <Label>Phone number ID (optional)</Label>
              <Input value={manualPhoneId} onChange={(e) => setManualPhoneId(e.target.value)} placeholder="Register a single phone number instead of the whole WABA" />
            </div>
          </>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={saveManualAsset} disabled={registering || !manualId.trim() || !company}>{registering ? 'Registering…' : 'Register asset'}</Button>
        <p className="text-xs text-slate-400">Registers the channel row, verifies it against Graph when possible, and stores scopes server-side.</p>
      </div>
    </details>
  )
}

/** Mode 2: system user token — paste, verify, discover/load/subscribe, manual registration, admin automation. */
export function SystemUserTokenPanel({ company, channels, tokenConfigured, canManage, onSaved }: {
  company: string
  channels: MetaChannel[]
  tokenConfigured: boolean
  canManage: boolean
  /** `cleared` is true when the stored token was removed rather than saved. */
  onSaved: (message: string, cleared?: boolean) => void
}) {
  const [token, setToken] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [inspected, setInspected] = useState<MetaInspectTokenResult | null>(null)

  // A token typed for one company must never be savable against another.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setToken(''); setError(null); setNotice(null); setInspected(null) }, [company])

  async function save(clear: boolean) {
    setSaving(true); setError(null)
    try {
      await metaApi.goliveSaveSystemUserToken({ token: clear ? '' : token.trim(), company })
      setToken(''); setInspected(null)
      onSaved(clear ? `System user token cleared for ${company || 'this company'}.` : `System user token saved for ${company || 'this company'} — Meta operations now use it until an OAuth token exists.`, clear)
    } catch (e) { setError(err(e)) } finally { setSaving(false) }
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      <div className="flex flex-wrap gap-1.5">
        <ConfigChip done={tokenConfigured} label="System user token saved" />
        {inspected?.valid !== undefined ? <ConfigChip done={!!inspected.valid} label={inspected.valid ? 'Token verified via debug_token' : 'Token failed verification'} /> : null}
        {inspected?.scopes?.length ? <ConfigChip done label={`${inspected.scopes.length} scopes granted`} /> : null}
      </div>
      <div className="space-y-2">
        <Label>System user access token{company ? ` — ${company}` : ''} (write-only)</Label>
        <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="EAAG…" />
        <p className="text-xs text-slate-500">Stored only on this company&apos;s server-side connection; never returned to the browser. Paste once, then clear the field — MetaHub keeps it server-side.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save(false)} disabled={saving || !token.trim() || !company}>{saving ? 'Saving…' : 'Save system user token'}</Button>
        <Button variant="outline" onClick={() => save(true)} disabled={saving || !company}>Clear token</Button>
      </div>
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p> : null}
      <TokenInspector company={company} token={token} onInspectResult={setInspected} />
      <details className="rounded-lg border border-slate-200 bg-white px-3 py-2">
        <summary className="cursor-pointer text-sm font-semibold text-slate-900">How do I generate a system user token?</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-slate-600">
          {SYSTEM_USER_GUIDE_STEPS.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="mt-2 text-xs text-slate-500">
          What a system user token can do: everything the system user has access to — pages, WhatsApp Business accounts, Instagram accounts, ad accounts, catalogs, insights, and user-scoped reads of managed assets. It cannot bypass app-level restrictions: webhook subscriptions, messaging limits, and Advanced Access permissions still depend on the app&apos;s mode and review status.
        </p>
      </details>
      {notice ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{notice}</p> : null}
      <AssetDiscoveryBlock company={company} channels={channels} showTokenInputs={false} onSaved={setNotice} onError={setError} />
      <ManualAssetForm company={company} onSaved={setNotice} onError={setError} />
      {canManage ? <SystemUserAutomationConsole company={company} onGenerated={onSaved} /> : null}
    </div>
  )
}

/** Mode 3: manual per-asset tokens — discovery + per-asset token rows. */
export function ManualAssetPanel({ company, channels, onSaved }: {
  company: string
  channels: MetaChannel[]
  onSaved: (message: string) => void
}) {
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      <p className="text-sm text-slate-600">
        Manual mode stores one access token per asset row. Use it for one-off imports, debugging, or when OAuth is blocked (app in Development mode). Discovery lists assets the current token can read; app-id|app-secret app tokens are rejected for channel rows.
      </p>
      <AssetDiscoveryBlock company={company} channels={channels} showTokenInputs onSaved={onSaved} onError={setError} />
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p> : null}
      <ManualAssetForm company={company} onSaved={onSaved} onError={setError} />
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <ShieldCheck className="size-4 text-slate-400" />
        <Badge variant="outline">{channels.length} channel rows</Badge>
        <span>Per-asset tokens power inbox, leads, ads, catalog, and publishing for those assets. Webhook subscriptions still use the standard subscribe flow per channel.</span>
      </div>
    </div>
  )
}

function ConfigChip({ done, label }: { done: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${done ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500'}`}>
      {done ? <CheckCircle2 className="size-3" /> : <Circle className="size-3" />}{label}
    </span>
  )
}