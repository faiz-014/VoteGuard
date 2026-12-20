import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Copy, KeyRound, LoaderCircle, ShieldCheck, Smartphone } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { homeFor, validOtp, validRecovery } from '../auth/policy.js'
import { authApi } from '../services/authApi.js'
import { friendlyError } from '../services/api.js'
import { Alert, Button, ChallengeTimer, Field, copyText, useCountdown } from '../components/ui.jsx'
import AuthLayout from '../layouts/AuthLayout.jsx'

function restartRequired(error) {
  return ['INVALID_CHALLENGE', 'OTP_ATTEMPTS_EXCEEDED'].includes(error?.code)
}
function useRestart() {
  const { cancelFlow } = useAuth()
  const navigate = useNavigate()
  return () => { cancelFlow(); navigate('/login', { replace: true }) }
}

export function SetupAuthenticatorPage() {
  const { flow, finishEnrollment } = useAuth()
  const nav = useNavigate()
  const restart = useRestart()
  const remaining = useCountdown(flow.expiresAt)
  const [setup, setSetup] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')
  const lock = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  useEffect(() => {
    let live = true
    setLoading(true)
    setSetup(null)
    setError(null)
    authApi.setup(flow.challengeToken).then(data => {
      if (live) setSetup(data)
    }).catch(e => { if (live) setError(friendlyError(e)) }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [flow.challengeToken, retry])
  const expired = remaining === 0 || restartRequired(error)

  async function enable(event) {
    event.preventDefault()
    if (lock.current || expired || !setup || !validOtp(code)) return
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      const data = await authApi.enable(flow.challengeToken, code)
      const accepted = finishEnrollment(data.recoveryCodes, flow.challengeToken)
      if (!mounted.current || !accepted) return
      setCode('')
      setSetup(null)
      nav('/auth/recovery-codes', { replace: true })
    } catch (e) {
      if (mounted.current) { setError(friendlyError(e)); setCode('') }
    } finally { lock.current = false; if (mounted.current) setBusy(false) }
  }
  return <AuthLayout wide title="Set up your authenticator" description="Connect Google Authenticator (or another time-based authenticator) once.">
    <div className="account-line"><Smartphone size={18} /><span>{flow.email}</span><ChallengeTimer remaining={remaining} /></div>
    <Alert>{error?.message}</Alert>
    {expired ? <Alert tone="info">Start a fresh sign-in. If you already scanned the QR code, use the same authenticator entry when setup resumes.</Alert> :
      loading ? <div className="loading-panel" role="status"><LoaderCircle size={24} className="spinner" /> Preparing your authenticator…</div> :
      setup ? <>
        <div className="qr-panel">
          <div className="qr-wrap">
            {typeof setup.qrCodeDataUrl === 'string' && setup.qrCodeDataUrl.startsWith('data:image/png;base64,') ?
              <img width="180" height="180" alt="VoteGuard authenticator enrollment QR code" src={setup.qrCodeDataUrl} /> :
              <p>Use the manual key below.</p>}
          </div>
          <div className="qr-instructions"><h2>Scan this QR code</h2>
            <ol><li>Open Google Authenticator on your phone.</li><li>Tap the plus button and choose Scan a QR code.</li><li>Scan the code, then enter the six-digit number displayed.</li></ol>
          </div>
        </div>
        <details className="manual-key"><summary>Can't scan? Enter the setup key manually</summary>
          <p>Choose a time-based key in your authenticator, using this account and key.</p>
          <div className="manual-row"><code>{setup.secret}</code><Button variant="secondary" disabled={busy} onClick={async () => {
            try { await copyText(setup.secret); setCopied('Key copied. Keep it private.') }
            catch { setCopied('Clipboard unavailable. Select the key and copy it manually.') }
          }}><Copy size={16} /> Copy</Button></div>
          {copied && <small role="status">{copied}</small>}
        </details>
        <form onSubmit={enable} className="form-stack factor-form">
          <Field label="Authenticator code" name="code" value={code} onChange={e => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={6} required pattern="[0-9]{6}" disabled={busy} />
          <Button type="submit" busy={busy} disabled={!validOtp(code)}>Verify and enable 2FA <ArrowRight size={17} /></Button>
        </form></> :
        <Button variant="secondary" onClick={() => setRetry(n => n + 1)}>Retry setup</Button>}
    <Button variant="text" disabled={busy} onClick={restart}>Back to sign in</Button>
  </AuthLayout>
}

export function RecoveryCodesPage() {
  const { recoveryCodes, cancelFlow, setNotice } = useAuth()
  const nav = useNavigate()
  const [saved, setSaved] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  useEffect(() => {
    if (saved) return
    const warn = event => { event.preventDefault(); event.returnValue = "" }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [saved])
  function continueLogin() {
    cancelFlow()
    setNotice('Two-factor authentication is enabled. Sign in again with a fresh authenticator code.')
    nav('/login', { replace: true })
  }
  return <AuthLayout wide showBack={false} title="Save your recovery codes" description="You can use one of these codes instead of an OTP if you lose access to your authenticator.">
    <Alert tone="success"><strong>Two-factor authentication enabled.</strong> Each recovery code works once.</Alert>
    <div className="recovery-grid">{recoveryCodes.map((code, i) => <code key={i}>{code}</code>)}</div>
    <Button variant="secondary" onClick={async () => {
      try { await copyText(recoveryCodes.join('\n')); setCopyStatus('Copied. Store them in a private, secure location.') }
      catch { setCopyStatus('Clipboard unavailable. Select and copy the codes manually.') }
    }}><Copy size={17} /> Copy recovery codes</Button>
    {copyStatus && <p className="quiet-note" role="status">{copyStatus}</p>}
    <Alert tone="info">These codes are displayed once. Save them before leaving, closing or refreshing this page. Never share them.</Alert>
    <label className="check-label"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} /> I have saved my recovery codes securely.</label>
    <Button className="w-full" disabled={!saved} onClick={continueLogin}>Continue to sign in <ArrowRight size={17} /></Button>
    <p className="quiet-note">Wait until a new six-digit authenticator code appears before signing in. The enrollment code cannot be reused.</p>
  </AuthLayout>
}

export function VerifyOtpPage() {
  const { flow, startSession } = useAuth()
  const nav = useNavigate()
  const restart = useRestart()
  const remaining = useCountdown(flow.expiresAt)
  const [recovery, setRecovery] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const expired = remaining === 0 || restartRequired(error)
  const valid = recovery ? validRecovery(value.trim()) : validOtp(value)
  async function verify(event) {
    event.preventDefault()
    if (lock.current || !valid || expired) return
    lock.current = true
    setBusy(true); setError(null)
    try {
      const result = recovery ? await authApi.recover(flow.challengeToken, value.trim()) : await authApi.verify(flow.challengeToken, value)
      if (!mounted.current) return
      setValue('')
      startSession(result)
      nav(homeFor(result.user), { replace: true })
    } catch (e) {
      if (mounted.current) { setError(friendlyError(e)); setValue('') }
    } finally { lock.current = false; if (mounted.current) setBusy(false) }
  }
  return <AuthLayout title={recovery ? 'Use a recovery code' : 'Verify your identity'} description={recovery ? 'Enter one unused recovery code saved during setup.' : 'Open your authenticator and enter the current six-digit code for this account.'}>
    <div className="account-line"><ShieldCheck size={19} /><span>{flow.email}</span></div>
    <ChallengeTimer remaining={remaining} />
    <Alert>{error?.message}</Alert>
    {expired ? <Alert tone="info">Sign in again to obtain a new authentication challenge.</Alert> :
      <form onSubmit={verify} className="form-stack">
        <Field key={recovery ? 'recovery' : 'otp'} label={recovery ? 'Recovery code' : 'Authenticator code'} name={recovery ? 'recoveryCode' : 'code'} value={value}
          onChange={e => setValue(recovery ? e.target.value.slice(0, 40) : e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
          inputMode={recovery ? 'text' : 'numeric'} autoComplete={recovery ? 'off' : 'one-time-code'} placeholder={recovery ? 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX' : '000000'}
          maxLength={recovery ? 40 : 6} required disabled={busy} />
        <Button type="submit" className="w-full" busy={busy} disabled={!valid}>Verify and sign in <ArrowRight size={17} /></Button>
        <Button variant="secondary" disabled={busy} onClick={() => { setRecovery(r => !r); setValue(''); setError(null) }}>
          <KeyRound size={17} /> {recovery ? 'Use authenticator instead' : 'Use a recovery code instead'}
        </Button>
      </form>}
    {!recovery && !expired && <p className="quiet-note">Codes change every 30 seconds. Use the next code if you have just used the current one.</p>}
    <Button variant="text" disabled={busy} onClick={restart}>Back to sign in</Button>
  </AuthLayout>
}
