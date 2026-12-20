# Module 7 — voter dashboard and voting interface

## 1. Merge and run on Windows
Stop the Vite development server in VS Code (Ctrl+C). Back up your existing project. Extract the Module 7 update separately, then copy its VoteGuard/frontend and docs directories and README.md into your existing VoteGuard folder, merging and replacing conflicting files. Do NOT delete the original frontend. Preserve node_modules, package-lock.json, package.json and vite.config.js.

This update has no Java/SQL changes and no new npm packages. Keep all existing IntelliJ environment variables, keys, MySQL data, Module 5 import correction and any temporary JWT expiry change. Recharts and Lucide are already listed in the original package.json.

Start MySQL and VoteGuardApplication in IntelliJ as usual. Verify http://localhost:8080/api/health. In VS Code terminal inside the original VoteGuard/frontend:
```powershell
npm.cmd run build
npm.cmd run dev
```
If dependencies are missing only, run npm.cmd install before build. Visit http://127.0.0.1:5173.

## 2. Quick checks (no Postman required)
Sign in as an APPROVED voter with email, password and current Google Authenticator code. The sidebar should show Dashboard, Elections, Voting history, Results, My profile, System status. Click each. A pending/rejected voter continues seeing approval status instead of business routes. Admin sees the Module 6 account overview until Module 8.

If no eligible scheduled election has been created, everything should correctly show empty states, with zero real counts. This is expected, not a frontend error. Since you deferred election creation/testing in Module 5, you can verify navigation and genuine empty states now; a full vote test can wait until Module 8 creates and schedules elections through the UI. Do not add fake data to the frontend.

## 3. When an eligible test election is available
- The election must contain at least two candidates and this approved voter must be included in eligibility. Use the existing Module 5 admin APIs if desired, or use Module 8 when ready.
- UPCOMING: view candidate info and scheduled countdown; no selectable ballot. Refresh after the start. ACTIVE: select only one candidate; Review vote; verify candidate and election in the modal. Cancel to return before confirmation. Confirm once to cast a real vote in the demo database.
- The receipt must confirm recorded participation and show election plus timestamp, never the candidate or ballot ID. Voting history must show the same record. Election details must show Voted and cannot submit another ballot. The server's unique participation constraint remains authoritative.
- If a vote request disconnects or times out, the UI does not repeat it. It reloads the election detail. Check history and status before any new attempt, because the first request may have committed. A rejected or ineligible vote must not create a receipt. For final security verification use Module 5's duplicate API test with the same voter/election (expects 409).
- COMPLETED: ballot is unavailable and unpublished results do not show any totals. After administrator publishes, Results lists this election. Verify backend totals, bar/pie charts and candidate table. NO_VOTES and TIE are supported without declaring a fake winner. No vote totals are invented.

## 4. Routes and real APIs
- /voter — GET /api/voter/dashboard
- /voter/elections — GET /api/voter/elections
- /voter/elections/:id — GET /api/voter/elections/{id}; POST /api/voter/elections/{id}/vote
- /voter/elections/:id/receipt — GET /api/voter/history, find the actual electionId
- /voter/history — GET /api/voter/history
- /voter/profile — GET /api/voter/profile
- /voter/results — GET /api/voter/elections, filter RESULTS_PUBLISHED
- /voter/results/:id — GET /api/voter/elections/{id}/results
Candidate photo thumbnails are protected PNGs fetched through bearer Axios; generic avatar when no photo or failed request.

## 5. Implementation decisions and verification scope
All election statuses and counts come from real APIs. The device-local countdown is advisory and uses scheduled timestamps; refresh to pick up opening, early closure or publication. Browser guards and countdown do not replace backend validation. The UI has no automatic election polling and no automatic vote retries; explicit refresh is available. The auth token remains memory-only (reload requires sign-in). Profile and approval pages do not offer lost-authenticator reset or recovery-code regeneration. There is no candidate choice, ballot ID, or JWT in URLs, navigation state, receipts or participation history; selection only in memory until submitted.
Five new dependency-free frontend policy tests pass; run `node --test tests/*.test.js` from the frontend (previous four remain too). Full Vite/browser/backend validation needs your local installed dependencies and actual election data. This is an academic demonstration, not a production voting system. Module 5's remaining lifecycle and negative/security tests are still deferred.
