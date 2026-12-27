'use client'

import { useEffect, useState } from 'react'
import { Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/lib/api/client'
import { metaApi } from '@/lib/meta/client'

type CallDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pre-filled destination number, e.g. a contact phone. */
  phone?: string | null
  /** Human label for the target (contact name), used in the description. */
  label?: string | null
}

type ChannelOption = { id: string; name: string }

/**
 * Click-to-call dialog: pick a WhatsApp-type channel and initiate an outbound
 * call through the ERP `meta_calls.initiate_call` bridge. Shared by the
 * contacts table row action and the inbox conversation header.
 */
export function CallDialog({ open, onOpenChange, phone, label }: CallDialogProps) {
  // Form state initializes from props; callers remount this component (key epoch)
  // to reset it for each new call target.
  const [channels, setChannels] = useState<ChannelOption[]>([])
  const [channelsLoaded, setChannelsLoaded] = useState(false)
  const [channel, setChannel] = useState('')
  const [to, setTo] = useState(() => (phone ?? '').trim())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ callId: string; status: string } | null>(null)

  // WhatsApp-type channels are loaded once, on first open.
  useEffect(() => {
    if (!open || channelsLoaded) return
    let active = true
    metaApi
      .status()
      .then((res) => {
        if (!active) return
        const whatsapp = (res.channels ?? [])
          .filter((c) => /whatsapp/i.test(c.type ?? ''))
          .map((c) => ({ id: c.id, name: c.name || c.id }))
        setChannels(whatsapp)
        setChannelsLoaded(true)
        setChannel((prev) => prev || whatsapp[0]?.id || '')
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err))
      })
    return () => {
      active = false
    }
  }, [open, channelsLoaded])

  async function initiate() {
    if (!channel || !to.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await metaApi.initiateCall({ channel, to: to.trim() })
      setResult({ callId: res?.call_id ?? '', status: res?.status ?? '' })
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const canInitiate = !!channel && !!to.trim() && !busy

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Start a call</DialogTitle>
        <DialogDescription>
          {label ? `Call ${label}` : 'Initiate an outbound call through a WhatsApp channel.'}
        </DialogDescription>

        <div className="space-y-3">
          {!channelsLoaded && !error ? <p className="text-sm text-slate-500">Loading WhatsApp channels…</p> : null}
          {channelsLoaded && !channels.length ? (
            <p className="text-sm text-slate-500">No WhatsApp-type channels are connected for this company yet.</p>
          ) : null}
          {channels.length ? (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-500">Channel</span>
              <select
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
              >
                {channels.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-500">Destination number</span>
            <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="+8801XXXXXXXXX" />
          </label>
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          {result ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Call initiated
              {result.status ? ` — status: ${result.status}` : ''}
              {result.callId ? <span className="font-mono"> · {result.callId}</span> : null}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={() => void initiate()} disabled={!canInitiate}>
            <Phone className="size-4" />
            {busy ? 'Calling…' : 'Start call'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}