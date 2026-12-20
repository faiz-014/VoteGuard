import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { setAccessToken, onSessionRejected, friendlyError } from '../services/api.js'
import { authApi } from '../services/authApi.js'
import { nextFor } from './policy.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [flow, setFlow] = useState(null)
  const [recoveryCodes, setRecoveryCodes] = useState(null)
  const [notice, setNotice] = useState('')
  const current = useRef(null)
  const currentFlow = useRef(null)

  const clearSession = useCallback((message = '') => {
    current.current = null
    setAccessToken(null)
    setSession(null)
    currentFlow.current = null
    setFlow(null)
    setRecoveryCodes(null)
    setNotice(message)
  }, [])

  useEffect(() => onSessionRejected(() => clearSession('Your session is no longer valid. Sign in again.')), [clearSession])
  useEffect(() => {
    if (!session) return
    const expire = () => {
      if (current.current?.accessToken === session.accessToken) clearSession('Your session expired. Sign in again.')
    }
    const delay = Date.parse(session.expiresAt) - Date.now()
    if (!Number.isFinite(delay) || delay <= 0) { expire(); return }
    const timer = setTimeout(expire, delay)
    return () => clearTimeout(timer)
  }, [session?.accessToken, session?.expiresAt, clearSession])

  function beginFlow(data, email) {
    const route = nextFor(data.nextStep)
    setRecoveryCodes(null)
    setNotice('')
    const nextFlow = { ...data, email }
    currentFlow.current = nextFlow
    setFlow(nextFlow)
    return route
  }
  function cancelFlow() { currentFlow.current = null; setFlow(null); setRecoveryCodes(null) }
  function finishEnrollment(codes, challengeToken) {
    if (currentFlow.current?.challengeToken !== challengeToken) return false
    currentFlow.current = null
    setRecoveryCodes(codes)
    setFlow(null)
    return true
  }
  function startSession(data) {
    if (!data?.accessToken || !data.user || !data.expiresAt) throw new Error('Invalid session response.')
    current.current = data
    setAccessToken(data.accessToken)
    currentFlow.current = null
    setFlow(null)
    setRecoveryCodes(null)
    setNotice('')
    setSession(data)
  }
  async function refreshProfile() {
    const active = current.current
    if (!active) return null
    const user = await authApi.me()
    if (current.current?.accessToken !== active.accessToken) return null
    const next = { ...current.current, user }
    current.current = next
    setSession(next)
    return user
  }
  async function signOut() {
    const active = current.current
    let message = 'You have signed out.'
    try {
      if (active) await authApi.logout()
    } catch (error) {
      if (friendlyError(error).status !== 401) {
        message = 'Signed out on this device. Server sign-out could not be confirmed; the token will expire.'
      }
    } finally {
      if (!current.current || current.current.accessToken === active?.accessToken) clearSession(message)
    }
  }

  return <AuthContext.Provider value={{
    user: session?.user || null, expiresAt: session?.expiresAt, flow, recoveryCodes, notice,
    setNotice, beginFlow, cancelFlow, finishEnrollment, startSession, refreshProfile, signOut,
  }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required')
  return value
}
