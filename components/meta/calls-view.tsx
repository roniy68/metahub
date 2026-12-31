'use client'

import { useState } from 'react'
import { MessageSquareText, PhoneCall } from 'lucide-react'
import { CallsClient } from '@/components/meta/calls-client'
import { TelephonyPanel } from '@/components/meta/telephony-panel'
import { PanelTabs } from '@/components/meta/panel-tabs'

type CallsView = 'whatsapp' | 'voip'

/** Tabbed calls surface: WhatsApp Business calling log + VoIP/SIP dialer. */
export function CallsView() {
  const [view, setView] = useState<CallsView>('whatsapp')

  return (
    <div className="flex flex-col gap-4">
      <PanelTabs
        tabs={[
          { id: 'whatsapp', label: 'WhatsApp calls', icon: MessageSquareText },
          { id: 'voip', label: 'VoIP / SIP', icon: PhoneCall },
        ]}
        active={view}
        onChange={(id) => setView(id as CallsView)}
        className="w-fit"
      />
      {view === 'whatsapp' ? <CallsClient /> : <TelephonyPanel />}
    </div>
  )
}