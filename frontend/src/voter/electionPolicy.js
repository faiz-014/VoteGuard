export const STATUS_LABELS = {
  DRAFT: 'Draft', UPCOMING: 'Upcoming', ACTIVE: 'Active', COMPLETED: 'Completed', RESULTS_PUBLISHED: 'Results published',
}
export function validId(id) {
  const value = String(id ?? '')
  return /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value))
}
export function canCast(election, hasVoted, now = Date.now()) {
  const end = Date.parse(election?.endAt)
  return election?.status === 'ACTIVE' && hasVoted === false && Number.isFinite(end) && end > now
}
export function electionAction(item) {
  const { election, hasVoted } = item
  if (election.status === 'RESULTS_PUBLISHED') return { label: 'View results', path: '/voter/results/' + election.id }
  if (hasVoted) return { label: 'View details', path: '/voter/elections/' + election.id }
  return { label: election.status === 'ACTIVE' ? 'Open ballot' : 'View election', path: '/voter/elections/' + election.id }
}
export function filterElections(items, status, search = '') {
  const term = search.trim().toLowerCase()
  return items.filter(({ election }) =>
    (status === 'ALL' || election.status === status) &&
    (!term || [election.title, election.description].some(value => String(value ?? '').toLowerCase().includes(term))))
}
export function formatDate(value) {
  const date = new Date(value)
  return value && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(date) : 'Unavailable'
}
export function countdownLabel(value, now = Date.now()) {
  const end = Date.parse(value)
  if (!Number.isFinite(end)) return 'Unavailable'
  const seconds = Math.max(0, Math.ceil((end - now) / 1000))
  if (!seconds) return 'Time reached'
  const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600)
  const minutes = Math.floor(seconds % 3600 / 60), remaining = seconds % 60
  return [days && days + 'd', (hours || days) && hours + 'h', minutes + 'm', remaining + 's'].filter(Boolean).join(' ')
}
export function photoEndpoint(candidateId, path) {
  return validId(candidateId) && path === '/api/candidates/' + candidateId + '/photo'
    ? '/candidates/' + candidateId + '/photo' : null
}
export function resultOutcome(data) {
  const leaders = data.candidates.filter(row => data.leadingCandidateIds.includes(row.candidateId))
  if (data.outcome === 'NO_VOTES') return { title: 'No votes cast', names: [] }
  if (data.outcome === 'TIE') return { title: 'Tie', names: leaders.map(row => row.fullName) }
  if (data.outcome === 'WINNER') return { title: 'Winner', names: leaders.map(row => row.fullName) }
  return { title: 'Outcome unavailable', names: [] }
}
export function isReceiptFor(receipt, id) {
  return receipt?.voted === true && String(receipt.electionId) === String(id) && Number.isFinite(Date.parse(receipt.votedAt))
}
