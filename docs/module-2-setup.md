# Module 2 — Windows setup
Objective: establish the actual database and safe data-access foundation while preserving the live Module 1 health screen.

## Apply the update
1. Stop the old Spring Boot process (IntelliJ red Stop button or Ctrl+C in its terminal).
2. Back up your working VoteGuard folder.
3. Extract the Module 2 update ZIP in a separate temporary folder. It contains a VoteGuard folder with backend, database, docs. Merge these three into the existing VoteGuard folder and replace files if prompted. Do not delete the original backend, its pom.xml, its Maven wrapper, or the frontend. This update adds 11 entities and repositories; it changes application.yml and the documentation. No frontend changes.
4. Open your existing backend project in IntelliJ and reload Maven if prompted.

## SQL: Workbench (administrator connection)
Run the complete database/schema.sql first. It assumes Module 1 database voteguard exists. Do not run as voteguard_app, which intentionally lacks CREATE privileges. Next, optionally run database/sample_data.sql (one fictional draft, two candidates; no actual credentials), then database/verify_schema.sql.
Expected: expected_tables_found = 11. Review constraints. If seeded, verify one draft sample and two candidates.
If the schema already exists from manual experimentation, IF NOT EXISTS will not change existing columns. Do not delete data or drop tables; report mismatch to your mentor.

## IntelliJ backend: tests
Open IntelliJ's Terminal in the backend directory (if terminal opens the VoteGuard root, cd backend).
```powershell
.\mvnw.cmd test
```
Expected Module 1 HealthControllerTest and Module 2 ElectionStatusTest all pass; SchemaIntegrationTest skips by default.
To include the real database integration test, use the existing module 1 database credentials in the same PowerShell terminal:
```powershell
$env:VG_DB_USER = "voteguard_app"
$secure = Read-Host "MySQL application password" -AsSecureString
$env:VG_DB_PASSWORD = [System.Net.NetworkCredential]::new("", $secure).Password
$env:VG_RUN_DB_TESTS = "true"
try { .\mvnw.cmd test } finally {
    Remove-Item Env:VG_DB_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:VG_RUN_DB_TESTS -ErrorAction SilentlyContinue
    $secure.Dispose()
}
```
The integration test starts a Spring context without an external web server and performs actual count queries through each repository. It also checks critical constraint names. No test inserts or deletes records.
If Maven wrapper isn't available, use mvn.cmd test in the same directory.

## Run
Start via IntelliJ using the previously working run configuration (VG_DB_PASSWORD must be provided, not in application.yml), or use IntelliJ terminal:
```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\start-backend.ps1
```
If the previously reviewed launcher is blocked, Unblock-File -Path .\start-backend.ps1, then retry. Do not change machine-wide policy.
Hibernate validates the SQL schema on startup. Open http://127.0.0.1:8080/api/health. Expected HTTP 200 and both statuses UP. In VS Code, start the existing frontend as before (npm.cmd run dev). All three connection status cards should show Connected.
No new business endpoints are exposed yet. GET /api/admin/dashboard should still be denied.

## Troubleshooting
- Schema-validation: missing table: verify schema.sql ran in voteguard, before starting Java.
- Wrong column type: send the exact Hibernate error and SHOW CREATE TABLE for that table. Do not change ddl-auto to create/update/drop to hide it.
- Access denied: ensure IntelliJ uses the same database environment configuration as Module 1.
- Port 8080 occupied: stop the previous backend instance.
- Unit test error: copy only relevant error text, never passwords or tokens.

## Completion checklist
- [ ] Schema verification reports 11 tables and expected unique/FK constraints.
- [ ] Unit tests and opt-in MySQL integration test succeed.
- [ ] Hibernate schema validation and backend startup succeed.
- [ ] Health endpoint shows UP for both.
- [ ] Existing frontend shows all three Connected indicators.
- [ ] Optional draft demo election and two candidates are viewable in Workbench.
Proceed to Module 3 only after confirming these checks.
