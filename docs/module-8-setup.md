# Module 8 — administrator dashboard

## Merge and run (Windows)
1. Stop the Vite server in VS Code. Back up your existing VoteGuard folder.
2. Extract the ZIP separately. From the extracted VoteGuard copy frontend and docs folders and README.md into your original VoteGuard. Merge/replace conflicting files. Do not delete your existing frontend or node_modules.
3. Run Spring Boot in IntelliJ using the existing Run Configuration and MySQL credentials, JWT signing key and TOTP encryption key. Do not change them. The backend and DB files are untouched.
4. In VS Code terminal inside the original frontend:
   ```powershell
   npm.cmd run build
   npm.cmd run dev
   ```
   If dependencies are missing, run npm.cmd install; no additional dependencies were introduced. Visit http://127.0.0.1:5173.
5. Sign in as the administrator with email/password and current Google Authenticator OTP. Voters cannot access admin pages. Admin cannot access voter pages.

## Quick browser-only end-to-end demonstration
Use your local demo database and fictional election/candidate names. No Postman setup is needed.

### A. Approve the test voter
- Navigate Voters. Locate your test voter by name, student ID or email.
- If PENDING and 2FA enabled, click Approve and confirm. If already APPROVED do nothing. Approval/rejection is terminal; do not reject an account you intend to use for testing. If 2FA not enrolled, log in as voter and complete setup before approval.
- You may keep admin and voter signed in on separate browser tabs (each page has its own in-memory JWT). If refreshing the browser itself, sign in again. Use the app Refresh buttons to update data without losing the session.

### B. Create a complete draft
- Elections > Create election. Title: Student Council Demo Election. Description: Fictional local demonstration. Select future start and later end times using local datetime inputs. The initial dates are approximately ten and forty-five minutes from now, adjustable.
- Create draft. The election workspace shows three readiness conditions.
- Manage candidates > Add candidate. Enter a fictional name, designation, and biography. Save. Repeat for a second candidate. Optional Upload photo: JPEG or PNG <=2 MB and <=2000 x 2000 pixels. The server checks the real image and re-encodes it. Return to election.
- Assign eligible voters. Check the approved test voter's row. Save eligibility and confirm. The UI replaces the entire previous selection; search does not discard selections. Return to election.
- Edit draft if the start time is now too near/past. For a quick test, after candidates and eligibility are ready, choose a start several minutes in the future (e.g. two or three minutes) and an end 15+ minutes later. Ensure the PC time is automatic. Save.

### C. Schedule and vote
- Once all three readiness items are ready, click Schedule election and confirm. Status becomes UPCOMING. Do not close early before the voter has voted.
- In a separate tab open VoteGuard and sign in as your approved eligible voter, with the voter authenticator code.
- Elections > select the scheduled election. Wait until start time. Click the in-app Refresh button; the status should become ACTIVE. Choose one candidate, Review vote, then confirm. This records a real vote in your demo DB. Do not submit again if connection is uncertain; check participation history first.
- Receipt confirms participation without candidate or ballot ID. Election must now show Voted, and voting again must be unavailable. Voting history should show one record.

### D. Close and publish
- Back on admin tab, open the election and Refresh. Statistics should show one vote and corresponding turnout. Candidate vote totals are not exposed while voting is active.
- Close voting > confirm; status becomes COMPLETED (or wait for scheduled end). Closing is irreversible.
- Review and publish results: inspect actual counts and chart (winner, tie, or no votes), then click Publish results and confirm. Status should be RESULTS_PUBLISHED. Publication is irreversible.
- Back on the voter tab choose Results > Refresh. Open the result for the eligible election. Verify candidate totals equal the administrator's final results.
- Admin Audit logs should show actions such as election creation, candidate additions, eligibility change, schedule, close and publication. No candidate choice is included in the audit history.

## Admin routes
- /admin: GET dashboard
- /admin/voters: GET voters, PATCH voters/{id}/status
- /admin/elections and /admin/elections/new: GET elections, POST elections
- /admin/elections/:id: statistics and lifecycle POST schedule/unschedule/close, DELETE draft
- /admin/elections/:id/edit: GET election, PUT election
- /admin/elections/:id/candidates: candidate GET, POST, PUT, DELETE and multipart upload (file)
- /admin/elections/:id/eligibility: GET/PUT eligibility and GET approved voters
- /admin/elections/:id/statistics: turnout only
- /admin/elections/:id/results and /admin/results: final review and publication
- /admin/audit-logs: GET paginated audit logs
The frontend uses the existing /api/admin prefix and Bearer JWT via local Vite proxy.

## Decisions and limitations
- Draft only editing, candidates, eligibility and deletion; an upcoming election can be returned to draft before its start. Server status always controls operations; browser date checks are advisory, and refresh detects status changes. No auto-polling.
- Explicit confirmations for final approval/rejection, eligibility replacement, schedule, return to draft, delete, close and publish. Mutation double-click lock; no automatic retry if network failure. Refresh server state before any retry.
- Only approved voters receive eligibility; at least one approved eligible voter and two candidates are required for scheduling. Dates use browser local time, converted to UTC Instants. Input controls use minute precision.
- No fake counts, no live candidate totals. Results publication is allowed only after voting ends; server computes winner/tie/no-vote outcome. Audit table displays actual events paginated by server.
- JWT remains in memory; browser reload requires a new login. No SQL migration, Java change, new dependency or secret is included.
- 14 pure logic tests (five added in Module 8) passed against merged source. To repeat, run node --test tests/*.test.js from frontend. Relative import and JS syntax checks passed; full Vite build and live browser/MySQL integration must be performed locally. Do not treat UI-only duplicate prevention as backend test coverage; verify duplicate API, wrong role, ineligible, expired token and concurrency checks in Modules 9–10. Academic prototype only.
