# Module 4 — genuine two-factor authentication

## What changed
Adds java-otp 1.0.0 (RFC 6238 TOTP generation), Commons Codec (Base32, managed by Spring Boot), ZXing core/javase 3.5.3 (local QR PNG creation) and Java AES-256-GCM secret encryption. No paid API, no network verifier, no new SQL tables, no frontend changes.
Password authentication gives a short-lived challenge only. Enrollment enables TOTP and returns 8 single-use recovery codes, not a JWT. A subsequent fresh login must verify a TOTP or recovery code before a 15-minute JWT is issued. The approval/role restrictions from Module 3 remain in force.

## 1. Merge the update
Stop your IntelliJ backend. Back up your existing project. Extract VoteGuard_Module_4_Update.zip, copy the backend and docs folders, paste them into your original VoteGuard, and replace conflicting files. Do not delete any existing folders. Reload Maven in IntelliJ. No changes in MySQL Workbench are required.

## 2. Create a separate permanent TOTP encryption key
In IntelliJ PowerShell Terminal, execute once:
```powershell
$keyBytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($keyBytes); $rng.Dispose()
[Convert]::ToBase64String($keyBytes) | Set-Clipboard
```
In Run -> Edit Configurations -> VoteGuardApplication -> Environment variables, ADD:
VG_TOTP_ENCRYPTION_KEY_BASE64 = paste the value copied to your clipboard.
KEEP existing VG_DB_USER, VG_DB_PASSWORD, and VG_JWT_SECRET_BASE64. The TOTP encryption key must be different from the signing key.
Save the TOTP key securely in a password manager before clearing your clipboard. Do not regenerate it on restart. If the original key is lost or changed after enrollment, the saved TOTP secret cannot be decrypted. No automatic fallback/reset is provided.
Never put real passwords, TOTP secrets, OTPs, QR images, encryption keys, JWTs, challenges or recovery codes in screenshots or source code.

## 3. Build and run
In the IntelliJ terminal opened in VoteGuard/backend:
```powershell
.\mvnw.cmd test
```
Regular tests are independent of MySQL. The MySQL integration tests are opt-in (VG_RUN_DB_TESTS=true). If running full DB tests in a terminal, set all three secrets in the same terminal, since IntelliJ Run Configuration does not pass its variables to Maven terminal:
```powershell
$env:VG_DB_USER = "voteguard_app"
$db = Read-Host "MySQL application password" -AsSecureString
$jwt = Read-Host "Base64 JWT signing secret" -AsSecureString
$totp = Read-Host "Base64 TOTP encryption key" -AsSecureString
$env:VG_DB_PASSWORD = [System.Net.NetworkCredential]::new("", $db).Password
$env:VG_JWT_SECRET_BASE64 = [System.Net.NetworkCredential]::new("", $jwt).Password
$env:VG_TOTP_ENCRYPTION_KEY_BASE64 = [System.Net.NetworkCredential]::new("", $totp).Password
$env:VG_RUN_DB_TESTS = "true"
try { .\mvnw.cmd test } finally {
  Remove-Item Env:VG_DB_PASSWORD, Env:VG_JWT_SECRET_BASE64, Env:VG_TOTP_ENCRYPTION_KEY_BASE64, Env:VG_RUN_DB_TESTS -ErrorAction SilentlyContinue
  $db.Dispose(); $jwt.Dispose(); $totp.Dispose()
}
```
Use your existing Run Configuration to start VoteGuardApplication. Alternative: the updated start-backend.ps1 prompts for all three secrets.
Open http://localhost:8080/api/health. Both statuses should be UP. The frontend connection status page remains unchanged.

## 4. First-time authenticator enrollment in Postman
Install Google Authenticator or another TOTP-compatible app on your phone. Set phone/computer time automatically. For every request below, choose POST, Body -> raw -> JSON; use No Auth for the public endpoints.

### A. Get a fresh enrollment challenge
POST http://localhost:8080/api/auth/login
```json
{"email":"demo.voter@example.test","password":"YOUR_EXISTING_TEST_PASSWORD"}
```
Use your actual registered voter email and chosen password. If TOTP is disabled, response data.nextStep is TOTP_ENROLLMENT and data.challengeToken is an opaque random token valid for five minutes. Copy the raw data.challengeToken (not the entire response). A previously expired registration challenge is unnecessary because login issues a new one. For automatic Postman variables, use LOCAL unsynced variables where possible and never share a collection containing secrets.

### B. Request the QR and setup key
POST http://localhost:8080/api/auth/totp/setup
```json
{"challengeToken":"PASTE_FRESH_ENROLLMENT_CHALLENGE"}
```
Response data contains secret (Base32 setup key), qrCodeDataUrl (PNG), otpauthUri, accountEmail and expiresAt.
Easiest approach: open Google Authenticator -> plus -> Enter a setup key. Account name: VoteGuard + your test email. Enter data.secret. Choose Time based. Keep the secret private.
To scan the actual QR in Postman, paste these lines into the setup request's Scripts -> Post-response (or Tests on older versions), then send the same setup request again while challenge is valid. Open the response Visualize tab:
```javascript
const response = pm.response.json();
if (response.success && response.data?.qrCodeDataUrl) {
  pm.visualizer.set(
    '<div style="padding:16px"><h2>VoteGuard authenticator</h2><img alt="Scan with your authenticator" src="{{qr}}" width="300" height="300"/></div>',
    {qr: response.data.qrCodeDataUrl}
  );
}
```
The same pending secret is reused for an unconsumed enrollment challenge, so the QR and manual key agree. If the challenge expires before enabling, log in again and use the fresh enrollment challenge. Avoid adding duplicates in the authenticator.

### C. Confirm enrollment
POST http://localhost:8080/api/auth/totp/enable
```json
{"challengeToken":"PASTE_SAME_ENROLLMENT_CHALLENGE","code":"PASTE_CURRENT_6_DIGIT_CODE"}
```
Keep code as a JSON string, including a leading zero if present. Expect 200, data.twoFactorEnabled=true, data.nextStep=LOGIN, data.approvalStatus=PENDING for new voters, and eight data.recoveryCodes shown only once. Save these in a private password manager (or offline safe storage). Never send them to another person. No accessToken is issued during enrollment. A used challenge cannot be reused. Admin enrollment follows the same steps with its own login and distinct authenticator entry.

## 5. Normal login with actual OTP
Wait for a NEW six-digit Authenticator code after enrollment (the previously verified time step cannot be used twice).
POST /api/auth/login with email/password as above. Expect data.nextStep=TOTP_VERIFICATION and a new data.challengeToken.
POST http://localhost:8080/api/auth/verify-otp
```json
{"challengeToken":"PASTE_NEW_LOGIN_CHALLENGE","code":"PASTE_FRESH_6_DIGIT_CODE"}
```
Expected 200, data.tokenType=Bearer, data.accessToken=<signed JWT>, data.expiresAt, data.user.
Use ONLY data.accessToken as the Bearer token for authorized endpoints. In Postman, GET http://localhost:8080/api/auth/me -> Authorization -> Bearer Token -> paste data.accessToken -> Send.
Expected 200 and your own profile. A pending voter can read only the account status; GET /api/voter/profile returns 403 until approved. Administrator accounts can authenticate but election/admin functions are Module 5.
POST http://localhost:8080/api/auth/logout with Bearer token revokes the current session. GET /api/auth/me using the revoked token should return 401.

## 6. Recovery-code login
If your authenticator is unavailable, log in with your password as usual, get a fresh LOGIN challenge, then POST /api/auth/recover with No Auth:
```json
{"challengeToken":"PASTE_NEW_LOGIN_CHALLENGE","recoveryCode":"PASTE_ONE_UNUSED_RECOVERY_CODE"}
```
Expected 200 and a bearer JWT. Code is now permanently used; a later attempt using the same code and a fresh challenge returns 401. A recovery code is an alternate second factor, not an unauthenticated password reset. This does not reset/disable the authenticator. If all backup codes and phone are lost, identity-verified recovery/reset is outside this prototype; do not modify secrets manually in MySQL.

## 7. Verify data without exposing secrets
```sql
USE voteguard;
SELECT u.email, a.totp_enabled + 0 AS totp_enabled,
       (a.totp_secret_encrypted IS NOT NULL) AS secret_stored, a.last_totp_step
FROM users u JOIN auth_credentials a ON a.user_id = u.id;
SELECT user_id, purpose, failed_attempts, consumed_at FROM auth_challenges ORDER BY id DESC;
SELECT user_id, COUNT(*) AS unused_codes FROM recovery_codes WHERE used_at IS NULL GROUP BY user_id;
SELECT user_id, expires_at, revoked_at FROM auth_sessions ORDER BY id DESC;
```

## 8. Test checklist
- QR/manual setup key provided for an ENROLLMENT challenge; not for LOGIN challenge.
- Correct authenticator code enables TOTP and returns 8 recovery codes (once).
- Enrollment does not issue JWT.
- Valid fresh OTP after a fresh login returns JWT.
- Invalid six-digit OTP returns 401; fifth failure invalidates challenge and returns 429. Attempt counts commit even when the service rejects verification. Ten second-factor submissions per user per minute, including successes, are allowed across challenges; may also trigger 429. Wait before retrying.
- Same consumed challenge and same accepted OTP time-step on a new LOGIN challenge are both rejected.
- Expired challenge rejected.
- /api/auth/me accepts authenticated token; pending voter cannot access business role routes.
- Logout revokes token.
- A recovery code works once after password verification.
- No secrets or sensitive values appear in audit-log details.

## Technical limitations
TOTP uses java-otp RFC 6238 with HMAC-SHA1, 6 digits and 30 seconds, current plus adjacent time steps allowed for small clock drift. A monotonically increasing accepted step per user under credential-row lock prevents reuse, even across challenges. Invalid attempts persist under transactional rules; a recovery code is also consumed under row lock. TOTP key is encrypted with AES/GCM using 32-byte key, random 12-byte nonce, user ID as authenticated associated data; encryption key stays outside DB. Recovery codes are independently random 96-bit values stored as SHA-256 hashes (not human-chosen password hashes). Challenges are high-entropy and stored as hashes. JWT AMR distinguishes otp vs recovery.
Rate limiting is in-memory, not distributed. Database locks and constraints reduce races but do not guarantee protection against every operational/security threat. Local HTTP is restricted to localhost and suitable only for this academic prototype; production needs HTTPS and independent assessment. Don't use real election or personal credentials in the demo.
