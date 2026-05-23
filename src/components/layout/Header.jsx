import { Menu, Search } from 'lucide-react'

export default function Header({ onMenuClick, stats = { active: 48, action: 5, critical: 2 }, lastSyncedTime = null }) {
  const formatLastSynced = (timeStr) => {
    if (!timeStr) return 'Last synced: Loading...'
    try {
      const date = new Date(timeStr)
      const diffMs = Date.now() - date.getTime()
      const diffMins = Math.floor(diffMs / 60000)
      
      if (diffMins < 1) {
        return 'Last synced: Just Now'
      }
      
      return `Last synced: ${date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })}`
    } catch (e) {
      console.error('Error formatting sync time:', e)
      return 'Last synced: N/A'
    }
  }

  const statBadges = [
    {
      label: `${stats.active} Active Shipments`,
      className:
        'border border-slate-700/80 bg-slate-800/60 text-white',
    },
    {
      label: `${stats.action} Action Required`,
      className:
        'border border-amber-900/50 bg-amber-950/40 text-amber-400',
    },
    {
      label: `${stats.critical} Critical Delays`,
      className: 'border border-red-900/50 bg-red-950/40 text-red-400',
    },
  ]

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-6">
      <div className="flex items-center gap-5">
        <button
          type="button"
          onClick={onMenuClick}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-800 bg-slate-950/60 text-slate-300 transition-colors hover:text-white"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500"
            strokeWidth={2}
          />
          <input
            type="search"
            placeholder="Search container, BL, or PO number..."
            className="w-72 rounded-md border border-slate-800 bg-slate-950/50 py-1.5 pr-3 pl-9 text-sm text-slate-400 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <p className="flex items-center gap-2 text-sm text-slate-400">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-green-500 animate-pulse"
            aria-hidden
          />
          {formatLastSynced(lastSyncedTime)}
        </p>
      </div>

      <div className="flex items-center space-x-3">
        {statBadges.map(({ label, className }) => (
          <span
            key={label}
            className={`rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-all duration-300 ${className}`}
          >
            {label}
          </span>
        ))}
      </div>
    </header>
  )
}

