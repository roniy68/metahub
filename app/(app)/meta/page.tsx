import { MetaWorkspace } from '@/components/meta/meta-workspace'
import { requireUser } from '@/lib/auth/session'

export const metadata = { title: 'MetaHub' }

export default async function MetaPage() {
  const user = await requireUser()
  return <MetaWorkspace user={user} />
}
