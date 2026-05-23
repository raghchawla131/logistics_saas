import { useState, useEffect } from 'react'
import AppLayout from './components/layout/AppLayout'
import WorkspaceSplit from './components/workspace/WorkspaceSplit'
import InboxConnectionPage from './views/InboxConnectionPage'

// Component to handle auth token callback from backend
function AuthCallback({ onAuthComplete }) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    
    if (token) {
      // Save session token immediately to browser local storage
      localStorage.setItem('dockflow_token', token)
      onAuthComplete()
    }
    
    // Reset path back to root to keep the address bar clean
    window.history.replaceState({}, document.title, '/')
  }, [onAuthComplete])

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-900 text-white">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
        <p className="text-sm font-medium text-slate-400">Authenticating session...</p>
      </div>
    </div>
  )
}

function App() {
  const [hasConnectedInbox, setHasConnectedInbox] = useState(false)
  const [currentPath, setCurrentPath] = useState(window.location.pathname)
  const [stats, setStats] = useState({ active: 48, action: 5, critical: 2 })
  const [lastSyncedTime, setLastSyncedTime] = useState(null)

  // 1. Auto-login check on initial mount
  useEffect(() => {
    const token = localStorage.getItem('dockflow_token')
    if (token) {
      setHasConnectedInbox(true)
    }

    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname)
    }
    
    // Listen for simple state routing updates
    window.addEventListener('popstate', handleLocationChange)
    return () => window.removeEventListener('popstate', handleLocationChange)
  }, [])

  const handleAuthComplete = () => {
    setHasConnectedInbox(true)
    setCurrentPath('/')
  }

  // 2. Render route handler for /auth/callback
  if (currentPath === '/auth/callback') {
    return <AuthCallback onAuthComplete={handleAuthComplete} />
  }

  // 3. If the user hasn't connected an inbox, show the onboarding screen completely standalone
  if (!hasConnectedInbox) {
    return (
      <div className="w-screen h-screen bg-slate-900 text-white flex items-center justify-center overflow-hidden">
        <InboxConnectionPage onLaunchDashboard={() => setHasConnectedInbox(true)} />
      </div>
    )
  }

  // 4. Once connected, render the layout shell along with the dashboard columns
  return (
    <AppLayout stats={stats} lastSyncedTime={lastSyncedTime}>
      <WorkspaceSplit onStatsChange={setStats} onSyncTimeChange={setLastSyncedTime} />
    </AppLayout>
  )
}

export default App
