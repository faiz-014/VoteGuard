import { api, unwrap } from './api.js'
import { validId, photoEndpoint } from '../voter/electionPolicy.js'

function electionPath(id) {
  if (!validId(id)) throw new Error('Invalid election ID.')
  return '/voter/elections/' + id
}
const get = async (path, signal) => unwrap(await api.get(path, { signal }))
export const voterApi = {
  dashboard: signal => get('/voter/dashboard', signal),
  elections: signal => get('/voter/elections', signal),
  detail: (id, signal) => get(electionPath(id), signal),
  history: signal => get('/voter/history', signal),
  profile: signal => get('/voter/profile', signal),
  results: (id, signal) => get(electionPath(id) + '/results', signal),
  vote: async (id, candidateId) => {
    if (!validId(candidateId)) throw new Error('Invalid candidate ID.')
    return unwrap(await api.post(electionPath(id) + '/vote', { candidateId: Number(candidateId) }))
  },
}
export async function candidatePhoto(candidateId, path, signal) {
  const endpoint = photoEndpoint(candidateId, path)
  if (!endpoint) return null
  const response = await api.get(endpoint, { responseType: 'blob', signal, headers: { Accept: 'image/png' } })
  return response.data instanceof Blob && response.data.type === 'image/png' ? response.data : null
}
