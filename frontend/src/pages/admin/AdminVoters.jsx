import { useState } from 'react'
import { adminApi } from '../../services/adminApi.js'
import { useResource } from '../../hooks/useResource.js'
import { useAdminMutation } from '../../hooks/useAdminMutation.js'
import { canDecide,voterMatches } from '../../admin/adminPolicy.js'
import { Button,StatusPill } from '../../components/ui.jsx'
import { PageHeading,DataState,RefreshButton,EmptyState,SearchBox,AdminFeedback,ConfirmAction } from '../../components/adminUi.jsx'

export default function AdminVoters() {
  const resource=useResource(adminApi.voters), mutation=useAdminMutation()
  const [search,setSearch]=useState(''), [status,setStatus]=useState('ALL'), [decision,setDecision]=useState(null)
  async function decide() {
    if(!decision||!canDecide(decision.voter,decision.status))return
    await mutation.execute(()=>adminApi.decideVoter(decision.voter.id,decision.status),'Voter registration decision saved.',resource.refresh,resource.refresh)
    setDecision(null)
  }
  const filtered=voterMatches(resource.data||[],status,search)
  return <>
    <PageHeading title="Voter management" subtitle="Review registered voters and finalize registration decisions."><RefreshButton resource={resource}/></PageHeading>
    <AdminFeedback mutation={mutation}/>
    <section className="panel election-controls"><SearchBox value={search} onChange={setSearch} placeholder="Search name, email or student ID" label="Search voters"/><label className="filter-label">Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="ALL">All voters</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label></section>
    <p className="quiet-note admin-note">Approval requires enrolled two-factor authentication. Once approved or rejected, a registration decision is final.</p>
    <DataState resource={resource}>{resource.data&&(filtered.length ? <section className="panel"><p className="list-count">{filtered.length} voters</p><div className="table-scroll"><table className="data-table voter-admin-table"><thead><tr><th>Voter</th><th>Student ID</th><th>2FA</th><th>Approval</th><th>Actions</th></tr></thead><tbody>{filtered.map(voter=>
      <tr key={voter.id}><td><strong>{voter.fullName}</strong><small>{voter.email}</small></td><td>{voter.studentId}</td><td><span className={'status-pill '+(voter.twoFactorEnabled?'status-approved':'status-pending')}>{voter.twoFactorEnabled?'Enabled':'Not enrolled'}</span></td><td><StatusPill status={voter.approvalStatus}/></td>
        <td>{voter.approvalStatus==='PENDING'? <div className="admin-row-actions"><Button disabled={!canDecide(voter,'APPROVED')||mutation.busy} onClick={()=>setDecision({voter,status:'APPROVED'})}>Approve</Button><Button variant="secondary" disabled={!canDecide(voter,'REJECTED')||mutation.busy} onClick={()=>setDecision({voter,status:'REJECTED'})}>Reject</Button></div>:<span className="quiet-note">Finalized</span>}</td></tr>)}</tbody></table></div></section>:<EmptyState title="No matching voters" message={resource.data.length?'Try a different filter or search.':'Voter registrations will appear here.'}/>)}</DataState>
    {decision&&<ConfirmAction title={decision.status==='APPROVED'?'Approve registration?':'Reject registration?'} danger={decision.status==='REJECTED'} confirmLabel={decision.status==='APPROVED'?'Approve voter':'Reject voter'} busy={mutation.busy} onCancel={()=>setDecision(null)} onConfirm={decide}><p>{decision.voter.fullName} ({decision.voter.email})</p><p>This registration decision is final. Confirm only after verifying the voter's identity.</p></ConfirmAction>}
  </>
}
