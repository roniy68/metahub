'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type ToastTone = 'info' | 'success' | 'error'

export type ToastInput = {
  /** Stable key: pushing the same id again replaces (coalesces) the toast. */
  id?: string
  title: string
  body?: string
  /** Optional primary action rendered as a Facebook-style blue link button. */
  actionLabel?: string
  onAction?: () => void
  /** Tailwind classes for the avatar circle (channel gradient, tone color…). */
  avatarClassName?: string
  /** Two-letter initials shown inside the avatar circle. */
  initials?: string
  tone?: ToastTone
  /** Auto-dismiss delay in ms; 0 keeps the toast until dismissed. Default 6000. */
  durationMs?: number
}

type ToastRecord = ToastInput & { key: string }

type ToasterApi = {
  push: (toast: ToastInput) => void
  dismiss: (key: string) => void
}

const ToasterContext = createContext<ToasterApi | null>(null)

const MAX_VISIBLE = 4
const DEFAULT_DURATION_MS = 6_000

export function useToaster(): ToasterApi {
  const ctx = useContext(ToasterContext)
  if (!ctx) throw new Error('useToaster must be used inside <ToasterProvider>')
  return ctx
}

let seq = 0

export function ToasterProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([])
  const idRef = useRef(0)

  const dismiss = useCallback((key: string) => {
    setToasts((current) => current.filter((toast) => toast.key !== key))
  }, [])

  const push = useCallback((toast: ToastInput) => {
    idRef.current += 1
    const key = toast.id || `toast-${idRef.current}-${seq++}`
    setToasts((current) => {
      const rest = current.filter((entry) => entry.key !== key)
      const next = [...rest, { ...toast, key }]
      // Keep the stack shallow: drop the oldest when overflowing.
      return next.length > MAX_VISIBLE ? next.slice(next.length - MAX_VISIBLE) : next
    })
  }, [])

  const api = useMemo(() => ({ push, dismiss }), [push, dismiss])

  return (
    <ToasterContext.Provider value={api}>
      {children}
      <ToasterViewport toasts={toasts} onDismiss={dismiss} />
    </ToasterContext.Provider>
  )
}

function ToasterViewport({ toasts, onDismiss }: { toasts: ToastRecord[]; onDismiss: (key: string) => void }) {
  if (typeof document === 'undefined') return null
  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 p-3 sm:items-end sm:p-4"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.key} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  )
}

const TONE_AVATAR: Record<ToastTone, string> = {
  info: 'bg-gradient-to-br from-[#0084ff] to-[#7855ff]',
  success: 'bg-gradient-to-br from-emerald-400 to-teal-600',
  error: 'bg-gradient-to-br from-rose-500 to-red-600',
}

function ToastCard({ toast, onDismiss }: { toast: ToastRecord; onDismiss: (key: string) => void }) {
  const [expanded, setExpanded] = useState(false)
  const [hovered, setHovered] = useState(false)
  const duration = toast.durationMs ?? DEFAULT_DURATION_MS

  // Auto-dismiss timer; hovering pauses it (Facebook keeps the toast while you read).
  useEffect(() => {
    if (!duration || hovered) return
    const timer = setTimeout(() => onDismiss(toast.key), duration)
    return () => clearTimeout(timer)
  }, [duration, hovered, toast.key, onDismiss])

  function handleAction() {
    toast.onAction?.()
    onDismiss(toast.key)
  }

  return (
    <div
      role="status"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        'animate-mh-toast-in pointer-events-auto w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10 transition',
        expanded ? 'ring-[#0084ff]/30' : '',
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-start gap-3 px-3.5 py-3 text-left"
      >
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm',
            toast.avatarClassName || TONE_AVATAR[toast.tone ?? 'info'],
          )}
        >
          {toast.initials || <Sparkline />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className={cn('min-w-0 flex-1 text-sm font-bold text-slate-950', expanded ? '' : 'truncate')}>{toast.title}</span>
            <span className="shrink-0 text-[10px] font-medium text-slate-400">now</span>
          </span>
          {toast.body ? (
            <span className={cn('mt-0.5 block text-xs text-slate-500', expanded ? '' : 'line-clamp-2')}>{toast.body}</span>
          ) : null}
          {!expanded && toast.actionLabel ? (
            <span className="mt-1 block text-xs font-semibold text-[#0084ff]">{toast.actionLabel}</span>
          ) : null}
        </span>
      </button>
      {expanded ? (
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-3.5 py-2">
          {toast.actionLabel ? (
            <button type="button" onClick={handleAction} className="rounded-full bg-[#0084ff]/10 px-3 py-1 text-xs font-semibold text-[#0084ff] transition hover:bg-[#0084ff]/20">
              {toast.actionLabel}
            </button>
          ) : null}
          <button type="button" onClick={() => onDismiss(toast.key)} className="rounded-full px-3 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100">
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  )
}

function Sparkline() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
      <path d="M2 11l3.5-4 3 3L14 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}