export default function MessageTimeline() {
  return (
    <div className="flex-1 space-y-4 overflow-y-auto bg-slate-950/20 p-6">
      <article className="max-w-[80%] rounded-2xl rounded-tl-none border border-slate-700/30 bg-slate-800/50 p-4">
        <p className="text-xs text-slate-400">
          From: suresh.k@customs-brokers.com • 10:14 AM
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-200">
          Hi Team, the vessel has successfully berthed at the terminal, but we
          cannot initiate the customs documentation release process. The
          commercial invoice copy you provided lacks the explicit HSN country
          codes required by the port authority. Please advise.
        </p>
      </article>

      <article className="ml-auto max-w-[80%] rounded-2xl rounded-tr-none border border-indigo-900/30 bg-indigo-950/40 p-4">
        <p className="text-xs text-indigo-300">
          To: suresh.k@customs-brokers.com (You) • 11:30 AM
        </p>
        <p className="mt-3 text-sm leading-relaxed text-indigo-50/90">
          Hi Suresh, I have logged this internally. We are currently coordinating
          directly with the supplier&apos;s overseas documentation desk to pull the
          verified billing schemas with the correct HSN details. Will forward the
          moment it clears.
        </p>
      </article>

      <article className="max-w-[80%] rounded-2xl rounded-tl-none border border-slate-700/30 bg-slate-800/50 p-4 shadow-lg shadow-amber-950/25 ring-1 ring-amber-500/35">
        <p className="text-xs text-amber-400/80">
          From: suresh.k@customs-brokers.com • 04:05 PM
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-200">
          Following up on this. If we do not submit the updated paperwork files
          before tomorrow morning&apos;s terminal gate schedule, the container will
          be flagged for port detention status, and ground storage fines will begin
          accumulating.
        </p>
      </article>
    </div>
  )
}
