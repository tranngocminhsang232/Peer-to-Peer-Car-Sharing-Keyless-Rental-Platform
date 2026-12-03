@echo off
chcp 65001 > nul
title Dung Car Sharing Platform

echo ==============================================================================
echo       CAR SHARING VA KEYLESS RENTAL PLATFORM - TRINH DUNG HE THONG
echo ==============================================================================
echo.

cd /d "%~dp0"

echo [1/2] Dang dong cac tien trinh tren cong 3000, 4000 va 5555...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 3000,4000,5555 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
echo   [OK] Cac server Backend, Frontend va Studio da duoc dung!

echo.
echo [2/2] Dang kiem tra Docker Containers (neu co)...
node -e "const cp = require('child_process'); try { cp.execSync('docker compose -f infra/compose.yaml stop', { timeout: 4000, stdio: 'ignore' }); process.exit(0); } catch { process.exit(0); }" >nul 2>&1
echo   [OK] Containers da duoc dung an toan.

echo.
echo ==============================================================================
echo [THANH CONG] He thong da duoc dung sach se.
echo ==============================================================================
echo.
pause
