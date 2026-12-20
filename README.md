# VoteGuard — Local institutional voting prototype
Java 21 / Spring Boot / MySQL backend and React / Vite / Tailwind frontend. Password + authenticator-based two-factor authentication; separate voter and administrator roles.

## Current development state
- Modules 1–4: user-confirmed working.
- Module 5: election/candidate/voting APIs implemented; user has tested four endpoints, remaining election and voting tests deferred until UI is ready.
- Module 6: frontend foundation, real authentication, role routing and account overview — user confirmed working.
- Module 7: voter dashboard, eligible elections, candidate selection, voting, participation receipts, profile and published results — user requested proceeding to Module 8; full election lifecycle verification pending.
- Module 8: administrator dashboard, registrations, election/candidate/eligibility management, scheduling and closing, final results publication and audit logs — local verification pending.
- Module 9: integration review, API response/path validation, and automated browser-proxy HTTP integration check — live local verification pending.
- Module 10: administrator-only diagnostics, minimal public readiness, compiled local preview security headers and final test guide — local Maven/build/browser verification pending.
- Module 11: final project documentation and viva preparation.

## Run locally (Windows)
1. Start the MySQL service.
2. In IntelliJ, run VoteGuardApplication with your existing database, JWT and TOTP encryption environment variables. Keep your existing keys, do not regenerate them.
3. Visit http://localhost:8080/api/health; expected HTTP 200 with {"status":"UP"}. Component status is administrator-only.
4. Open the existing frontend folder in VS Code; keep the existing node_modules and package-lock.json when merging updates.
5. In the VS Code terminal in that folder:
   ```powershell
   npm.cmd run build
   npm.cmd run preview
   ```
6. Visit http://127.0.0.1:5173. Use npm.cmd run dev instead of preview if actively editing (stop the other server first). Run `npm.cmd install` only if frontend dependencies are missing. Node 22.12+ is required.

## Guides
- docs/module-2-setup.md — database
- docs/module-3-setup.md — authentication
- docs/module-4-setup.md — authenticator and backup recovery codes
- docs/module-5-setup.md — election and voting backend
- docs/module-6-setup.md — frontend setup and short test plan
- docs/module-7-setup.md — voter interface and verification guide
- docs/module-8-setup.md — admin interface and complete browser test
- docs/module-9-integration.md — local integration check and verification evidence
- docs/module-10-final-testing.md — update, security review, final demo and release checklist
- docs/api-contract.md, docs/architecture.md, docs/database-design.md, docs/development-progress.md

No secrets, real election data or production deployment are included. For a demonstration, use fictional test accounts.
