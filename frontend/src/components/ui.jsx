import { useEffect, useId, useState } from 'react'
import { AlertCircle, CheckCircle2, Clock, Eye, EyeOff, Info, LoaderCircle, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { secondsRemaining } from '../auth/policy.js'

export function Brand({ light = false }) {
  return <Link className={'brand' + (light ? ' brand-light' : '')} to="/" aria-label="VoteGuard home">
    <span className="brand-mark"><ShieldCheck size={23} strokeWidth={2.1} aria-hidden="true" /></span>
    <span>VoteGuard</span>
  </Link>
}
export function Button({ children, busy = false, variant = 'primary', className = '', disabled, type = 'button', ...props }) {
  return <button type={type} className={'btn btn-' + variant + ' ' + className} disabled={disabled || busy} {...props}>
    {busy && <LoaderCircle className="spinner" size={17} aria-hidden="true" />}{children}
  </button>
}
export function LinkButton({ to, children, variant = 'primary', className = '', ...props }) {
  return <Link to={to} className={'btn btn-' + variant + ' ' + className} {...props}>{children}</Link>
}
export function Field({ label, name, error, hint, password = false, ...props }) {
  const id = useId()
  const [show, setShow] = useState(false)
  const description = [hint && id + '-hint', error && id + '-err'].filter(Boolean).join(' ') || undefined
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <div className="input-wrap">
      <input {...props} id={id} name={name} type={password ? (show ? 'text' : 'password') : (props.type || 'text')}
        className={password ? 'password-input' : ''} aria-invalid={!!error} aria-describedby={description} />
      {password && <button type="button" className="password-toggle" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>}
    </div>
    {hint && <small id={id + '-hint'} className="field-hint">{hint}</small>}
    {error && <small id={id + '-err'} className="field-error">{error}</small>}
  </div>
}
export function Alert({ children, tone = 'error' }) {
  if (!children) return null
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info
  return <div className={'alert alert-' + tone} role={tone === 'error' ? 'alert' : 'status'}>
    <Icon size={19} className="alert-icon" aria-hidden="true" /><div>{children}</div>
  </div>
}
export function StatusPill({ status }) {
  const titles = { APPROVED: 'Approved', PENDING: 'Pending approval', REJECTED: 'Rejected', ENABLED: 'Enabled' }
  return <span className={'status-pill status-' + String(status).toLowerCase()}>{titles[status] || status}</span>
}
export function useCountdown(expiresAt) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return secondsRemaining(expiresAt, now)
}
export function ChallengeTimer({ remaining }) {
  const text = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')
  return <span className="challenge-timer"><Clock size={15} aria-hidden="true" /> {remaining ? 'Challenge expires in ' + text : 'Challenge expired'}</span>
}
export async function copyText(value) {
  if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
  await navigator.clipboard.writeText(value)
}
