Set-Location $PSScriptRoot
$env:VG_DB_URL = "jdbc:mysql://localhost:3306/voteguard?connectionTimeZone=UTC"
$env:VG_DB_USER = "voteguard_app"
$databaseInput = Read-Host "Enter the MySQL voteguard_app password" -AsSecureString
$jwtInput = Read-Host "Enter the Base64 JWT signing secret" -AsSecureString
$totpInput = Read-Host "Enter the Base64 TOTP encryption key" -AsSecureString
$env:VG_TOTP_ENCRYPTION_KEY_BASE64 = [System.Net.NetworkCredential]::new("", $totpInput).Password
$env:VG_DB_PASSWORD = [System.Net.NetworkCredential]::new("", $databaseInput).Password
$env:VG_JWT_SECRET_BASE64 = [System.Net.NetworkCredential]::new("", $jwtInput).Password
try {
    if (Test-Path ".\mvnw.cmd") { & .\mvnw.cmd spring-boot:run }
    else { & mvn.cmd spring-boot:run }
} finally {
    Remove-Item Env:VG_DB_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:VG_JWT_SECRET_BASE64 -ErrorAction SilentlyContinue
    Remove-Item Env:VG_TOTP_ENCRYPTION_KEY_BASE64 -ErrorAction SilentlyContinue
    $totpInput.Dispose()
    $databaseInput.Dispose()
    $jwtInput.Dispose()
}
