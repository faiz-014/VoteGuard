import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Inbox, LoaderCircle, RefreshCw, UserRound } from 'lucide-react'
import { Alert, Button, LinkButton } from './ui.jsx'
import { electionAction, formatDate, countdownLabel, STATUS_LABELS } from '../voter/electionPolicy.js'
import { candidatePhoto } from '../services/voterApi.js'

export function PageHeading({ title, subtitle, children }) {
  return <div className="dashboard-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{children}</div>
}
export function RefreshButton({ resource }) {
  return <Button variant="secondary" busy={resource.loading} onClick={resource.refresh}><RefreshCw size={17} /> Refresh</Button>
}
export function DataState({ resource, children }) {
  if (resource.loading) return <div className="panel resource-state" role="status"><LoaderCircle className="spinner" size={23} /> Loading…</div>
  if (resource.error) return <section className="panel"><Alert>{resource.error.message}</Alert><Button variant="secondary" onClick={resource.refresh}><RefreshCw size={17} /> Try again</Button></section>
  return children
}
export function EmptyState({ title, message, action }) {
  return <div className="empty-state"><span className="soft-icon"><Inbox size={23} aria-hidden="true" /></span><h3>{title}</h3><p>{message}</p>{action}</div>
}
export function ElectionBadge({ status }) {
  return <span className={'status-pill election-status-' + String(status).toLowerCase()}>{STATUS_LABELS[status] || 'Unknown status'}</span>
}
export function ParticipationBadge() {
  return <span className="status-pill status-approved"><CheckCircle2 size={13} aria-hidden="true" /> Voted</span>
}
export function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  return now
}
export function ElectionCountdown({ election, now }) {
  if (!['ACTIVE', 'UPCOMING'].includes(election.status)) return null
  return <div className="election-countdown"><Clock3 size={16} aria-hidden="true" /><span>{election.status === 'ACTIVE' ? 'Scheduled close' : 'Scheduled opening'}: <strong>{countdownLabel(election.status === 'ACTIVE' ? election.endAt : election.startAt, now)}</strong></span></div>
}
export function ElectionCard({ item, now }) {
  const { election, hasVoted } = item
  const action = electionAction(item)
  return <article className="election-card">
    <div className="election-card-top"><span className="soft-icon"><CalendarDays size={22} aria-hidden="true" /></span><div className="badge-row"><ElectionBadge status={election.status} />{hasVoted && <ParticipationBadge />}</div></div>
    <h3>{election.title}</h3>
    <p className="election-description">{election.description || 'No description provided.'}</p>
    <dl className="election-dates"><div><dt>Opens</dt><dd>{formatDate(election.startAt)}</dd></div><div><dt>Closes</dt><dd>{formatDate(election.endAt)}</dd></div></dl>
    <ElectionCountdown election={election} now={now} />
    <LinkButton variant={election.status === 'ACTIVE' && !hasVoted ? 'primary' : 'secondary'} className="card-action" to={action.path}>{action.label}<ArrowRight size={16} /></LinkButton>
  </article>
}
export function ElectionGrid({ items, now, emptyTitle, emptyMessage }) {
  return items.length ? <div className="elections-grid">{items.map(item => <ElectionCard key={item.election.id} item={item} now={now} />)}</div> :
    <EmptyState title={emptyTitle || 'No elections to show'} message={emptyMessage || 'Check back when an administrator schedules an eligible election.'} />
}

// Photos are actual authenticated PNG uploads. No third-party image URLs, no token in URL.
export function CandidateAvatar({ candidate, size = 'large' }) {
  const id = candidate.id ?? candidate.candidateId
  const [url, setUrl] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    let live = true, objectUrl = null
    setUrl(null)
    if (candidate.photoPath) candidatePhoto(id, candidate.photoPath, controller.signal).then(blob => {
      if (live && blob) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl) }
    }).catch(() => { /* missing photo falls back to a neutral avatar */ })
    return () => { live = false; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [id, candidate.photoPath])
  return <span className={'candidate-avatar candidate-avatar-' + size}>{url ? <img src={url} alt="" onError={() => setUrl(null)} /> : <UserRound size={size === 'small' ? 20 : 35} aria-hidden="true" />}</span>
}
export function CandidateCard({ candidate, selectable, selected, onSelect, disabled }) {
  const card = <>
    <div className="candidate-top"><CandidateAvatar candidate={candidate} /><div><h3>{candidate.fullName}</h3><p>{candidate.designation}</p></div></div>
    <p className="candidate-bio">{candidate.biography || 'No biography provided.'}</p>
  </>
  return selectable ? <label className={'candidate-card selectable' + (selected ? ' selected' : '')}>
    <input className="candidate-radio" type="radio" name="candidate" value={candidate.id} checked={selected} disabled={disabled} onChange={onSelect} />
    {card}<span className="candidate-select">{selected ? 'Selected' : 'Select candidate'}</span>
  </label> : <article className="candidate-card">{card}</article>
}

export function ConfirmVoteDialog({ candidate, election, onCancel, onConfirm, busy, allowed }) {
  const dialog = useRef(null)
  useEffect(() => {
    const el = dialog.current
    if (el && !el.open) el.showModal()
    return () => { if (el?.open) el.close() }
  }, [])
  return <dialog ref={dialog} className="vote-dialog" aria-labelledby="confirm-vote-title"
    onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <form onSubmit={event => { event.preventDefault(); if (!busy && allowed) onConfirm() }}>
      <h2 id="confirm-vote-title">Confirm your vote</h2>
      <p>You are about to cast a vote in <strong>{election.title}</strong>.</p>
      <div className="confirmation-candidate"><CandidateAvatar candidate={candidate} size="small" /><div><strong>{candidate.fullName}</strong><small>{candidate.designation}</small></div></div>
      <Alert tone="info">You can vote only once. After submission, your choice cannot be changed.</Alert>
      {!allowed && <Alert>Voting is no longer available. Cancel and refresh the election.</Alert>}
      <div className="dialog-actions"><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" busy={busy} disabled={!allowed}>Confirm and cast vote</Button></div>
    </form>
  </dialog>
}
