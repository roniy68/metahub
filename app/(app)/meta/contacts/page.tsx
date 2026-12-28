import { PageHeader } from '@/components/meta/page-header'
import { ContactsClient } from '@/components/meta/contacts-client'

export const metadata = { title: 'Contacts' }

export default function MetaContactsPage() {
  return (
    <main className="px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
        <PageHeader eyebrow="MetaHub" title="Contacts" description="Unified people profiles across WhatsApp, Messenger, Instagram, and Lead Ads." />
        <ContactsClient />
      </div>
    </main>
  )
}
