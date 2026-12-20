import { useCallback,useState } from 'react'
import { useParams } from 'react-router-dom'
import { ArrowRight,Users,Vote,Percent,UserRound } from 'lucide-react'
import { adminApi } from '../../services/adminApi.js'
import { validId,formatDate } from '../../voter/electionPolicy.js'
import { useResource } from '../../hooks/useResource.js'
import { useAdminMutation } from '../../hooks/useAdminMutation.js'
import { Alert,Button,LinkButton } from '../../components/ui.jsx'
import { AdminBack,AdminFeedback,ConfirmAction,DataState,ElectionBadge,EmptyState,Metric,PageHeading,RefreshButton,TurnoutMeter } from '../../components/adminUi.jsx'
import { ResultContent } from '../voter/VoterResults.jsx'
import { InvalidElection } from './AdminElections.jsx'

export function AdminResultsList(){
  const resource=useResource(adminApi.elections)
  const rows=(resource.data||[]).filter(e=>['COMPLETED','RESULTS_PUBLISHED'].includes(e.status))
  return <>
    <PageHeading title="Results management" subtitle="Review completed elections and release final results."><RefreshButton resource={resource}/></PageHeading>
    <DataState resource={resource}>{resource.data&&(rows.length?<section className="panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>Election</th><th>Status</th><th>Scheduled end</th><th>Results</th></tr></thead><tbody>{rows.map(e=><tr key={e.id}><td>{e.title}</td><td><ElectionBadge status={e.status}/></td><td>{formatDate(e.endAt)}</td><td><LinkButton variant="secondary" to={'/admin/elections/'+e.id+'/results'}>{e.status==='COMPLETED'?'Review results':'View results'}<ArrowRight size={15}/></LinkButton></td></tr>)}</tbody></table></div></section>:<EmptyState title="No completed elections" message="Results can be reviewed only after voting has ended." action={<LinkButton to="/admin/elections">Manage elections</LinkButton>}/>)}</DataState>
  </>
}
export function AdminResultDetail(){
  const {id}=useParams()
  return validId(id)?<AdminResultInner key={id} id={id}/>:<InvalidElection/>
}
function AdminResultInner({id}){
  const load=useCallback(signal=>adminApi.results(id,signal),[id]),resource=useResource(load),mutation=useAdminMutation()
  const [confirm,setConfirm]=useState(false), canPublish=resource.data?.election.status==='COMPLETED'
  async function publish(){
    await mutation.execute(()=>adminApi.publish(id),'Final results published. Eligible voters can now view them.',resource.refresh,resource.refresh)
    setConfirm(false)
  }
  return <>
    <AdminBack id={id}/><PageHeading title={resource.data?.election.title||'Final results'} subtitle="Review the aggregate result calculated by the server."><div className="admin-row-actions"><RefreshButton resource={resource}/>{canPublish&&<Button disabled={mutation.busy} onClick={()=>setConfirm(true)}>Publish results</Button>}</div></PageHeading>
    <AdminFeedback mutation={mutation}/>
    <DataState resource={resource}>{resource.data&&<>
      <Alert tone="info">{canPublish?'Administrator review only. Voters cannot see these results until you publish them.':'Results have been published and are available to eligible voters.'}</Alert>
      <ResultContent data={resource.data}/>
    </>}</DataState>
    {confirm&&<ConfirmAction title="Publish final results?" confirmLabel="Publish results" busy={mutation.busy} onCancel={()=>setConfirm(false)} onConfirm={publish}><p>Publish the final aggregate results for {resource.data?.election.title}. Eligible voters will be able to see candidate totals and the outcome. Publication cannot be undone.</p></ConfirmAction>}
  </>
}
export function AdminStatistics(){
  const {id}=useParams()
  return validId(id)?<StatsInner key={id} id={id}/>:<InvalidElection/>
}
function StatsInner({id}){
  const load=useCallback(signal=>adminApi.statistics(id,signal),[id]),resource=useResource(load)
  const data=resource.data
  return <>
    <AdminBack id={id}/><PageHeading title="Election turnout statistics" subtitle={data?.election.title||'View recorded participation.'}><RefreshButton resource={resource}/></PageHeading>
    <DataState resource={resource}>{data&&<>
      <div className="admin-context"><ElectionBadge status={data.election.status}/><p>Turnout is computed from participation records, not individual candidate choices.</p></div>
      <div className="admin-metrics election-stats-metrics"><Metric label="Eligible voters" icon={Users} value={data.eligibleVoters}/><Metric label="Votes cast" icon={Vote} value={data.votesCast}/><Metric label="Turnout" icon={Percent} value={data.turnoutPercentage+'%'}/><Metric label="Candidates" icon={UserRound} value={data.candidateCount}/></div>
      <section className="panel"><h2>Participation</h2><p>Recorded votes out of eligible voters.</p><div className="statistics-meter"><TurnoutMeter percent={data.turnoutPercentage}/></div><dl className="details-grid"><div><dt>Scheduled opening</dt><dd>{formatDate(data.election.startAt)}</dd></div><div><dt>Scheduled closing</dt><dd>{formatDate(data.election.endAt)}</dd></div></dl></section>
      {['COMPLETED','RESULTS_PUBLISHED'].includes(data.election.status)?<LinkButton to={'/admin/elections/'+id+'/results'}>Review final results</LinkButton>:<Alert tone="info">Candidate vote totals are not available while the election has not completed. Refresh to check current turnout.</Alert>}
    </>}</DataState>
  </>
}
