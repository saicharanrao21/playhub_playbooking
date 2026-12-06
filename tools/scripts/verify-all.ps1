# PlayHub Monorepo Verification Runner (Windows PowerShell)
param(
  [switch]$SkipFlutterBuilds
)

$ErrorActionPreference = "Stop"
$Root = Resolve-Path "$PSScriptRoot\..\.."

Write-Host "==> 1. Verifying Backend (Prisma, Build, Tests)" -ForegroundColor Cyan
Push-Location "$Root\backend"
npx prisma validate
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx jest --forceExit
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location

Write-Host "==> 2. Verifying Admin Web Dashboard (Vitest, Build)" -ForegroundColor Cyan
Push-Location "$Root\apps\admin"
npm test
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location

Write-Host "==> 3. Verifying Flutter Customer & Partner Apps" -ForegroundColor Cyan
foreach ($app in @("customer", "partner")) {
  Push-Location "$Root\apps\$app"
  flutter pub get
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  flutter analyze
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  flutter test
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  if (-not $SkipFlutterBuilds) {
    flutter build apk --release
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    flutter build web --release --no-wasm-dry-run
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  }
  Pop-Location
}

Write-Host "ALL MONOREPO CHECKS PASSED CLEANLY!" -ForegroundColor Green
