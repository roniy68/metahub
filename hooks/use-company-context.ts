'use client'

import { useSyncExternalStore } from 'react'
import { getCompanyContext, subscribeToCompanyContext } from '@/lib/api/client'

/**
 * Reactive company context. Returns the active company id and re-renders the
 * consumer whenever setCompanyContext() changes it, so every client-fetched
 * surface re-scopes itself when the sidebar switcher moves.
 */
export function useCompanyContext(): string {
  return useSyncExternalStore(subscribeToCompanyContext, getCompanyContext, () => '')
}