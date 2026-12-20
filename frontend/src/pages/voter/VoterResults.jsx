import { useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { ArrowLeft, Trophy, Users, Vote, Percent } from 'lucide-react'
import { BarChart, Bar, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { voterApi } from '../../services/voterApi.js'
import { useResource } from '../../hooks/useResource.js'
import { validId, resultOutcome, formatDate } from '../../voter/electionPolicy.js'
import { Alert, LinkButton } from '../../components/ui.jsx'
import { CandidateAvatar, DataState, ElectionBadge, ElectionGrid, PageHeading, RefreshButton, useNow } from '../../components/voterUi.jsx'

export default function ResultsList() {
  const resource = useResource(voterApi.elections)
  const now = useNow()
  return <>
    <PageHeading title="Published results" subtitle="Only results published by the administrator are shown."><RefreshButton resource={resource} /></PageHeading>
    <DataState resource={resource}>{resource.data && <ElectionGrid items={resource.data.filter(item => item.election.status === 'RESULTS_PUBLISHED')} now={now} emptyTitle="No published results" emptyMessage="Results will appear here after an eligible election has been completed and its results released." />}</DataState>
  </>
}
export function ResultDetail() {
  const { id } = useParams()
  return validId(id) ? <ResultDetailInner key={id} id={id} /> : <section className="panel"><Alert>Invalid election ID.</Alert><LinkButton to="/voter/results">Back to results</LinkButton></section>
}
function ResultDetailInner({ id }) {
  const load = useCallback(signal => voterApi.results(id, signal), [id])
  const resource = useResource(load)
  return <>
    <LinkButton variant="text" to="/voter/results"><ArrowLeft size={16} /> Published results</LinkButton>
    <PageHeading title={resource.data?.election.title || 'Election results'} subtitle="Official results released by the administrator."><RefreshButton resource={resource} /></PageHeading>
    <DataState resource={resource}>{resource.data && <ResultContent data={resource.data} />}</DataState>
    {resource.error && <LinkButton variant="secondary" to={'/voter/elections/' + id}>View election details</LinkButton>}
  </>
}
const palette = ['#10213c', '#087d62', '#377ba6', '#ba8422', '#7464ac', '#278d99', '#a75263', '#667b91']
const number = n => Number(n).toLocaleString()
const percent = n => Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%'
function ResultMetric({ label, value, icon: Icon }) {
  return <article className="voter-metric"><span className="soft-icon"><Icon size={24} /></span><div><span>{label}</span><strong>{value}</strong></div></article>
}
export function ResultContent({ data }) {
  const outcome = resultOutcome(data)
  const color = index => palette[index % palette.length]
  return <>
    <div className="result-winner"><span className="winner-icon"><Trophy size={32} strokeWidth={1.7} /></span><div><div className="badge-row"><ElectionBadge status={data.election.status} /></div><h2>{outcome.title}</h2>{outcome.names.length > 0 && <p className="winner-names">{outcome.names.join(' · ')}</p>}<p>Scheduled end: {formatDate(data.election.endAt)}</p></div></div>
    <div className="voter-metrics result-metrics">
      <ResultMetric label="Eligible voters" value={number(data.eligibleVoters)} icon={Users} />
      <ResultMetric label="Total votes cast" value={number(data.totalVotes)} icon={Vote} />
      <ResultMetric label="Turnout" value={percent(data.turnoutPercentage)} icon={Percent} />
    </div>
    {data.totalVotes > 0 ? <section className="results-charts">
      <article className="panel chart-panel"><h2>Votes by candidate</h2><p>Final ballot totals</p>
        <div className="bar-chart-scroll"><div style={{ height: Math.max(230, data.candidates.length * 45 + 45) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.candidates} layout="vertical" margin={{ top: 15, right: 18, bottom: 5, left: 4 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="fullName" width={114} tick={{ fontSize: 11 }} />
              <Tooltip formatter={value => [number(value), 'Votes']} />
              <Bar dataKey="votes" radius={[0, 4, 4, 0]}>{data.candidates.map((candidate, i) => <Cell key={candidate.candidateId} fill={color(i)} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div></div>
      </article>
      <article className="panel chart-panel"><h2>Vote share</h2><p>Percentage of recorded ballots</p><div className="pie-chart"><ResponsiveContainer width="100%" height="100%">
        <PieChart><Pie data={data.candidates} dataKey="votes" nameKey="fullName" innerRadius="49%" outerRadius="79%" paddingAngle={1}>
          {data.candidates.map((candidate, i) => <Cell key={candidate.candidateId} fill={color(i)} />)}
        </Pie><Tooltip formatter={value => [number(value), 'Votes']} /></PieChart>
      </ResponsiveContainer></div>
        <div className="chart-key">{data.candidates.map((candidate, i) => <div key={candidate.candidateId}><span style={{ backgroundColor: color(i) }} /><span>{candidate.fullName}</span><strong>{percent(candidate.percentage)}</strong></div>)}</div>
      </article>
    </section> : <Alert tone="info">No ballots were recorded. Candidate totals are shown below; a vote-share chart is not applicable.</Alert>}
    <section className="panel"><div className="voter-section-head"><div><h2>Candidate results</h2><p>Total votes and share calculated by the backend.</p></div></div><div className="table-scroll"><table className="data-table result-table"><thead><tr><th>Candidate</th><th>Votes</th><th>Vote share</th></tr></thead>
      <tbody>{data.candidates.map((candidate, i) => <tr key={candidate.candidateId}><td><div className="table-candidate"><CandidateAvatar candidate={candidate} size="small" /><div><strong>{candidate.fullName}</strong><small>{candidate.designation}</small></div></div>{data.leadingCandidateIds.includes(candidate.candidateId) && <span className="status-pill status-approved">{data.outcome === 'TIE' ? 'Joint leader' : 'Winner'}</span>}</td><td>{number(candidate.votes)}</td><td><div className="share-cell"><span>{percent(candidate.percentage)}</span><span className="share-track"><span style={{ width: Math.max(0, Math.min(100, candidate.percentage)) + '%', background: color(i) }} /></span></div></td></tr>)}</tbody>
    </table></div></section>
  </>
}
