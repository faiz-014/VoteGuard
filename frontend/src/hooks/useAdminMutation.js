import { useEffect,useRef,useState } from 'react'
import { friendlyError } from '../services/api.js'

// No automatic retries; confirmation plus a synchronous lock prevents double submission.
export function useAdminMutation() {
  const [busy,setBusy]=useState(false), [feedback,setFeedback]=useState(null)
  const lock=useRef(false), live=useRef(true)
  useEffect(()=>{ live.current=true; return ()=>{live.current=false} },[])
  async function execute(task,message,onSuccess,onFailure) {
    if(lock.current) return false
    lock.current=true; setBusy(true); setFeedback(null)
    try {
      const value=await task()
      if(live.current) {
        setFeedback({tone:'success',message})
        onSuccess?.(value)
      }
      return true
    } catch(error) {
      if(live.current) {
        const result=friendlyError(error)
        const uncertain=!result.status||result.status>=500
        setFeedback({tone:'error',message:uncertain?'The operation could not be confirmed. Refresh and check the current server state before trying again.':result.message, fields:result.fields})
        onFailure?.(result)
      }
      return false
    } finally { lock.current=false; if(live.current) setBusy(false) }
  }
  return {busy,feedback,setFeedback,execute}
}
