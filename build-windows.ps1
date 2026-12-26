# TopDeck — Windows 11 Local Build Script
# Prerequisites: Node.js 20+, Rust (MSVC toolchain), Visual Studio Build Tools 2022 (C++ Desktop)
$ErrorActionPreference = "Stop"

Write-Host "==> Checking required tools..." -ForegroundColor Cyan
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js is not installed. Install from https://nodejs.org/"
}
if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
    throw "Rust/Cargo is not installed. Install from https://rustup.rs/"
}

Write-Host "==> Installing npm dependencies..." -ForegroundColor Cyan
npm install

Write-Host "==> Type-checking & building React frontend..." -ForegroundColor Cyan
npm run build

Write-Host "==> Building Tauri 2 Windows installers (.exe NSIS + .msi WiX)..." -ForegroundColor Cyan
npx tauri build --bundles nsis,msi

Write-Host ""
Write-Host "Build complete!" -ForegroundColor Green
Write-Host "NSIS installer (.exe): src-tauri\target\release\bundle\nsis\"
Write-Host "MSI installer  (.msi): src-tauri\target\release\bundle\msi\"
