# Module 6 — React frontend foundation

## 1. Merge without deleting anything
Stop the Vite server in VS Code (Ctrl+C). Back up your existing VoteGuard project. Extract the Module 6 ZIP in a separate folder, open the extracted VoteGuard folder and copy its frontend and docs folders and README.md into the original VoteGuard directory. Accept the merge/replace prompts. Do not delete your original frontend: keep package.json, package-lock.json, node_modules, vite.config.js, src/main.jsx and src/components/StatusCard.jsx.

This is frontend-only: no Java files, SQL, database records, environment variables or dependency versions change. Your temporary local 60-minute JWT setting and Module 5 test import correction remain untouched. The backend's actual expiresAt value controls the frontend session.

## 2. Start
1. Start MySQL and run VoteGuardApplication using IntelliJ as usual.
2. Verify http://localhost:8080/api/health.
3. In VS Code, open the original frontend folder and run:
   ```powershell
   npm.cmd run build
   npm.cmd run dev
   ```
   If dependencies are missing, run npm.cmd install first. A package reinstall is otherwise unnecessary.
4. Open http://127.0.0.1:5173. The previous health page is available via System status or http://127.0.0.1:5173/system-status.
5. Optional pure-logic tests: `node --test tests/auth-policy.test.js`.

## 3. Minimum checks (no Postman needed for normal authentication)
Existing admin:
- Sign in with the admin email/password. If 2FA is already enabled, verify the current admin OTP. Otherwise scan the real QR code or use the manual setup key, verify the code, save recovery codes, wait for a new OTP and sign in again.
- The browser must open the Administrator account overview. Sign out.

Existing voter:
- Sign in and verify the voter OTP.
- Approved voter: view Voter account overview.
- Pending/rejected voter: see the approval status and use Check approval status.
- Try directly navigating to /admin while logged in as voter; should show Access denied.
- Sign out.

Optional new voter registration:
- Register using a new fictional email and student ID. Complete authenticator setup, save the recovery codes and sign in with a fresh OTP.
- A new voter must be PENDING until an admin approves them. Approval management UI arrives in Module 8; existing Postman PATCH /api/admin/voters/{id}/status works for an enrolled pending voter with the admin JWT.
- A pending voter can use Check approval status to refresh the backend's account summary. If approved, it routes to the voter overview.

## 4. Authentication paths
/ — landing
/register and /login — password phase
/auth/setup — enrollment challenge only; QR PNG from Spring Boot; manual setup key option
/auth/recovery-codes — one-time raw codes shown directly after successful enrollment
/auth/verify — login challenge only; OTP or existing single-use recovery code
/approval — authenticated unapproved voter
/voter and /admin — authenticated approved role only; genuine account details
/unauthorized — denied route
/system-status — existing real health check

## 5. Decisions and limitations
- Credentials, raw enrollment secret, OTPs, challenge and recovery codes are not written to localStorage, sessionStorage, URLs, or logs. JWT is in React/API module memory only. Reloading or closing the page requires sign-in again. This deliberately avoids persistent browser token storage. The user explicitly confirms recovery codes saved before continuing. Recovery-code regeneration and lost-authenticator reset are not implemented.
- Axios has separate public/client instances. Only authenticated requests attach a bearer token; rejected authenticated requests clear the matching session. Public incorrect password/OTP errors remain on the relevant form. API response errors displayed without dumping response/config objects. All API calls use the local Vite /api proxy; no external image or font services.
- Server JWT expiration controls the timer (including a locally customized token lifetime). Sign-out attempts backend revocation, clears local session even if request fails, and reports if revocation cannot be confirmed.
- UI route guards are convenience, not security controls; backend still checks role, approval, eligibility, JWT and 2FA.
- Module 6 account overview shows actual profile and session information, no fabricated election statistics. Voter dashboard/elections/vote/results are Module 7; administrator management is Module 8.
- 4 Node pure-logic tests cover route policy, challenge routing, format checks and form validation. Full Vite build/backend-browser integration still need local validation; dependency fetch in the generation environment did not complete.
- Module 5 lifecycle, duplicate voting, candidate handling and publication tests remain deferred. Verify all including negative access checks in Modules 7–10. This academic demonstration is not a production election system.
