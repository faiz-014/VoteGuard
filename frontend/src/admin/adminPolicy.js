import { validId } from '../voter/electionPolicy.js'

export function localDateInput(value) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}
export function initialElection(now = Date.now()) {
  return { title:'', description:'', startAt:localDateInput(now + 10 * 60_000), endAt:localDateInput(now + 45 * 60_000) }
}
export function electionForm(election) {
  return { title:election.title, description:election.description, startAt:localDateInput(election.startAt), endAt:localDateInput(election.endAt) }
}
function localInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN
  const time = Date.parse(value)
  return Number.isFinite(time) && localDateInput(time) === value ? time : NaN
}
export function electionPayload(form, now = Date.now()) {
  const errors = {}
  const title = form.title.trim(), description = form.description.trim()
  if (!title || title.length > 160) errors.title = 'Enter an election title (1–160 characters).'
  if (!description || description.length > 2000) errors.description = 'Enter a description (1–2000 characters).'
  const start = localInstant(form.startAt), end = localInstant(form.endAt)
  if (!Number.isFinite(start) || start <= now) errors.startAt = 'Choose a valid future start date and time.'
  if (!Number.isFinite(end) || !Number.isFinite(start) || end <= start) errors.endAt = 'Choose an end time after the start time.'
  return Object.keys(errors).length ? { errors } : { payload: { title, description, startAt:new Date(start).toISOString(), endAt:new Date(end).toISOString() } }
}
export function candidatePayload(form) {
  const errors = {}, payload = {}
  for (const [key,max,label] of [['fullName',100,'name'],['designation',120,'designation'],['biography',1500,'biography']]) {
    const value = form[key].trim()
    if (!value || value.length > max) errors[key]='Enter a candidate '+label+' (1–'+max+' characters).'
    payload[key]=value
  }
  return Object.keys(errors).length ? {errors} : {payload}
}
export function lifecycle(election, stats, now = Date.now()) {
  const status=election.status
  const draft=status==='DRAFT'
  const readyDate=Date.parse(election.startAt)>now && Date.parse(election.endAt)>Date.parse(election.startAt)
  return {
    edit:draft, delete:draft, schedule:draft && readyDate && Number(stats?.candidateCount)>=2 && Number(stats?.eligibleVoters)>=1,
    unschedule:status==='UPCOMING', close:status==='ACTIVE',
    review:status==='COMPLETED'||status==='RESULTS_PUBLISHED', publish:status==='COMPLETED',
    readyDate,
  }
}
export function voterMatches(voters, status='ALL', search='') {
  const term=search.trim().toLowerCase()
  return voters.filter(v => (status==='ALL'||v.approvalStatus===status) && (!term||[v.fullName,v.email,v.studentId].some(s=>String(s??'').toLowerCase().includes(term))))
}
export function canDecide(voter, status) {
  return voter.role==='VOTER' && voter.approvalStatus==='PENDING' && (status==='REJECTED'||(status==='APPROVED'&&voter.twoFactorEnabled===true))
}
export function selectionPayload(ids) {
  const voterIds=[...new Set(ids.map(Number))]
  if (voterIds.some(id=>!validId(id))||voterIds.length>5000) throw new Error('Choose at most 5,000 valid approved voters.')
  return {voterIds:voterIds.sort((a,b)=>a-b)}
}
export function photoError(file) {
  if (!file || !['image/jpeg','image/png'].includes(file.type) || file.size<=0 || file.size>2*1024*1024)
    return 'Choose a non-empty JPEG or PNG file up to 2 MB and 2000 × 2000 pixels.'
  return ''
}
