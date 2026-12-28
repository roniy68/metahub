import type { ReactNode } from 'react'

/**
 * Compact one-line page header for Meta sub-routes: eyebrow + title inline,
 * description clamped to a single line. Keeps every surface viewport-friendly.
 */
export function PageHeader({ eyebrow, title, description, actions }: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {eyebrow ? (
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">{eyebrow}</p>
          ) : null}
          <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">{title}</h1>
        </div>
        {description ? (
          <p className="mt-0.5 truncate text-xs text-slate-500 sm:max-w-3xl" title={description}>{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}