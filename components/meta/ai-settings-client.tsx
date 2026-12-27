'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Loader2, PlugZap, Save, Sparkles, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'
import type { MetaAIProvider, MetaAITestResult } from '@/lib/types'

const PROVIDERS: Array<{ value: MetaAIProvider; label: string; modelPlaceholder: string; baseUrlPlaceholder: string }> = [
  { value: 'claude', label: 'Claude (Anthropic)', modelPlaceholder: 'claude-sonnet-4-5', baseUrlPlaceholder: '' },
  { value: 'openai', label: 'OpenAI', modelPlaceholder: 'gpt-4o', baseUrlPlaceholder: '' },
  { value: 'openrouter', label: 'OpenRouter', modelPlaceholder: 'anthropic/claude-sonnet', baseUrlPlaceholder: 'https://openrouter.ai/api/v1' },
  { value: 'custom', label: 'Custom base URL (Ollama / vLLM)', modelPlaceholder: 'llama3.1', baseUrlPlaceholder: 'http://localhost:11434/v1' },
]

const DEFAULT_SYSTEM_PROMPT = 'You are the WhatsApp assistant for an automotive workshop. Be brief, friendly, and practical. Confirm appointment details, answer service questions, and hand off to a human when the customer is upset or asks for a person.'

function asBool(value?: boolean | number | null): boolean {
  return value === true || value === 1
}

function asKeywordList(value?: string | string[] | null): string {
  if (Array.isArray(value)) return value.join(', ')
  return value ?? ''
}

export function AISettingsClient() {
  const [provider, setProvider] = useState<MetaAIProvider>('claude')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [apiKeySet, setApiKeySet] = useState(false)
  const [baseUrl, setBaseUrl] = useState('')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [escalationKeywords, setEscalationKeywords] = useState('')
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [status, setStatus] = useState('')
  const [saved, setSaved] = useState(false)
  const [testResult, setTestResult] = useState<MetaAITestResult | null>(null)

  const providerMeta = PROVIDERS.find((p) => p.value === provider) ?? PROVIDERS[0]
  const showBaseUrl = provider === 'custom' || provider === 'openrouter'

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await metaApi.aiSettings()
      if (res) {
        setProvider(((res.provider as MetaAIProvider) || 'claude'))
        setModel(res.model ?? '')
        setApiKeySet(asBool(res.api_key_set))
        setBaseUrl(res.base_url ?? '')
        setSystemPrompt(res.system_prompt ?? '')
        setEscalationKeywords(asKeywordList(res.escalation_keywords))
        setEnabled(asBool(res.enabled))
      }
      setStatus('')
    } catch (err) {
      setStatus(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load() }, 0)
    return () => clearTimeout(timer)
  }, [load])

  function requestBody(): Record<string, unknown> {
    return {
      provider,
      model: model.trim(),
      // Write-only: omit when blank so the stored key is kept.
      ...(apiKey.trim() ? { api_key: apiKey.trim() } : {}),
      ...(showBaseUrl ? { base_url: baseUrl.trim() } : {}),
      system_prompt: systemPrompt,
      escalation_keywords: escalationKeywords,
      enabled,
    }
  }

  async function testConnection() {
    setTesting(true)
    setTestResult(null)
    setStatus('')
    try {
      const res = await metaApi.testAISettings(requestBody())
      setTestResult(res)
    } catch (err) {
      setTestResult({ ok: false, error: getApiErrorMessage(err) })
    } finally {
      setTesting(false)
    }
  }

  async function save() {
    setSaving(true)
    setStatus('')
    setSaved(false)
    try {
      await metaApi.saveAISettings(requestBody())
      setApiKey('')
      setApiKeySet(true)
      setSaved(true)
      setTimeout(() => setSaved((prev) => (prev ? false : prev)), 2500)
    } catch (err) {
      setStatus(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-indigo-600" />AI reply engine</CardTitle>
          <CardDescription>Per-company AI settings. The API key is stored encrypted on the server and never sent back to the browser.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" />Loading settings…</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ai-provider">Provider</Label>
                <select
                  id="ai-provider"
                  className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  value={provider}
                  onChange={(e) => { setProvider(e.target.value as MetaAIProvider); setTestResult(null) }}
                >
                  {PROVIDERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-model">Model</Label>
                <Input id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} placeholder={providerMeta.modelPlaceholder} />
                <p className="text-xs text-slate-400">Example: {providerMeta.modelPlaceholder}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-key">API key</Label>
                <Input
                  id="ai-key"
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={apiKeySet ? 'Key configured — leave blank to keep' : 'sk-…'}
                />
                {apiKeySet ? <p className="text-xs text-emerald-600">Key configured — leave blank to keep the stored key.</p> : <p className="text-xs text-slate-400">Stored server-side only; it is never returned to the browser.</p>}
              </div>
              {showBaseUrl ? (
                <div className="space-y-1.5">
                  <Label htmlFor="ai-base-url">Base URL</Label>
                  <Input id="ai-base-url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder={providerMeta.baseUrlPlaceholder} />
                  <p className="text-xs text-slate-400">OpenAI-compatible endpoint for {provider === 'custom' ? 'self-hosted models (Ollama / vLLM)' : 'OpenRouter'}.</p>
                </div>
              ) : null}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="ai-prompt">System prompt</Label>
                <Textarea id="ai-prompt" rows={5} value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} placeholder={DEFAULT_SYSTEM_PROMPT} />
                <p className="text-xs text-slate-400">Tone and behaviour instructions the model follows for every reply.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-keywords">Escalation keywords</Label>
                <Input id="ai-keywords" value={escalationKeywords} onChange={(e) => setEscalationKeywords(e.target.value)} placeholder="refund, manager, complaint" />
                <p className="text-xs text-slate-400">Customer messages containing these trigger human handoff.</p>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
                  AI replies enabled for this company
                </label>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <Button onClick={() => void save()} disabled={loading || saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              Save settings
            </Button>
            <Button variant="outline" onClick={() => void testConnection()} disabled={loading || testing || saving}>
              {testing ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />}
              Test connection
            </Button>
            {saved ? <Badge className="bg-emerald-600 hover:bg-emerald-600"><CheckCircle2 className="size-3.5" />Saved</Badge> : null}
            {status ? <p className="text-sm text-rose-600">{status}</p> : null}
          </div>
          {testResult ? (
            <div className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${testResult.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
              {testResult.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
              <span>
                {testResult.ok
                  ? `Connection OK${typeof testResult.latency_ms === 'number' ? ` — ${testResult.latency_ms} ms` : ''}.`
                  : `Connection failed: ${testResult.error || 'Unknown error'}`}
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}