'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, FileText, RefreshCw, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'

type MetaTemplate = { id?: string; name?: string; status?: string; category?: string; language?: string; components?: Array<Record<string, unknown>> }

const STATUS_TONE: Record<string, 'default' | 'secondary' | 'outline'> = { APPROVED: 'default', PENDING: 'secondary', REJECTED: 'outline' }

export function TemplatesClient() {
  const [channels, setChannels] = useState<string[]>([])
  const [channel, setChannel] = useState('')
  const [search, setSearch] = useState('')
  const [templates, setTemplates] = useState<MetaTemplate[]>([])
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [copied, setCopied] = useState('')

  useEffect(() => {
    let active = true
    metaApi.status()
      .then((res) => {
        if (!active) return
        const waba = (res.channels ?? []).filter((c) => c.type === 'WhatsApp Business Account').map((c) => c.id)
        setChannels(waba)
        if (waba.length) setChannel((prev) => prev || waba[0])
      })
      .catch((err) => { if (active) setStatus(getApiErrorMessage(err)) })
    return () => { active = false }
  }, [])

  const load = useCallback(async (showLoading = true) => {
    if (!channel) { setTemplates([]); return }
    if (showLoading) setLoading(true)
    try {
      const res = await metaApi.assetObjects({ channel, object_type: 'message_templates', search: search || undefined, limit: 100 })
      setTemplates((res.data ?? []) as MetaTemplate[])
      setStatus('')
    } catch (err) { setStatus(getApiErrorMessage(err)) }
    finally { if (showLoading) setLoading(false) }
  }, [channel, search])

  useEffect(() => {
    const timer = setTimeout(() => void load(false), search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  const approved = useMemo(() => templates.filter((t) => t.status === 'APPROVED'), [templates])

  async function copyName(name: string) {
    try {
      await navigator.clipboard.writeText(name)
      setCopied(name)
      setTimeout(() => setCopied((prev) => (prev === name ? '' : prev)), 1500)
    } catch { setStatus('Clipboard unavailable in this browser.') }
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3">
          <div>
            <CardTitle>WhatsApp message templates</CardTitle>
            <CardDescription>Approved templates from the connected WhatsApp Business Account. Use these names in Broadcasts and Automations — business-initiated messages outside the 24-hour window require an approved template.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading || !channel}><RefreshCw className="size-4" />Refresh</Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {channels.length ? (
            <div className="flex flex-wrap gap-2">
              {channels.map((id) => (
                <Button key={id} variant={channel === id ? 'default' : 'outline'} size="sm" onClick={() => setChannel(id)}>{id}</Button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No WhatsApp Business Account channels connected for this company yet. Connect one from the Meta workspace.</p>
          )}
          <div className="relative max-w-sm">
            <Search className="absolute left-2.5 top-2.5 size-4 text-slate-400" />
            <Input placeholder="Search templates" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {status ? <p className="text-xs text-red-600">{status}</p> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Templates</CardTitle><CardDescription>{channel ? `${approved.length} approved of ${templates.length} loaded.` : 'Select a channel to load templates.'}</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {!templates.length ? <p className="text-sm text-slate-500">{channel ? 'No templates found.' : 'No channel selected.'}</p> : templates.map((tpl) => (
            <div key={tpl.id || tpl.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-sm font-medium text-slate-900">{tpl.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">{[tpl.category, tpl.language].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="flex items-center gap-2">
                {tpl.status ? <Badge variant={STATUS_TONE[tpl.status] ?? 'outline'}>{tpl.status}</Badge> : null}
                <Button variant="outline" size="sm" onClick={() => void copyName(tpl.name || '')} disabled={!tpl.name}>
                  {copied === tpl.name ? <Check className="size-4" /> : <FileText className="size-4" />}
                  {copied === tpl.name ? 'Copied' : 'Copy name'}
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}