import { api, unwrap } from './api.js'
import { validId } from '../voter/electionPolicy.js'

function idPath(prefix, id) {
  if (!validId(id)) throw new Error('Invalid record ID.')
  return '/admin/' + prefix + '/' + id
}
const election = id => idPath('elections',id)
const candidate = id => idPath('candidates',id)
const get = async (path,signal,params) => unwrap(await api.get(path,{signal,params}))
const post = async (path,body) => unwrap(await api.post(path,body))
const put = async (path,body) => unwrap(await api.put(path,body))
const remove = async path => unwrap(await api.delete(path))
export const adminApi = {
  dashboard: signal => get('/admin/dashboard',signal),
  voters: signal => get('/admin/voters',signal),
  approvedVoters: signal => get('/admin/voters',signal,{status:'APPROVED'}),
  decideVoter: async (id,status) => unwrap(await api.patch(idPath('voters',id)+'/status',{status})),
  elections: signal => get('/admin/elections',signal),
  election: (id,signal) => get(election(id),signal),
  create: body => post('/admin/elections',body),
  update: (id,body) => put(election(id),body),
  delete: id => remove(election(id)),
  schedule: id => post(election(id)+'/schedule'),
  unschedule: id => post(election(id)+'/unschedule'),
  close: id => post(election(id)+'/close'),
  candidates: (id,signal) => get(election(id)+'/candidates',signal),
  addCandidate: (id,body) => post(election(id)+'/candidates',body),
  editCandidate: (id,body) => put(candidate(id),body),
  deleteCandidate: id => remove(candidate(id)),
  uploadPhoto: (id,file) => { const form = new FormData(); form.append('file',file); return post(candidate(id)+'/photo',form) },
  eligibility: (id,signal) => get(election(id)+'/eligibility',signal),
  setEligibility: (id,body) => put(election(id)+'/eligibility',body),
  statistics: (id,signal) => get(election(id)+'/statistics',signal),
  results: (id,signal) => get(election(id)+'/results',signal),
  publish: id => post(election(id)+'/publish'),
  logs: (page,size,signal) => get('/admin/audit-logs',signal,{page,size}),
}
