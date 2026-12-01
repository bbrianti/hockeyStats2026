param(
    [switch]$SkipFetch,
    [switch]$SkipDeploy,
    [switch]$AllDivisions,
    [string[]]$Divisions = @()
)

$ErrorActionPreference = "Stop"

if (-not $SkipFetch) {
    Write-Host "==> 1/4 Fetching new & unapproved games from Spordle..." -ForegroundColor Cyan
    if ($AllDivisions) {
        python scripts/fetch_games.py --all
    } elseif ($Divisions.Count -gt 0) {
        python scripts/fetch_games.py --divisions $Divisions
    } else {
        python scripts/fetch_games.py
    }
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "==> 2/4 Aggregating stats JSON..." -ForegroundColor Cyan
python scripts/build_stats.py
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> 3/4 Building frontend..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not $SkipDeploy) {
    if (-not (Test-Path ".firebaserc")) {
        Write-Host ""
        Write-Host "No .firebaserc found yet. Run 'firebase.cmd use --add' (or 'firebase.cmd init hosting') once to select your Firebase project, then re-run this script." -ForegroundColor Yellow
        exit 1
    }
    Write-Host "==> 4/4 Deploying to Firebase Hosting..." -ForegroundColor Cyan
    & firebase.cmd deploy --only hosting
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "Done!" -ForegroundColor Green
