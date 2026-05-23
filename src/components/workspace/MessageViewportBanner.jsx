export default function MessageViewportBanner({
  containerId = 'Container #MEDU1928374',
  carrier = 'MSC India',
  status = 'Requires Follow-up',
}) {
  return (
    <header className="flex h-20 w-full shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900/90 px-8 backdrop-blur">
      <div className="flex flex-col gap-1">
        <h2 className="truncate text-lg font-bold tracking-wide text-white">
          {containerId}
        </h2>
        <p className="truncate text-xs font-medium text-slate-400">
          Carrier: {carrier} • Active Operation
        </p>
      </div>

      <span className="rounded-md border border-amber-900/50 bg-amber-950/30 px-2.5 py-1 text-xs font-medium text-amber-400">
        {status}
      </span>
    </header>
  )
}
