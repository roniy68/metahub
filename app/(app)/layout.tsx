import { AppShell } from '@/components/app-shell'
import { RealtimeToaster } from '@/components/meta/realtime-toaster'
import { ToasterProvider } from '@/components/ui/toaster'
import { requireUser } from '@/lib/auth/session'

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  return (
    <ToasterProvider>
      <RealtimeToaster />
      <AppShell user={user}>{children}</AppShell>
    </ToasterProvider>
  )
}