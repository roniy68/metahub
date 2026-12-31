'use client'

import type { ComponentType } from 'react'
import { cn } from '@/lib/utils'

export type PanelTab = { id: string; label: string; icon?: ComponentType<{ className?: string }> }

/**
 * Compact segmented tab bar for dense Meta surfaces. Horizontally scrollable on
 * narrow screens; active tab uses the dark slate pill like the rest of the app.
 */
export function PanelTabs({ tabs, active, onChange, className }: {
  tabs: PanelTab[]
  active: string
  onChange: (id: string) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      aria-orientation="horizontal"
      className={cn(
        'flex gap-1 overflow-x-auto rounded-xl border border-slate-200/70 bg-white/70 p-1 shadow-sm backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon
        const selected = active === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              selected ? 'bg-slate-950 text-white shadow' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            )}
          >
            {Icon ? <Icon className="size-3.5" /> : null}
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}