import { useState, useRef, useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { registrationErrors, passwordBytes } from '../auth/policy.js'
import { authApi } from '../services/authApi.js'
import { friendlyError } from '../services/api.js'
import { Alert, Button, Field } from '../components/ui.jsx'
import AuthLayout from '../layouts/AuthLayout.jsx'

export default function CredentialsPage({ register = false }) {
  const { beginFlow, notice, setNotice } = useAuth()
  const nav = useNavigate()
  const [form, setForm] = useState({ fullName: '', email: '', studentId: '', password: '', confirmPassword: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  function bind(name) {
    return { name, value: form[name], onChange: e => {
      const value = e.target.value
      setForm(old => ({ ...old, [name]: value }))
      setError(old => old ? { ...old, fields: { ...old.fields, [name]: undefined } } : old)
    }, error: error?.fields?.[name], disabled: busy }
  }
  async function submit(event) {
    event.preventDefault()
    if (lock.current) return
    setNotice('')
    setError(null)
    const fields = register ? registrationErrors(form) : passwordBytes(form.password) > 72 ? { password: 'Password exceeds 72 UTF-8 bytes.' } : {}
    if (Object.keys(fields).length) { setError({ message: 'Please check the highlighted fields.', fields }); return }
    lock.current = true
    setBusy(true)
    try {
      const email = form.email.trim()
      const result = register
        ? await authApi.register({ ...form, email, fullName: form.fullName.trim(), studentId: form.studentId.trim() })
        : await authApi.login({ email, password: form.password })
      if (!mounted.current) return
      setForm(old => ({ ...old, password: '', confirmPassword: '' }))
      nav(beginFlow(result, email), { replace: true })
    } catch (e) { if (mounted.current) setError(friendlyError(e)) }
    finally { lock.current = false; if (mounted.current) setBusy(false) }
  }
  return <AuthLayout title={register ? 'Create voter account' : 'Sign in to VoteGuard'}
    description={register ? 'Register your student identity to request voting access.' : 'Use your registered email and password to continue.'}>
    <Alert tone="info">{notice}</Alert>
    <Alert>{error?.message}</Alert>
    <form className="form-stack" onSubmit={submit}>
      {register && <Field label="Full name" autoComplete="name" placeholder="Full name" required maxLength={100} {...bind('fullName')} />}
      <Field label="Email address" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} {...bind('email')} />
      {register && <Field label="Student ID" autoComplete="off" placeholder="Institution student ID" required maxLength={64} {...bind('studentId')} />}
      <Field label="Password" password autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'Create a password' : 'Enter your password'} required maxLength={72} minLength={register ? 12 : undefined} hint={register ? 'At least 12 characters.' : undefined} {...bind('password')} />
      {register && <Field label="Confirm password" password autoComplete="new-password" placeholder="Re-enter your password" required maxLength={72} {...bind('confirmPassword')} />}
      <Button type="submit" busy={busy} className="w-full">{busy ? 'Please wait…' : register ? 'Create account' : 'Continue'} {!busy && <ArrowRight size={17} />}</Button>
    </form>
    <p className="auth-switch">{register ? 'Already registered?' : 'New voter?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
    {!register && <p className="quiet-note">Administrators and voters use the same sign-in page.</p>}
  </AuthLayout>
}
