import { useState } from 'react'
import { ActivityProvider } from '@/hooks/useActivity'
import { Shell, type Tab } from '@/components/Shell'
import { Dashboard } from '@/components/Dashboard'
import { SendView } from '@/components/SendView'
import { ReceiveView } from '@/components/ReceiveView'
import { HistoryView } from '@/components/HistoryView'

export default function App() {
  const [tab, setTab] = useState<Tab>('home')

  return (
    <ActivityProvider>
      <Shell tab={tab} onTab={setTab}>
        {tab === 'home' && <Dashboard onNavigate={setTab} />}
        {tab === 'send' && <SendView />}
        {tab === 'receive' && <ReceiveView />}
        {tab === 'history' && <HistoryView />}
      </Shell>
    </ActivityProvider>
  )
}
