import { Users, UserCheck, Clock3, CalendarDays, CheckCircle2, UserRound, Vote, Plus } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { useResource } from '../../hooks/useResource.js'
import { adminApi } from '../../services/adminApi.js'
import { LinkButton } from '../../components/ui.jsx'
import { PageHeading,DataState,RefreshButton,Metric,AuditTable,EmptyState,ElectionBadge,TurnoutMeter } from '../../components/adminUi.jsx'

export default function AdminDashboard() {
  const {user}=useAuth()
  const resource=useResource(adminApi.dashboard)
  return <>
    <PageHeading title={'Welcome, '+user.fullName} subtitle="Administrator dashboard"><RefreshButton resource={resource}/><LinkButton to="/admin/elections/new"><Plus size={17}/> Create election</LinkButton></PageHeading>
    <DataState resource={resource}>{resource.data&&<DashboardContent data={resource.data}/>}</DataState>
  </>
}
function DashboardContent({data}) {
  const metrics=[
    [Users,'Registered voters',data.registeredVoters],[UserCheck,'Approved voters',data.approvedVoters],[Clock3,'Pending approval',data.pendingVoters],
    [CalendarDays,'Total elections',data.totalElections],[Vote,'Active elections',data.activeElections],[CheckCircle2,'Completed elections',data.completedElections],[UserRound,'Total candidates',data.totalCandidates],
  ]
  return <>
    <div className="admin-metrics">{metrics.map(([icon,label,value])=><Metric key={label} icon={icon} label={label} value={value}/>)}</div>
    <section className="admin-shortcuts"><LinkButton variant="secondary" to="/admin/voters"><UserCheck size={18}/> Manage voter registrations</LinkButton><LinkButton variant="secondary" to="/admin/elections"><CalendarDays size={18}/> Manage elections</LinkButton><LinkButton variant="secondary" to="/admin/results">Review results</LinkButton></section>
    <section className="panel"><div className="voter-section-head"><div><h2>Election turnout</h2><p>Participation only; candidate totals are hidden until voting has ended.</p></div></div>
      {data.turnout.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Election</th><th>Status</th><th>Eligible</th><th>Votes cast</th><th>Turnout</th><th><span className="sr-only">Statistics</span></th></tr></thead><tbody>{data.turnout.map(row=>
        <tr key={row.election.id}><td>{row.election.title}</td><td><ElectionBadge status={row.election.status}/></td><td>{row.eligibleVoters}</td><td>{row.votesCast}</td><td><TurnoutMeter percent={row.turnoutPercentage}/></td><td><LinkButton variant="secondary" to={'/admin/elections/'+row.election.id+'/statistics'}>Statistics</LinkButton></td></tr>)}</tbody></table></div>:
        <EmptyState title="No elections yet" message="Create an election to begin." action={<LinkButton to="/admin/elections/new">Create election</LinkButton>}/>}
    </section>
    <section className="panel"><div className="voter-section-head"><div><h2>Recent activity</h2><p>Recent administrative and authentication audit events.</p></div><LinkButton variant="secondary" to="/admin/audit-logs">All audit logs</LinkButton></div>
      {data.recentActivities.length ? <AuditTable items={data.recentActivities.slice(0,8)}/>:<EmptyState title="No recent activity" message="Recorded system events will appear here."/>}
    </section>
  </>
}
