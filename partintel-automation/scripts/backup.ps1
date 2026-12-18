# Backup PartIntel n8n Docker volume + workflow exports (Windows)
# Does not upload anywhere. Review output before sharing.

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$OutDir = Join-Path $Root "backups\$Stamp"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

Write-Host "Stopping n8n briefly for a consistent volume copy..."
Push-Location $Root
docker compose stop n8n

$BackupTar = Join-Path $OutDir "partintel_n8n_data.tar"
docker run --rm `
  -v partintel_n8n_data:/data:ro `
  -v "${OutDir}:/backup" `
  alpine tar -cf /backup/partintel_n8n_data.tar -C /data .

docker compose start n8n
Pop-Location

if (Test-Path (Join-Path $Root "workflows")) {
  Copy-Item -Recurse (Join-Path $Root "workflows") (Join-Path $OutDir "workflows")
}

Write-Host "Backup written to $OutDir"
Write-Host "WARNING: Volume archive may contain encrypted credentials. Protect N8N_ENCRYPTION_KEY separately (password manager). Do not commit backups/."
