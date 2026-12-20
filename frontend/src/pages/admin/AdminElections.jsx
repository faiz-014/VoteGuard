import { useCallback,useState } from 'react'
import { useNavigate,useParams } from 'react-router-dom'
import { Plus, ArrowRight, CalendarDays, Pencil, Users, BarChart3, UserRound, Trash2, CheckCircle2, Clock3, Vote } from 'lucide-react'
import { adminApi } from '../../services/adminApi.js'
import { useResource } from '../../hooks/useResource.js'
import { useAdminMutation } from '../../hooks/useAdminMutation.js'
import { initialElection,electionForm,electionPayload,lifecycle } from '../../admin/adminPolicy.js'
import { formatDate, validId, STATUS_LABELS } from '../../voter/electionPolicy.js'
import { Alert,Button,Field,LinkButton } from '../../components/ui.jsx'
import { AdminBack,AdminFeedback,ConfirmAction,DataState,ElectionBadge,EmptyState,Metric,PageHeading,RefreshButton,SearchBox,TextArea,TurnoutMeter } from '../../components/adminUi.jsx'
import { ElectionCountdown,useNow } from '../../components/voterUi.jsx'

export default function AdminElections() {
  const resource=useResource(adminApi.elections), [search,setSearch]=useState(''), [status,setStatus]=useState('ALL')
  const list=(resource.data||[]).filter(e=>(status==='ALL'||e.status===status)&&[e.title,e.description].some(v=>String(v??'').toLowerCase().includes(search.trim().toLowerCase())))
  return <>
    <PageHeading title="Election management" subtitle="Create drafts, configure candidates and eligible voters, and manage the lifecycle."><div className="admin-row-actions"><RefreshButton resource={resource}/><LinkButton to="/admin/elections/new"><Plus size={17}/> Create election</LinkButton></div></PageHeading>
    <section className="panel election-controls"><SearchBox value={search} onChange={setSearch} placeholder="Search elections" label="Search elections"/><label className="filter-label">Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="ALL">All elections</option>{Object.entries(STATUS_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></section>
    <DataState resource={resource}>{resource.data&&(list.length?<section className="panel"><p className="list-count">{list.length} elections</p><div className="table-scroll"><table className="data-table admin-election-table"><thead><tr><th>Election</th><th>Status</th><th>Scheduled start</th><th>Scheduled end</th><th>Manage</th></tr></thead><tbody>{list.map(e=><tr key={e.id}><td><strong>{e.title}</strong><small>{e.description}</small></td><td><ElectionBadge status={e.status}/></td><td>{formatDate(e.startAt)}</td><td>{formatDate(e.endAt)}</td><td><LinkButton variant="secondary" to={'/admin/elections/'+e.id}>Open <ArrowRight size={15}/></LinkButton></td></tr>)}</tbody></table></div></section>:<EmptyState title="No matching elections" message={resource.data.length?'Try another search or status.':'Create your first draft election.'} action={!resource.data.length&&<LinkButton to="/admin/elections/new">Create election</LinkButton>}/>)}</DataState>
  </>
}

export function CreateElection() { return <ElectionEditor key="new"/> }
export function EditElection() {
  const {id}=useParams()
  return validId(id)?<EditElectionInner id={id} key={id}/>:<InvalidElection/>
}
function EditElectionInner({id}) {
  const load=useCallback(signal=>adminApi.election(id,signal),[id]), resource=useResource(load)
  return <><AdminBack id={id}/><DataState resource={resource}>{resource.data&&(resource.data.status==='DRAFT'?<ElectionEditor election={resource.data} key={id}/>:<section className="panel"><Alert>Only draft elections can be edited. Return an upcoming election to draft before editing.</Alert><AdminBack id={id}/></section>)}</DataState></>
}
function ElectionEditor({election}) {
  const nav=useNavigate(), mutation=useAdminMutation()
  const [form,setForm]=useState(()=>election?electionForm(election):initialElection()), [errors,setErrors]=useState({}), [uncertain,setUncertain]=useState(false)
  function change(key,value){setForm(old=>({...old,[key]:value}));setErrors(old=>({...old,[key]:undefined}))}
  async function save(event){
    event.preventDefault()
    const result=electionPayload(form)
    if(result.errors){setErrors(result.errors);return}
    setErrors({})
    await mutation.execute(()=>election?adminApi.update(election.id,result.payload):adminApi.create(result.payload),election?'Election updated.':'Draft created.',
      saved=>nav('/admin/elections/'+saved.id,{replace:true}),error=>{
        if(!error.status||error.status>=500)setUncertain(true)
        if(error.fields)setErrors(error.fields)
      })
  }
  return <>
    {!election&&<AdminBack/>}
    <PageHeading title={election?'Edit draft election':'Create draft election'} subtitle="The draft is private until scheduled."/>
    <section className="panel admin-form-panel">
      <AdminFeedback mutation={mutation}/>
      {uncertain&&<Alert tone="info">Check the election list before submitting again. The previous operation may have succeeded.</Alert>}
      <form className="form-stack" onSubmit={save}>
        <Field label="Election title" name="title" value={form.title} onChange={e=>change('title',e.target.value)} placeholder="Student Council Election" required maxLength={160} error={errors.title} disabled={mutation.busy||uncertain}/>
        <TextArea label="Description" name="description" value={form.description} onChange={e=>change('description',e.target.value)} required maxLength={2000} rows={5} error={errors.description} disabled={mutation.busy||uncertain}/>
        <div className="admin-fields-grid">
          <Field label="Start date and time" name="startAt" type="datetime-local" value={form.startAt} onChange={e=>change('startAt',e.target.value)} required error={errors.startAt} disabled={mutation.busy||uncertain}/>
          <Field label="End date and time" name="endAt" type="datetime-local" value={form.endAt} onChange={e=>change('endAt',e.target.value)} required error={errors.endAt} disabled={mutation.busy||uncertain}/>
        </div>
        <p className="quiet-note">Times use your computer's local time and are sent to the server as UTC. Use a future start and a later end. You can adjust the dates while the election is a draft.</p>
        <div className="dialog-actions"><LinkButton variant="secondary" to={election?'/admin/elections/'+election.id:'/admin/elections'}>Cancel</LinkButton><Button type="submit" busy={mutation.busy} disabled={uncertain}>{election?'Save changes':'Create draft'}</Button></div>
      </form>
    </section>
  </>
}
export function InvalidElection(){return <section className="panel"><Alert>Invalid election ID.</Alert><LinkButton to="/admin/elections">All elections</LinkButton></section>}
export function ElectionWorkspace(){
  const {id}=useParams()
  return validId(id)?<ElectionWorkspaceInner id={id} key={id}/>:<InvalidElection/>
}
const actionCopy={
  schedule:{title:'Schedule this election?',text:'The election will become available to its eligible voters at the scheduled start. Candidate and eligibility edits are locked after scheduling.',label:'Schedule election'},
  unschedule:{title:'Return to draft?',text:'The upcoming election will be hidden from voters until scheduled again. You can edit dates, candidates and eligibility.',label:'Return to draft'},
  close:{title:'Close voting now?',text:'This ends voting immediately, before the scheduled end if applicable. Voting cannot be reopened.',label:'Close voting',danger:true},
  delete:{title:'Delete this draft?',text:'The draft election, candidate records and eligibility assignments will be permanently deleted. This cannot be undone.',label:'Delete draft',danger:true},
}
function ElectionWorkspaceInner({id}){
  const load=useCallback(signal=>adminApi.statistics(id,signal),[id]), resource=useResource(load)
  const mutation=useAdminMutation(), [action,setAction]=useState(null), nav=useNavigate(), now=useNow()
  const stats=resource.data, election=stats?.election, permissions=election?lifecycle(election,stats,now):null
  async function apply(){
    if(!action)return
    const name=action
    await mutation.execute(()=>adminApi[name](id),name==='delete'?'Draft deleted.':'Election status updated.',()=>name==='delete'?nav('/admin/elections',{replace:true}):resource.refresh(),resource.refresh)
    setAction(null)
  }
  return <>
    <AdminBack/><PageHeading title={election?.title||'Election management'} subtitle="Configure and manage this election."><RefreshButton resource={resource}/></PageHeading>
    <AdminFeedback mutation={mutation}/>
    <DataState resource={resource}>{election&&<>
      <section className="panel election-detail-panel">
        <div className="badge-row"><ElectionBadge status={election.status}/></div>
        <p className="detail-description">{election.description}</p><dl className="details-grid"><div><dt>Scheduled start</dt><dd>{formatDate(election.startAt)}</dd></div><div><dt>Scheduled end</dt><dd>{formatDate(election.endAt)}</dd></div></dl><ElectionCountdown election={election} now={now}/>
        <div className="admin-row-actions">
          {permissions.edit&&<LinkButton variant="secondary" to={'/admin/elections/'+id+'/edit'}><Pencil size={16}/> Edit draft</LinkButton>}
          {permissions.schedule&&<Button disabled={mutation.busy} onClick={()=>setAction('schedule')}><CalendarDays size={17}/> Schedule election</Button>}
          {permissions.unschedule&&<Button variant="secondary" disabled={mutation.busy} onClick={()=>setAction('unschedule')}>Return to draft</Button>}
          {permissions.close&&<Button className="btn-danger" disabled={mutation.busy} onClick={()=>setAction('close')}>Close voting</Button>}
          {permissions.review&&<LinkButton to={'/admin/elections/'+id+'/results'}>{permissions.publish?'Review and publish results':'View published results'}</LinkButton>}
          {permissions.delete&&<Button variant="secondary" className="btn-danger-outline" disabled={mutation.busy} onClick={()=>setAction('delete')}><Trash2 size={16}/> Delete draft</Button>}
        </div>
      </section>
      <div className="admin-metrics election-stats-metrics"><Metric icon={UserRound} label="Candidates" value={stats.candidateCount}/><Metric icon={Users} label="Eligible voters" value={stats.eligibleVoters}/><Metric icon={Vote} label="Votes cast" value={stats.votesCast}/><Metric icon={BarChart3} label="Turnout" value={stats.turnoutPercentage+'%'}/></div>
      {election.status==='DRAFT'&&<section className="panel"><h2>Ready to schedule?</h2><div className="readiness-list"><Readiness ok={permissions.readyDate} text="Future start and valid end time"/><Readiness ok={stats.candidateCount>=2} text="At least two candidates"/><Readiness ok={stats.eligibleVoters>=1} text="At least one approved eligible voter"/></div>{!permissions.readyDate&&<Alert tone="info">Edit the draft dates before scheduling.</Alert>}{!permissions.schedule&&<p className="quiet-note">Complete all requirements to enable scheduling.</p>}</section>}
      <div className="admin-workspace-grid">
        <WorkspaceCard icon={UserRound} title="Candidates" description={permissions.edit?'Add, edit, delete or upload photographs.':'View candidates (locked after scheduling).'} path={'/admin/elections/'+id+'/candidates'} label={permissions.edit?'Manage candidates':'View candidates'}/>
        <WorkspaceCard icon={Users} title="Voter eligibility" description={permissions.edit?'Assign approved voters who may participate.':'Review the assigned voters.'} path={'/admin/elections/'+id+'/eligibility'} label={permissions.edit?'Assign eligible voters':'View eligibility'}/>
        <WorkspaceCard icon={BarChart3} title="Turnout statistics" description="View eligible voter count and recorded participation." path={'/admin/elections/'+id+'/statistics'} label="View statistics"/>
        {permissions.review&&<WorkspaceCard icon={CheckCircle2} title="Final results" description={permissions.publish?'Review aggregate totals before publishing.':'View the published final results.'} path={'/admin/elections/'+id+'/results'} label="Review results"/>}
      </div>
    </>}</DataState>
    {action&&<ConfirmAction title={actionCopy[action].title} confirmLabel={actionCopy[action].label} danger={actionCopy[action].danger} busy={mutation.busy} onCancel={()=>setAction(null)} onConfirm={apply}><p>{actionCopy[action].text}</p></ConfirmAction>}
  </>
}
function Readiness({ok,text}){const Icon=ok?CheckCircle2:Clock3;return <div className={ok?'ready':'not-ready'}><Icon size={19}/><span>{text}</span><small>{ok?'Ready':'Required'}</small></div>}
function WorkspaceCard({icon:Icon,title,description,path,label}){
  return <article className="panel workspace-card"><span className="soft-icon"><Icon size={23}/></span><h2>{title}</h2><p>{description}</p><LinkButton variant="secondary" to={path}>{label}<ArrowRight size={16}/></LinkButton></article>
}
