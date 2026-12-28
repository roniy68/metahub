'use client'

import { metaApi } from '@/lib/meta/client'
import { getCompanyContext } from '@/lib/api/client'
import type { PushState } from '@/lib/types'

export const SW_PATH = '/sw.js'

/** Web push subscription JSON (endpoint + public keys) is NOT a secret credential,
 * but it is stored server-side only (Frappe via BFF). Never write it to
 * localStorage/sessionStorage or React state that outlives the session. */

function hasPushSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

/** Convert a base64url VAPID public key to the Uint8Array PushManager expects. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i)
  return output
}

export function pushPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!hasPushSupport()) return null
  try {
    return await navigator.serviceWorker.register(SW_PATH, { scope: '/' })
  } catch {
    return null
  }
}

/** Current client-side push state for UI rendering. */
export async function getPushState(): Promise<PushState> {
  const supported = hasPushSupport()
  if (!supported) {
    return { supported: false, permission: 'unsupported', subscribed: false, vapidEnabled: false }
  }
  const permission = pushPermission()
  let subscribed = false
  try {
    const registration = await navigator.serviceWorker.getRegistration(SW_PATH)
    subscribed = Boolean(registration && (await registration.pushManager.getSubscription()))
  } catch {
    subscribed = false
  }
  let vapidEnabled = false
  try {
    const key = await metaApi.pushPublicKey()
    vapidEnabled = Boolean(key?.public_key) && key?.enabled !== false
  } catch {
    vapidEnabled = false
  }
  return { supported, permission, subscribed, vapidEnabled }
}

export type PushEnableResult = 'enabled' | 'blocked' | 'disabled' | 'unsupported' | 'failed'

/** Request permission, register the SW, subscribe with the server-provided VAPID key,
 * and hand the subscription JSON to the BFF (which stores it server-side). */
export async function enablePushNotifications(company?: string): Promise<PushEnableResult> {
  if (!hasPushSupport()) return 'unsupported'

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'disabled'

  const registration = await getRegistration()
  if (!registration) return 'failed'
  await navigator.serviceWorker.ready

  let keyResult: { public_key?: string; enabled?: boolean } | null = null
  try {
    keyResult = await metaApi.pushPublicKey()
  } catch {
    return 'failed'
  }
  if (!keyResult?.public_key || keyResult.enabled === false) return 'disabled'

  try {
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyResult.public_key),
    })
    const json = subscription.toJSON()
    if (!json?.endpoint) return 'failed'
    await metaApi.pushSubscribe({
      company: company || getCompanyContext() || undefined,
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys?.p256dh ?? '',
        auth: json.keys?.auth ?? '',
      },
      user_agent: navigator.userAgent.slice(0, 500),
    })
    return 'enabled'
  } catch {
    return 'failed'
  }
}

/** Unsubscribe from push and remove the server-side record. */
export async function disablePushNotifications(company?: string): Promise<PushEnableResult> {
  if (!hasPushSupport()) return 'unsupported'
  try {
    const registration = await navigator.serviceWorker.getRegistration(SW_PATH)
    const subscription = registration ? await registration.pushManager.getSubscription() : null
    const endpoint = subscription?.endpoint
    if (subscription) {
      await subscription.unsubscribe().catch(() => undefined)
    }
    if (endpoint) {
      await metaApi.pushUnsubscribe({ company: company || getCompanyContext() || undefined, endpoint })
    }
    return 'disabled'
  } catch {
    return 'failed'
  }
}