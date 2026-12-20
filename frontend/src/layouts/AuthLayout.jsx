import { BadgeCheck, KeyRound, ShieldCheck, Smartphone } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function AuthLayout({ title, description, children, wide = false, showBack = true }) {
  return <div className={'auth-layout' + (wide ? ' auth-layout-wide' : '')}>
    <aside className="auth-aside">
      <div className="aside-mark"><ShieldCheck size={30} aria-hidden="true" /></div>
      <h2>Protect your vote.<br />Start with your identity.</h2>
      <p>VoteGuard uses two-factor authentication and institutional approval before granting voting access.</p>
      <div className="aside-features">
        <div><KeyRound size={21} /><span><strong>Account credentials</strong><small>Your email and password</small></span></div>
        <div><Smartphone size={21} /><span><strong>Authenticator verification</strong><small>A six-digit code from your phone</small></span></div>
        <div><BadgeCheck size={21} /><span><strong>Approved access</strong><small>Only eligible voters can participate</small></span></div>
      </div>
      <small className="aside-footer">Do not share your password, OTP or recovery codes.</small>
    </aside>
    <section className="auth-card">
      {showBack && <Link className="back-link" to="/">Back to home</Link>}
      <h1>{title}</h1><p className="page-subtitle">{description}</p>
      {children}
    </section>
  </div>
}
