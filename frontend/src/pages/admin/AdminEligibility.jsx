import { useCallback,useState } from 'react'
import { useParams } from 'react-router-dom'
import { Users,Save,CheckCircle2 } from 'lucide-react'
import { adminApi } from '../../services/adminApi.js'
import { selectionPayload,voterMatches } from '../../admin/adminPolicy.js'
import { validId } from '../../voter/electionPolicy.js'
import { useResource } from '../../hooks/useResource.js'
import { useAdminMutation } from '../../hooks/useAdminMutation.js'
import { Alert,Button,StatusPill } from '../../components/ui.jsx'
import { AdminBack,AdminFeedback,ConfirmAction,DataState,ElectionBadge,EmptyState,PageHeading,RefreshButton,SearchBox } from '../../components/adminUi.jsx'
import { InvalidElection } from './AdminElections.jsx'

export default function AdminEligibility(){
  const {id}=useParams()
  return validId(id)?<EligibilityInner key={id} id={id}/>:<InvalidElection/>
}
function EligibilityInner({id}){
  const load=useCallback(async signal=>{
    const [election,eligibility,voters]=await Promise.all([adminApi.election(id,signal),adminApi.eligibility(id,signal),adminApi.approvedVoters(signal)])
    return {election,eligibility,voters}
  },[id])
  const resource=useResource(load),mutation=useAdminMutation()
  return <>
    <AdminBack id={id}/><PageHeading title="Voter eligibility" subtitle={resource.data?.election.title||'Assign approved voters.'}><RefreshButton resource={resource}/></PageHeading>
    <AdminFeedback mutation={mutation}/>
    <DataState resource={resource}>{resource.data&&<EligibilityForm data={resource.data} mutation={mutation} id={id} refresh={resource.refresh}/>}</DataState>
  </>
}
function EligibilityForm({data,mutation,id,refresh}){
  const {election,eligibility,voters}=data, draft=election.status==='DRAFT'
  const [selected,setSelected]=useState(()=>new Set(eligibility.voterIds.map(Number))),[search,setSearch]=useState(''),[confirm,setConfirm]=useState(false),[error,setError]=useState('')
  const known=new Set(voters.map(v=>Number(v.id)))
  const unknown=[...selected].filter(v=>!known.has(v))
  const visible=voterMatches(draft?voters:voters.filter(v=>selected.has(Number(v.id))),'ALL',search)
  const original=new Set(eligibility.voterIds.map(Number))
  const changed=selected.size!==original.size||[...selected].some(v=>!original.has(v))
  function toggle(recordId,checked){setSelected(old=>{const next=new Set(old);checked?next.add(Number(recordId)):next.delete(Number(recordId));return next})}
  function selectVisible(){setSelected(old=>new Set([...old,...visible.map(v=>Number(v.id))]))}
  function requestSave(){
    try{selectionPayload([...selected]);setError('');setConfirm(true)}catch(e){setError(e.message)}
  }
  async function save(){
    const body=selectionPayload([...selected])
    await mutation.execute(()=>adminApi.setEligibility(id,body),'Eligibility assignments saved.',refresh,refresh)
    setConfirm(false)
  }
  return <>
    <div className="admin-context"><ElectionBadge status={election.status}/><p>{draft?'Only approved voters can be selected. Saving replaces the full eligibility list, including voters not shown by the current search.':'Eligibility cannot be changed after scheduling.'}</p></div>
    <section className="panel eligibility-summary"><div><span className="soft-icon"><Users size={24}/></span><div><h2>{selected.size} {draft?'selected':'eligible'} {selected.size===1?'voter':'voters'}</h2><p>Currently saved on server: {eligibility.eligibleVoters}</p></div></div>
      {draft&&<Button disabled={!changed||mutation.busy||selected.size>5000} onClick={requestSave}><Save size={17}/> Save eligibility</Button>}
    </section>
    {draft&&selected.size>5000&&<Alert>Choose no more than 5,000 voters.</Alert>}<Alert>{error}</Alert>
    <section className="panel"><div className="election-controls eligibility-controls"><SearchBox value={search} onChange={setSearch} placeholder="Search approved voters" label="Search eligible voters"/>
      {draft&&<div className="admin-row-actions"><Button variant="secondary" disabled={!visible.length||mutation.busy} onClick={selectVisible}>Select visible</Button><Button variant="secondary" disabled={!selected.size||mutation.busy} onClick={()=>setSelected(new Set())}>Clear all</Button></div>}</div>
      {visible.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>{draft?'Select':'Assigned'}</th><th>Voter</th><th>Student ID</th><th>Approval</th></tr></thead><tbody>{visible.map(v=><tr key={v.id}><td>{draft?<input type="checkbox" className="eligibility-checkbox" aria-label={'Assign '+v.fullName+' ('+v.email+')'} checked={selected.has(Number(v.id))} disabled={mutation.busy} onChange={e=>toggle(v.id,e.target.checked)}/>:<CheckCircle2 size={20} className="success-icon"/>}</td><td><strong>{v.fullName}</strong><small>{v.email}</small></td><td>{v.studentId}</td><td><StatusPill status={v.approvalStatus}/></td></tr>)}</tbody></table></div>:<EmptyState title={draft?'No matching approved voters':'No eligible voters assigned'} message={draft?'Approve an enrolled voter first, or adjust the search.':'The election has no recorded eligibility assignments.'}/>}
      {unknown.length>0&&<Alert tone="info">Some assigned IDs were not returned by the approved voter list: {unknown.join(', ')}. {draft?'Remove invalid assignments before saving.':''}</Alert>}
      {draft&&unknown.map(v=><label className="check-label" key={v}><input type="checkbox" checked={selected.has(v)} onChange={e=>toggle(v,e.target.checked)}/> Retain assigned ID {v}</label>)}
    </section>
    {confirm&&<ConfirmAction title="Save voter eligibility?" confirmLabel="Save assignments" busy={mutation.busy} onCancel={()=>setConfirm(false)} onConfirm={save}><p>Replace the currently saved eligibility list with {selected.size} selected {selected.size===1?'voter':'voters'}.</p><p>At least one approved voter must be assigned before scheduling.</p></ConfirmAction>}
  </>
}
