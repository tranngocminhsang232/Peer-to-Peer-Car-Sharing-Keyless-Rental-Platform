$OutputEncoding = [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$host.UI.RawUI.WindowTitle = "Khoi dong Car Sharing Platform"

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "      CAR SHARING VA KEYLESS RENTAL PLATFORM - TRINH KHOI DONG TU DONG" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host ""

Set-Location $PSScriptRoot

# Bo sung cac duong dan PATH
$env:PATH = "$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin;C:\Program Files\Docker\Docker\resources\bin;$env:APPDATA\npm;C:\Program Files\nodejs;$env:PATH"

if (!(Test-Path -LiteralPath '.env')) {
    throw 'Thieu .env. Sao chep .env.example thanh .env va cau hinh CSDL.'
}
if (!(Test-Path -LiteralPath 'node_modules/.bin/prisma.cmd')) {
    pnpm install --frozen-lockfile
    if ($LASTEXITCODE -ne 0) { exit 1 }
}

# Giai phong port cu (3000, 4000, 5555) truoc khi prisma generate de tranh loi khoa file EPERM tren Windows
Write-Host "[0/5] Giai phong tien trinh cu (neu co) va chuan bi Prisma Client / Contracts..." -ForegroundColor Yellow
Get-NetTCPConnection -LocalPort 3000,4000,5555 -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 1

pnpm run dev:prepare
if ($LASTEXITCODE -ne 0) {
    if (Test-Path -LiteralPath 'node_modules/.prisma/client/index.d.ts') {
        Write-Host "  [!] Canh bao: prisma generate bi khoa file tam thoi, thu build @carsharing/contracts..." -ForegroundColor Yellow
        pnpm --filter @carsharing/contracts build
        if ($LASTEXITCODE -ne 0) { exit 1 }
    } else {
        exit 1
    }
}

# 1. Kiem tra DB
$dbType = (& node tools/detect-db.mjs).Trim()
if ($dbType -eq "CLOUD") {
    Write-Host "[1/5] Phat hien Co so du lieu Cloud Neon - Khong can Docker local..." -ForegroundColor Green
    Write-Host "  [OK] Ket noi CSDL Cloud san sang, bo qua Docker Engine!" -ForegroundColor Green
    Write-Host ""
} else {
    Write-Host "[1/5] Kiem tra trang thai Docker Engine (Local DB)..." -ForegroundColor Yellow
    & node tools/check-docker.mjs
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [!] Docker chua chay hoac chua san sang. Vui long bat Docker Desktop!" -ForegroundColor Red
        pause
        exit 1
    }
    Write-Host "  [OK] Docker Engine da san sang!" -ForegroundColor Green
    Write-Host "[2/5] Khoi dong Database PostgreSQL 18 va MinIO S3..." -ForegroundColor Yellow
    docker compose -f infra/compose.yaml up -d
}

# 2. Dong bo schema
Write-Host "[3/5] Dong bo schema co so du lieu..." -ForegroundColor Yellow
pnpm exec prisma migrate deploy
if ($LASTEXITCODE -ne 0) {
    Write-Host "  -> Dang thu ket noi lai CSDL Cloud..." -ForegroundColor Yellow
    Start-Sleep -Seconds 3
    pnpm exec prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { exit 1 }
}
Write-Host "  [OK] Schema CSDL da san sang!" -ForegroundColor Green
Write-Host ""

# 3. Giai phong port va khoi dong
Write-Host "[4/5] Giai phong port cu neu co va khoi dong Backend Port 4000 va Frontend Port 3000..." -ForegroundColor Yellow
Get-NetTCPConnection -LocalPort 3000,4000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
}

Start-Process cmd -ArgumentList '/k "chcp 65001 > nul && title Backend API - Port 4000 && pnpm --filter @carsharing/api run start:dev"'
Start-Process cmd -ArgumentList '/k "chcp 65001 > nul && title Frontend Web - Port 3000 && pnpm --filter @carsharing/web run dev"'

# 4. Cho server san sang
Write-Host "[5/5] Dang cho server khoi dong va mo trinh duyet..." -ForegroundColor Yellow
node tools/wait-dev-ready.mjs

if ($LASTEXITCODE -ne 0) {
    Write-Host "  [!] Server chua san sang. Kiem tra cua so Backend va Frontend." -ForegroundColor Red
    pause
    exit 1
}

Start-Process "http://localhost:3000"

Write-Host ""
Write-Host "==============================================================================" -ForegroundColor Green
Write-Host "[THANH CONG] Toan bo he thong da duoc khoi dong!" -ForegroundColor Green
Write-Host ""
Write-Host "  * Giao dien Web (Frontend) : http://localhost:3000" -ForegroundColor White
Write-Host "  * Co so du lieu / API      : http://localhost:4000/api/v1" -ForegroundColor White
Write-Host "  * Tai khoan Demo san co:" -ForegroundColor Cyan
Write-Host "      - Quan tri vien (Admin): admin@carsharing.local / DemoPassword123!" -ForegroundColor Cyan
Write-Host "      - Nguoi thue (Renter)  : renter1@carsharing.local / DemoPassword123!" -ForegroundColor Cyan
Write-Host "      - Chu xe (Host 1)      : owner1@carsharing.local / DemoPassword123!" -ForegroundColor Cyan
Write-Host "      - Chu xe (Host 2)      : owner2@carsharing.local / DemoPassword123!" -ForegroundColor Cyan
Write-Host "==============================================================================" -ForegroundColor Green
Write-Host ""
pause
