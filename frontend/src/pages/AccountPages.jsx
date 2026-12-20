import { useState } from 'react'
import { Clock3, RefreshCw, ShieldCheck, UserRound, XCircle } from 'lucide-react'
import { useAuth } from '../auth/AuthContext.jsx'
import { Alert, Button, StatusPill, LinkButton } from '../components/ui.jsx'
import { friendlyError } from '../services/api.js'
import { homeFor } from '../auth/policy.js'

function useProfileRefresh() {
  const { refreshProfile } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState(false)
  async function refresh() {
    setBusy(true); setError(''); setUpdated(false)
    try { if (await refreshProfile()) setUpdated(true) }
    catch (e) { setError(friendlyError(e).message) }
    finally { setBusy(false) }
  }
  return { busy, error, updated, refresh }
}
function Profile({ user }) {
  return <section className="panel">
    <div className="panel-heading"><span className="soft-icon"><UserRound size={22} /></span><div><h2>Account details</h2><p>Information returned by VoteGuard.</p></div></div>
    <dl className="details-grid">
      <div><dt>Full name</dt><dd>{user.fullName}</dd></div>
      <div><dt>Email address</dt><dd>{user.email}</dd></div>
      {user.studentId && <div><dt>Student ID</dt><dd>{user.studentId}</dd></div>}
      <div><dt>Account type</dt><dd>{user.role === 'ADMIN' ? 'Administrator' : 'Voter'}</dd></div>
      <div><dt>Approval status</dt><dd><StatusPill status={user.approvalStatus} /></dd></div>
    </dl>
  </section>
}
export function ApprovalPage() {
  const { user } = useAuth()
  const { busy, error, updated, refresh } = useProfileRefresh()
  const rejected = user.approvalStatus === 'REJECTED'
  const Icon = rejected ? XCircle : Clock3
  return <>
    <div className="dashboard-heading"><div><h1>Account approval status</h1><p>Check your registration before participating in elections.</p></div></div>
    <div className="panel approval-panel">
      <span className={'approval-icon' + (rejected ? ' rejected' : '')}><Icon size={32} /></span>
      <StatusPill status={user.approvalStatus} />
      <h2>{rejected ? 'Registration rejected' : 'Awaiting administrator approval'}</h2>
      <p>{rejected ? 'Your account is not permitted to vote. Contact your institution’s election administrator for assistance.' : 'Your account is registered and two-factor authentication is enabled. An administrator must approve your registration before you can participate.'}</p>
      <Button busy={busy} onClick={refresh}><RefreshCw size={17} /> Check approval status</Button>
      <Alert>{error}</Alert>{updated && <Alert tone="info">Current status: {user.approvalStatus === 'PENDING' ? 'Awaiting approval' : user.approvalStatus}.</Alert>}
    </div>
    <Profile user={user} />
  </>
}

export function NotAllowedPage({ notFound = false }) {
  const { user } = useAuth()
  return <section className="simple-state">
    <span className="soft-icon"><ShieldCheck size={32} /></span>
    <h1>{notFound ? 'Page not found' : 'Access denied'}</h1>
    <p>{notFound ? 'This page does not exist.' : 'Your current account is not permitted to open this page.'}</p>
    <LinkButton to={user ? (homeFor(user) === '/unauthorized' ? '/' : homeFor(user)) : '/login'}>{user ? 'Back to my account' : 'Sign in'}</LinkButton>
  </section>
}
