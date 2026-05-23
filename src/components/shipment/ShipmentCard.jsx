const statusBadgeStyles = {
  Cleared:
    'border border-emerald-900/40 bg-emerald-950/40 text-emerald-400',
  'In Transit':
    'border border-blue-900/40 bg-blue-950/40 text-blue-400',
  'Missing Docs':
    'border border-amber-900/40 bg-amber-950/40 text-amber-400',
  'No Response': 'border border-red-900/40 bg-red-950/40 text-red-400',
}

function getStatusBorderClass(status) {
  if (status === 'Missing Docs') {
    return 'border-l-2 border-l-amber-500'
  }
  if (status === 'No Response') {
    return 'border-l-2 border-l-red-500'
  }
  return ''
}

function getStatusBadgeClass(status) {
  return (
    statusBadgeStyles[status] ??
    'border border-slate-700/40 bg-slate-800/40 text-slate-400'
  )
}

export default function ShipmentCard({
  trackingId,
  route,
  status,
  timestamp,
  snippet,
}) {
  return (
    <article
      className={`cursor-pointer border-b border-slate-800/60 bg-slate-950/20 p-4 transition-all hover:bg-slate-800/30 ${getStatusBorderClass(status)}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold tracking-wide text-white">
              {trackingId}
            </h3>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-medium leading-none ${getStatusBadgeClass(status)}`}
            >
              {status}
            </span>
          </div>
        </div>
        <time className="shrink-0 text-xs text-slate-500">{timestamp}</time>
      </div>

      <p className="mt-1.5 text-xs font-medium text-slate-400">{route}</p>

      <p className="mt-2 truncate text-xs text-slate-500">{snippet}</p>
    </article>
  )
}
