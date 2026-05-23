import { useEffect, useState } from 'react'
import { ArrowRight, Loader2, ShieldCheck, CheckCircle2 } from 'lucide-react'

const syncLogs = [
  '[✓] Secure Google OAuth 2.0 Webhook Channel Verified...',
  '[-] Crawling historical folder trees for shipping line markers...',
  '[-] Structuring extracted message payloads into database clusters...',
]

export default function InboxConnectionPage({ onLaunchDashboard }) {
  const [isSyncing, setIsSyncing] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [completedLogCount, setCompletedLogCount] = useState(0)

  // Listen for the redirect URL callback parameter on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('sync') === 'success') {
      setIsSuccess(true)
      
      // Clean up the URL search parameters to keep the browser address bar clean
      const newUrl = window.location.pathname
      window.history.replaceState({}, document.title, newUrl)
    }
  }, [])

  useEffect(() => {
    if (!isSyncing) {
      setCompletedLogCount(0)
      return
    }

    const timers = [
      setTimeout(() => setCompletedLogCount(1), 1200),
      setTimeout(() => setCompletedLogCount(2), 2800),
      setTimeout(() => setCompletedLogCount(3), 4400),
    ]

    return () => timers.forEach(clearTimeout)
  }, [isSyncing])

  function formatLogLine(index) {
    const line = syncLogs[index]
    if (index < completedLogCount) {
      return line.replace('[-]', '[✓]')
    }
    return line
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] w-full items-center justify-center bg-slate-900 p-6">
      <div className="relative flex w-full max-w-xl animate-fade-in flex-col items-center rounded-2xl border border-slate-800 bg-slate-950/40 p-8 pt-14 text-center shadow-2xl">
        <div
          className="absolute left-1/2 top-0 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-indigo-950/90 p-2.5 ring-2 ring-indigo-500/35 ring-offset-2 ring-offset-slate-950"
          aria-hidden
        >
          {isSuccess ? (
            <CheckCircle2 className="h-7 w-7 text-emerald-400 animate-pulse" strokeWidth={1.75} />
          ) : (
            <ShieldCheck className="h-7 w-7 text-indigo-400" strokeWidth={1.75} />
          )}
        </div>

        {isSuccess ? (
          <div className="mt-5 w-full animate-fade-in flex flex-col items-center">
            <div className="flex items-center justify-center rounded-full bg-emerald-950/80 p-4 ring-4 ring-emerald-500/20 mb-6">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" strokeWidth={1.5} />
            </div>
            
            <h1 className="text-2xl font-bold tracking-wide text-white">
              Inbox Sync Initialized!
            </h1>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-slate-400">
              Your Google Workspace account is now securely linked to DockFlow. 
              Our background service has started the historical sync pipeline to fetch operations logs.
            </p>

            <div className="mt-6 w-full space-y-3.5">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/40 px-6 py-4 text-sm font-medium text-white shadow-md">
                <span className="flex items-center gap-3">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-450 opacity-75 bg-emerald-500"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <span>Inbox Status: <strong className="text-emerald-400 font-semibold ml-1">Active & Syncing</strong></span>
                </span>
                <span className="text-[11px] text-slate-500 font-mono">Gmail API</span>
              </div>

              <button
                type="button"
                onClick={onLaunchDashboard}
                className="mt-4 w-full cursor-pointer rounded-xl bg-indigo-600 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-950/20 transition-all hover:bg-indigo-500 hover:shadow-indigo-500/10"
              >
                Launch Dashboard
              </button>
            </div>
          </div>
        ) : !isSyncing ? (
          <>
            <h1 className="mt-5 text-2xl font-bold tracking-wide text-white">
              Connect Your Workspace Inbox
            </h1>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-slate-400">
              DockFlow securely syncs and indexes only your operational logistics
              threads via encrypted Google API pipelines. We never access your
              personal data or store account passwords.
            </p>

            <div className="mt-8 w-full space-y-3.5">
              <button
                type="button"
                onClick={() => {
                  window.location.href = 'http://localhost:5000/api/auth/google';
                }}
                className="group flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-6 py-4 text-sm font-medium text-white shadow-md transition-all hover:border-indigo-500/50 hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-3">
                  <span
                    className="grid shrink-0 grid-cols-2 gap-0.5"
                    aria-hidden
                  >
                    <span className="h-2 w-2 rounded-sm bg-blue-500" />
                    <span className="h-2 w-2 rounded-sm bg-red-500" />
                    <span className="h-2 w-2 rounded-sm bg-yellow-400" />
                    <span className="h-2 w-2 rounded-sm bg-green-500" />
                  </span>
                  Connect Google Workspace Account
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-white"
                  strokeWidth={2}
                  aria-hidden
                />
              </button>

              <button
                type="button"
                disabled
                className="flex w-full cursor-not-allowed items-center justify-between rounded-xl border border-slate-900 bg-slate-950/20 px-6 py-4 text-sm font-medium text-slate-600"
              >
                <span>Connect Microsoft Outlook Business</span>
                <span className="rounded border border-slate-800/40 bg-slate-900/60 px-2 py-0.5 text-[10px] text-slate-500">
                  Outlook API Coming Soon
                </span>
              </button>
            </div>
          </>
        ) : (
          <div className="mt-5 w-full animate-fade-in">
            <div className="flex flex-col items-center">
              <Loader2
                className="h-8 w-8 animate-spin text-indigo-400"
                strokeWidth={2}
                aria-hidden
              />
              <p className="mt-2 text-base font-semibold text-white">
                Running Historical Sync (Last 45 Days)...
              </p>
            </div>

            <div className="mt-5 h-2 w-full overflow-hidden rounded-full border border-slate-800/60 bg-slate-950">
              <div className="relative h-full w-1/3 animate-sync-progress bg-indigo-600 animate-pulse shadow-[0_0_12px_rgba(79,70,229,0.6)]" />
            </div>

            <div className="mt-5 w-full space-y-2 rounded-xl border border-slate-900 bg-black/40 p-4 text-left font-mono text-[11px] text-slate-400">
              {syncLogs.map((_, index) => (
                <p
                  key={syncLogs[index]}
                  className={
                    index < completedLogCount
                      ? 'text-emerald-400/90'
                      : index === completedLogCount && completedLogCount < syncLogs.length
                        ? 'text-indigo-300/90'
                        : ''
                  }
                >
                  {formatLogLine(index)}
                </p>
              ))}
            </div>

            <button
              type="button"
              onClick={onLaunchDashboard}
              className="mt-6 w-full cursor-pointer rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-950/20 transition-all hover:bg-emerald-500"
            >
              Launch Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
