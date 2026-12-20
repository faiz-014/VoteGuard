import { useCallback, useEffect, useState } from 'react'
import { friendlyError } from '../services/api.js'

// Only GET requests use this hook. No hidden mutation retry.
export function useResource(load) {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const refresh = useCallback(() => {
    setState({ data: null, error: null, loading: true })
    setRevision(n => n + 1)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    let live = true
    setState({ data: null, error: null, loading: true })
    Promise.resolve().then(() => load(controller.signal)).then(data => {
      if (live) setState({ data, error: null, loading: false })
    }).catch(error => {
      if (live && !controller.signal.aborted) setState({ data: null, error: friendlyError(error), loading: false })
    })
    return () => { live = false; controller.abort() }
  }, [load, revision])
  return { ...state, refresh }
}
