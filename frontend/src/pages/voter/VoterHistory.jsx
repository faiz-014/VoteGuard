import { CheckCircle2, ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { voterApi } from '../../services/voterApi.js'
import { useResource } from '../../hooks/useResource.js'
import { formatDate, validId } from '../../voter/electionPolicy.js'
import { Alert, LinkButton } from '../../components/ui.jsx'
import { DataState, EmptyState, PageHeading, RefreshButton } from '../../components/voterUi.jsx'

export default function VoterHistory() {
  const resource = useResource(voterApi.history)
  return <>
    <PageHeading title="Voting history" subtitle="View recorded participation. Your candidate choices are not displayed."><RefreshButton resource={resource} /></PageHeading>
    <DataState resource={resource}>{resource.data && (resource.data.length ? <section className="panel history-panel">
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Election</th><th>Recorded at</th><th>Status</th><th><span className="sr-only">Receipt</span></th></tr></thead><tbody>
        {resource.data.map(row => <tr key={row.electionId}><td>{row.electionTitle}</td><td>{formatDate(row.votedAt)}</td><td><span className="status-pill status-approved">Recorded</span></td><td><LinkButton variant="secondary" to={'/voter/elections/' + row.electionId + '/receipt'}>View receipt</LinkButton></td></tr>)}
      </tbody></table></div></section> : <EmptyState title="No voting history" message="Your recorded participation will be listed here." action={<LinkButton to="/voter/elections">Browse elections <ArrowRight size={16} /></LinkButton>} />)}</DataState>
  </>
}
export function VoteReceiptPage() {
  const { id } = useParams()
  return validId(id) ? <ReceiptInner key={id} id={id} /> : <section className="panel"><Alert>Invalid election ID.</Alert><LinkButton to="/voter/history">Back to history</LinkButton></section>
}
function ReceiptInner({ id }) {
  const resource = useResource(voterApi.history)
  const receipt = resource.data?.find(row => String(row.electionId) === id)
  return <>
    <LinkButton variant="text" to="/voter/history"><ArrowLeft size={16} /> Voting history</LinkButton>
    <PageHeading title="Voting receipt" subtitle="Your participation record is verified from the backend."><RefreshButton resource={resource} /></PageHeading>
    <DataState resource={resource}>{resource.data && (receipt ? <section className="panel receipt-panel">
      <span className="receipt-icon"><CheckCircle2 size={44} strokeWidth={1.7} /></span>
      <h2>Vote successfully recorded</h2><p>Your participation in this election has been confirmed.</p>
      <dl className="receipt-details"><div><dt>Election</dt><dd>{receipt.electionTitle}</dd></div><div><dt>Recorded at</dt><dd>{formatDate(receipt.votedAt)}</dd></div><div><dt>Status</dt><dd><span className="status-pill status-approved">Recorded</span></dd></div></dl>
      <div className="receipt-note"><ShieldCheck size={20} /><p>This receipt confirms participation only. It does not contain your selected candidate or ballot ID.</p></div>
      <div className="dialog-actions"><LinkButton variant="secondary" to="/voter/history">Voting history</LinkButton><LinkButton to="/voter/elections">Back to elections</LinkButton></div>
    </section> : <EmptyState title="No participation record found" message="A vote has not been confirmed for this election. Refresh or return to the election details." action={<LinkButton to={'/voter/elections/' + id}>Open election</LinkButton>} />)}</DataState>
  </>
}
