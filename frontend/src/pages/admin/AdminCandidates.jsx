import { useCallback,useState,useRef } from 'react'
import { useParams } from 'react-router-dom'
import { Plus,Pencil,Trash2,Upload } from 'lucide-react'
import { adminApi } from '../../services/adminApi.js'
import { candidatePayload,photoError } from '../../admin/adminPolicy.js'
import { validId } from '../../voter/electionPolicy.js'
import { useResource } from '../../hooks/useResource.js'
import { useAdminMutation } from '../../hooks/useAdminMutation.js'
import { Alert,Button,Field } from '../../components/ui.jsx'
import { AdminBack,AdminFeedback,CandidateAvatar,ConfirmAction,DataState,ElectionBadge,EmptyState,PageHeading,RefreshButton,TextArea } from '../../components/adminUi.jsx'
import { InvalidElection } from './AdminElections.jsx'

export default function AdminCandidates(){
  const {id}=useParams()
  return validId(id)?<CandidateManager id={id} key={id}/>:<InvalidElection/>
}
function CandidateManager({id}){
  const load=useCallback(async signal=>{
    const [election,candidates]=await Promise.all([adminApi.election(id,signal),adminApi.candidates(id,signal)])
    return {election,candidates}
  },[id])
  const resource=useResource(load), mutation=useAdminMutation()
  const [editor,setEditor]=useState(null),[pendingDelete,setPendingDelete]=useState(null),[photo,setPhoto]=useState(null)
  const draft=resource.data?.election.status==='DRAFT'
  function reset(){setEditor(null);setPendingDelete(null);setPhoto(null);resource.refresh()}
  async function remove(){
    await mutation.execute(()=>adminApi.deleteCandidate(pendingDelete.id),'Candidate deleted.',reset,reset)
  }
  async function upload(file){
    const err=photoError(file)
    if(err){mutation.setFeedback({tone:'error',message:err});return}
    await mutation.execute(()=>adminApi.uploadPhoto(photo.id,file),'Candidate photo uploaded.',reset,reset)
  }
  return <>
    <AdminBack id={id}/><PageHeading title="Candidate management" subtitle={resource.data?.election.title||'Manage election candidates.'}><div className="admin-row-actions"><RefreshButton resource={resource}/>{draft&&<Button disabled={mutation.busy} onClick={()=>{setPhoto(null);setEditor({mode:'add',record:null})}}><Plus size={17}/> Add candidate</Button>}</div></PageHeading>
    <AdminFeedback mutation={mutation}/>
    <DataState resource={resource}>{resource.data&&<>
      <div className="admin-context"><ElectionBadge status={resource.data.election.status}/><p>{draft?'Add at least two candidates before scheduling. Photographs are optional.':'Candidates are read-only once voting is scheduled.'}</p></div>
      {editor&&draft&&<CandidateEditor key={editor.record?.id||'add'} record={editor.record} busy={mutation.busy} feedback={mutation.feedback} onCancel={()=>setEditor(null)} onSave={async body=>{
        await mutation.execute(()=>editor.mode==='add'?adminApi.addCandidate(id,body):adminApi.editCandidate(editor.record.id,body),'Candidate saved.',reset,error=>{if(!error.status||error.status>=500||error.status===409)reset()})
      }}/>}
      {photo&&draft&&<PhotoForm record={photo} busy={mutation.busy} onCancel={()=>setPhoto(null)} onUpload={upload}/>}
      {resource.data.candidates.length?<div className="candidate-grid">{resource.data.candidates.map(c=><article key={c.id} className="candidate-card admin-candidate-card">
        <div className="candidate-top"><CandidateAvatar candidate={c}/><div><h3>{c.fullName}</h3><p>{c.designation}</p></div></div><p className="candidate-bio">{c.biography}</p>
        {draft&&<div className="admin-row-actions"><Button variant="secondary" disabled={mutation.busy} onClick={()=>{setPhoto(null);setEditor({mode:'edit',record:c})}}><Pencil size={15}/> Edit</Button><Button variant="secondary" disabled={mutation.busy} onClick={()=>{setEditor(null);setPhoto(c)}}><Upload size={15}/>{c.photoPath?'Replace photo':'Upload photo'}</Button><Button variant="secondary" className="btn-danger-outline" disabled={mutation.busy} onClick={()=>setPendingDelete(c)}><Trash2 size={15}/> Delete</Button></div>}
      </article>)}</div>:<EmptyState title="No candidates yet" message="Add at least two candidates to this draft election." action={draft&&!editor&&<Button onClick={()=>setEditor({mode:'add',record:null})}>Add candidate</Button>}/>}
    </>}</DataState>
    {pendingDelete&&<ConfirmAction title="Delete candidate?" confirmLabel="Delete candidate" danger busy={mutation.busy} onCancel={()=>setPendingDelete(null)} onConfirm={remove}><p>{pendingDelete.fullName} will be removed from the draft election.</p></ConfirmAction>}
  </>
}
function CandidateEditor({record,busy,feedback,onCancel,onSave}){
  const [form,setForm]=useState(()=>({fullName:record?.fullName||'',designation:record?.designation||'',biography:record?.biography||''})),[errors,setErrors]=useState({})
  function change(key,value){setForm(old=>({...old,[key]:value}));setErrors(old=>({...old,[key]:undefined}))}
  return <section className="panel admin-form-panel"><h2>{record?'Edit candidate: '+record.fullName:'Add candidate'}</h2><form className="form-stack" onSubmit={event=>{
    event.preventDefault();const result=candidatePayload(form);if(result.errors){setErrors(result.errors);return}setErrors({});onSave(result.payload)
  }}>
    <Field label="Full name" name="fullName" required maxLength={100} value={form.fullName} onChange={e=>change('fullName',e.target.value)} error={errors.fullName||feedback?.fields?.fullName} disabled={busy}/>
    <Field label="Designation" name="designation" required maxLength={120} value={form.designation} onChange={e=>change('designation',e.target.value)} error={errors.designation||feedback?.fields?.designation} disabled={busy}/>
    <TextArea label="Biography / manifesto" name="biography" required maxLength={1500} rows={4} value={form.biography} onChange={e=>change('biography',e.target.value)} error={errors.biography||feedback?.fields?.biography} disabled={busy}/>
    <div className="dialog-actions"><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" busy={busy}>Save candidate</Button></div>
  </form></section>
}
function PhotoForm({record,busy,onCancel,onUpload}){
  const [file,setFile]=useState(null),[error,setError]=useState('')
  const input=useRef(null)
  return <section className="panel admin-form-panel"><h2>{record.photoPath?'Replace photo':'Upload photo'}: {record.fullName}</h2><p>Choose a JPEG or PNG, up to 2 MB and 2000 × 2000 pixels. The server validates and re-encodes the image.</p><form className="form-stack" onSubmit={e=>{e.preventDefault();const err=photoError(file);setError(err);if(!err)onUpload(file)}}>
    <label className="field"><span>Candidate photograph</span><input ref={input} className="photo-input" type="file" accept="image/jpeg,image/png" disabled={busy} required onChange={e=>{const f=e.target.files?.[0]||null;setFile(f);setError(f?photoError(f):'')}}/></label>
    <Alert>{error}</Alert><div className="dialog-actions"><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" busy={busy} disabled={!file||!!error}><Upload size={16}/> Upload</Button></div>
  </form></section>
}
