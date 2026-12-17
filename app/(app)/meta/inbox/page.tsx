import { redirect } from 'next/navigation'
export const metadata = { title: 'Inbox' }
export default function MetaInboxPage() { redirect('/meta?tab=inbox') }
