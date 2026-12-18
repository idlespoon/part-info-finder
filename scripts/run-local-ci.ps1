#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$qa = Join-Path $root 'partintel-qa'
Set-Location $qa

if (-not (Test-Path (Join-Path $qa 'node_modules'))) {
  npm install
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

npm run ci:local
exit $LASTEXITCODE
