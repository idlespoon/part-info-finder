# Generates .env for PartIntel n8n (Windows PowerShell)
# Does not print the encryption key.

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $Root ".env"
$Example = Join-Path $Root ".env.example"

if (Test-Path $EnvFile) {
  Write-Host ".env already exists — not overwriting. Delete it first if you want a new key."
  exit 1
}

$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$key = [Convert]::ToBase64String($bytes)

@"
GENERIC_TIMEZONE=America/New_York
N8N_ENCRYPTION_KEY=$key
"@ | Set-Content -Path $EnvFile -Encoding utf8

Write-Host "Created .env with a new encryption key (value not printed)."
Write-Host "Keep this file private. Losing N8N_ENCRYPTION_KEY makes stored credentials unreadable."
if (-not (Test-Path $Example)) {
  Write-Host "Warning: .env.example missing."
}
