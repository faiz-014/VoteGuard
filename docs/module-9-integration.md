# Module 9 — complete system integration

Modules 6–8 already use the actual Module 5 backend. Module 9 reviews integration, removes obsolete placeholder code, strengthens local API error handling, and supplies a real-HTTP test tool and browser checklist. No Java code, SQL schema, existing keys, existing JWT duration, or npm dependencies are changed.

## 1. Merge and start
Stop Vite in VS Code (Ctrl+C), back up original VoteGuard, extract update separately and copy its frontend, docs and README.md into existing VoteGuard. Merge/replace files; do not delete node_modules, package-lock.json, existing backend or database. Start MySQL and VoteGuardApplication in IntelliJ with your existing Run Configuration. In VS Code terminal in the original VoteGuard/frontend:
```powershell
npm.cmd run build
npm.cmd run dev
```
Open http://127.0.0.1:5173. Backend health URL: http://localhost:8080/api/health, expected {"status":"UP"} after applying Module 10 (older Module 9 response has two UP fields). Opening bare localhost:8080 or authenticated endpoints without a JWT may give UNAUTHENTICATED; this is not a startup failure. After a restart, sign in again with current OTP; existing database credentials, TOTP settings and records are unchanged.

## 2. Quick read-only check (recommended first)
Keep both servers running. Open another VS Code terminal (frontend folder) and execute:
```powershell
node scripts/integration-check.mjs --health-only
```
Expected: Spring Boot/MySQL PASS, Vite proxy PASS, protected API rejects missing/invalid JWT PASS after Module 10. No test records created.

## 3. Optional automated complete HTTP workflow (no Postman)
**Use only your local disposable academic demo database.** This command creates TWO fictional voter accounts, one clearly labelled test election, two candidates, one tiny generated test image and one test vote. They remain in MySQL/local photo storage (including partial records if interrupted). Do not use a real election database. Existing voter/election records are not edited; your existing administrator is used for ordinary authorized login and permitted operations on new synthetic records. Test passwords/keys/recovery codes are random and not saved, so don't plan to sign in as these test voters afterward. Test sessions are logged out when possible.

```powershell
node scripts/integration-check.mjs
```

Type DEMO to confirm, then enter your existing administrator email, password and current six-digit Google Authenticator OTP. The terminal hides password/OTP. If you used the same admin OTP just now, wait until a new code appears. Your administrator must already have 2FA configured. No real credentials, JWTs, authenticator secrets or recovery codes are printed or written into files. Do not send credentials/screenshots of secret fields to anyone.

The test does the following without manual Postman:
1. Direct health and proxy health; reject missing JWT.
2. Real administrator 2FA login and role restrictions.
3. Create fictional voters, real QR/TOTP enrollment, password-only challenge blocked; use actual generated TOTP for one synthetic voter and a single-use recovery code for the other.
4. Reject pending voter, approve both synthetic voters, verify live JWT role checks.
5. Create/update a draft, add two candidates, upload and read a tiny synthetic PNG, assign only one approved voter. Hide draft and protected image from unauthorized callers.
6. Schedule approximately 20 seconds in the future. Reject early vote; wait for ACTIVE. Reject ineligible voter and unpublished results.
7. Cast one test vote, reject second vote even with another candidate, verify one participation receipt and 100% turnout (one eligible voter).
8. Close, verify candidate totals, publish, verify results visible to eligible voter and hidden from second synthetic ineligible voter.
9. Verify audit event and revoke issued test JWTs.

This normally takes roughly one to two minutes, depending on timing and local performance. Do not stop the servers during the check. It never retries mutation requests automatically. If it stops, read the failing endpoint/status/error code, inspect the printed demo election ID and state before retrying. A fresh invocation creates a new uniquely named demo; it does not resume the prior one. Drafts can be deleted through the admin UI; completed/published elections deliberately cannot be deleted by the normal app. Avoid repeatedly running against your presentation database.

## 4. Browser integration checklist
The script verifies actual HTTP APIs via Vite, **not rendering or browser clicks**. For a complete demo with your own existing approved voter, follow Module 8's UI workflow (use a separate fictional election and your real local test voter, not the automatically created synthetic voter):
- Admin: dashboard, voters, create election, add two candidates, assign eligible voter; set start 2–3 minutes in future, schedule.
- Voter in a separate browser tab: login, open election after start, select candidate, confirm vote, verify receipt and duplicate UI prevention.
- Admin: refresh statistics, close voting, review and publish results.
- Voter: open published result and verify totals. Ensure admin paths are denied from voter session.
- Restart backend (same secrets and DB), log in again; verify demo election and final totals remain. Do not regenerate secrets or rerun schema.

For a quick persistence check in MySQL Workbench, use the ID printed by the automated test. Replace 123 with that fictional election ID, run these read-only queries:
```sql
USE voteguard;
SELECT id, title, state FROM elections WHERE id = 123;
SELECT COUNT(*) AS eligible FROM election_eligibility WHERE election_id = 123;
SELECT COUNT(*) AS participation FROM voter_participation WHERE election_id = 123;
SELECT COUNT(*) AS ballots FROM ballots WHERE election_id = 123;
```
Expected after passing automated test: state RESULTS_PUBLISHED, eligible=1, participation=1, ballots=1. Query aggregate counts only; do not join individual ballot choice with participant identities.

## 5. Test commands and scope
```powershell
node --test tests/*.test.js
```
19 pure-logic/contract tests pass in the generation environment. The new tests cover API path restrictions, response envelope, independent TOTP generator known values, simulated HTTP request/status and privacy rules. Full npm build, Spring/MySQL runtime, live script, browser UI and restart verification need your computer. This module does not assert successful live integration until the checks actually pass. Module 10 adds further security tests, protected diagnostics and a compiled preview release check. See module-10-final-testing.md for the current final checklist.

Troubleshooting:
- 401 UNAUTHENTICATED: missing/expired/revoked JWT; login again. For invalid OTP wait for a fresh code and synchronize phone/PC clocks.
- 403 FORBIDDEN: role or pending approval mismatch, not a server crash.
- 404 NOT_FOUND: election not found, draft or voter ineligible.
- 409: protected lifecycle/duplicate vote/unpublished results. Read error code, refresh status.
- 429: rate limit; wait about a minute before restarting authentication.
- Proxy error/non-JSON: start Spring Boot + MySQL and ensure Vite uses port 5173. Check direct health, then health-only mode.
- Do not disable 2FA, JWT verification, database constraints or protected routes to bypass a failing test.
