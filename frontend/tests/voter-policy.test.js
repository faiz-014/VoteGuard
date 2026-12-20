import test from 'node:test'
import assert from 'node:assert/strict'
import { validId, canCast, filterElections, electionAction, countdownLabel, photoEndpoint, resultOutcome, isReceiptFor } from '../src/voter/electionPolicy.js'
const now = Date.parse('2026-12-19T12:00:00Z')
const election = { id: 5, title:'Student Council', description:'Class representative', status:'ACTIVE', endAt:'2026-12-19T12:10:00Z' }
test('active status, participation and scheduled close gate selection', () => {
  assert.equal(canCast(election,false,now),true)
  assert.equal(canCast(election,true,now),false)
  assert.equal(canCast({...election,status:'UPCOMING'},false,now),false)
  assert.equal(canCast({...election,status:'COMPLETED'},false,now),false)
  assert.equal(canCast({...election,status:'RESULTS_PUBLISHED'},false,now),false)
  assert.equal(canCast(election,false,Date.parse(election.endAt)),false)
})
test('filter by server status and search term; published action opens results', () => {
  const items=[{election,hasVoted:false},{election:{...election,id:7,status:'RESULTS_PUBLISHED'},hasVoted:true}]
  assert.equal(filterElections(items,'ALL','council').length,2)
  assert.equal(filterElections(items,'ACTIVE','CLASS').length,1)
  assert.equal(filterElections(items,'UPCOMING','').length,0)
  assert.equal(electionAction(items[1]).path,'/voter/results/7')
})
test('route IDs and protected photo paths are constrained', () => {
  assert.equal(validId('9'),true)
  for (const id of ['0','1/../../','abc','1e3','9007199254740992']) assert.equal(validId(id),false)
  assert.equal(photoEndpoint(4,'/api/candidates/4/photo'),'/candidates/4/photo')
  assert.equal(photoEndpoint(4,'https://example.test/photo'),null)
  assert.equal(photoEndpoint(4,'/api/candidates/5/photo'),null)
})
test('receipt confirms server election and time without candidate choice', () => {
  assert.equal(isReceiptFor({electionId:5,voted:true,votedAt:election.endAt},'5'),true)
  assert.equal(isReceiptFor({electionId:5,voted:false,votedAt:election.endAt},'5'),false)
  assert.equal(isReceiptFor({electionId:6,voted:true,votedAt:election.endAt},'5'),false)
  assert.equal(isReceiptFor({electionId:5,voted:true,votedAt:'bad'},'5'),false)
})
test('countdown reaches zero and outcome uses published backend leaders', () => {
  assert.equal(countdownLabel(election.endAt,now),'10m 0s')
  assert.equal(countdownLabel(election.endAt,Date.parse(election.endAt)),'Time reached')
  const candidates=[{candidateId:1,fullName:'A'},{candidateId:2,fullName:'B'}]
  assert.deepEqual(resultOutcome({outcome:'WINNER',leadingCandidateIds:[2],candidates}),{title:'Winner',names:['B']})
  assert.deepEqual(resultOutcome({outcome:'TIE',leadingCandidateIds:[1,2],candidates}),{title:'Tie',names:['A','B']})
  assert.deepEqual(resultOutcome({outcome:'NO_VOTES',leadingCandidateIds:[],candidates}),{title:'No votes cast',names:[]})
})
