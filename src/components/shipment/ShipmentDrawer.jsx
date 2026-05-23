import { useEffect, useState } from 'react'
import { 
  X, 
  MapPin, 
  Calendar, 
  Truck, 
  Anchor, 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  RefreshCw
} from 'lucide-react'

export default function ShipmentDrawer({ shipment, onClose, onUpdateStatus }) {
  const [isRendered, setIsRendered] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [updateError, setUpdateError] = useState(null)

  useEffect(() => {
    // Smooth transition trigger
    const timer = setTimeout(() => setIsRendered(true), 10)
    return () => clearTimeout(timer)
  }, [])

  const handleClose = () => {
    setIsRendered(false)
    setTimeout(onClose, 300) // Wait for transition out before unmounting
  }

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  if (!shipment) return null

  const status = (shipment.status || 'transit').toLowerCase()
  let statusText = 'In Transit'
  let badgeStyles = 'border-indigo-900 bg-indigo-950/60 text-indigo-400'
  let statusTextDesc = 'The shipment is currently en route to the final destination port.'

  if (status === 'cleared') {
    statusText = 'Cleared'
    badgeStyles = 'border-emerald-900 bg-emerald-950/60 text-emerald-400'
    statusTextDesc = 'Customs checks completed. Container released for local delivery.'
  } else if (status === 'missing_docs') {
    statusText = 'Missing Docs'
    badgeStyles = 'border-rose-950 bg-rose-950/60 text-rose-400'
    statusTextDesc = 'Documentation holding block: requires urgent Commercial Invoice upload.'
  } else if (status === 'no_response') {
    statusText = 'No Response'
    badgeStyles = 'border-amber-900 bg-amber-950/60 text-amber-400'
    statusTextDesc = 'Action required: Carrier has not acknowledged receipt or transit status inquiries.'
  }

  // Asynchronous API call to update status
  const handleStatusChange = async (newStatus) => {
    setIsUpdating(true)
    setUpdateError(null)

    const token = localStorage.getItem('dockflow_token')
    
    try {
      console.log(`📡 [ShipmentDrawer] Patching shipment status to '${newStatus}' for ID: ${shipment.id}`);
      
      const response = await fetch(`http://localhost:5000/api/shipments/${shipment.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ status: newStatus })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to update shipment status')
      }

      console.log(`✅ [ShipmentDrawer] Status updated successfully in Supabase backend.`);
      
      // Update state array in WorkspaceSplit
      if (onUpdateStatus) {
        onUpdateStatus(shipment.id, newStatus)
      }
    } catch (err) {
      console.error(`❌ [ShipmentDrawer] Status update failed:`, err)
      setUpdateError(err.message || 'Failed to update status')
    } finally {
      setIsUpdating(false)
    }
  }

  // Formatting estimated delivery date
  const formatDeliveryDate = (dateStr) => {
    if (!dateStr) return 'Pending schedule'
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString('en-US', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      })
    } catch {
      return dateStr
    }
  }

  // Generation of tracking summary based on status
  const getTimelineSteps = () => {
    const defaultSteps = [
      {
        title: 'Booking Declared & Scheduled',
        desc: 'Vessel allocation confirmed. Space secured on feeder network.',
        date: '3 days ago',
        completed: true,
        icon: FileText,
      },
      {
        title: `Origin Gate-In: ${shipment.origin || 'Diagnostic Port'}`,
        desc: 'Container checked in and cleared for staging at outbound terminal.',
        date: '2 days ago',
        completed: true,
        icon: Anchor,
      },
      {
        title: 'Vessel Departed & At Sea',
        desc: `Container onboard feeder vessel. En route to ${shipment.destination || 'Local Lab'}.`,
        date: '1 day ago',
        completed: status === 'cleared' || status === 'transit' || status === 'missing_docs',
        current: status === 'transit',
        icon: Truck,
      },
    ]

    if (status === 'missing_docs') {
      defaultSteps.push({
        title: 'Port Entry Holding Block (Customs)',
        desc: 'Documentation exception. Missing verified commercial invoice copy.',
        date: 'Today',
        completed: false,
        failed: true,
        current: true,
        icon: AlertCircle,
      })
      defaultSteps.push({
        title: 'Out for Final Delivery',
        desc: 'Pending documentation check and final gate clearance.',
        date: 'TBD',
        completed: false,
        pending: true,
        icon: ShieldCheck,
      })
    } else if (status === 'cleared') {
      defaultSteps.push({
        title: 'Port Entry & Customs Released',
        desc: 'Import customs clearance completed successfully. Delivery authorized.',
        date: 'Today',
        completed: true,
        current: true,
        icon: ShieldCheck,
      })
      defaultSteps.push({
        title: 'Out for Final Delivery',
        desc: `Dispatched to final inland destination: ${shipment.destination || 'Local Lab'}.`,
        date: 'Estimated Tomorrow',
        completed: false,
        pending: true,
        icon: Truck,
      })
    } else if (status === 'no_response') {
      defaultSteps.push({
        title: 'Communication Timeout (Alert)',
        desc: 'Carrier communication request has timed out. Escalate with supply chain representative.',
        date: 'Today',
        completed: false,
        failed: true,
        current: true,
        icon: AlertCircle,
      })
      defaultSteps.push({
        title: 'Out for Final Delivery',
        desc: 'Pending carrier resolution and customs dispatch confirmation.',
        date: 'TBD',
        completed: false,
        pending: true,
        icon: ShieldCheck,
      })
    } else {
      // In transit status
      defaultSteps.push({
        title: 'Arrival & Import Customs Inspection',
        desc: 'Staged for container scanning, manifest checks, and port import reviews.',
        date: 'Pending',
        completed: false,
        pending: true,
        icon: ShieldCheck,
      })
    }

    return defaultSteps
  }

  const timelineSteps = getTimelineSteps()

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
        className={`relative z-10 w-full max-w-lg h-full border-l border-slate-800 bg-slate-900 text-slate-100 shadow-2xl transition-transform duration-300 ease-out transform flex flex-col ${
          isRendered ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Top Header Section */}
        <header className="flex items-center justify-between border-b border-slate-800 p-5 bg-slate-950/30">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold tracking-widest text-indigo-400 uppercase font-mono">
                Container Asset
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white font-mono mt-0.5">
              {shipment.container_number || `CON-MOCK-${shipment.id.slice(0, 4)}`}
            </h2>
          </div>
          
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-2 border border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white hover:border-slate-700 transition-all focus:outline-none focus:ring-1 focus:ring-indigo-500"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Content Section (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Status Alert Banner */}
          <div className={`p-4 rounded-xl border flex gap-3 ${
            status === 'missing_docs' 
              ? 'border-rose-950 bg-rose-950/15 text-rose-300' 
              : status === 'cleared'
              ? 'border-emerald-950 bg-emerald-950/15 text-emerald-300'
              : status === 'no_response'
              ? 'border-amber-950 bg-amber-950/15 text-amber-300'
              : 'border-slate-800 bg-slate-950/35 text-slate-300'
          }`}>
            {status === 'missing_docs' ? (
              <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            ) : status === 'cleared' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : status === 'no_response' ? (
              <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <Clock className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${badgeStyles}`}>
                  {statusText}
                </span>

                {/* Styled Actionable Status Selector */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                    {isUpdating && <RefreshCw className="h-2.5 w-2.5 animate-spin text-indigo-400" />}
                    Update:
                  </span>
                  <select
                    value={status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    disabled={isUpdating}
                    className="text-xs font-bold rounded border border-slate-750 bg-slate-950 text-slate-200 px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <option value="transit">In Transit</option>
                    <option value="cleared">Cleared Customs</option>
                    <option value="missing_docs">Missing Documentation</option>
                    <option value="no_response">No Response</option>
                  </select>
                </div>
              </div>
              
              <p className="text-xs mt-2.5 leading-relaxed text-slate-350">
                {statusTextDesc}
              </p>
            </div>
          </div>

          {/* Error Message if Update Fails */}
          {updateError && (
            <div className="p-3 text-xs bg-rose-950/20 border border-rose-900/40 text-rose-450 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Error: {updateError}</span>
            </div>
          )}

          {/* Quick Details Table */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/20 p-4 space-y-3.5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Asset Metadata
            </h3>
            
            <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs font-medium">
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider">Carrier Service</span>
                <span className="text-slate-300 font-semibold">{shipment.carrier || 'Ocean Fleet'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider">Tracking Reference</span>
                <span className="text-slate-300 font-mono select-all">
                  {shipment.tracking_number || 'N/A'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider">Est. Delivery</span>
                <div className="flex items-center gap-1 text-slate-300">
                  <Calendar className="h-3 w-3 text-indigo-400" />
                  <span>{formatDeliveryDate(shipment.estimated_delivery)}</span>
                </div>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-500 tracking-wider">Bill of Lading</span>
                <span className="text-indigo-400 font-mono select-all">
                  BOL-DF-{shipment.id ? shipment.id.slice(0, 8).toUpperCase() : '9284710'}
                </span>
              </div>
            </div>
          </div>

          {/* Route Map Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/20 p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Transit Route
            </h3>
            
            <div className="relative flex items-center justify-between gap-4 p-3 rounded-lg border border-slate-800/60 bg-slate-950/40">
              <div className="flex flex-col min-w-0">
                <span className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold flex items-center gap-1">
                  <MapPin className="h-2.5 w-2.5 text-rose-450" /> Origin
                </span>
                <span className="text-xs font-bold text-white truncate mt-1">
                  {shipment.origin || 'Diagnostic Port'}
                </span>
              </div>

              <div className="flex-1 flex items-center justify-center relative min-w-0">
                <div className="absolute inset-x-0 h-0.5 bg-slate-800 border-dashed" />
                <div className="z-10 rounded-full border border-slate-700 bg-slate-900 p-1">
                  <Truck className="h-3.5 w-3.5 text-indigo-400" />
                </div>
              </div>

              <div className="flex flex-col items-end min-w-0">
                <span className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold flex items-center gap-1">
                  <MapPin className="h-2.5 w-2.5 text-emerald-405" /> Destination
                </span>
                <span className="text-xs font-bold text-white truncate mt-1">
                  {shipment.destination || 'Local Development Lab'}
                </span>
              </div>
            </div>
          </div>

          {/* Timeline (Bill of Lading tracking summary) */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Bill of Lading Tracking Summary
            </h3>

            <div className="relative pl-6 space-y-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-850">
              {timelineSteps.map((step, idx) => {
                const IconComponent = step.icon || HelpCircle
                
                let dotStyles = 'border-slate-800 bg-slate-900 text-slate-500'
                if (step.completed) {
                  dotStyles = 'border-emerald-500 bg-emerald-950/50 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.15)]'
                } else if (step.failed) {
                  dotStyles = 'border-rose-500 bg-rose-950/50 text-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.15)]'
                } else if (step.current) {
                  dotStyles = 'border-indigo-500 bg-indigo-950/50 text-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.15)] ring-2 ring-indigo-500/20'
                }

                return (
                  <div key={idx} className="relative flex gap-4 text-xs">
                    {/* Circle icon */}
                    <span className={`absolute -left-[23px] flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold transition-all z-10 ${dotStyles}`}>
                      <IconComponent className="h-3 w-3" />
                    </span>

                    {/* Step details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className={`font-semibold ${
                          step.completed ? 'text-slate-200' : step.failed ? 'text-rose-350' : step.current ? 'text-indigo-300' : 'text-slate-550'
                        }`}>
                          {step.title}
                        </h4>
                        <time className="text-[10px] text-slate-500 font-mono">
                          {step.date}
                        </time>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400 font-medium">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <footer className="border-t border-slate-800 p-5 bg-slate-950/30 flex justify-end">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700/60 transition-all focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            Dismiss Detail View
          </button>
        </footer>
      </div>
    </div>
  )
}
