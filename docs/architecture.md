# VoteGuard architecture
React (Vite, JavaScript, Tailwind) at 127.0.0.1:5173
  -> same-origin /api requests via development proxy
Spring Boot 3.5.16 (Java 21) at 127.0.0.1:8080
  -> Spring Data JPA / Hibernate / JDBC
MySQL 8.4 at localhost:3306

One modular monolith, no cloud, AI, microservices or Docker. Module 1 permits only GET /api/health.
Future roles: ADMIN and VOTER. Auth: password then short-lived challenge then TOTP, after which a JWT is issued.
Future schema: users, auth_credentials, elections, candidates, election_eligibility, ballots, voter_participation, audit_logs, recovery_codes.
Ballots omit voter IDs; participation has a unique (voter_id, election_id) constraint.
A transaction must atomically record participation and ballot. The application must not promise cryptographic anonymity.
JWT secrets, TOTP encryption keys and administrator setup credentials will be configured via environment variables in subsequent modules.
Academic prototype only, not appropriate for real elections without an independent security assessment.

## Module 2 additions
The backend now has entity, repository, dto, enums, and exception packages.
Module 2 uses manually executed database/schema.sql and Hibernate ddl-auto=validate, with no automatic DDL.
Two additional tables (auth_challenges and auth_sessions) support future single-use challenges and token revocation.
The SQL schema is authoritative, particularly cross-table composite FK and unique constraints.
Only /api/health is publicly accessible; no business endpoints have been enabled yet.

## Module 3 additions
AuthController -> AuthService / AuthChallengeService -> repositories. SecurityConfig delegates bearer JWT signature validation to Spring Security's Nimbus-based decoder and session/role validation to JwtSessionService. Password hashing BCrypt (12). Register/login emit a temporary opaque challenge, not a JWT. JWT issuance code is implemented but not exposed until real TOTP verification is implemented. First admin bootstrap is opt-in through env variables and never changes existing credentials. Database schema stays unchanged from Module 2.

## Module 4 additions
TwoFactorController -> TwoFactorService -> existing challenge/credential/recovery/session repositories. TotpEngine uses java-otp, TotpSecretCipher encrypts TOTP secret at rest, TotpQr makes local QR PNG, RecoveryCodeSupport makes random hashed single-use codes. The service locks challenge and credential rows then verifies code; invalid attempts commit independently of business rejection. Login verification consumes challenge and advances OTP step in same transaction as session issuance. Recovery consumes code and challenge and records distinct amr. No database migrations; all frontend work remains for Module 6.

## Module 5 additions
AdminController -> AdminService (registration decisions/dashboard/audit), ElectionService (draft CRUD, candidates, eligibility, scheduling, close/publish). VoterController -> ElectionService (eligible list/details, history, vote and published results). CandidatePhotoController serves validated PNG with role/eligibility checks. AuditService records administrative events without secrets or ballot choices. ElectionService uses server UTC Clock and READ_COMMITTED with election write locks for mutations and votes. Ballot and participation persist together in a single transaction. No schema changes. Spring Security JWT filters and role checks from Modules 3–4 preserved.

## Module 6 additions
BrowserRouter -> PublicLayout / AccountLayout -> page components. AuthProvider manages short-lived challenge state, one-time codes in memory, and post-verification session. Policy functions select routes; server authorizes API requests. Axios public client has no bearer token; authenticated client attaches current token and clears matching rejected sessions. Vite proxies /api locally. UI shared field/button/alert/status components use Tailwind and custom CSS. No storage of tokens or enrollment secrets in localStorage/sessionStorage. Reload requires login. Real account overview data comes from TokenResponse and GET /auth/me; no mock election data. Existing system status retained.

## Module 7 additions
Voter-only route group mounted under AccountLayout and existing role/approval guard. voterApi layers over authenticated Axios, useResource provides abortable read requests, electionPolicy pure functions handle display/filter/timing/ID/receipt and photo path validation. Dashboard and list use actual backend DTOs. Ballot selection remains transient component state; native modal requests explicit confirmation, locks against double clicks and never automatically retries POST. On errors it reloads authoritative election/participation details; success route reads history and displays a participation-only receipt. Results use released backend aggregates, Recharts and a numeric table, including no-vote and tie cases. Candidate photos fetched from constrained protected endpoint; object URLs revoked on cleanup. No database/backend/dependency changes.

## Module 8 additions
Approved ADMIN route group and administrator sidebar. adminApi wraps the existing authenticated Axios client; useResource aborts read requests and useAdminMutation uses synchronous lock and status feedback without automatic retries. Draft form converts local datetime inputs into UTC ISO strings, validates text and dates; backend still enforces lifecycle constraints. Election workspace derives scheduling readiness from server candidateCount and eligibleVoters, with explicit status refresh. Candidate photos use multipart uploads and existing protected thumbnail client. Eligibility saves a unique numeric set of approved voter IDs; save replaces complete assignment set regardless of search filtering. Destructive, irreversible and lifecycle changes require confirmation. Shared result component renders final server aggregates for admin review or published voter view. Audit logs paginated server-side; no candidate choices or secrets are displayed. No backend/schema/dependency changes.

## Module 9 integration review
Added shared local-path and JSON response validation to the Axios client so invalid proxy responses are visible instead of silently rendered as undefined data. Removed old unused account overview placeholder. Existing role/auth guards and backend permission checks remain unchanged. Integration checker is an optional Node CLI test client using local Vite proxy for actual API requests, with independent test-only TOTP calculation and no saved credentials. It creates isolated synthetic demo records on consent (not a rollback test) and revokes its sessions at the end. It is not an automated browser test or a production voting certification.

## Module 10 diagnostic and demonstration hardening
The public readiness endpoint returns aggregate status only and no-cache/no-store. Detailed system status is under /api/admin/**, using the existing approved-admin authority established from the live DB session. The status tab and route are accessible only to approved admins; old public path redirects into the protected route. Non-admin UI errors do not direct users to restricted diagnostics. A status request that cannot be authenticated because of an outage is unverified, not a proven DB failure. Vite dev and built preview bind only to loopback with the same strict port and proxy. Preview adds a restrictive self-origin CSP, frame protection, referrer policy and MIME sniffing protection; the dev server omits CSP for hot reload. These headers are a local defense-in-depth measure, not evidence of production deployment security. IDE run configurations, local photos, logs and backups are excluded from default Git tracking. No changes to SQL, dependencies, stored keys, business permissions or token expiry.
