# Module 5 — Election, candidate and voting backend

## 1. Install update
Stop backend; back up original VoteGuard. Extract VoteGuard_Module_5_Update.zip, copy backend and docs and paste into original VoteGuard, choosing merge/replace. Do not delete original folders. No SQL scripts or changes to frontend. Reload Maven in IntelliJ (adds spring-security-test as a test-only dependency).
Use your existing IntelliJ environment variables: VG_DB_USER, VG_DB_PASSWORD, VG_JWT_SECRET_BASE64 and VG_TOTP_ENCRYPTION_KEY_BASE64. Do not generate new values. Optional VG_CANDIDATE_DIR defaults to ./uploads/candidates in backend's working directory.

## 2. Build and test
IntelliJ terminal at VoteGuard/backend:
```powershell
.\mvnw.cmd test
```
Then run VoteGuardApplication. http://localhost:8080/api/health should report backend/database UP.
Regular tests include result math, image validation and prior tests. Real MySQL integration tests are opt-in; use Module 4's full DB test command (VG_RUN_DB_TESTS=true and the three existing secrets in that same terminal). ElectionFlowIntegrationTest uses mocked authenticated principals to exercise actual MVC/DB business routes in a rollback-only test transaction; prior Module 4 integration verifies actual JWTs. ConcurrentVoteIntegrationTest runs two separate database transactions on synthetic records and cleans those test records afterward. Use only your local demo database; if tests are force-stopped, their synthetic records may remain. No tests should run on an actual election database.

## 3. Postman preparation
First log in as admin using POST /api/auth/login and POST /api/auth/verify-otp (Module 4). Use the admin's own authenticator code. Store the returned accessToken in a local private Postman environment variable named adminToken. Do the same as an enrolled voter for voterToken. Tokens expire after 15 minutes, so repeat login + current OTP when needed. Do not share/export environment values or secrets; use a local-only environment or Postman Vault where available.
Import docs/VoteGuard_Module5.postman_collection.json. This optional collection contains no real credentials or JWTs. Choose your local environment. It uses baseUrl=http://localhost:8080/api. Set voterId from the admin voters response. Election/candidate IDs are captured after create requests; use candidateAId to vote. Request authorization is set to Bearer {{adminToken}} or {{voterToken}}. When sending manually use Authorization -> Bearer Token and paste the correct token.

## 4. Administrator workflow (all require admin Bearer JWT)
Base URL http://localhost:8080/api.

1. GET /admin/voters?status=PENDING — find the enrolled voter ID. GET /admin/voters?search=demo supports search by name/email/student ID.
2. PATCH /admin/voters/{voterId}/status with Body raw JSON:
```json
{"status":"APPROVED"}
```
The voter must have TOTP enabled. Registration decisions are final for this prototype (same decision is harmless). This avoids revoking eligible voters during a live election. Do not reject the demonstration voter if you want to use it for voting.

3. POST /admin/elections with JSON {title,description,startAt,endAt}. Use UTC ISO timestamps in the future. Easiest: use imported collection's Create election request (its pre-request script sets start 3 minutes and end 30 minutes from now). Or set the pre-request script yourself:
```javascript
pm.variables.set("startAt", new Date(Date.now()+3*60*1000).toISOString());
pm.variables.set("endAt", new Date(Date.now()+30*60*1000).toISOString());
```
Body:
```json
{"title":"Demo Student Council Election 2","description":"Fictional local project demonstration","startAt":"{{startAt}}","endAt":"{{endAt}}"}
```
Expected HTTP 201 status DRAFT; copy data.id (electionId). If you need longer setup time, edit the draft using PUT /admin/elections/{id} with new future times.

4. POST /admin/elections/{electionId}/candidates twice. Fictional examples:
```json
{"fullName":"Demo Candidate A","designation":"President","biography":"Fictional candidate for the student council demonstration."}
```
Second request uses Demo Candidate B. HTTP 201 for both; record IDs. GET candidates lists them.
Optional photo: POST /admin/candidates/{candidateId}/photo, choose Body -> form-data, key file (File type, not Text), select JPEG or PNG <=2MB and <=2000x2000. The server decodes and re-encodes to local PNG at <=800px, generated filename, outside static resources. GET /candidates/{id}/photo with appropriate Bearer token returns PNG binary.

5. PUT /admin/elections/{electionId}/eligibility
```json
{"voterIds":[123]}
```
Replace 123 with actual approved voter ID. This replaces the complete draft eligibility list.

6. POST /admin/elections/{electionId}/schedule with no body. Must be before start time, with >=2 candidates and >=1 approved eligible voter. State becomes UPCOMING; status changes automatically to ACTIVE by server time. GET /admin/elections/{electionId} for status. If still UPCOMING, can POST /unschedule to return to draft before start, edit, and reschedule. No candidate/eligibility changes or election deletion once scheduled unless safely unscheduled before start.
Do not try to vote before ACTIVE.

## 5. Voter workflow
Login as the approved voter (fresh second-factor verification); use VOTER bearer token, not admin's. (If a pending voter already has a still-valid token, current DB status is checked on every request, so role is updated after approval.)
1. GET /voter/dashboard and GET /voter/elections — shows only non-draft elections for which this voter is eligible. Select electionId.
2. GET /voter/elections/{electionId} — candidate list and hasVoted.
3. When ACTIVE, POST /voter/elections/{electionId}/vote with JSON:
```json
{"candidateId":456}
```
Replace 456 with actual candidate ID belonging to this election. Expected HTTP 201: data {electionId,voted:true,votedAt}. No voter-to-ballot link or candidate choice in receipt or audit logs. Re-send same request: HTTP 409 ALREADY_VOTED. GET /voter/history -> participation records only. GET /voter/elections/{id}/results before publication -> 409.

## 6. Admin close and publish
1. GET /admin/elections/{id}/statistics with admin JWT -> total eligible, participation count, turnout percentage, candidate count. There are no live candidate vote totals; GET /admin/elections/{id}/results returns 409 while active.
2. POST /admin/elections/{id}/close after election becomes ACTIVE, or wait for end date. Closes voting immediately if active (administrator chooses this). A closed election cannot reopen.
3. GET /admin/elections/{id}/results -> final vote counts, percentages, winner/tie/NO_VOTES. Not available to voter before publication.
4. POST /admin/elections/{id}/publish -> result status RESULTS_PUBLISHED (available automatically after natural end too, once admin publishes). Counts verified against participation and eligibility before publication.
5. Voter GET /voter/elections/{id}/results -> HTTP 200 and final results. Try voting again -> HTTP 409 ELECTION_NOT_ACTIVE.
6. Admin GET /admin/dashboard and GET /admin/audit-logs?page=0&size=50 -> actual counts/activity. Records do not contain a user's ballot choice.

## 7. Database verification
Run as administrator in MySQL Workbench; replace 123 with test election ID. Never query or export individual ballot choices joined against participation.
```sql
USE voteguard;
SELECT COUNT(*) AS eligible FROM election_eligibility WHERE election_id=123;
SELECT COUNT(*) AS participation FROM voter_participation WHERE election_id=123;
SELECT COUNT(*) AS ballots FROM ballots WHERE election_id=123;
```
After one valid vote: participation=1 and ballots=1. A second request must leave both counts unchanged.

## 8. Troubleshooting
401: missing/expired/invalid bearer JWT; get fresh token after 2FA. 403: wrong role or unapproved voter. 404: nonexistent election or voter not eligible. 400: malformed body, incorrect candidate or future dates. 409: state conflict, duplicate vote, unpublished results, unapproved enrollment. 413: file too large.
If Maven/DB validation fails, send relevant error text with all secrets removed; do not disable schema validation or change table constraints.

## Design decisions and limitations
- DRAFT-only edits, explicit schedule and unschedule (only before start). Admin must confirm two candidates and one eligible voter. Status derives from UTC server time, uses [start,end) boundaries. Early closure is an explicit irreversible admin action.
- Voter results restricted to eligible voters and publication; approved admin can review completed results before publishing.
- Terminal voter approval/rejection instead of arbitrary post-approval revocation; enrollment required before approval. Current approval and role are checked by JWT authentication and service logic.
- All modifications and voting acquire election row write lock; READ_COMMITTED transactions avoid stale snapshot reads. Separate participation + ballot inserts commit atomically. DB unique participation and eligibility/candidate foreign keys back service logic. Same election row serializes voters, appropriate for college prototype but reduces high-scale throughput.
- Ballot table contains only random ID, election ID, candidate ID; no individual timestamp/voter ID. Privileged DB operators may still infer choices from metadata or tiny voter populations. This is not cryptographic anonymity; no aggregate candidate counts appear while active.
- Photos are safely generated filenames and served by authenticated API; old/new files cleaned on transaction completion where possible. A sudden process crash can leave unused files; retain filesystem alongside database backup. Do not access uploads through a public static directory.
- Demo data only; not for real production elections.
