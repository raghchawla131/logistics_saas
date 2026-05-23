import { useState } from 'react'
import {
  LayoutDashboard,
  MailWarning,
  Radio,
  Settings,
  LogOut,
  LogIn
} from 'lucide-react'

const navItems = [
  { label: 'Shipments Dashboard', icon: LayoutDashboard, active: true },
  { label: 'Active Follow-ups', icon: MailWarning, active: false },
  { label: 'Connected Inboxes', icon: Radio, active: false },
  { label: 'Settings', icon: Settings, active: false },
]

export default function Sidebar({ isOpen }) {
  const [isAuthenticated, setIsAuthenticated] = useState(
    !!(localStorage.getItem('dockflow_token') || localStorage.getItem('token'))
  )

  const handleAuthAction = () => {
    if (isAuthenticated) {
      localStorage.removeItem('dockflow_token')
      localStorage.removeItem('token')
      setIsAuthenticated(false)
      
      if (window.axios && window.axios.defaults && window.axios.defaults.headers) {
        delete window.axios.defaults.headers.common['Authorization']
      }

      if (typeof Maps === 'function') {
        Maps('/login')
      } else {
        window.location.href = '/'
      }
    } else {
      if (typeof Maps === 'function') {
        Maps('/login')
      } else {
        window.location.href = '/'
      }
    }
  }
  return (
    <aside
      className={`fixed top-0 left-0 z-50 flex h-full w-64 flex-col justify-between border-r border-slate-800 bg-slate-950/95 px-4 py-6 transform transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex flex-col">
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight text-white">
              DockFlow
            </span>
            <span className="rounded border border-indigo-800 bg-indigo-950 px-2 py-0.5 text-xs text-indigo-400">
              Beta
            </span>
          </div>
          <div className="mt-4 border-b border-slate-800" />
        </div>

        <nav className="flex flex-col gap-1">
          {navItems.map(({ label, icon: Icon, active }) => (
            <a
              key={label}
              href="#"
              className={`flex items-center space-x-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                active
                  ? 'border-l-2 border-indigo-400 bg-indigo-950/40 pl-[10px] font-medium text-white'
                  : 'border-l-2 border-transparent text-slate-400 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.25 : 2} />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-4 mt-auto">
        <div className="flex items-center gap-3 rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2.5">
          <div className="h-8 w-8 shrink-0 rounded-full bg-slate-800" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-200">
              Logistics Admin
            </p>
            <p className="truncate text-xs text-slate-500">Operations Team</p>
          </div>
        </div>

        {/* Login/Logout Session Management Button */}
        <button
          type="button"
          onClick={handleAuthAction}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border border-slate-800/80 bg-slate-950/40 text-xs font-semibold tracking-wider text-slate-350 uppercase transition-all duration-300 hover:border-slate-700/80 hover:bg-slate-900/40 hover:text-white group relative overflow-hidden cursor-pointer text-left focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          {/* Subtle ivory/warm-wood gradient hover background texture */}
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/0 via-amber-500/[0.03] to-amber-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          {isAuthenticated ? (
            <>
              <LogOut className="h-4 w-4 text-amber-500 group-hover:text-amber-400 transition-colors shrink-0" />
              <span className="truncate">Logout Session</span>
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4 text-emerald-500 group-hover:text-emerald-400 transition-colors shrink-0" />
              <span className="truncate">Login Session</span>
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
