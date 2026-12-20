import { useEffect,useRef,useId } from 'react'
import { ArrowLeft, AlertTriangle, Search } from 'lucide-react'
import { Alert,Button,LinkButton } from './ui.jsx'
import { formatDate } from '../voter/electionPolicy.js'
export { PageHeading, DataState, EmptyState, RefreshButton, ElectionBadge, CandidateAvatar } from './voterUi.jsx'

export function AdminFeedback({ mutation }) {
  return mutation.feedback ? <Alert tone={mutation.feedback.tone}>{mutation.feedback.message}</Alert> : null
}
export function AdminBack({ id, children }) {
  return <LinkButton to={id ? '/admin/elections/'+id : '/admin/elections'} variant="text"><ArrowLeft size={16} />{children || (id?'Back to election':'All elections')}</LinkButton>
}
export function Metric({ icon:Icon,label,value }) {
  return <article className="voter-metric"><span className="soft-icon"><Icon size={23} /></span><div><span>{label}</span><strong>{value}</strong></div></article>
}
export function SearchBox({ value,onChange,placeholder='Search',label='Search' }) {
  return <label className="search-box"><Search size={18} aria-hidden="true" /><input type="search" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} aria-label={label}/></label>
}
export function TextArea({label,name,hint,error,...props}) {
  const id=useId()
  return <div className="field"><label htmlFor={id}>{label}</label><textarea className="admin-textarea" id={id} name={name} {...props} aria-invalid={!!error} aria-describedby={[hint&&id+'-hint',error&&id+'-err'].filter(Boolean).join(' ')||undefined} />
    {hint&&<small id={id+'-hint'} className="field-hint">{hint}</small>}
    {error&&<small id={id+'-err'} className="field-error">{error}</small>}</div>
}
export function ConfirmAction({title,children,confirmLabel='Confirm',danger=false,busy,onCancel,onConfirm}) {
  const ref=useRef(null), id=useId()
  useEffect(()=>{const dialog=ref.current; if(dialog&&!dialog.open) dialog.showModal(); return ()=>{if(dialog?.open) dialog.close()}},[])
  return <dialog className="vote-dialog" ref={ref} aria-labelledby={id} onCancel={e=>{e.preventDefault();if(!busy)onCancel()}}>
    <form onSubmit={e=>{e.preventDefault();if(!busy)onConfirm()}}>
      {danger&&<span className="danger-icon"><AlertTriangle size={25}/></span>}<h2 id={id}>{title}</h2>
      <div className="confirm-body">{children}</div>
      <div className="dialog-actions"><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" className={danger?'btn-danger':''} busy={busy}>{confirmLabel}</Button></div>
    </form>
  </dialog>
}
export function AuditTable({items}) {
  return <div className="table-scroll"><table className="data-table audit-table"><thead><tr><th>Date and time</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>{items.map(row=>
    <tr key={row.id}><td>{formatDate(row.createdAt)}</td><td>{row.actorName || 'System'}</td><td><span className="audit-action">{row.action.replaceAll('_',' ')}</span></td><td>{row.targetType || '—'}{row.targetId ? ' #'+row.targetId : ''}</td><td>{row.detail || '—'}</td></tr>)}</tbody></table></div>
}
export function TurnoutMeter({percent}) {
  const n=Math.max(0,Math.min(100,Number(percent)||0))
  return <div className="admin-turnout-meter"><span>{Number(percent).toLocaleString(undefined,{maximumFractionDigits:2})}%</span><span className="share-track"><span style={{width:n+'%',background:'var(--green)'}} /></span></div>
}
