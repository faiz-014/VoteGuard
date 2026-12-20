import { useCallback,useState } from 'react'
import { ChevronLeft,ChevronRight } from 'lucide-react'
import { adminApi } from '../../services/adminApi.js'
import { useResource } from '../../hooks/useResource.js'
import { Button } from '../../components/ui.jsx'
import { AuditTable,DataState,EmptyState,PageHeading,RefreshButton } from '../../components/adminUi.jsx'

export default function AdminAudit(){
  const [page,setPage]=useState(0),[size,setSize]=useState(25)
  const load=useCallback(signal=>adminApi.logs(page,size,signal),[page,size]),resource=useResource(load)
  const data=resource.data
  return <>
    <PageHeading title="Audit logs" subtitle="Read-only records of authentication and administrative activity."><RefreshButton resource={resource}/></PageHeading>
    <section className="panel"><div className="voter-section-head"><div><h2>Activity log</h2><p>Audit records do not contain OTPs, passwords, tokens or ballot choices.</p></div><label className="filter-label">Rows per page<select value={size} onChange={e=>{setPage(0);setSize(Number(e.target.value))}}><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label></div>
      <DataState resource={resource}>{data&&(data.items.length?<AuditTable items={data.items}/>:<EmptyState title="No audit entries on this page" message="Administrative activity is recorded automatically."/>)}</DataState>
      <div className="admin-pagination"><span>{data?data.totalElements+' events · Page '+(data.totalPages?data.page+1:0)+' of '+data.totalPages:'Loading audit page…'}</span><div className="admin-row-actions"><Button variant="secondary" disabled={page===0||resource.loading} onClick={()=>setPage(p=>Math.max(0,p-1))}><ChevronLeft size={16}/> Previous</Button><Button variant="secondary" disabled={!data||resource.loading||page+1>=data.totalPages} onClick={()=>setPage(p=>p+1)}>Next <ChevronRight size={16}/></Button></div></div>
    </section>
  </>
}
