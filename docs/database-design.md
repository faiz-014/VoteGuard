# VoteGuard database design — Module 2
MySQL database: voteguard; InnoDB engine. The SQL schema is the source of truth.
All application IDs are numeric except ballots.id (random UUID represented as a string).
LocalDateTime values in database rows use UTC; API date/times should be ISO 8601 UTC Instants.

```mermaid
erDiagram
    USERS ||--o| AUTH_CREDENTIALS : has
    USERS ||--o{ RECOVERY_CODES : has
    USERS ||--o{ AUTH_CHALLENGES : receives
    USERS ||--o{ AUTH_SESSIONS : has
    USERS o|--o{ ELECTIONS : creates
    ELECTIONS ||--o{ CANDIDATES : contains
    ELECTIONS ||--o{ ELECTION_ELIGIBILITY : defines
    USERS ||--o{ ELECTION_ELIGIBILITY : qualifies
    ELECTIONS ||--o{ VOTER_PARTICIPATION : records
    USERS ||--o{ VOTER_PARTICIPATION : participates
    ELECTION_ELIGIBILITY ||--o| VOTER_PARTICIPATION : permits
    ELECTIONS ||--o{ BALLOTS : contains
    CANDIDATES ||--o{ BALLOTS : receives
    USERS o|--o{ AUDIT_LOGS : acts
```

| Table | Main data | Important constraint |
|---|---|---|
| users | Full name, email, student ID, role, approval status | Unique email and student ID |
| auth_credentials | Password hash, encrypted TOTP secret, enabled flag, last accepted TOTP step | user_id is PK and FK |
| elections | Title, description, start/end, administrative state | End later than start |
| candidates | Election, name, designation, bio, photo path | FK to election, unique pair (election_id,id) |
| election_eligibility | Election and eligible voter | Unique election-voter pair |
| ballots | Random UUID, election, selected candidate | Composite FK ensures candidate belongs to election; no voter ID |
| voter_participation | Election, voter, participation time | Unique election-voter pair; composite FK requires eligibility |
| audit_logs | Actor, action, non-sensitive target/detail, time | Optional actor FK for system events |
| recovery_codes | User, one-way hash, created/used timestamps | No plaintext |
| auth_challenges | User, token hash, purpose, expiry, attempts, consumption time | Unique token hash |
| auth_sessions | User, JWT ID hash, expiry, revocation time | Unique JWT ID hash |

## Deliberate choices
- A ballot and its participation record are separate and there is no linking field. The voting service must insert them atomically; SQL alone cannot guarantee equal counts or protect against privileged database correlation.
- An eligibility row is needed before inserting participation. The unique participation constraint handles races at the database level; transactional eligibility/status checks and duplicate-conflict handling are Module 5.
- The database restricts candidate/election matching. It does not enforce application roles or election timing by itself; these must be verified by service-layer authorization.
- A database administrator creates the schema. Application database account remains limited to data operations.
- Admin registration and password hashing are not implemented until Module 3; no dummy credential seed.
- Secret encryption, OTP verification, session logic, recovery code issuance, and challenge expiry checks are not implemented until Modules 3–4.
- Publish/close state vs derived status: persisted DRAFT, SCHEDULED, CLOSED, RESULTS_PUBLISHED. SCHEDULED maps to UPCOMING before start; ACTIVE in [start,end); COMPLETED at/after end. Closing early requires service authorization; results publication sets the publication time.
- The demo draft has no creator because no actual admin is initialized yet. Normal application-created elections must record the authenticated admin. A single demo election with two fictional candidates is optional.
- The audit log must never include secrets, raw tokens, passwords, candidate choice or a ballot identifier linked to a voter.
- Ballot UUIDs and lack of identity fields reduce direct linkage, not complete anonymity. Not suitable for production election use.
