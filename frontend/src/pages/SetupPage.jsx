import { useCallback, useEffect, useState } from 'react'
import { Database, Server, Monitor, RefreshCw } from 'lucide-react'
import { api, unwrap } from '../services/api.js'
import { componentStates } from '../services/healthPolicy.js'
import StatusCard from '../components/StatusCard.jsx'

export default function SetupPage() {
  const [state, setState] = useState({ backend: 'checking', database: 'checking' })
  const check = useCallback(async (signal) => {
    setState({ backend: 'checking', database: 'checking' })
    try {
      const data = unwrap(await api.get('/admin/system-status', { signal }))
      if (!signal?.aborted) setState(componentStates(data))
    } catch {
      if (!signal?.aborted) setState(componentStates(null))
    }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    check(controller.signal)
    return () => controller.abort()
  }, [check])
  const allReady = state.backend === 'ready' && state.database === 'ready'
  const checking = state.backend === 'checking'
  const unknown = Object.values(state).includes('unknown')
  return (
    <div className="system-status">
      <section className="mx-auto max-w-5xl px-5 py-10">
        <div className="mb-9">
          <h1 className="text-3xl font-bold tracking-tight">System status</h1>
          <p className="mt-3 max-w-xl text-slate-600">Check whether VoteGuard's services are responding.</p>
        </div>
        <section className="grid gap-4 sm:grid-cols-3" aria-label="Connection status" aria-live="polite">
          <StatusCard icon={Monitor} label="Web application" detail="Browser interface" status="ready" />
          <StatusCard icon={Server} label="Application server" detail="Authenticated API" status={state.backend} />
          <StatusCard icon={Database} label="Database" detail="Readiness check" status={state.database} />
        </section>
        <section className="mt-6 flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center" aria-live="polite">
          <div>
            <h2 className="font-semibold">{allReady ? 'System ready' : checking ? 'Checking connections' : unknown ? 'Status not verified' : 'Action required'}</h2>
            <p className="mt-1 text-sm text-slate-500">{allReady ? 'The application server and database are responding.' : checking ? 'Checking connections…' : unknown ? 'The authenticated status request could not be verified. Check the local services and try again.' : 'A service reported an unavailable connection. Check MySQL and Spring Boot.'}</p>
          </div>
          <button type="button" disabled={checking} onClick={() => check()} className="flex shrink-0 items-center gap-2 rounded-lg bg-[#10213c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#20375a] disabled:opacity-60">
            <RefreshCw size={16} aria-hidden="true" /> Check connections
          </button>
        </section>
      </section>
    </div>
  )
}
