import test from 'node:test'
import assert from 'node:assert/strict'
import { localDateInput,electionPayload,candidatePayload,lifecycle,voterMatches,canDecide,selectionPayload,photoError } from '../src/admin/adminPolicy.js'

const now=Date.parse('2026-12-19T12:00:00Z')
const election={status:'DRAFT',startAt:'2026-12-19T12:10:00Z',endAt:'2026-12-19T13:00:00Z'}
test('local times convert to UTC and invalid/past dates rejected',()=>{
  const form={title:'  College Election ',description:'Demo election',startAt:localDateInput(election.startAt),endAt:localDateInput(election.endAt)}
  assert.deepEqual(electionPayload(form,now).payload,{title:'College Election',description:'Demo election',startAt:'2026-12-19T12:10:00.000Z',endAt:'2026-12-19T13:00:00.000Z'})
  assert.ok(electionPayload({...form,startAt:localDateInput(now)},now).errors.startAt)
  assert.ok(electionPayload({...form,endAt:form.startAt},now).errors.endAt)
  assert.ok(electionPayload({...form,startAt:'2026-02-31T10:00'},now).errors.startAt)
  assert.ok(electionPayload({...form,title:'  '},now).errors.title)
})
test('lifecycle exposes only compatible actions and enforces schedule prerequisites',()=>{
  const stats={candidateCount:2,eligibleVoters:1}
  assert.equal(lifecycle(election,stats,now).schedule,true)
  assert.equal(lifecycle(election,{...stats,candidateCount:1},now).schedule,false)
  assert.equal(lifecycle(election,{...stats,eligibleVoters:0},now).schedule,false)
  assert.equal(lifecycle(election,stats,Date.parse(election.startAt)).schedule,false)
  assert.equal(lifecycle({...election,status:'UPCOMING'},stats,now).unschedule,true)
  assert.equal(lifecycle({...election,status:'ACTIVE'},stats,now).edit,false)
  assert.equal(lifecycle({...election,status:'ACTIVE'},stats,now).close,true)
  assert.equal(lifecycle({...election,status:'ACTIVE'},stats,now).review,false)
  assert.equal(lifecycle({...election,status:'COMPLETED'},stats,now).publish,true)
  assert.equal(lifecycle({...election,status:'RESULTS_PUBLISHED'},stats,now).publish,false)
})
test('approval requires pending voter and enrolled TOTP; finalized decisions are locked',()=>{
  const v={role:'VOTER',approvalStatus:'PENDING',twoFactorEnabled:true,fullName:'Test Voter',email:'voter@example.test',studentId:'ABC1'}
  assert.equal(canDecide(v,'APPROVED'),true)
  assert.equal(canDecide({...v,twoFactorEnabled:false},'APPROVED'),false)
  assert.equal(canDecide({...v,approvalStatus:'APPROVED'},'REJECTED'),false)
  assert.equal(canDecide({...v,twoFactorEnabled:false},'REJECTED'),true)
  assert.equal(voterMatches([v],'PENDING','abc1').length,1)
})
test('candidate fields and photo input size/type are validated',()=>{
  assert.deepEqual(candidatePayload({fullName:' A ',designation:'President',biography:'Bio'}).payload,{fullName:'A',designation:'President',biography:'Bio'})
  assert.ok(candidatePayload({fullName:'',designation:'President',biography:'Bio'}).errors.fullName)
  assert.equal(photoError({type:'image/png',size:1400}),'')
  assert.ok(photoError({type:'image/png',size:2*1024*1024+1}))
  assert.ok(photoError({type:'image/svg+xml',size:100}))
})
test('eligibility body contains unique sorted numeric IDs and valid count',()=>{
  assert.deepEqual(selectionPayload(['3',1,3]),{voterIds:[1,3]})
  assert.deepEqual(selectionPayload([]),{voterIds:[]})
  assert.throws(()=>selectionPayload([0]))
  assert.throws(()=>selectionPayload(Array.from({length:5001},(_,i)=>i+1)))
})
