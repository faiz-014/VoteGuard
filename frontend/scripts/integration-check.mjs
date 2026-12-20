import { isReadyHealth } from '../src/services/healthPolicy.js'
// Local demo only. No third-party services, package dependencies or credential storage.
import { randomBytes,randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { setTimeout as wait } from 'node:timers/promises'
import { request,check,sameId,isSuccessReceipt,totpCode,stepAt,DIRECT_API,PROXY_API,isCheckFailure } from './integration-lib.mjs'

const args=process.argv.slice(2)
const healthOnly=args.length===1&&args[0]==='--health-only'
const releaseCheck=args.length===1&&args[0]==='--release-check'
const pass=name=>process.stdout.write('PASS  '+name+'\n')
const info=message=>process.stdout.write(message+'\n')
const tokens=new Set()
let electionId=null
let testLabel=null
let rl
let cancelled=false
function openPrompt(){
  check(process.stdin.isTTY&&process.stdout.isTTY,'Use an interactive VS Code or Windows terminal (not redirected input).')
  let muted=false
  const promptAbort=new AbortController()
  const output=new Writable({write(chunk,encoding,callback){if(!muted)process.stdout.write(chunk);callback()}})
  output.isTTY=true
  output.columns=process.stdout.columns||80
  rl=createInterface({input:process.stdin,output,terminal:true,historySize:0})
  rl.on('SIGINT',()=>{cancelled=true;promptAbort.abort();rl.close()})
  rl.on('close',()=>promptAbort.abort())
  return async (label,secret=false)=>{
    if(secret){
      process.stdout.write(label)
      muted=true
      try{return await rl.question('',{signal:promptAbort.signal})}
      finally{muted=false;process.stdout.write('\n')}
    }
    return rl.question(label,{signal:promptAbort.signal})
  }
}
const get=(path,token,expected=200,errorCode)=>request('GET',path,{token,expected,errorCode})
const post=(path,body,token,expected=200,errorCode)=>request('POST',path,{body,token,expected,errorCode})
const patch=(path,body,token,expected=200)=>request('PATCH',path,{body,token,expected})
const put=(path,body,token)=>request('PUT',path,{body,token})
function remember(auth){
  check(auth?.tokenType==='Bearer'&&typeof auth.accessToken==='string'&&auth.accessToken.length>30&&Date.parse(auth.expiresAt)>Date.now(),'Authentication did not return a valid-looking fresh access token.')
  tokens.add(auth.accessToken)
  return auth.accessToken
}
async function logout(token){
  await post('/auth/logout',undefined,token)
  tokens.delete(token)
  await get('/auth/me',token,401,'UNAUTHENTICATED')
}
function checkChallenge(data,step){
  check(data?.nextStep===step&&typeof data.challengeToken==='string'&&!data.accessToken,'Unexpected password/challenge response. Check whether authenticator setup is complete.')
  return data.challengeToken
}
async function health(){
  for(const [base,label] of [[DIRECT_API,'Spring Boot and MySQL'],[PROXY_API,'Vite /api proxy → Spring Boot → MySQL']]){
    const data=await request('GET','/health',{base})
    check(isReadyHealth(data),label+' is not fully available or public readiness exposes unexpected fields.')
    pass(label)
  }
  await get('/admin/dashboard',undefined,401,'UNAUTHENTICATED')
  await get('/admin/system-status',undefined,401,'UNAUTHENTICATED')
  await get('/admin/system-status','invalid-demo-token',401,'UNAUTHENTICATED')
  pass('Protected APIs reject missing and invalid JWTs')
}
async function previewHeaders(){
  let response
  try{
    response=await fetch('http://127.0.0.1:5173/',{redirect:'error',signal:AbortSignal.timeout(15_000)})
  }catch{check(false,'Compiled frontend is unreachable. Run npm.cmd run build, then npm.cmd run preview.')}
  check(response.ok&&response.headers.get('content-type')?.includes('text/html'),'Compiled frontend did not serve its HTML.')
  const headers=response.headers
  check(headers.get('x-frame-options')?.toUpperCase()==='DENY'&&headers.get('x-content-type-options')==='nosniff'&&headers.get('referrer-policy')==='no-referrer','Frontend security headers are missing. Apply Module 10 Vite config.')
  const csp=headers.get('content-security-policy')||''
  check(csp.includes("script-src 'self'")&&csp.includes("frame-ancestors 'none'")&&csp.includes("object-src 'none'")&&!csp.includes("'unsafe-eval'"),'Compiled-preview CSP is missing. Stop npm run dev, then run npm.cmd run preview.')
  pass('Compiled frontend security headers and Content Security Policy')
}
async function registerSynthetic(suffix){
  const email='vg9-'+testLabel+'-'+suffix+'@example.test'
  const password='VG9!'+randomBytes(24).toString('base64url')
  const registration=await post('/auth/register',{fullName:'VG9 Demo Voter '+suffix.toUpperCase(),email,studentId:'VG9-'+testLabel+'-'+suffix,password,confirmPassword:password},undefined,201)
  const challengeToken=checkChallenge(registration,'TOTP_ENROLLMENT')
  await get('/auth/me',challengeToken,401,'UNAUTHENTICATED')
  const setup=await post('/auth/totp/setup',{challengeToken})
  check(/^[A-Z2-7]{32}$/.test(setup?.secret||'')&&setup.qrCodeDataUrl?.startsWith('data:image/png;base64,'),'Authenticator enrollment did not return an actual secret and QR PNG.')
  // Avoid submitting near a 30-second boundary.
  if(Date.now()%30_000>26_000)await wait(30_000-Date.now()%30_000+500)
  const step=stepAt(), code=totpCode(setup.secret,step)
  const enabled=await post('/auth/totp/enable',{challengeToken,code})
  check(enabled?.twoFactorEnabled===true&&enabled.recoveryCodes?.length===8&&!enabled.accessToken,'TOTP setup did not return eight recovery codes or returned a JWT during enrollment.')
  return {email,password,secret:setup.secret,step,recovery:enabled.recoveryCodes[0]}
}
async function voterChallenge(voter){
  return checkChallenge(await post('/auth/login',{email:voter.email,password:voter.password}),'TOTP_VERIFICATION')
}
async function waitForFreshStep(step){
  const next=(step+1)*30_000+1200
  if(next>Date.now()){info('Waiting for a fresh test authenticator code (up to 30 seconds)…');await wait(next-Date.now())}
}
async function authenticateAdmin(ask){
  const email=(await ask('Administrator email: ')).trim()
  const password=await ask('Administrator password (hidden): ',true)
  check(email&&password,'Administrator email and password are required.')
  const login=await post('/auth/login',{email,password})
  check(login?.nextStep==='TOTP_VERIFICATION','Administrator 2FA must already be enrolled. Finish setup in the browser, then run again.')
  const challengeToken=checkChallenge(login,'TOTP_VERIFICATION')
  info('Open Google Authenticator. If the current admin OTP was just used, wait for a new code.')
  const code=(await ask('Current administrator OTP (hidden): ',true)).trim()
  check(/^[0-9]{6}$/.test(code),'Enter a six-digit OTP.')
  const token=remember(await post('/auth/verify-otp',{challengeToken,code}))
  const profile=await get('/auth/me',token)
  check(profile?.role==='ADMIN'&&profile.approvalStatus==='APPROVED','The supplied account is not an approved administrator.')
  await get('/admin/dashboard',token)
  const health=await get('/admin/system-status',token)
  check(health?.backend==='UP'&&health?.database==='UP','Administrator health endpoint did not report ready components.')
  await get('/voter/dashboard',token,403,'FORBIDDEN')
  pass('Administrator password + actual OTP; admin/voter API isolation')
  return token
}
async function full(){
  const ask=openPrompt()
  info('\nThis runs ONLY against your local demo application through port 5173.')
  info('It creates two fictional voters, one fictional election, two candidates, one tiny synthetic test image and one test vote.')
  info('Those demo records remain in MySQL, including if the test stops early; existing elections/voters are not changed.')
  info('Only use your disposable academic demonstration database. No passwords, OTPs, tokens or test recovery codes are printed or saved.')
  const answer=(await ask('Type DEMO to confirm: ')).trim()
  if(answer!=='DEMO'){info('Cancelled before writing test data.');return}
  const admin=await authenticateAdmin(ask)
  rl.close();rl=null
  testLabel=randomUUID().slice(0,12)
  const voterA=await registerSynthetic('a')
  const voterB=await registerSynthetic('b')
  pass('Two synthetic registrations; QR enrollment; no JWT before second factor')
  // Recovery verifies genuine second factor for the second synthetic account.
  const recoveryChallenge=await voterChallenge(voterB)
  const tokenB=remember(await post('/auth/recover',{challengeToken:recoveryChallenge,recoveryCode:voterB.recovery}))
  const recoveryReplay=await voterChallenge(voterB)
  await post('/auth/recover',{challengeToken:recoveryReplay,recoveryCode:voterB.recovery},undefined,401,'SECOND_FACTOR_REJECTED')
  pass('Recovery code accepted once and replay rejected')
  await waitForFreshStep(voterA.step)
  const challengeA=await voterChallenge(voterA)
  const authA=await post('/auth/verify-otp',{challengeToken:challengeA,code:totpCode(voterA.secret,stepAt())})
  const tokenA=remember(authA)
  const profileA=await get('/auth/me',tokenA),profileB=await get('/auth/me',tokenB)
  check(profileA?.role==='VOTER'&&profileB?.role==='VOTER'&&profileA.approvalStatus==='PENDING'&&profileB.approvalStatus==='PENDING','Registered accounts must be pending voters.')
  await get('/voter/dashboard',tokenA,403,'FORBIDDEN')
  await get('/admin/dashboard',tokenA,403,'FORBIDDEN')
  await get('/admin/system-status',tokenA,403,'FORBIDDEN')
  pass('Real voter TOTP JWT; unapproved voter blocked from both role APIs')
  for(const id of [profileA.id,profileB.id]){
    const approved=await patch('/admin/voters/'+id+'/status',{status:'APPROVED'},admin)
    check(approved.approvalStatus==='APPROVED','Voter approval not reflected by server.')
  }
  check((await get('/voter/profile',tokenA)).approvalStatus==='APPROVED','Existing session did not reflect approval.')
  await get('/voter/dashboard',tokenA)
  await get('/admin/dashboard',tokenA,403,'FORBIDDEN')
  await get('/admin/system-status',tokenA,403,'FORBIDDEN')
  pass('Voter approval applied to live authenticated sessions; role isolation retained')
  const title='[VG9 DEMO] Integration '+testLabel
  const description='Synthetic end-to-end verification; not a real election.'
  const draft=await post('/admin/elections',{title,description,startAt:new Date(Date.now()+600_000).toISOString(),endAt:new Date(Date.now()+1_200_000).toISOString()},admin,201)
  check(draft?.status==='DRAFT'&&draft.id,'Election was not created as a draft.')
  electionId=draft.id
  info('Created test election ID '+electionId+' ('+title+').')
  const a='/admin/elections/'+electionId, v='/voter/elections/'+electionId
  const candidateA=await post(a+'/candidates',{fullName:'Demo Candidate A',designation:'Council representative',biography:'Fictional test candidate.'},admin,201)
  const candidateB=await post(a+'/candidates',{fullName:'Demo Candidate B',designation:'Council representative',biography:'Fictional test candidate.'},admin,201)
  check(candidateA.id&&candidateB.id&&!sameId(candidateA.id,candidateB.id),'Candidate creation failed.')
  check((await get(a+'/candidates',admin)).length===2,'Candidate readback does not match the draft.')
  const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEUlEQVR4nGMQULThqE1igFAAECwCqTy2H4QAAAAASUVORK5CYII=','base64')
  const form=new FormData()
  form.append('file',new Blob([image],{type:'image/png'}),'vg9-demo.png')
  const photo=await request('POST','/admin/candidates/'+candidateA.id+'/photo',{form,token:admin})
  const photoPath='/candidates/'+candidateA.id+'/photo'
  check(photo.photoPath==='/api'+photoPath,'Unexpected candidate photo path.')
  const adminImage=await request('GET',photoPath,{token:admin,binary:true})
  check(adminImage.length>8&&adminImage[0]===137&&adminImage[1]===80,'Protected candidate photo is not a PNG.')
  await request('GET',photoPath,{expected:401,errorCode:'UNAUTHENTICATED'})
  const eligible=await put(a+'/eligibility',{voterIds:[profileA.id]},admin)
  check(eligible.eligibleVoters===1&&sameId(eligible.voterIds[0],profileA.id),'Wrong eligibility assignment.')
  await get(v,tokenA,404,'NOT_FOUND')
  await get(v,tokenB,404,'NOT_FOUND')
  pass('Draft creation, two candidates, protected photo and eligibility saved; draft hidden from voters')
  const startAt=Date.now()+20_000
  const updated=await put(a,{title,description,startAt:new Date(startAt).toISOString(),endAt:new Date(startAt+600_000).toISOString()},admin)
  check(updated.status==='DRAFT','Draft update failed.')
  const scheduled=await post(a+'/schedule',undefined,admin)
  check(scheduled.status==='UPCOMING','Scheduled election is not upcoming.')
  await post(v+'/vote',{candidateId:candidateA.id},tokenA,409,'ELECTION_NOT_ACTIVE')
  check(!(await get('/voter/elections',tokenB)).some(item=>sameId(item.election.id,electionId)),'Ineligible voter sees this election.')
  await get(v,tokenB,404,'NOT_FOUND')
  await request('GET',photoPath,{token:tokenA,binary:true})
  await request('GET',photoPath,{token:tokenB,expected:404,errorCode:'NOT_FOUND'})
  pass('Future election scheduled; early vote blocked and ineligible voter hidden')
  info('Waiting for election to become ACTIVE (about 20 seconds)…')
  const deadline=Date.now()+45_000
  let detail
  do{
    detail=await get(v,tokenA)
    if(detail.election.status==='ACTIVE')break
    await wait(1_000)
  }while(Date.now()<deadline)
  check(detail?.election.status==='ACTIVE'&&detail.hasVoted===false,'Election did not become active. Check PC time and election status.')
  await get(a+'/results',admin,409,'RESULTS_UNAVAILABLE')
  await get(v+'/results',tokenA,409,'RESULTS_NOT_PUBLISHED')
  await post(v+'/vote',{candidateId:candidateA.id},tokenB,404,'NOT_FOUND')
  pass('Active election blocks ineligible voting and hides candidate totals')
  const receipt=await post(v+'/vote',{candidateId:candidateA.id},tokenA,201)
  check(isSuccessReceipt(receipt,electionId),'Vote receipt is missing or includes forbidden candidate/ballot data.')
  await post(v+'/vote',{candidateId:candidateB.id},tokenA,409,'ALREADY_VOTED')
  const history=(await get('/voter/history',tokenA)).filter(row=>sameId(row.electionId,electionId))
  check(history.length===1&&!Object.hasOwn(history[0],'candidateId')&&!Object.hasOwn(history[0],'ballotId'),'Participation history must contain one record without candidate or ballot data.')
  const stats=await get(a+'/statistics',admin)
  check(stats.eligibleVoters===1&&stats.votesCast===1&&stats.turnoutPercentage===100,'Turnout changed unexpectedly after duplicate vote.')
  check((await get(v,tokenA)).hasVoted===true,'Voter detail does not reflect participation.')
  pass('Single recorded vote, duplicate rejected, receipt/history and turnout consistent')
  check((await post(a+'/close',undefined,admin)).status==='COMPLETED','Closing did not complete voting.')
  await get(v+'/results',tokenA,409,'RESULTS_NOT_PUBLISHED')
  const final=await get(a+'/results',admin)
  check(final.totalVotes===1&&final.eligibleVoters===1&&final.outcome==='WINNER'&&sameId(final.leadingCandidateIds[0],candidateA.id),'Final results do not match the recorded synthetic ballot.')
  const counts=Object.fromEntries(final.candidates.map(row=>[row.candidateId,row.votes]))
  check(counts[candidateA.id]===1&&counts[candidateB.id]===0,'Final candidate totals incorrect.')
  const published=await post(a+'/publish',undefined,admin)
  check(published.election.status==='RESULTS_PUBLISHED','Results not published.')
  const visible=await get(v+'/results',tokenA)
  check(visible.totalVotes===1&&visible.outcome==='WINNER'&&sameId(visible.leadingCandidateIds[0],candidateA.id),'Published voter result differs from final admin result.')
  await get(v+'/results',tokenB,404,'NOT_FOUND')
  pass('Closed, final results verified, published only to eligible voters')
  const logs=await get('/admin/audit-logs?page=0&size=100',admin)
  check(logs.items.some(row=>row.action==='RESULTS_PUBLISHED'&&sameId(row.targetId,electionId)),'Publication audit event missing.')
  pass('Publication audit event verified')
  await logout(tokenA);await logout(tokenB);await logout(admin)
  pass('All test sessions logged out and revoked')
  info('\nINTEGRATION CHECK PASSED. Demo election ID: '+electionId+'.')
  info('Open Administrator → Elections to see the published demo election. The synthetic voters and election remain in MySQL.')
  info('This verified actual HTTP APIs through the frontend proxy, not browser rendering or restart persistence.')
}
try{
  check(args.length===0||healthOnly||releaseCheck,'Usage: node scripts/integration-check.mjs [--health-only|--release-check]')
  await health()
  if(releaseCheck){await previewHeaders();info('Release checks passed. No data changed. Browser workflow remains a separate check.')}
  else if(healthOnly)info('Health checks passed. No data changed.')
  else await full()
}catch(error){
  process.exitCode=1
  info('\nCHECK STOPPED: '+(cancelled?'Cancelled by user.':isCheckFailure(error)?error.message:'An unexpected local integration-check error occurred.'))
  if(electionId)info('Test election ID '+electionId+' may contain partial data; inspect it using the admin UI.')
  if(testLabel)info('Synthetic test records may already exist. No automatic mutation retries or deletions were attempted.')
  info('If an admin OTP was already used, wait for the next code. For HTTP 429, wait about one minute.')
}finally{
  rl?.close()
  for(const token of tokens){try{await post('/auth/logout',undefined,token)}catch{info('A test session could not be revoked; it will expire.')}}
}
