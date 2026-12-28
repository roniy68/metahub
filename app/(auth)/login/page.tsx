import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/auth/login-form'
import { getServerAuthSession } from '@/lib/auth/session'
import { safeNextPath } from '@/lib/utils'
import { ChannelIdentityRow } from '@/components/meta/channel-identity'

export const metadata = { title: 'Sign in' }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const session = await getServerAuthSession()
  if (session.status === 'authenticated') redirect('/dashboard')

  const { next } = await searchParams

  return (
    <main className="meta-mesh relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-10">
      {/* Ambient glass orbs */}
      <div className="animate-mh-float pointer-events-none absolute -top-32 -left-24 size-[420px] rounded-full bg-[#0084ff]/40 blur-[120px]" />
      <div className="animate-mh-float-delayed pointer-events-none absolute -right-24 -bottom-36 size-[460px] rounded-full bg-[#7855ff]/35 blur-[130px]" />
      <div className="animate-mh-float-delayed pointer-events-none absolute top-1/3 left-1/2 -ml-[150px] size-[300px] rounded-full bg-[#25d366]/15 blur-[110px]" />
      <div className="auth-grid pointer-events-none absolute inset-0 opacity-30" />

      <div className="relative z-10 w-full max-w-[430px]">
        {/* Brand header — Meta-style wordmark treatment */}
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0084ff] to-[#0064e0] text-base font-extrabold text-white shadow-[0_8px_30px_rgba(0,100,224,0.45)]">
            MH
          </span>
          <h1 className="meta-text-gradient mt-4 text-[28px] font-extrabold tracking-tight drop-shadow-sm">
            MetaHub
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-300">
            Continental Works · Meta business workspace
          </p>
        </div>

        {/* Glass login card */}
        <div className="glass rounded-3xl px-8 pt-8 pb-6">
          <h2 className="text-center text-lg font-bold text-slate-900">Welcome back</h2>
          <p className="mt-1 text-center text-sm text-slate-500">
            Sign in to manage every Meta channel from one dashboard
          </p>

          <div className="mt-6">
            <LoginForm next={safeNextPath(next, '/dashboard')} />
          </div>

          {/* Connected social channels identity row */}
          <div className="mt-6 border-t border-slate-200/70 pt-5">
            <p className="text-center text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">
              Channels you can connect
            </p>
            <ChannelIdentityRow className="mt-3 justify-center" />
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center gap-2 text-xs font-medium tracking-wide text-slate-400">
          <span className="uppercase">MetaHub Platform</span>
          <span className="flex items-center gap-3 normal-case">
            <Link
              href="/privacy-policy"
              className="text-slate-400 underline-offset-4 hover:text-white hover:underline"
            >
              Privacy policy
            </Link>
            <span aria-hidden>·</span>
            <Link
              href="/data-deletion"
              className="text-slate-400 underline-offset-4 hover:text-white hover:underline"
            >
              Request data deletion
            </Link>
          </span>
        </div>
      </div>
    </main>
  )
}