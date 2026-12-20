# API contract
Base URL during local development: http://127.0.0.1:8080/api
Frontend: relative /api through Vite proxy.

## Implemented in Module 1 (historical response, superseded by Module 10 below)
GET /api/health (public, read-only)
- 200: {"backend":"UP","database":"UP"}
- 503: {"backend":"UP","database":"DOWN"} (when the application remains running but the query fails)
- If the backend fails to start, there is no health response.

## Planned endpoints (not implemented)
Authentication: POST /auth/register, /auth/totp/setup, /auth/totp/enable, /auth/login, /auth/verify-otp, /auth/recover, /auth/logout.
Voter: GET /voter/profile, /voter/dashboard, /voter/elections, /voter/elections/{id}, /voter/history, /voter/elections/{id}/results; POST /voter/elections/{id}/vote.
Admin: GET /admin/dashboard, /admin/voters, /admin/elections, /admin/elections/{id}/candidates, /admin/elections/{id}/statistics, /admin/audit-logs; PATCH /admin/voters/{id}/status; POST /admin/elections, /admin/elections/{id}/candidates, /admin/elections/{id}/close, /admin/elections/{id}/publish; PUT /admin/elections/{id}, /admin/candidates/{id}, /admin/elections/{id}/eligibility; DELETE /admin/candidates/{id}.
DTOs, error formats, status codes and permission policy for planned endpoints will be finalized in Modules 2-5 before frontend integration.

## Module 2 response format
Future business REST endpoints return a DTO envelope:
- success: {"success":true,"message":"...","data":{},"timestamp":"<ISO UTC timestamp>"}
- failure: {"success":false,"message":"...","errorCode":"VALIDATION_FAILED","errors":{"field":"message"},"timestamp":"<ISO UTC timestamp>"}
Optional data/errors are omitted when null. MVC exceptions are converted by GlobalExceptionHandler: invalid input 400, access denial 403, missing resources 404, unsupported methods 405, data conflicts 409, unexpected failures 500. Security-filter errors will be integrated with the envelope when authentication is built.
The existing /api/health response is unchanged to keep the frontend status page compatible.
UserSummary, ElectionSummary, and CandidateSummary are safe response DTOs, not direct entity serialization.
CreateElectionRequest: title, description, startAt (UTC ISO Instant), endAt (UTC ISO Instant).
CastVoteRequest: candidateId (positive long); voter identity will come from the authenticated principal.

## Module 3 implemented authentication contracts
POST /api/auth/register: {fullName,email,studentId,password,confirmPassword}; status 201, data {nextStep:"TOTP_ENROLLMENT", challengeToken, expiresAt, approvalStatus:"PENDING"}.
POST /api/auth/login: {email,password}; status 200, data {nextStep:"TOTP_ENROLLMENT" or "TOTP_VERIFICATION", challengeToken, expiresAt, approvalStatus}; invalid credentials 401; throttled 429. No JWT before TOTP.
GET /api/auth/me: fully authenticated bearer JWT required, any account status; data UserSummary. POST /api/auth/logout: revokes current JWT session.
GET /api/voter/profile: fully authenticated approved VOTER required.
JWT responses after TOTP in Module 4: {tokenType:"Bearer",accessToken,expiresAt,user}. Access tokens are HS256, issuer voteguard, audience voteguard-api, 15-minute lifetime, amr ["pwd","otp"], random jti; no personal data or authorization role in claims.
403 for authorized identity lacking required role; 401 for no/invalid authentication; 409 duplicate registration; 400 validation failures. Existing health response remains unchanged.
Only registration/login/health are public now; TOTP endpoints remain planned until Module 4.

## Module 4 implemented second-factor contracts
All four public endpoints require a valid, unconsumed, short-lived password-verified challenge in the JSON body (not in Authorization), have no-store responses, and never issue tokens during enrollment.
- POST /api/auth/totp/setup: {challengeToken}; 200 data {secret,qrCodeDataUrl,otpauthUri,accountEmail,expiresAt}. ENROLLMENT challenge only, TOTP disabled.
- POST /api/auth/totp/enable: {challengeToken,code}; six-digit code string. 200 data {twoFactorEnabled:true,nextStep:"LOGIN",approvalStatus,recoveryCodes:[eight codes]}. ENROLLMENT challenge consumed; no JWT. Recovery codes shown once.
- POST /api/auth/verify-otp: {challengeToken,code}; LOGIN challenge only. 200 data TokenResponse {tokenType,accessToken,expiresAt,user}. JWT amr ["pwd","otp"].
- POST /api/auth/recover: {challengeToken,recoveryCode}; LOGIN challenge only; valid unused code consumed. 200 data TokenResponse, JWT amr ["pwd","recovery"].
- 400 malformed body, 401 expired/consumed/invalid challenges or wrong/replayed second factor, 409 enrollment secret not initialized, 429 attempt/rate limits.
- Profile and logout contracts unchanged. Password-only challenge cannot authorize JWT routes.

## Module 5 implemented business endpoints
All use existing ApiResponse<T> envelope except binary photo. Authenticated approved roles required. /auth/me stays accessible after 2FA to pending/rejected users to display status. Use application-issued JWT only.
Admin:
- GET /admin/dashboard -> AdminDashboard {registeredVoters,approvedVoters,pendingVoters,totalElections,activeElections,completedElections,totalCandidates,turnout:[ElectionStatistics],recentActivities:[AuditEntry]}.
- GET /admin/voters?search=&status=PENDING -> [UserSummary]; status optional.
- PATCH /admin/voters/{id}/status {status:"APPROVED"|"REJECTED"} -> UserSummary. Only pending voters; approval requires enrolled TOTP.
- GET /admin/elections -> [ElectionSummary]; GET /admin/elections/{id} -> ElectionSummary.
- POST /admin/elections, PUT /admin/elections/{id} {title,description,startAt,endAt} -> ElectionSummary (201 for create). DELETE /admin/elections/{id} -> 200, draft only.
- POST /admin/elections/{id}/schedule, /unschedule, /close -> ElectionSummary (empty body).
- GET /admin/elections/{id}/candidates -> [CandidateSummary]; POST same, PUT /admin/candidates/{id} {fullName,designation,biography} -> CandidateSummary (201 for add); DELETE /admin/candidates/{id}.
- POST /admin/candidates/{id}/photo multipart file -> CandidateSummary. photoPath is authenticated API URL or null. GET /api/candidates/{id}/photo -> PNG binary (admin or eligible approved voter). Frontend should fetch as authenticated blob, not unprotected static URL.
- GET /admin/elections/{id}/eligibility -> {electionId,voterIds,eligibleVoters}; PUT same {voterIds:[long]} -> same response.
- GET /admin/elections/{id}/statistics -> {election:ElectionSummary,eligibleVoters,votesCast,turnoutPercentage,candidateCount}. No live candidate counts.
- GET /admin/elections/{id}/results, POST /admin/elections/{id}/publish -> ElectionResults (only completed/published).
- GET /admin/audit-logs?page=0&size=50 -> {items:[AuditEntry],page,size,totalElements,totalPages}.
Voter:
- GET /voter/dashboard -> {profile:UserSummary,active:[VoterElectionItem],upcoming:[VoterElectionItem],completed:[VoterElectionItem],publishedResults:[VoterElectionItem],history:[ParticipationItem]}.
- GET /voter/elections -> [{election:ElectionSummary,hasVoted}]; GET /voter/elections/{id} -> {election,hasVoted,candidates:[CandidateSummary]}.
- POST /voter/elections/{id}/vote {candidateId} -> 201 {electionId,voted:true,votedAt}, no ballot ID or candidate.
- GET /voter/history -> [{electionId,electionTitle,votedAt}].
- GET /voter/elections/{id}/results -> ElectionResults after publication and eligibility only.
ElectionSummary: {id,title,description,startAt,endAt,status} with UTC ISO-8601 instants.
CandidateSummary: {id,fullName,designation,biography,photoPath}; photoPath may be null.
ElectionResults: {election,eligibleVoters,totalVotes,turnoutPercentage,candidates:[{candidateId,fullName,designation,photoPath,votes,percentage}],outcome:"WINNER"|"TIE"|"NO_VOTES",leadingCandidateIds:[long]}. No individual vote info.
Errors: 400 validation/invalid candidate/invalid dates, 401 unauthenticated, 403 wrong role, 404 missing or ineligible, 409 business conflict/lifecycle/duplicate/results not published, 413 photo too large.

## Module 6 frontend consumption
Axios public requests cover health/register/login/TOTP setup/enable/verify/recover; the protected client adds a memory-only Bearer token for /auth/me and /auth/logout, and is reusable for future voter/admin APIs. No new endpoints. Use returned expiresAt rather than hardcoding 15 minutes. Account route guards consume role and approvalStatus from the server's TokenResponse and profile response; all backend permission checks remain authoritative.

## Module 7 frontend consumption
Approved voter routes consume /voter/dashboard, /voter/elections, /voter/elections/{id}, /voter/elections/{id}/vote, /voter/history, /voter/profile and /voter/elections/{id}/results. The vote body is exactly {candidateId: positive long}. Receipt view re-reads participation history and selects only the current electionId; no candidate choice persisted. The UI uses server lifecycle status and hasVoted, plus a browser scheduled-end countdown for convenience; server validation remains authoritative. Candidate images are requested only through the matching /api/candidates/{id}/photo protected path via Axios blob and revocable object URLs. Election result data is requested only from the existing voter results API, which rejects unpublished and ineligible elections. No new endpoints.

## Module 8 frontend consumption
All existing /api/admin/** endpoints are consumed via the same guarded authenticated client. AdminApi sends exact DTOs (title/description/startAt/endAt UTC ISO Instants; candidate fullName/designation/biography; voter status; eligibility voterIds unique numeric array). Photo upload uses multipart FormData field file, not a JSON body. GET audit-logs accepts page and size. Live turnout uses /statistics and /dashboard only. Final results are fetched from /admin/elections/{id}/results, published using /publish; voters retain their separate published-results-only API. No new endpoints. Mutation responses refresh authoritative reads; there are no automatic mutation retries.

## Module 9 integration review
Shared Axios client enforces local baseURL /api and known relative health/auth/admin/voter/candidates path families, rejects invalid success envelopes, preserves the separate public vs authenticated clients and memory-only JWT. DTO and API endpoints unchanged; binary protected PNG and raw health response are intentionally not unwrapped. The dependency-free script tests real HTTP requests via Vite proxy and directly checks /api/health on Spring Boot. Its test accounts and election are fictional and created only on explicit local confirmation.


## Module 10 current diagnostic contracts
- GET /api/health (public, read-only; replaces the old two-field public response): HTTP 200 {"status":"UP"} when the backend readiness query succeeds; HTTP 503 {"status":"DOWN"} when it fails. No response if Spring Boot is not running. Cache-Control: no-store.
- GET /api/admin/system-status (approved administrator JWT only): HTTP 200 success envelope, data {"backend":"UP","database":"UP"} or {"backend":"UP","database":"DOWN"} when the admin session can still be authenticated but the readiness query fails. Missing/invalid JWT: 401 UNAUTHENTICATED. A valid voter JWT or account without administrator authority: 403 FORBIDDEN. An outage can prevent authentication itself; a failed request is not a verified component failure. No credentials, database host/port, or raw exceptions are returned.
- All other authentication, administration and voting endpoint contracts are unchanged. The admin UI requests only the protected details; the public readiness and release check consume the new minimal health response.
