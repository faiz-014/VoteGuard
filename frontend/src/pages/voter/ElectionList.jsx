import { useState } from 'react'
import { Search } from 'lucide-react'
import { voterApi } from '../../services/voterApi.js'
import { useResource } from '../../hooks/useResource.js'
import { filterElections, STATUS_LABELS } from '../../voter/electionPolicy.js'
import { DataState, ElectionGrid, PageHeading, RefreshButton, useNow } from '../../components/voterUi.jsx'
const statuses = ['ALL', 'ACTIVE', 'UPCOMING', 'COMPLETED', 'RESULTS_PUBLISHED']

export default function ElectionList() {
  const resource = useResource(voterApi.elections)
  const [status, setStatus] = useState('ALL')
  const [search, setSearch] = useState('')
  const now = useNow()
  return <>
    <PageHeading title="Elections" subtitle="Browse elections for which you are eligible."><RefreshButton resource={resource} /></PageHeading>
    <section className="panel election-controls">
      <label className="search-box"><Search size={19} aria-hidden="true" /><input type="search" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search elections" placeholder="Search by title or description" /></label>
      <label className="filter-label">Status<select value={status} onChange={e => setStatus(e.target.value)}>{statuses.map(value => <option key={value} value={value}>{value === 'ALL' ? 'All elections' : STATUS_LABELS[value]}</option>)}</select></label>
    </section>
    <DataState resource={resource}>{resource.data && (() => {
      const filtered = filterElections(resource.data, status, search)
      return <><p className="list-count">{filtered.length} {filtered.length === 1 ? 'election' : 'elections'}</p><ElectionGrid items={filtered} now={now} emptyTitle="No matching elections" emptyMessage={resource.data.length ? 'Try another search or filter.' : 'You are not assigned to any scheduled elections yet.'} /></>
    })()}</DataState>
  </>
}
