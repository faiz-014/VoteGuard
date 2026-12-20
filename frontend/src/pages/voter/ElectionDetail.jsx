import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Vote } from 'lucide-react'
import { voterApi } from '../../services/voterApi.js'
import { friendlyError } from '../../services/api.js'
import { useResource } from '../../hooks/useResource.js'
import { canCast, formatDate, isReceiptFor, validId } from '../../voter/electionPolicy.js'
import { Alert, Button, LinkButton } from '../../components/ui.jsx'
import { CandidateCard, ConfirmVoteDialog, DataState, ElectionBadge, ElectionCountdown, EmptyState, PageHeading, ParticipationBadge, RefreshButton, useNow } from '../../components/voterUi.jsx'

export default function ElectionDetail() {
  const { id } = useParams()
  return validId(id) ? <ElectionDetailInner key={id} id={id} /> :
    <section className="panel"><Alert>Invalid election ID.</Alert><LinkButton to="/voter/elections">Back to elections</LinkButton></section>
}
function ElectionDetailInner({ id }) {
  const load = useCallback(signal => voterApi.detail(id, signal), [id])
  const resource = useResource(load)
  const [issue, setIssue] = useState('')
  return <>
    <LinkButton variant="text" to="/voter/elections"><ArrowLeft size={16} /> All elections</LinkButton>
    <PageHeading title={resource.data?.election.title || 'Election details'} subtitle="Review the election and its candidates."><RefreshButton resource={resource} /></PageHeading>
    <Alert>{issue}</Alert>
    <DataState resource={resource}>{resource.data && <ElectionBallot id={id} data={resource.data} onFailed={message => {
      setIssue(message); resource.refresh()
    }} onRefresh={() => { setIssue(''); resource.refresh() }} />}</DataState>
  </>
}

function ElectionBallot({ id, data, onFailed, onRefresh }) {
  const { election, hasVoted, candidates } = data
  const [selected, setSelected] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const mounted = useRef(true)
  const now = useNow()
  const nav = useNavigate()
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const allowed = canCast(election, hasVoted, now)
  const choice = candidates.find(candidate => candidate.id === selected)
  async function cast() {
    if (lock.current || !choice || !canCast(election, hasVoted, Date.now())) return
    lock.current = true
    setBusy(true)
    try {
      // Exactly one request per confirmation. Never retry a mutation automatically.
      const receipt = await voterApi.vote(id, choice.id)
      if (!mounted.current) return
      setSelected(null)
      setConfirm(false)
      if (!isReceiptFor(receipt, id)) {
        onFailed('The server response could not be confirmed. Check your participation before attempting another vote.')
        return
      }
      // Route carries only election ID, never candidate choice or ballot ID.
      nav('/voter/elections/' + id + '/receipt', { replace: true })
    } catch (error) {
      if (!mounted.current) return
      const result = friendlyError(error)
      setSelected(null); setConfirm(false)
      const message = result.code === 'ALREADY_VOTED'
        ? 'A vote is already recorded for this election. View your receipt; no new vote was accepted.'
        : result.code === 'ELECTION_NOT_ACTIVE'
          ? 'The election is not accepting votes. The latest status is being checked.'
          : !result.status || result.status >= 500
            ? 'The submission could not be confirmed. Your election status is being checked. Do not assume a failed connection means no vote was recorded.'
            : result.message
      onFailed(message)
    } finally { lock.current = false; if (mounted.current) setBusy(false) }
  }
  return <>
    <section className="panel election-detail-panel">
      <div className="badge-row"><ElectionBadge status={election.status} />{hasVoted && <ParticipationBadge />}</div>
      <p className="detail-description">{election.description || 'No description provided.'}</p>
      <dl className="details-grid election-detail-dates"><div><dt>Scheduled start</dt><dd>{formatDate(election.startAt)}</dd></div><div><dt>Scheduled end</dt><dd>{formatDate(election.endAt)}</dd></div></dl>
      <ElectionCountdown election={election} now={now} />
      {election.status === 'UPCOMING' && <Alert tone="info">Voting has not started. Refresh the election after its scheduled opening.</Alert>}
      {election.status === 'ACTIVE' && !allowed && !hasVoted && <Alert tone="info">The scheduled voting time has ended. Refresh the election to check its current status.</Alert>}
      {election.status === 'COMPLETED' && <Alert tone="info">Voting is closed. Results will be visible once published by the administrator.</Alert>}
      {election.status === 'RESULTS_PUBLISHED' && <LinkButton to={'/voter/results/' + id} variant="secondary">View published results <ArrowRight size={16} /></LinkButton>}
      {hasVoted && <div className="already-voted"><CheckCircle2 size={24} /><div><strong>Your vote is recorded.</strong><small>You cannot vote again in this election.</small></div><LinkButton to={'/voter/elections/' + id + '/receipt'} variant="secondary">View receipt</LinkButton></div>}
    </section>
    <section className="voter-section">
      <div className="voter-section-head"><div><h2>{allowed ? 'Select one candidate' : 'Candidates'}</h2><p>{allowed ? 'Review candidate information and choose one.' : 'Voting selection is unavailable.'}</p></div></div>
      {candidates.length ? <fieldset className="candidate-fieldset"><legend className="sr-only">Candidates</legend><div className="candidate-grid">{candidates.map(candidate =>
        <CandidateCard key={candidate.id} candidate={candidate} selectable={allowed} selected={selected === candidate.id} disabled={busy} onSelect={() => setSelected(candidate.id)} />
      )}</div></fieldset> : <EmptyState title="No candidates available" message="Candidate information has not been provided." />}
    </section>
    {allowed ? <section className="panel ballot-action"><div><Lock size={21} /><div><strong>{choice ? 'Selected: ' + choice.fullName : 'Choose a candidate to continue'}</strong><p>Your candidate choice is not included in your voting history.</p></div></div><Button disabled={!choice || busy} onClick={() => setConfirm(true)}><Vote size={17} /> Review vote</Button></section> :
      !hasVoted && ['ACTIVE','UPCOMING'].includes(election.status) && <Button variant="secondary" onClick={onRefresh}>Check election status</Button>}
    {confirm && choice && <ConfirmVoteDialog candidate={choice} election={election} allowed={allowed} busy={busy} onCancel={() => setConfirm(false)} onConfirm={cast} />}
  </>
}
