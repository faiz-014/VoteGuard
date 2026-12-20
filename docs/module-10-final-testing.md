# Module 10 — Final testing, security review and demo readiness

## 1. Apply the update safely
Stop Vite (Ctrl+C) and stop VoteGuardApplication in IntelliJ. Keep MySQL and its existing data. Back up the existing VoteGuard directory. Extract this update separately and merge its backend, frontend, docs, README.md and .gitignore into your existing VoteGuard directory, replacing matching files only. Keep all original folders; do not delete .mvn, mvnw.cmd, .idea, .run, target, node_modules, package-lock.json, uploads, or local configuration. No new Java/npm dependencies or SQL migrations. Do not rerun schema.sql, reset MySQL, recreate accounts or regenerate secrets. No change to application.yml, JwtSessionService.java, or your local JWT lifetime.

## 2. Quick test and launch (recommended)
MySQL must be running. In IntelliJ terminal (VoteGuard/backend):
```powershell
.\mvnw.cmd test
```
If the wrapper is absent use mvn.cmd test with the installed Maven. Expected BUILD SUCCESS. This runs normal independent tests; opt-in DB tests remain skipped by default. Do not mistake skipped tests for passes.
Start VoteGuardApplication through your existing Run Configuration. Open http://127.0.0.1:8080/api/health. Expected {"status":"UP"}. A 401 at bare localhost:8080 does not mean the backend is down: it is not a public API route.

In VS Code terminal (VoteGuard/frontend):
```powershell
node --test tests/*.test.js
npm.cmd run build
npm.cmd run preview
```
Expected 21 passing Node pure-logic/contract tests and successful Vite build. Preview serves the compiled frontend at http://127.0.0.1:5173 with the same backend proxy and a preview-only content security policy. Keep exactly one frontend process on port 5173. For editing code, stop preview and use npm.cmd run dev instead; after changes, rebuild before previewing.

Open another VS Code terminal in the frontend folder:
```powershell
node scripts/integration-check.mjs --release-check
```
This read-only test checks direct aggregate readiness, proxy readiness, lack of public detailed diagnostic data, denial of missing/invalid JWT and security headers on the preview HTML. It creates no accounts or elections. If using dev instead of preview, use --health-only. An old backend or an old frontend update will be detected by the new contract checks.

## 3. System status in the final product
- Public landing page and voter/pending-voter navigation do not show the diagnostic tab.
- An approved, fully authenticated administrator sees System status in the admin sidebar. Direct URL /admin/system-status is routed through the admin guard. Old /system-status redirects there, so it cannot bypass the guard.
- GET /api/admin/system-status is protected by the backend's /api/admin/** approved-admin role rule, not just hidden in React. A valid voter token cannot access it. Public /api/health returns overall readiness only.
- If an outage prevents the DB-backed session check, the dashboard may show Not verified or require a new sign-in. This is expected; use the public readiness URL and local server console for troubleshooting. No passwords, connection strings, raw exceptions or actual infrastructure ports are shown on the admin page.

## 4. Short final browser acceptance test
Use a fictional test election and existing approved test voter. Use two browser windows/tabs with separate in-memory authenticated sessions, sign in with fresh OTP.
| Action | Expected |
| --- | --- |
| Public home, login and registration | No System status link; pages load |
| Admin login with password + OTP | Dashboard and System status available; components connected |
| Voter login, open /admin/system-status directly | Access denied (pending users go to approval) |
| Admin creates a draft, two candidates and eligible voter | Success; schedule start 2–3 minutes ahead |
| Voter opens election before start | No vote allowed |
| After start voter confirms one choice | Receipt shows participation, not choice |
| Reload/re-login as voter and view history | Vote recorded once; cannot vote again |
| Admin views active statistics | Turnout only, no live candidate totals |
| Admin closes and publishes | Totals correct; published voter result visible |
| Sign out and revisit protected route | Login required |
| Restart backend and browser | Existing election, turnout and published result still present after fresh login |

If you didn't run the full Module 9 automated workflow yet, you can optionally run:
```powershell
node scripts/integration-check.mjs
```
Type DEMO to confirm, then provide your local enrolled administrator credentials and current OTP. The script leaves two fictional voters, one labelled election, two candidates, one synthetic photo and one ballot in the demo DB; partial records can remain if interrupted. It does not delete old records. It tests real APIs, including the new protected diagnostics, not browser render behavior. Do not use this test against real election data. If the workflow passed already, use the read-only release check and the short browser check instead of creating more demo data.

## 5. Optional deeper DB tests (on a separate disposable demo database)
The existing opt-in MVC/DB and concurrency tests use VG_RUN_DB_TESTS=true. See Module 4/5 test setup, with existing credentials and keys entered privately in the same test terminal (IntelliJ Run Configuration is not automatically inherited). Set VG_DB_URL/VG_DB_USER/VG_DB_PASSWORD explicitly to a separate initialized test database and stop the normal app before testing. Do not put secrets into shell commands, exports, screenshots or Git. The opt-in tests exercise real SQL constraints and transactional voting, with isolated fixtures and normal rollback/cleanup; interruption may leave fixture records. Verify results before marking full testing complete. Do not rerun the full database setup on your existing project DB.

## 6. Security review — what VoteGuard currently does
| Control | Implemented approach | Evidence to verify |
| --- | --- | --- |
| Authentication | BCrypt password hash; separate password challenge; no JWT before successful TOTP or recovery | Existing auth/2FA/JWT tests + real login |
| 2FA | AES-GCM encrypted TOTP key storage, OTP replay prevention, hashed one-use recovery codes | Existing cipher and 2FA tests + Module 9 workflow |
| Sessions and roles | Signed JWT, expiry, revocation and live DB approval/roles; memory-only browser token | JWT/session tests, missing/invalid token, voter/admin access tests |
| Voting integrity | Eligibility and election-time checks, common election lock, one participation row, atomic ballot+participation | Election lifecycle, DB constraints, concurrency test |
| Ballot data minimization | Ballot excludes voter ID; participation and receipts exclude choice; result counts withheld during active voting | Schema and code; response checks |
| File upload | JPEG/PNG validated, bounded size/dimensions, re-encoded PNG, protected read | Existing image storage tests |
| Abuse controls | In-memory bounded auth rate limiter; added tests for email/IP, OTP-user and registration limit | AuthRateLimiterTest |
| Diagnostics | Minimal public readiness; protected admin status; no raw error details | HealthControllerTest and HealthSecurityTest |
| Browser/local hosting | Memory-only session, same-origin proxied requests, loopback only, preview CSP, anti-framing and nosniff | Build, release check, actual browser workflow |
| Local operational secrecy | Separate env-provided DB password/JWT/TOTP keys, first-admin bootstrap, excluded IDE configs/uploads/logs/backups | Examine version control and local run configuration |

This is an institutional voting **academic prototype**, not a certified or independently audited real-election system. Separation of ballot and participation reduces direct identity linkage but does not establish cryptographic anonymity or coercion resistance. A privileged database administrator, compromised host/browser, or other side channels remain trust assumptions. Audit logs are not tamper-proof. The local in-memory rate limiter resets on process restart. The loopback preview is not a production web server. Production deployment would need HTTPS, proper secret management and rotation, stronger operational controls, independent application/cryptographic review, privacy analysis, backup/restore and load testing. Do not expose the local service externally or weaken authentication to make tests pass.

## 7. Testing evidence and startup routine
Verification performed in the generation environment: 21 Node tests passed; 106 Java files passed syntax parsing (not dependency/type compilation); relative frontend imports resolve. Release-check success and missing-CSP/old-health failures verified against mock HTTP servers only; updated API contracts reviewed. Maven test execution, npm build, actual browser behavior with the preview CSP, and local MySQL integration have not been executed here. Check them on your machine. Record output PASS / FAIL / NOT RUN rather than claiming all checks passed. The actual SQL/data, existing JWT TTL and cryptographic keys were not modified by this update.

Everyday restart: MySQL → IntelliJ backend Run → VS Code frontend preview (or dev) → visit http://127.0.0.1:5173 → sign in using password + current authenticator OTP. Existing users do not scan QR codes again. Keep original JWT signing key and TOTP encryption key; protect their backup separately from source. Clear first-admin bootstrap environment values after the admin exists; never clear the three required secrets. Prefer the default short JWT TTL for the final demo unless your local testing requires the temporary hour-long duration; this patch leaves your setting unchanged.

Once the checks pass, Module 11 prepares final project documentation, diagrams and viva material with honest testing results.
