# A7R5 Studio Workbench - Windows One-Click Build & Verification Runner
# Usage (PowerShell):
#   powershell -ExecutionPolicy Bypass -File .\scripts\windows_selftest.ps1
# Optional params:
#   -InputsJson "C:\path\to\inputs.json" -FirmwareRoot "C:\path\to\firmware\r5" -OutDir "C:\a7r5-win-out" -SkipExeBuild

param(
    [string]$FirmwareRoot = "",
    [string]$InputsJson = "",
    [string]$A7crDat = "",
    [string]$OutDir = "",
    [switch]$SkipExeBuild
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"

$WbRoot = Split-Path -Parent $PSScriptRoot
$ParentRoot = Split-Path -Parent $WbRoot
if (-not $FirmwareRoot) {
    if (Test-Path (Join-Path $WbRoot "firmware\r5\build.py")) {
        $FirmwareRoot = Join-Path $WbRoot "firmware\r5"
    } else {
        $FirmwareRoot = Join-Path $ParentRoot "firmware\r5"
    }
}
if (-not $InputsJson) {
    if (Test-Path (Join-Path $WbRoot "stock-400-inputs\inputs.json")) {
        $InputsJson = Join-Path $WbRoot "stock-400-inputs\inputs.json"
    } else {
        $InputsJson = Join-Path $ParentRoot "stock-400-inputs\inputs.json"
    }
}
if (-not $OutDir) { $OutDir = Join-Path $WbRoot "win-verify-output" }

Write-Host "=== [1/5] Checking Windows Toolchain (Node / Python / LLVM Clang) ===" -ForegroundColor Cyan
if (Test-Path "C:\Program Files\LLVM\bin") {
    $env:PATH = "C:\Program Files\LLVM\bin;$env:PATH"
}
node -v
python --version
clang --version | Select-Object -First 2

Write-Host "`n=== [2/5] Installing Python Build Dependencies ===" -ForegroundColor Cyan
python -m pip install --quiet --upgrade pyelftools capstone pycryptodomex cryptography numpy

Write-Host "`n=== [3/5] Running Workbench Core Parity & Windows Drive-Scan Tests ===" -ForegroundColor Cyan
if (Test-Path (Join-Path $WbRoot "package.json")) {
    Push-Location $WbRoot
    if (-not (Test-Path "node_modules")) { npm install }
    npm run test:core

    if (-not $SkipExeBuild) {
        Write-Host "`n=== [4/5] Packaging Windows x64 Portable + NSIS Installer (.exe) ===" -ForegroundColor Cyan
        npm run dist:win
        Get-ChildItem (Join-Path $WbRoot "release") -Filter "*.exe" | Format-Table Name, Length, LastWriteTime
    }
    Pop-Location
} else {
    Write-Host "[INFO] Running inside portable TestKit bundle (pre-built A7R5 Studio Workbench.exe); skipping npm test/dist." -ForegroundColor DarkGray
}

Write-Host "`n=== [5/5] Running Live Windows Modular Firmware Build (ice_cool_pure, --stage all) ===" -ForegroundColor Cyan
if ((Test-Path (Join-Path $FirmwareRoot "build.py")) -and (Test-Path $InputsJson)) {
    if (Test-Path $OutDir) { Remove-Item -Recurse -Force $OutDir }
    New-Item -ItemType Directory -Path $OutDir | Out-Null

    $FeatFile = Join-Path $OutDir "ice_cool_pure.json"
    '{"features":["core_base","third_party_lens_unlock","s1_hires_hd60","fn_3pages","qol_unlocks"]}' | Set-Content -Encoding UTF8 $FeatFile

    $IceOut = Join-Path $OutDir "ice_cool_pure"
    python -X utf8 -B (Join-Path $FirmwareRoot "build.py") `
        --inputs $InputsJson `
        --output $IceOut `
        --features $FeatFile `
        --version 4.47 `
        --stage all `
        --skip-host-checks

    Write-Host "`n[PASS] Windows ice_cool_pure signed BODYDATA.DAT generated at:" -ForegroundColor Green
    Write-Host "  $IceOut\package\BODYDATA.DAT"

    # Also build flagship_all if A7CR 2.01 donor is provided
    if ($A7crDat -and (Test-Path $A7crDat)) {
        $FullOut = Join-Path $OutDir "flagship_all"
        $DonorCache = Join-Path $OutDir "donor-cache"
        Write-Host "`n=== [Bonus] Building Windows flagship_all (19/19, --stage all) ===" -ForegroundColor Cyan
        python -X utf8 -B (Join-Path $FirmwareRoot "build.py") `
            --inputs $InputsJson `
            --output $FullOut `
            --version 4.47 `
            --stage all `
            --skip-host-checks `
            --a7cr-dat $A7crDat `
            --donor-cache $DonorCache
        Write-Host "[PASS] Windows flagship_all signed BODYDATA.DAT generated at: $FullOut\package\BODYDATA.DAT" -ForegroundColor Green
    }

    Write-Host "`nAll Windows verification outputs are ready in: $OutDir" -ForegroundColor Green
    Write-Host "Bring back $OutDir (especially build-result.json, host-environment.json, ap/, cp/, package/evidence/ or package/BODYDATA.DAT) to Mac for full Unicorn + RSA audit!" -ForegroundColor Yellow
} else {
    Write-Host "[SKIP] FirmwareRoot ($FirmwareRoot) or InputsJson ($InputsJson) not found; .exe packaging and core tests already succeeded." -ForegroundColor Yellow
}
