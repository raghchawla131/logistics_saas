import { useEffect, useState, useMemo } from 'react'
import { supabase } from '../../config/supabaseClient'
import { 
  Inbox, 
  Activity, 
  Ship, 
  ArrowRight, 
  RefreshCw, 
  Mail,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react'
import ShipmentDrawer from '../shipment/ShipmentDrawer'
import LogDrawer from './LogDrawer'

export default function WorkspaceSplit({ onStatsChange, onSyncTimeChange }) {
  const [inboxes, setInboxes] = useState([])
  const [logs, setLogs] = useState([])
  const [shipments, setShipments] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedShipment, setSelectedShipment] = useState(null)
  const [selectedLog, setSelectedLog] = useState(null)
  const [isSyncing, setIsSyncing] = useState(false)
  const [expandedThreads, setExpandedThreads] = useState({})

  const handleManualSync = async (emailAddress) => {
    setIsSyncing(true)
    try {
      const token = localStorage.getItem('dockflow_token');
      const targetEmail = (typeof emailAddress === 'string' && emailAddress) 
        ? emailAddress 
        : 'raghavchawla.128@gmail.com';

      const response = await fetch('http://localhost:5000/api/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ emailAddress: targetEmail })
      });

      if (!response.ok) {
        throw new Error(`Sync request failed with status ${response.status}`)
      }

      const result = await response.json()
      console.log('Manual sync completed:', result)

      // Capture the live sync timestamp returned by the server and set it to state
      if (result.lastSyncedAt && onSyncTimeChange) {
        onSyncTimeChange(result.lastSyncedAt)
      }

      // Invoke handleRefresh() right at the end to pull the newly updated data into columns
      handleRefresh()
    } catch (err) {
      console.error('Error during manual sync:', err)
    } finally {
      setIsSyncing(false)
    }
  }

  const fetchData = async () => {
    try {
      // 1. Fetch connected inboxes from public.connected_inboxes
      const { data: inboxData, error: inboxError } = await supabase
        .from('connected_inboxes')
        .select('*')
      
      if (inboxError) throw inboxError
      setInboxes(inboxData || [])

      // 2. Fetch email logs from secure backend route /api/logs
      let emailLogs = []
      const token = localStorage.getItem('dockflow_token')
      const logsResponse = await fetch('http://localhost:5000/api/logs', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (logsResponse.ok) {
        emailLogs = await logsResponse.json()
      } else {
        console.warn('Backend logs fetch failed, trying local fallback...')
        const { data: fallbackResult } = await supabase
          .from('email_logs')
          .select('*')
          .order('received_at', { ascending: false })
        emailLogs = fallbackResult || []
      }
      setLogs(emailLogs)

      // Set initial sync time based on the highest received_at or created_at date found in logs
      if (emailLogs.length > 0 && onSyncTimeChange) {
        const timestamps = emailLogs
          .map(log => log.received_at || log.created_at)
          .filter(Boolean)
          .map(t => new Date(t).getTime())

        if (timestamps.length > 0) {
          const maxTimestamp = Math.max(...timestamps)
          onSyncTimeChange(new Date(maxTimestamp).toISOString())
        }
      }

      // 3. Fetch active shipments from public.shipments with fallback ordering
      let shipmentData = []
      const { data: shipResult, error: shipError } = await supabase
        .from('shipments')
        .select('*')
        .order('created_at', { ascending: false })

      if (shipError) {
        console.warn('shipment created_at ordering failed, falling back to simple select...', shipError.message)
        const { data: plainShips } = await supabase
          .from('shipments')
          .select('*')
        shipmentData = plainShips || []
      } else {
        shipmentData = shipResult || []
      }
      setShipments(shipmentData)

    } catch (err) {
      console.error('Error fetching dashboard live data:', err)
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (onStatsChange) {
      const active = shipments.length
      const action = shipments.filter(s => s.status === 'missing_docs').length
      const critical = shipments.filter(s => s.status === 'no_response').length
      onStatsChange({ active, action, critical })
    }
  }, [shipments, onStatsChange])

  const filteredLogs = useMemo(() => {
    const logsArray = logs || [];
    return logsArray.filter(log => {
      const isNotIgnored = log.status !== 'ignored' && log.processed_status !== 'ignored';
      const matchesShipment = !selectedShipment || log.shipment_id === selectedShipment.id;
      return isNotIgnored && matchesShipment;
    });
  }, [logs, selectedShipment]);

  const threadedLogs = useMemo(() => {
    const groups = {};
    const logsArray = filteredLogs || [];
    logsArray.forEach(log => {
      const threadId = log.gmail_thread_id || `orphan-${log.id}`;
      if (!groups[threadId]) {
        groups[threadId] = [];
      }
      groups[threadId].push(log);
    });

    // Sort each group by received_at / created_at ascending (oldest first)
    Object.keys(groups).forEach(threadId => {
      groups[threadId].sort((a, b) => new Date(a.received_at || a.created_at) - new Date(b.received_at || b.created_at));
    });

    // Sort threads by the newest message timestamp in that thread descending
    return Object.values(groups).sort((a, b) => {
      const dateA = new Date(a[a.length - 1].received_at || a[a.length - 1].created_at);
      const dateB = new Date(b[b.length - 1].received_at || b[b.length - 1].created_at);
      return dateB - dateA;
    });
  }, [filteredLogs]);

  const handleRefresh = () => {
    setIsRefreshing(true)
    fetchData()
  }

  const handleUpdateStatus = (shipmentId, newStatus) => {
    // 1. Update shipments array in state so that lists immediately redraw with the new status
    setShipments(prevShipments => 
      prevShipments.map(s => 
        s.id === shipmentId ? { ...s, status: newStatus, is_manually_updated: true } : s
      )
    )

    // 2. Update the selectedShipment state so that the drawer itself redraws and updates its timeline in real-time
    setSelectedShipment(prevSelected => 
      prevSelected && prevSelected.id === shipmentId 
        ? { ...prevSelected, status: newStatus, is_manually_updated: true } 
        : prevSelected
    )
  }


  // Loading skeleton state matching structural layout widths
  if (isLoading) {
    return (
      <div className="flex flex-1 min-w-0 h-full divide-x divide-slate-800 bg-slate-900 animate-pulse">
        {/* Column 1 Skeleton */}
        <div className="w-[350px] shrink-0 p-4 space-y-4 bg-slate-950/10">
          <div className="h-4 w-32 bg-slate-800 rounded-md"></div>
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-16 bg-slate-800/40 rounded-xl border border-slate-800"></div>
            ))}
          </div>
        </div>
        {/* Column 2 Skeleton */}
        <div className="flex-1 p-6 space-y-6 bg-slate-900/30">
          <div className="h-4 w-48 bg-slate-800 rounded-md"></div>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-slate-800/40 rounded-2xl border border-slate-800"></div>
            ))}
          </div>
        </div>
        {/* Column 3 Skeleton */}
        <div className="w-[350px] shrink-0 p-4 space-y-4 bg-slate-950/10">
          <div className="h-4 w-40 bg-slate-800 rounded-md"></div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-slate-800/40 rounded-xl border border-slate-800"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }


  return (
    <div className="flex flex-1 min-w-0 h-full overflow-hidden divide-x divide-slate-800 bg-slate-900 text-slate-100">
      
      {/* COLUMN 1: Workspace Status (Connected Inboxes) */}
      <aside className="flex h-full w-[350px] shrink-0 flex-col overflow-hidden bg-slate-950/20">
        <header className="flex items-center justify-between border-b border-slate-800 p-4 shrink-0 bg-slate-950/10">
          <div className="flex items-center gap-2">
            <Inbox className="h-4 w-4 text-indigo-400" />
            <h2 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Workspace Status
            </h2>
          </div>
          <button 
            onClick={handleManualSync}
            disabled={isRefreshing}
            className="rounded p-1 hover:bg-slate-800 transition-colors text-slate-500 hover:text-slate-300 disabled:opacity-50"
            title="Refresh logs and data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
          {inboxes.length === 0 ? (
            <div className="text-center py-8 text-slate-600 text-xs font-medium">
              No connected inboxes found.
            </div>
          ) : (
            inboxes.map((inbox) => (
              <div 
                key={inbox.id} 
                className="group relative overflow-hidden rounded-xl border border-slate-800/80 bg-slate-950/40 p-4 transition-all duration-300 hover:border-slate-700/80 hover:bg-slate-950/60 shadow-md"
              >
                <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/0 to-indigo-500/[0.03] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-slate-300 font-mono flex-1">
                      {inbox.email_address}
                    </p>
                    <button 
                      type="button"
                      onClick={() => handleManualSync(inbox.email_address)}
                      disabled={isSyncing}
                      className="rounded p-1 hover:bg-slate-800 transition-colors text-slate-500 hover:text-slate-300 disabled:opacity-50 cursor-pointer animate-none"
                      title="Sync Now"
                    >
                      <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin text-indigo-400' : ''}`} />
                    </button>
                  </div>
                  {isSyncing ? (
                    <div className="flex items-center gap-2">
                      <RefreshCw className="h-3 w-3 animate-spin text-indigo-400" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                        Syncing...
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Active & Syncing
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* COLUMN 2: Chronological Log Feed */}
      <section className="flex flex-1 min-w-0 flex-col h-full overflow-hidden bg-slate-900/50">
        <header className="flex items-center justify-between border-b border-slate-800 p-4 shrink-0 bg-slate-950/10">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-indigo-400" />
            <h2 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Chronological Log Feed
            </h2>
          </div>
          <span className="text-[10px] font-bold text-slate-500 bg-slate-800/50 px-2 py-0.5 rounded-full uppercase tracking-wider">
            Last 5 Emails
          </span>
        </header>

        {selectedShipment && (
          <div className="flex items-center justify-between bg-indigo-950/20 border-b border-indigo-900/40 px-6 py-2.5 shrink-0 text-xs transition-all duration-300">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <span className="text-indigo-350 font-medium">
                Filtering by Shipment: <span className="font-mono text-white bg-indigo-900/30 px-1.5 py-0.5 rounded border border-indigo-850/40 font-semibold">{selectedShipment.container_number || `CON-MOCK-${selectedShipment.id.slice(0, 4)}`}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedShipment(null)}
              className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider transition-colors border border-slate-800 hover:border-slate-700 bg-slate-950/40 px-2 py-0.5 rounded"
            >
              Clear Filter
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-950/10">
          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-600 space-y-2">
              <Mail className="h-8 w-8 opacity-40 text-slate-500" />
              <p className="text-xs font-medium">No logistics emails synced.</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 space-y-3 text-center px-4 max-w-sm mx-auto">
              <Mail className="h-8 w-8 opacity-30 text-indigo-400" />
              <div>
                <p className="text-xs font-semibold text-slate-350">No linked emails found</p>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  We haven't parsed any email logs matching the container identifier of this shipment yet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedShipment(null)}
                className="mt-2 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 uppercase tracking-wider transition-colors bg-indigo-950/40 border border-indigo-900/40 px-3 py-1.5 rounded-lg"
              >
                Show All Logs
              </button>
            </div>
          ) : (
            threadedLogs.map((threadMessages) => {
              const masterLog = threadMessages[0];
              const threadId = masterLog.gmail_thread_id || `orphan-${masterLog.id}`;
              const hasReplies = threadMessages.length > 1;
              const isExpanded = !!expandedThreads[threadId];

              // Check if any log in the thread is selected/highlighted
              const isThreadSelected = threadMessages.some(log => selectedLog?.id === log.id);
              const isShipmentLinked = selectedShipment && masterLog.shipment_id === selectedShipment.id;
              const isHighlighted = isThreadSelected || isShipmentLinked;
              const gmailUrl = `https://mail.google.com/mail/u/0/#all/${masterLog.google_message_id}`;

              return (
                <div key={threadId} className="space-y-3">
                  <article 
                    onClick={() => setSelectedLog(masterLog)}
                    className={`group relative rounded-2xl border transition-all duration-300 hover:bg-slate-800/50 cursor-pointer hover:shadow-lg shadow-sm p-5 ${
                      isHighlighted
                        ? 'border-indigo-500/80 shadow-[0_0_15px_rgba(99,102,241,0.08)] bg-slate-950/30'
                        : 'border-slate-800/70 bg-slate-950/20'
                    }`}
                  >
                    <div className={`absolute top-0 left-0 w-1.5 h-full rounded-l-2xl transition-all duration-300 ${
                      isHighlighted
                        ? 'bg-indigo-500'
                        : (masterLog.status || masterLog.processed_status) === 'parsed' ? 'bg-emerald-500' : 'bg-slate-700'
                    }`} />

                    <div className="pl-2">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold tracking-wide text-white leading-snug group-hover:text-indigo-200 transition-colors">
                              {masterLog.subject || '(No Subject)'}
                            </h3>
                            {hasReplies && (
                              <span className="shrink-0 rounded-full bg-indigo-950/60 border border-indigo-900/40 px-2.5 py-0.5 text-[10px] font-bold text-indigo-400">
                                {threadMessages.length} messages
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-xs text-slate-400 font-medium">
                            From: <span className="font-mono text-slate-300">{masterLog.sender}</span>
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-2 shrink-0">
                          {masterLog.google_message_id && (
                            <a
                              href={gmailUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="rounded p-1.5 border border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white hover:border-slate-700 hover:bg-slate-850 transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                              title="Open raw email thread inside your Gmail inbox"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          
                          {hasReplies && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedThreads(prev => ({
                                  ...prev,
                                  [threadId]: !prev[threadId]
                                }));
                              }}
                              className="rounded p-1.5 border border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white hover:border-slate-700 hover:bg-slate-850 transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                              title={isExpanded ? "Collapse follow-ups" : "Expand follow-ups"}
                            >
                              {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            </button>
                          )}

                          <span className={`shrink-0 rounded px-2 py-0.5 text-[9px] font-bold tracking-wider uppercase leading-none border ${
                            (masterLog.status || masterLog.processed_status) === 'parsed' 
                              ? 'border-emerald-900/40 bg-emerald-950/40 text-emerald-400' 
                              : 'border-slate-800 bg-slate-800/60 text-slate-400'
                          }`}>
                            {masterLog.status || masterLog.processed_status || 'pending'}
                          </span>
                        </div>
                      </div>

                      {masterLog.body_text && (
                        <p className="mt-3 text-xs leading-relaxed text-slate-400 line-clamp-2">
                          {masterLog.body_text}
                        </p>
                      )}
                    </div>
                  </article>

                  {/* Inline Collapsible Slide-Down Layout for Thread Replies */}
                  {hasReplies && isExpanded && (
                    <div className="pl-6 ml-4 border-l border-slate-800 space-y-3 relative transition-all duration-300">
                      {threadMessages.slice(1).map((reply) => {
                        const isReplySelected = selectedLog?.id === reply.id;
                        const replyGmailUrl = `https://mail.google.com/mail/u/0/#all/${reply.google_message_id}`;
                        return (
                          <div key={reply.id} className="relative group/reply pl-4">
                            {/* Visual Bullet Connector Dot */}
                            <div className="absolute left-[-29px] top-6 w-2 h-2 rounded-full border border-slate-700 bg-slate-950 transition-all group-hover/reply:bg-indigo-500" />
                            
                            <article 
                              onClick={() => setSelectedLog(reply)}
                              className={`rounded-xl border p-4 cursor-pointer transition-all duration-200 hover:bg-slate-800/40 hover:shadow-sm ${
                                isReplySelected 
                                  ? 'border-indigo-500/60 bg-slate-950/30' 
                                  : 'border-slate-800/40 bg-slate-950/10'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0 flex-1">
                                  <h4 className="text-xs font-semibold text-slate-200 truncate group-hover/reply:text-indigo-300">
                                    {reply.subject || '(No Subject)'}
                                  </h4>
                                  <p className="mt-1 text-[10px] text-slate-400">
                                    From: <span className="font-mono text-slate-350">{reply.sender}</span>
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {reply.google_message_id && (
                                    <a
                                      href={replyGmailUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="rounded p-1 border border-slate-800/50 bg-slate-950/30 text-slate-400 hover:text-white hover:border-slate-700 hover:bg-slate-800 transition-all cursor-pointer"
                                      title="Open this reply in Gmail"
                                    >
                                      <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] font-bold tracking-wider uppercase leading-none border ${
                                    (reply.status || reply.processed_status) === 'parsed' 
                                      ? 'border-emerald-950 bg-emerald-950/20 text-emerald-400' 
                                      : 'border-slate-800 bg-slate-800/40 text-slate-400'
                                  }`}>
                                    {reply.status || reply.processed_status || 'pending'}
                                  </span>
                                </div>
                              </div>
                              {reply.body_text && (
                                <p className="mt-2 text-xs leading-relaxed text-slate-450 line-clamp-2">
                                  {reply.body_text}
                                </p>
                              )}
                            </article>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* COLUMN 3: Operational Shipment Assets */}
      <aside className="flex h-full w-[350px] shrink-0 flex-col overflow-hidden bg-slate-950/20">
        <header className="flex items-center justify-between border-b border-slate-800 p-4 shrink-0 bg-slate-950/10">
          <div className="flex items-center gap-2">
            <Ship className="h-4 w-4 text-indigo-400" />
            <h2 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Operational Assets
            </h2>
          </div>
          <span className="text-[10px] font-bold text-slate-500 bg-slate-800/50 px-2 py-0.5 rounded-full uppercase tracking-wider">
            {shipments.length} Registered
          </span>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
          {shipments.length === 0 ? (
            <div className="text-center py-8 text-slate-600 text-xs font-medium">
              No shipments registered.
            </div>
          ) : (
            shipments.map((shipment) => {
              const status = (shipment.status || 'transit').toLowerCase()
              let badgeStyles = 'border-slate-800 bg-slate-800/40 text-slate-400'
              let statusText = 'Pending'
              let statusBorder = 'hover:border-slate-700/60'

              if (status === 'transit') {
                badgeStyles = 'border-indigo-900/40 bg-indigo-950/40 text-indigo-400'
                statusText = 'In Transit'
              } else if (status === 'cleared') {
                badgeStyles = 'border-emerald-900/40 bg-emerald-950/40 text-emerald-400'
                statusText = 'Cleared'
              } else if (status === 'missing_docs') {
                badgeStyles = 'border-rose-900/40 bg-rose-950/40 text-rose-400'
                statusText = 'Missing Docs'
                statusBorder = 'border-l-2 border-l-rose-500'
              } else if (status === 'no_response') {
                badgeStyles = 'border-amber-900/40 bg-amber-950/40 text-amber-400'
                statusText = 'No Response'
                statusBorder = 'border-l-2 border-l-amber-500'
              }

              const isSelected = selectedShipment?.id === shipment.id

              return (
                <button 
                  type="button"
                  key={shipment.id}
                  onClick={() => setSelectedShipment(shipment)}
                  className={`w-full text-left group relative overflow-hidden rounded-xl border p-4 transition-all duration-300 hover:border-slate-700 hover:bg-slate-950/60 shadow-md focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                    isSelected 
                      ? 'border-indigo-500 bg-slate-950/80 ring-1 ring-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.08)]' 
                      : 'border-slate-800 bg-slate-950/40'
                  } ${statusBorder}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xs font-bold tracking-wider text-slate-200 font-mono">
                          {shipment.container_number || `CON-MOCK-${shipment.id.slice(0, 4)}`}
                        </h3>
                        <span className={`rounded-sm px-1.5 py-0.5 text-[8px] font-bold tracking-wide uppercase leading-none ${badgeStyles}`}>
                          {statusText}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                    <span className="truncate">{shipment.origin || 'Diagnostic Port'}</span>
                    <ArrowRight className="h-3 w-3 text-indigo-500 shrink-0 text-slate-500 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-transform" />
                    <span className="truncate">{shipment.destination || 'Local Lab'}</span>
                  </div>

                  {shipment.tracking_number && (
                    <p className="mt-2 text-[10px] text-slate-500 font-mono truncate">
                      Ref: {shipment.tracking_number}
                    </p>
                  )}
                </button>
              )
            })
          )}
        </div>
      </aside>

      {selectedShipment && (
        <ShipmentDrawer 
          shipment={selectedShipment} 
          onClose={() => setSelectedShipment(null)} 
          onUpdateStatus={handleUpdateStatus}
        />
      )}

      {selectedLog && (
        <LogDrawer 
          log={selectedLog} 
          onClose={() => setSelectedLog(null)} 
          shipments={shipments}
        />
      )}

    </div>
  )
}
