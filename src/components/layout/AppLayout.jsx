import { useState } from 'react'
import Header from './Header'
import Sidebar from './Sidebar'

export default function AppLayout({ children, stats, lastSyncedTime }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-900">
      <Sidebar isOpen={isSidebarOpen} />
      {isSidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="Close navigation menu backdrop"
        />
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Header stats={stats} lastSyncedTime={lastSyncedTime} onMenuClick={() => setIsSidebarOpen((prev) => !prev)} />

        <main className="min-h-0 flex-1 overflow-hidden bg-slate-900">
          <div className="flex flex-row flex-1 min-w-0 w-full overflow-hidden h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
