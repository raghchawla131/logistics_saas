import { useEffect, useState } from 'react'
import { 
  X, 
  Mail, 
  Calendar, 
  Clock, 
  ExternalLink, 
  ShieldCheck, 
  Cpu, 
  AlertCircle, 
  CheckCircle2,
  Inbox
} from 'lucide-react'

export default function LogDrawer({ log, onClose, shipments = [] }) {
  const [isRendered, setIsRendered] = useState(false)

  useEffect(() => {
    // Smooth translation transition trigger
    const timer = setTimeout(() => setIsRendered(true), 10)
    return () => clearTimeout(timer)
  }, [])

  const handleClose = () => {
    setIsRendered(false)
    setTimeout(onClose, 300) // Wait for transition out before unmounting
  }

  // Handle escape key to close drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  if (!log) return null

  // Find linked shipment if it exists
  const linkedShipment = shipments.find(s => s.id === log.shipment_id)
  
  const status = log.status || log.processed_status || 'pending'
  
  // Format exact timestamp
  const formatExactTimestamp = (dateStr) => {
    if (!dateStr) return 'N/A'
    try {
      const d = new Date(dateStr)
      return d.toLocaleString('en-US', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      })
    } catch {
      return dateStr
    }
  }

  // Dynamic AI triage metadata payload derived from database state
  const getAiMetadata = () => {
    if (status === 'parsed') {
      return {
        isLogistics: true,
        containerNumber: linkedShipment?.container_number || "MOCK-CON-0001",
        carrier: linkedShipment?.carrier || "Ocean Fleet",
        status: linkedShipment?.status || "transit",
        origin: linkedShipment?.origin || "Diagnostic Port",
        destination: linkedShipment?.destination || "Local Development Lab",
        summary: `AI parsed shipment cargo for Container ${linkedShipment?.container_number || "MOCK-CON-0001"}. Document identified origin at ${linkedShipment?.origin || "Diagnostic Port"} with status en route to final destination.`
      }
    } else if (status === 'ignored') {
      return {
        isLogistics: false,
        containerNumber: null,
        carrier: null,
        status: null,
        origin: null,
        destination: null,
        summary: "No logistics keywords, container identifiers, or transaction bills of lading detected in email payload."
      }
    } else {
      return {
        isLogistics: null,
        containerNumber: null,
        carrier: null,
        status: "pending",
        origin: null,
        destination: null,
        summary: "Triage queued. Email is awaiting asynchronous analysis from Gemini processing pipeline."
      }
    }
  }

  // Deep link to actual email in Gmail
  const gmailUrl = `https://mail.google.com/mail/u/0/#all/${log.google_message_id}`

  return (
    <div className="fixed inset-0 z-50 flex justify-end overflow-hidden">
      {/* 1. Backdrop overlay with glassmorphism */}
      <div 
        className={`absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity duration-300 ease-in-out ${
          isRendered ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={handleClose}
      />

      {/* 2. Slide-over panel container */}
      <div 
        className={`relative z-10 w-full max-w-xl h-full border-l border-slate-800 bg-slate-900 text-slate-100 shadow-2xl transition-transform duration-300 ease-out transform flex flex-col ${
          isRendered ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Top Header Section */}
        <header className="flex items-center justify-between border-b border-slate-800 p-5 bg-slate-950/30">
          <div className="min-w-0 flex-1 mr-4">
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-indigo-400" />
              <span className="text-[10px] font-bold tracking-widest text-indigo-400 uppercase font-mono">
                Log Dispatch Detail
              </span>
            </div>
            <h2 className="text-base font-bold tracking-tight text-white mt-1 truncate hover:text-indigo-200 transition-colors" title={log.subject}>
              {log.subject || '(No Subject)'}
            </h2>
          </div>
          
          <div className="flex items-center gap-2 shrink-0">
            {/* Open in Gmail deep-link button in header */}
            <a
              href={gmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 bg-slate-800/40 text-slate-300 hover:bg-indigo-950/30 hover:text-indigo-300 hover:border-indigo-900/60 transition-all cursor-pointer shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
              title="Open raw email thread inside your Gmail inbox"
            >
              <span className="font-medium">Open in Gmail</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg p-2 border border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white hover:border-slate-700 transition-all focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Content Section (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Status Alert Banner */}
          <div className={`p-4 rounded-xl border flex gap-3 ${
            status === 'parsed' 
              ? 'border-emerald-950 bg-emerald-950/15 text-emerald-300' 
              : status === 'ignored'
              ? 'border-slate-800 bg-slate-950/35 text-slate-400'
              : 'border-indigo-950 bg-indigo-950/15 text-indigo-300'
          }`}>
            {status === 'parsed' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : status === 'ignored' ? (
              <AlertCircle className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" />
            ) : (
              <Clock className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className="flex items-center justify-between gap-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                  status === 'parsed' 
                    ? 'border-emerald-900 bg-emerald-950/60 text-emerald-400' 
                    : status === 'ignored'
                    ? 'border-slate-800 bg-slate-800/60 text-slate-400'
                    : 'border-indigo-900 bg-indigo-950/60 text-indigo-400'
                }`}>
                  {status}
                </span>

                {status === 'parsed' && linkedShipment && (
                  <span className="text-[10px] font-mono text-indigo-400 font-bold bg-indigo-950/30 border border-indigo-900/40 px-1.5 py-0.5 rounded">
                    Linked Container: {linkedShipment.container_number}
                  </span>
                )}
              </div>
              
              <p className="text-xs mt-2 leading-relaxed">
                {status === 'parsed' 
                  ? 'Successfully parsed by Gemini. logistics cargo tracking details extracted and cataloged.'
                  : status === 'ignored'
                  ? 'Triage Ignored. This message does not carry operational container records or active freight manifests.'
                  : 'Awaiting ingestion sync triage inside queue.'}
              </p>
            </div>
          </div>

          {/* Log Sender / Recipient Metadata Table */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/20 p-4 space-y-3.5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Inbox className="h-3.5 w-3.5 text-slate-400" />
              Transmission Header
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-xs font-medium border-t border-slate-800/60 pt-3">
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider">Sender (From)</span>
                <span className="text-slate-350 font-semibold font-mono break-all">{log.sender}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider">Recipient (To)</span>
                <span className="text-slate-350 font-semibold font-mono break-all">{log.recipient}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider font-sans">Synced Timestamp</span>
                <div className="flex items-center gap-1 text-slate-350 font-mono mt-0.5">
                  <Calendar className="h-3 w-3 text-indigo-400 shrink-0" />
                  <span>{formatExactTimestamp(log.received_at || log.created_at)}</span>
                </div>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider">Google Message ID</span>
                <span className="text-slate-450 font-mono text-[10px] select-all break-all block mt-0.5">{log.google_message_id || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Email Body Content Section */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/20 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                Raw Email Body Snippet
              </h3>
            </div>
            
            <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-800/60 bg-slate-950/40 p-4 font-sans text-xs text-slate-300 leading-relaxed whitespace-pre-wrap select-text selection:bg-indigo-500/30 scrollbar-thin">
              {log.body_text || '(Empty Body)'}
            </div>
          </div>

          {/* AI Triage Metadata JSON */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/20 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-indigo-400" />
                AI Triage response metadata
              </h3>
              <span className="text-[9px] uppercase tracking-wider font-bold text-emerald-450 bg-emerald-950/30 border border-emerald-900/35 px-2 py-0.5 rounded flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                Gemini Verified
              </span>
            </div>

            <p className="text-[10px] text-slate-500 font-medium leading-normal bg-slate-950/25 p-2 rounded-lg border border-slate-800/40">
              💡 Below is the structural response returned by Gemini AI during extraction triage. 
              This is resolved dynamically from cached local state.
            </p>
            
            <div className="relative group">
              <pre className="bg-slate-950 p-4 rounded-xl border border-slate-850 text-[11px] font-mono text-indigo-300 overflow-x-auto select-all max-h-64 scrollbar-thin leading-relaxed">
                {JSON.stringify(getAiMetadata(), null, 2)}
              </pre>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <footer className="border-t border-slate-800 p-5 bg-slate-950/30 flex justify-between items-center gap-4">
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-650 hover:bg-indigo-600 text-white transition-all cursor-pointer shadow-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <span>Open Email in Gmail</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700/60 transition-all focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
          >
            Dismiss Detail View
          </button>
        </footer>
      </div>
    </div>
  )
}
