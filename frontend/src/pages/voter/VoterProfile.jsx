import { ShieldCheck, UserRound, Clock3 } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { voterApi } from '../../services/voterApi.js'
import { useResource } from '../../hooks/useResource.js'
import { formatDate } from '../../voter/electionPolicy.js'
import { StatusPill } from '../../components/ui.jsx'
import { DataState, PageHeading, RefreshButton } from '../../components/voterUi.jsx'

export default function VoterProfile() {
  const { expiresAt } = useAuth()
  const resource = useResource(voterApi.profile)
  return <>
    <PageHeading title="My profile" subtitle="Your registered identity and authentication status."><RefreshButton resource={resource} /></PageHeading>
    <DataState resource={resource}>{resource.data && <>
      <section className="panel"><div className="panel-heading"><span className="soft-icon"><UserRound size={23} /></span><div><h2>{resource.data.fullName}</h2><p>Registered voter</p></div></div>
        <dl className="details-grid"><div><dt>Full name</dt><dd>{resource.data.fullName}</dd></div><div><dt>Email address</dt><dd>{resource.data.email}</dd></div><div><dt>Student ID</dt><dd>{resource.data.studentId || 'Not provided'}</dd></div><div><dt>Role</dt><dd>{resource.data.role}</dd></div><div><dt>Approval status</dt><dd><StatusPill status={resource.data.approvalStatus} /></dd></div></dl>
      </section>
      <section className="panel"><div className="panel-heading"><span className="soft-icon"><ShieldCheck size={23} /></span><div><h2>Account security</h2><p>Two-factor authentication and current session.</p></div></div>
        <dl className="details-grid"><div><dt>Authenticator</dt><dd>{resource.data.twoFactorEnabled ? 'Enabled' : 'Not enabled'}</dd></div><div><dt>Session expires</dt><dd><Clock3 size={15} className="inline-icon" />{formatDate(expiresAt)}</dd></div></dl>
      </section>
    </>}</DataState>
  </>
}
