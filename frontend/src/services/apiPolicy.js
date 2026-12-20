// Authenticated requests must remain on the local Vite /api proxy.
export function isLocalApiPath(baseURL,url) {
  return baseURL==='/api' && typeof url==='string' &&
    /^\/(?:health|auth|admin|voter|candidates)(?:\/[A-Za-z0-9_-]+)*$/.test(url)
}
export function unwrapEnvelope(data) {
  if(!data || typeof data!=='object' || Array.isArray(data) || data.success!==true) {
    const error=new Error('Unexpected VoteGuard API response.')
    error.code='VG_INVALID_RESPONSE'
    throw error
  }
  // Successful deletes may have no data property.
  return data.data
}
