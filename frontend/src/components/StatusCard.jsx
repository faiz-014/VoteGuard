import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react'

export default function StatusCard({ icon: Icon, label, detail, status }) {
  const ok = status === 'ready'
  const pending = status === 'checking'
  const unknown = status === 'unknown'
  const StatusIcon = ok ? CheckCircle2 : pending ? CircleDashed : CircleAlert
  const color = ok ? 'text-emerald-700 bg-emerald-50' : pending || unknown ? 'text-slate-600 bg-slate-100' : 'text-amber-800 bg-amber-50'
  return (
    <div className="rounded-xl border border-slate-200 p-5 bg-white">
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="rounded-lg bg-slate-100 p-3"><Icon size={22} aria-hidden="true" /></span>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>
          <StatusIcon size={15} aria-hidden="true" />
          {ok ? 'Connected' : pending ? 'Checking' : unknown ? 'Not verified' : 'Unavailable'}
        </span>
      </div>
      <h2 className="font-semibold">{label}</h2>
      <p className="mt-1 text-sm text-slate-500">{detail}</p>
    </div>
  )
}
