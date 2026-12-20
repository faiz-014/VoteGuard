# Module 3 — authentication and authorization

## Objective
Register an actual voter in MySQL, verify passwords with BCrypt, create opaque short-lived challenges, and prepare signed JWTs and database-backed revocable sessions. No authenticated JWT is issued before the real TOTP verifier in Module 4. This is an academic local prototype only.

## Step 1 — merge the update
1. Stop IntelliJ's running backend.
2. Back up your existing VoteGuard folder.
3. Extract VoteGuard_Module_3_Update.zip to a separate location.
4. Inside the extracted VoteGuard, copy backend and docs into your original VoteGuard directory. Merge and choose Replace files in destination when prompted. Do NOT drop tables or delete folders.
5. Reload the Maven project in IntelliJ (Maven tool window -> Reload All Maven Projects). This adds Spring Boot's OAuth2 resource server, including JWT support. No new frontend dependencies.

## Step 2 — generate your JWT signing key
Open IntelliJ's PowerShell terminal and run these three lines once:
```powershell
$keyBytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($keyBytes); $rng.Dispose()
[Convert]::ToBase64String($keyBytes) | Set-Clipboard
```
The random signing key is copied privately to your clipboard. Do not share it. Store a copy in a private password manager if you want to keep the same key across restarts.

In IntelliJ: Run -> Edit Configurations -> VoteGuardApplication -> Environment variables (edit table). Keep your previously working VG_DB_USER and VG_DB_PASSWORD. Add VG_JWT_SECRET_BASE64 and paste the clipboard as its value. Clear the clipboard after pasting. Keep all secrets out of source code, screenshots and shared IDE configurations.

To create the first administrator (optional but needed for the final demonstration), add these environment variables temporarily:
- VG_BOOTSTRAP_ADMIN_EMAIL: your chosen admin email, different from your voter email. Example: admin@example.test.
- VG_BOOTSTRAP_ADMIN_PASSWORD: choose a private password, minimum 12 characters and maximum 72 UTF-8 bytes.
- VG_BOOTSTRAP_ADMIN_NAME: optionally customize display name.
The backend creates one approved ADMIN with no student ID and BCrypt password hash, only if an administrator doesn't already exist. It never promotes an existing voter or resets an existing admin password. After seeing "Initial administrator created; TOTP enrollment is still required" in your run log, stop and remove the bootstrap variables, then restart. The account remains in MySQL. Never put admin credentials in application.yml.

Alternative: run the included start-backend.ps1 (prompts for DB password and JWT key). Bootstrap variables may be set in the same PowerShell parent session before starting the launcher and cleared afterward.

## Step 3 — tests
Open IntelliJ Terminal in VoteGuard/backend:
```powershell
.\mvnw.cmd test
```
The regular tests do not need real DB credentials. The opt-in tests (SchemaIntegrationTest and AuthIntegrationTest) are skipped unless VG_RUN_DB_TESTS=true. To run them before the demo from IntelliJ Terminal, set your DB password and signing key in that shell as well (application Run Configuration variables do not automatically reach terminal Maven):
```powershell
$env:VG_DB_USER = "voteguard_app"
$db = Read-Host "Database application password" -AsSecureString
$jwt = Read-Host "Base64 JWT signing secret" -AsSecureString
$env:VG_DB_PASSWORD = [System.Net.NetworkCredential]::new("", $db).Password
$env:VG_JWT_SECRET_BASE64 = [System.Net.NetworkCredential]::new("", $jwt).Password
$env:VG_RUN_DB_TESTS = "true"
try {
    .\mvnw.cmd test
} finally {
    Remove-Item Env:VG_DB_PASSWORD, Env:VG_JWT_SECRET_BASE64, Env:VG_RUN_DB_TESTS -ErrorAction SilentlyContinue
    $db.Dispose(); $jwt.Dispose()
}
```
Do not set administrator bootstrap variables for integration test runs. Tests use fake voter data and roll back its registration within the test transaction.

## Step 4 — launch
Run VoteGuardApplication in IntelliJ using Java 21 and the configured environment variables. Verify http://127.0.0.1:8080/api/health (same Module 1 response).
Do not restart the unchanged frontend unless needed.

## Step 5 — Postman
Open Postman -> New HTTP Request. Select POST, enter http://127.0.0.1:8080/api/auth/register, select Body -> raw -> JSON. Use a fictional voter and replace the example password with your own unique test password. Do not reuse a personal account password.
```json
{
  "fullName": "Demo Voter",
  "email": "demo.voter@example.test",
  "studentId": "HIT-DEMO-001",
  "password": "REPLACE_WITH_TEST_PASSWORD",
  "confirmPassword": "REPLACE_WITH_TEST_PASSWORD"
}
```
Press Send. Expected HTTP 201: success=true, data.nextStep=TOTP_ENROLLMENT, data.challengeToken is an opaque random token, expiresAt is five minutes later, approvalStatus=PENDING. No accessToken. Do not share raw challenge values or passwords in screenshots.

Next POST http://127.0.0.1:8080/api/auth/login with Body -> raw JSON:
```json
{
  "email": "demo.voter@example.test",
  "password": "REPLACE_WITH_TEST_PASSWORD"
}
```
Expected 200 and another TOTP_ENROLLMENT challenge. (Once TOTP is enabled in Module 4, login will instead return TOTP_VERIFICATION.)
POST login with wrong password: 401 INVALID_CREDENTIALS.
Repeat registration with same email or student ID: 409 ACCOUNT_EXISTS.
Use mismatched or too-short registration password: 400.
GET http://127.0.0.1:8080/api/auth/me without Authorization: 401.
GET http://127.0.0.1:8080/api/admin/dashboard without Authorization: 401.
Try the returned challenge as Authorization: Bearer <challengeToken> for /api/auth/me: 401, because the challenge is NOT a JWT.
More than five login attempts per email during a one-minute window returns 429; wait about a minute before retrying.

Optional admin test: after creating first admin, POST /api/auth/login with its own email and password; correct credentials return TOTP_ENROLLMENT. ADMIN is not authorized before TOTP.

## Step 6 — confirm persistence
In Workbench (administrator connection):
```sql
USE voteguard;
SELECT id, full_name, email, student_id, role, approval_status FROM users;
SELECT user_id, LEFT(password_hash, 4) AS hash_prefix, totp_enabled FROM auth_credentials;
SELECT user_id, purpose, expires_at, failed_attempts, consumed_at FROM auth_challenges;
SELECT COUNT(*) AS sessions FROM auth_sessions;
```
Expected voter role VOTER and PENDING; optional first admin ADMIN and APPROVED. Hash prefix typically $2a$; totp_enabled is false. Challenge metadata shows ENROLLMENT with expiry. The sessions table must remain empty in a fresh Module 3 database. Do not select or share raw password hashes, token hashes or any secrets.

## Endpoints and security
- Public: GET /api/health; POST /api/auth/register, /api/auth/login.
- Requires fully verified bearer JWT: GET /api/auth/me, POST /api/auth/logout.
- Requires approved VOTER role: GET /api/voter/profile. Admin and voter business endpoints are reserved for later modules.
- Challenge tokens are random (32 bytes), stored only as SHA-256 hashes, and expire after five minutes. Challenge consumption, failed OTP attempts, TOTP secrets/replay and recovery codes are Module 4.
- Passwords use BCrypt cost 12; max 72 UTF-8 bytes. This satisfies the requested stack. OWASP generally prefers Argon2id for new systems; this is a prototype using the requested BCrypt algorithm.
- HS256 JWTs require random signing key (at least 32 bytes); issuer/audience/signature/expiry and matching live DB session checked. Actual issuing method is internal and intentionally has no public caller until OTP is implemented. Each JWT will expire after 15 minutes.
- Every verified JWT request loads current user approval and role from DB; pending/rejected users can read their own account status via /auth/me after TOTP, not access voting/admin functions. Logout revokes that session. 
- Rate limit is in-memory and per process; it counts valid and failed attempts and resets after restart. A local prototype baseline, not a distributed or production solution.
- Public registration takes only voter details, ignores any injected role, and never assigns ADMIN. Manual approval does not verify email ownership or guarantee identity.
- Localhost HTTP is for demo only. Real production deployment needs HTTPS, hardened infrastructure, professional security assessment and election-specific threat modeling.
- No frontend changes. Do not proceed until registration, login, wrong password rejection, challenge rejection as bearer and health check pass.

## Troubleshooting
- MySQL Access denied: correct VG_DB_PASSWORD in your IntelliJ Run Configuration. The MySQL root password is not necessarily the app's password.
- Missing/unresolved JWT key: set VG_JWT_SECRET_BASE64 in the same environment as the app. The new key must be valid Base64 and decode to at least 32 random bytes.
- Maven missing dependencies: Reload Maven and check connection; first fetch requires internet access.
- IntelliJ using JDK other than 21: select Project Structure -> Project SDK and Run Configuration JRE = JDK 21.
- 409 registration: use a unique test email and student ID. Don't delete existing users.
- 429: wait approximately 60 seconds, then retry.
- Existing admin: the bootstrap never changes its password. Do not reinitialize repeatedly.
- 401 with a challenge as Bearer: expected, there is no fully authenticated access before Module 4.
