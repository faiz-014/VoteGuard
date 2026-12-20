import { CalendarCheck, CalendarClock, CheckCircle2, BarChart3, ArrowRight, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { useResource } from '../../hooks/useResource.js'
import { voterApi } from '../../services/voterApi.js'
import { formatDate } from '../../voter/electionPolicy.js'
import { LinkButton, StatusPill } from '../../components/ui.jsx'
import { DataState, ElectionGrid, EmptyState, PageHeading, RefreshButton, useNow } from '../../components/voterUi.jsx'

function Metric({ icon: Icon, label, value }) {
  return <article className="voter-metric"><span className="soft-icon"><Icon size={23} /></span><div><span>{label}</span><strong>{value}</strong></div></article>
}
function OverviewSection({ title, description, link, children }) {
  return <section className="voter-section"><div className="voter-section-head"><div><h2>{title}</h2><p>{description}</p></div>{link && <LinkButton variant="secondary" to={link}>View all <ArrowRight size={15} /></LinkButton>}</div>{children}</section>
}
export default function VoterOverview() {
  const { user } = useAuth()
  const resource = useResource(voterApi.dashboard)
  const now = useNow()
  return <>
    <PageHeading title={'Welcome, ' + user.fullName} subtitle="Your voter dashboard"><RefreshButton resource={resource} /></PageHeading>
    <DataState resource={resource}>{resource.data && <Overview data={resource.data} now={now} />}</DataState>
  </>
}
function Overview({ data, now }) {
  return <>
    <div className="voter-welcome"><div><ShieldCheck size={25} /><div><strong>Your account is approved</strong><p>Participate in elections for which you are eligible.</p></div></div><StatusPill status={data.profile.approvalStatus} /></div>
    <div className="voter-metrics">
      <Metric icon={CalendarCheck} label="Active elections" value={data.active.length} />
      <Metric icon={CalendarClock} label="Upcoming" value={data.upcoming.length} />
      <Metric icon={CheckCircle2} label="Votes cast" value={data.history.length} />
      <Metric icon={BarChart3} label="Published results" value={data.publishedResults.length} />
    </div>
    <OverviewSection title="Active elections" description="Elections currently accepting votes." link="/voter/elections">
      <ElectionGrid items={data.active} now={now} emptyTitle="No active elections" emptyMessage="Your eligible active elections will appear here." />
    </OverviewSection>
    <OverviewSection title="Upcoming elections" description="Prepare for scheduled elections." link="/voter/elections">
      <ElectionGrid items={data.upcoming} now={now} emptyTitle="No upcoming elections" emptyMessage="You do not have any scheduled eligible elections yet." />
    </OverviewSection>
    <OverviewSection title="Completed elections" description="Voting has ended; final results may still be awaiting publication." link="/voter/elections">
      <ElectionGrid items={data.completed.filter(item => item.election.status === 'COMPLETED')} now={now} emptyTitle="No elections awaiting publication" emptyMessage="Completed elections awaiting results will appear here." />
    </OverviewSection>
    <OverviewSection title="Published results" description="View final results released by the administrator." link="/voter/results">
      <ElectionGrid items={data.publishedResults.slice(0, 3)} now={now} emptyTitle="No published results" emptyMessage="Results appear only after an administrator publishes them." />
    </OverviewSection>
    <OverviewSection title="Recent participation" description="Your voting history does not display candidate choices." link="/voter/history">
      {data.history.length ? <div className="panel participation-list">
        {data.history.slice(0, 4).map(row => <div className="participation-row" key={row.electionId}><CheckCircle2 size={21} /><div><strong>{row.electionTitle}</strong><small>{formatDate(row.votedAt)}</small></div><LinkButton to={'/voter/elections/' + row.electionId + '/receipt'} variant="secondary">Receipt</LinkButton></div>)}
      </div> : <EmptyState title="No votes recorded yet" message="Your participation will appear after you cast a vote." />}
    </OverviewSection>
  </>
}
