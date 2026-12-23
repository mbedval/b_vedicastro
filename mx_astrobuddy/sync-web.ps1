<#
.SYNOPSIS
  Builds the parent VedicAstro web engine into mx_astrobuddy's offline Android assets
  and syncs Dosha Library + offline Cities JSON datasets for native Compose screens.
#>
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
$assetsDir = Join-Path $scriptDir "app\src\main\assets"
$outDir = Join-Path $assetsDir "web"

Write-Host "Syncing Dosha Library JSON..." -ForegroundColor Cyan
Copy-Item -Path (Join-Path $rootDir "src\data\doshaKnowledge.generated.json") `
          -Destination (Join-Path $assetsDir "doshaKnowledge.json") -Force

Write-Host "Building VedicAstro web engine for offline Android bundle..." -ForegroundColor Cyan
Push-Location $rootDir
try {
    & npm.cmd exec vite -- build --base=./ --outDir "mx_astrobuddy/app/src/main/assets/web" --emptyOutDir
    if ($LASTEXITCODE -ne 0) {
        throw "Vite build failed with exit code $LASTEXITCODE"
    }
} finally {
    Pop-Location
}

$indexPath = Join-Path $outDir "index.html"
if (Test-Path $indexPath) {
    $html = Get-Content -Path $indexPath -Raw -Encoding UTF8
    $html = [regex]::Replace($html, '<link[^>]*fonts\.googleapis\.com[^>]*>\s*', '')
    $html = [regex]::Replace($html, '<link[^>]*fonts\.gstatic\.com[^>]*>\s*', '')
    $injectHead = @'
    <link rel="stylesheet" href="https://mxastrobuddy.local/mobile-bridge.css" />
    <meta name="theme-color" content="#f6f0e4" />
'@
    $injectBody = '    <script src="https://mxastrobuddy.local/mobile-bridge.js" defer></script>'
    if ($html -notmatch 'mobile-bridge\.css') {
        $html = $html -replace '</head>', "$injectHead`n  </head>"
    }
    if ($html -notmatch 'mobile-bridge\.js') {
        $html = $html -replace '</body>', "$injectBody`n  </body>"
    }
    Set-Content -Path $indexPath -Value $html -Encoding UTF8 -NoNewline
}

Write-Host "All Android offline assets synced!" -ForegroundColor Green
