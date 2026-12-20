import axios from 'axios'
import { isLocalApiPath, unwrapEnvelope } from './apiPolicy.js'

const config = { baseURL: '/api', timeout: 12000, headers: { Accept: 'application/json' } }

// Public password & second-factor requests never carry a bearer token.
export const publicApi = axios.create(config)
export const api = axios.create(config)
let accessToken = null
let onUnauthenticated = null

export function setAccessToken(token) { accessToken = token || null }
export function onSessionRejected(handler) {
  onUnauthenticated = handler
  return () => { if (onUnauthenticated === handler) onUnauthenticated = null }
}

function ensureLocal(config) {
  if (!isLocalApiPath(config.baseURL, config.url)) {
    const error = new Error('Invalid local API path.')
    error.code = 'VG_INVALID_PATH'
    throw error
  }
  return config
}
publicApi.interceptors.request.use(ensureLocal)
api.interceptors.request.use(config => {
  ensureLocal(config)
  if (accessToken) config.headers.set('Authorization', 'Bearer ' + accessToken)
  return config
})
api.interceptors.response.use(response => response, error => {
  // A late response from an old session must not clear a newer session.
  const sent = error.config?.headers?.get?.('Authorization')
  if (error.response?.status === 401 && accessToken && sent === 'Bearer ' + accessToken) {
    onUnauthenticated?.()
  }
  return Promise.reject(error)
})

export function unwrap(response) { return unwrapEnvelope(response.data) }

export function friendlyError(error) {
  if (error.code === 'VG_INVALID_RESPONSE') {
    return { message: 'Unexpected API response. Check the Spring Boot backend and local /api connection.', fields: {} }
  }
  if (error.code === 'VG_INVALID_PATH') {
    return { message: 'The application requested an invalid local API route.', fields: {} }
  }
  if (!error.response) {
    return { message: 'Could not reach VoteGuard. Check that Spring Boot is running, then try again.', fields: {} }
  }
  const data = error.response.data
  if ([502,503,504].includes(error.response.status) && typeof data?.message !== 'string') {
    return { message: 'VoteGuard is temporarily unavailable. Try again or contact your administrator.', fields: {}, status: error.response.status }
  }
  return {
    message: typeof data?.message === 'string' ? data.message : 'The request could not be completed. Please try again.',
    fields: data?.errors && typeof data.errors === 'object' ? data.errors : {},
    code: data?.errorCode,
    status: error.response.status,
  }
}
