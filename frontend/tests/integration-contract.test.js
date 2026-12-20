import test from 'node:test'
import assert from 'node:assert/strict'
import { isLocalApiPath,unwrapEnvelope } from '../src/services/apiPolicy.js'
import { totpCode,decodeBase32,stepAt,request,PROXY_API,validateLocalTestPath,isSuccessReceipt } from '../scripts/integration-lib.mjs'

test('shared API client accepts only same-origin /api relative service paths',()=>{
  for(const url of ['/health','/auth/verify-otp','/admin/elections/5/publish','/voter/elections/5/vote','/candidates/7/photo'])
    assert.equal(isLocalApiPath('/api',url),true)
  for(const url of ['https://example.test/api/auth/me','//example.test/auth/me','/admin/../health','/api/admin/dashboard','/admin/%2e%2e/health','/unlisted'])
    assert.equal(isLocalApiPath('/api',url),false)
  assert.equal(isLocalApiPath('https://example.test/api','/admin/dashboard'),false)
})
test('API envelope rejects proxy HTML or unexpected payload rather than silent UI success',()=>{
  assert.deepEqual(unwrapEnvelope({success:true,data:{id:1}}),{id:1})
  assert.equal(unwrapEnvelope({success:true}),undefined)
  for(const data of ['<html></html>',null,[],{success:false},{data:{id:1}}])
    assert.throws(()=>unwrapEnvelope(data),{code:'VG_INVALID_RESPONSE'})
})
test('test-only TOTP generator uses SHA1 and 30-second counter, with leading zeros preserved',()=>{
  const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
  assert.equal(decodeBase32(secret).toString(),'12345678901234567890')
  assert.equal(totpCode(secret,stepAt(59_000)),'287082')
  assert.equal(totpCode(secret,stepAt(1_111_111_109_000)),'081804')
  assert.throws(()=>decodeBase32('not*base32'))
})
test('integration request verifies method, local proxy path, bearer header and response contract',async()=>{
  const value=await request('POST','/voter/elections/1/vote',{
    body:{candidateId:2},token:'unit-test-token',expected:201,fetchImpl:async(url,options)=>{
      assert.equal(url,PROXY_API+'/voter/elections/1/vote')
      assert.equal(options.method,'POST')
      assert.equal(options.headers.Authorization,'Bearer unit-test-token')
      assert.equal(options.redirect,'error')
      assert.deepEqual(JSON.parse(options.body),{candidateId:2})
      return new Response(JSON.stringify({success:true,data:{electionId:1,voted:true,votedAt:'2026-12-20T00:00:00Z'}}),{status:201})
    }
  })
  assert.equal(isSuccessReceipt(value,1),true)
  assert.equal(isSuccessReceipt({...value,candidateId:2},1),false)
  assert.equal(validateLocalTestPath('/admin/audit-logs?page=0&size=100'),true)
  assert.equal(validateLocalTestPath('https://other.test/api/health'),false)
})
test('integration request checks actual error status/code and does not return secret error data',async()=>{
  const errorBody=JSON.stringify({success:false,errorCode:'ALREADY_VOTED',message:'redacted in report'})
  const fake=async()=>new Response(errorBody,{status:409})
  assert.deepEqual(await request('POST','/voter/elections/1/vote',{expected:409,errorCode:'ALREADY_VOTED',fetchImpl:fake}),{errorCode:'ALREADY_VOTED'})
  await assert.rejects(request('POST','/voter/elections/1/vote',{expected:201,fetchImpl:fake}),/expected HTTP 201, received 409/)
  await assert.rejects(request('GET','/admin/dashboard',{base:'https://example.test/api',fetchImpl:()=>{throw new Error('must not call')}}),/Refusing non-local/)
})
