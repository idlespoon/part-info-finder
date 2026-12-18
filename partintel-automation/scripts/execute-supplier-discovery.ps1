# Execute the imported Supplier Discovery workflow through n8n CLI.
# Stops the editor briefly because this SQLite install cannot run `n8n execute`
# beside the live process. Does not delete volumes or overwrite workflows.

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$workflowLine = docker exec partintel-n8n n8n list:workflow | Select-String "PartIntel - Supplier Discovery Agent"
if (-not $workflowLine) {
  throw "Supplier Discovery workflow is not imported."
}
$workflowId = ($workflowLine.ToString().Split("|")[0]).Trim()

Write-Host "Stopping n8n for CLI execution..."
docker compose stop n8n

try {
  docker compose run --rm --no-deps n8n execute --id=$workflowId --rawOutput
  if ($LASTEXITCODE -ne 0) {
    throw "Workflow execution failed with exit code $LASTEXITCODE"
  }
}
finally {
  Write-Host "Starting n8n..."
  docker compose start n8n
}
