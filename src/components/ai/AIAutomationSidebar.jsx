import { useState } from 'react'
import { AlertTriangle, Send } from 'lucide-react'

const draftTemplate = `Hi Suresh,

Following up on our earlier correspondence regarding Container #MEDU1928374. The vessel has successfully berthed at the terminal.

We urgently require the verified Customs Release Copy to finalize gate authorizations and avoid ground storage penalties. Please forward the document as soon as possible.

Best regards,
Operations Team`

const toneOptions = [
  { id: 'polite', label: 'Polite Reminder' },
  { id: 'urgent', label: 'Urgent Escalation' },
  { id: 'formal', label: 'Formal Demand' },
]

function getToneButtonClass(isActive) {
  return isActive
    ? 'border border-indigo-800 bg-indigo-950 text-indigo-400'
    : 'border border-slate-800/60 bg-slate-900 text-slate-500 hover:text-slate-300'
}

export default function AIAutomationSidebar() {
  const [activeTone, setActiveTone] = useState('urgent')

  return (
    <aside className="w-[350px] shrink-0 h-full border-l border-slate-800 bg-slate-950/40 flex flex-col">
      <header className="shrink-0 px-4 pt-4">
        <h2 className="text-xs font-bold tracking-wider text-indigo-400 uppercase">
          AI Copilot Engine
        </h2>
      </header>

      <div className="m-4 shrink-0 rounded-xl border border-amber-900/40 bg-amber-950/20 p-4">
        <div className="flex items-center gap-1.5">
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0 text-amber-400"
            strokeWidth={2.5}
            aria-hidden
          />
          <span className="text-xs font-bold text-amber-400">RISK ALERT</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Vessel berthed 24 hours ago at terminal. Customs agent
          (suresh.k@customs-brokers.com) has been sent two reminders but has not
          acknowledged or returned the verified Customs Release Copy. Terminal
          gate closure is imminent.
        </p>
      </div>

      <section className="flex min-h-0 flex-1 flex-col p-4 pt-0">
        <div className="mb-3 shrink-0 space-y-2 border-b border-slate-800/60 pb-3">
          <p className="text-xs">
            <span className="font-medium text-slate-500">To:</span>{' '}
            <span className="font-mono text-slate-300">
              suresh.k@customs-brokers.com
            </span>
          </p>
          <p className="text-xs">
            <span className="font-medium text-slate-500">Subject:</span>{' '}
            <span className="font-medium text-slate-200">
              URGENT: Customs Release Copy - Container #MEDU1928374
            </span>
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <textarea
            defaultValue={draftTemplate}
            className="h-full w-full resize-none rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs leading-relaxed text-slate-300 focus:border-indigo-500/80 focus:ring-1 focus:ring-indigo-500/50 focus:outline-hidden"
            spellCheck={false}
          />
        </div>

        <div className="mb-4 mt-3 flex shrink-0 gap-1.5">
          {toneOptions.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTone(id)}
              className={`rounded-md px-2.5 py-1 text-[10px] font-medium transition-all ${getToneButtonClass(activeTone === id)}`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <footer className="shrink-0 space-y-2 border-t border-slate-800/80 p-4 pt-4">
        <button
          type="button"
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-950/20 transition-all hover:bg-indigo-500"
        >
          Approve & Send via Outlook
          <Send className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
        </button>
        <button
          type="button"
          className="w-full cursor-pointer py-1.5 text-center text-xs font-medium text-slate-500 transition-colors hover:text-slate-400"
        >
          Discard Draft
        </button>
      </footer>
    </aside>
  )
}
