'use client'

/**
 * Facebook JavaScript SDK loader for Meta Embedded Signup (WhatsApp Business
 * onboarding of customer-owned numbers).
 *
 * The SDK is loaded via a dynamically injected <script> tag from
 * https://connect.facebook.net — deliberately not an npm package. Only public
 * identifiers (app id, embedded-signup config id) ever reach this module; no
 * app secret, token, or cookie is accepted or stored here.
 *
 * Verified client shape (Meta docs, developers.facebook.com/docs/whatsapp/
 * embedded-signup/implementation, checked 2026-12):
 * - SDK: https://connect.facebook.net/en_US/sdk.js
 * - Init: FB.init({ appId, autoLogAppEvents: true, xfbml: true, version })
 * - Launch: FB.login(callback, { config_id, response_type: 'code',
 *   override_default_response_type: true, extras: { setup: {} } })
 * - Result: the exchangeable code arrives as response.authResponse.code in the
 *   login callback (TTL ~5 minutes). Meta additionally posts
 *   window message events with data.type === 'WA_EMBEDDED_SIGNUP' and
 *   event FINISH / FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING / CANCEL / ERROR;
 *   FINISH carries waba_id, business_id, phone_number_id.
 */

export type EmbeddedSignupAssets = {
  waba_id?: string
  business_id?: string
  phone_number_id?: string
}

export type EmbeddedSignupOutcome =
  | ({ status: 'success' } & EmbeddedSignupAssets & { code?: string; auth_token?: string })
  | { status: 'cancelled' }
  | { status: 'error'; message: string }

type FacebookLoginResponse = {
  authResponse?: { code?: string; accessToken?: string } | null
  status?: string
}

type FacebookSDK = {
  init: (options: { appId: string; autoLogAppEvents?: boolean; xfbml?: boolean; version?: string }) => void
  login: (callback: (response: FacebookLoginResponse) => void, options: Record<string, unknown>) => void
}

declare global {
  interface Window {
    FB?: FacebookSDK
    fbAsyncInit?: () => void
  }
}

const SDK_SRC = 'https://connect.facebook.net/en_US/sdk.js'
const SDK_SCRIPT_ID = 'cw-meta-fb-sdk'
const SDK_TIMEOUT_MS = 15_000
const DEFAULT_GRAPH_VERSION = 'v24.0'

let sdkPromise: Promise<void> | null = null
let sdkAppId: string | null = null
let sdkInitialized = false

/** Inject the FB SDK script exactly once and resolve once FB.init has run. */
export function loadFacebookSdk(appId: string, version?: string): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('The Facebook SDK can only load in the browser.'))
  }
  if (!appId) {
    return Promise.reject(new Error('Meta app id is required for embedded signup.'))
  }
  if (sdkPromise && sdkAppId === appId) return sdkPromise
  if (window.FB && !sdkInitialized) {
    // SDK was already present on the page (cached or prior mount); adopt it.
    sdkAppId = appId
    sdkInitialized = true
    sdkPromise = Promise.resolve()
    return sdkPromise
  }

  sdkAppId = appId
  sdkPromise = new Promise<void>((resolve, reject) => {
    const fail = (error: Error) => {
      sdkPromise = null
      sdkAppId = null
      reject(error)
    }
    const timer = window.setTimeout(() => {
      fail(new Error('Facebook SDK failed to load (timeout). Check your connection or content blocker and try again.'))
    }, SDK_TIMEOUT_MS)

    const settleInit = () => {
      window.clearTimeout(timer)
      sdkInitialized = true
      resolve()
    }

    window.fbAsyncInit = () => {
      try {
        window.FB?.init({
          appId,
          autoLogAppEvents: true,
          xfbml: true,
          version: version || DEFAULT_GRAPH_VERSION,
        })
        settleInit()
      } catch {
        fail(new Error('Facebook SDK failed to initialize.'))
      }
    }

    if (!document.getElementById(SDK_SCRIPT_ID)) {
      const script = document.createElement('script')
      script.id = SDK_SCRIPT_ID
      script.src = SDK_SRC
      script.async = true
      script.defer = true
      script.crossOrigin = 'anonymous'
      script.onerror = () => {
        window.clearTimeout(timer)
        fail(new Error('Facebook SDK failed to load. Check your connection or content blocker and try again.'))
      }
      document.head.appendChild(script)
    }
  }).catch((error: unknown) => {
    sdkPromise = null
    sdkAppId = null
    throw error instanceof Error ? error : new Error('Facebook SDK failed to load.')
  })

  return sdkPromise
}

/** True once the FB SDK has loaded and been initialized. */
export function isFacebookSdkReady(): boolean {
  return typeof window !== 'undefined' && sdkInitialized && Boolean(window.FB)
}

/**
 * Start the embedded signup dialog for the given embedded-signup config id.
 * Resolves once the flow completes (success with code), is cancelled, or
 * errors. The code is handed straight back to the caller for a single
 * same-origin exchange POST; this module never persists it.
 */
export function startEmbeddedSignup(configId: string): Promise<EmbeddedSignupOutcome> {
  return new Promise<EmbeddedSignupOutcome>((resolve) => {
    if (typeof window === 'undefined' || !window.FB) {
      resolve({ status: 'error', message: 'The Facebook SDK is not available in this browser.' })
      return
    }

    let settled = false
    let finishAssets: EmbeddedSignupAssets | null = null

    const onMessage = (event: MessageEvent) => {
      if (settled) return
      try {
        const origin = String(event.origin ?? '')
        if (!origin.endsWith('facebook.com') && !origin.endsWith('facebook.net')) return
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        if (!data || data.type !== 'WA_EMBEDDED_SIGNUP') return
        const name = String(data.event ?? '')
        if (name === 'FINISH' || name === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') {
          // Capture the asset ids; the exchangeable code still arrives via the
          // FB.login callback. Do not settle here so the code is not lost.
          finishAssets = {
            waba_id: data.waba_id ? String(data.waba_id) : undefined,
            business_id: data.business_id ? String(data.business_id) : undefined,
            phone_number_id: data.phone_number_id ? String(data.phone_number_id) : undefined,
          }
        } else if (name === 'CANCEL') {
          settled = true
          window.removeEventListener('message', onMessage)
          resolve({ status: 'cancelled' })
        } else if (name === 'ERROR') {
          settled = true
          window.removeEventListener('message', onMessage)
          resolve({ status: 'error', message: String(data.error_message ?? 'Embedded signup failed.') })
        }
      } catch {
        // Ignore malformed postMessage payloads from other sources.
      }
    }

    window.addEventListener('message', onMessage)

    try {
      window.FB.login(
        (response) => {
          if (settled) return
          settled = true
          window.removeEventListener('message', onMessage)
          const code = response?.authResponse?.code
          if (code) {
            resolve({ status: 'success', code, ...finishAssets })
            return
          }
          const accessToken = response?.authResponse?.accessToken
          if (accessToken) {
            resolve({ status: 'success', auth_token: accessToken, ...finishAssets })
            return
          }
          if (finishAssets) {
            resolve({ status: 'success', ...finishAssets })
            return
          }
          resolve({ status: 'cancelled' })
        },
        {
          config_id: configId,
          response_type: 'code',
          override_default_response_type: true,
          extras: { setup: {} },
        },
      )
    } catch (error) {
      settled = true
      window.removeEventListener('message', onMessage)
      resolve({
        status: 'error',
        message: error instanceof Error ? error.message : 'Embedded signup could not be started.',
      })
    }
  })
}