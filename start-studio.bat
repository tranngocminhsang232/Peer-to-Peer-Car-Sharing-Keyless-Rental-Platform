@echo off
setlocal EnableDelayedExpansion
chcp 65001 > nul
title Prisma Studio - Quan tri Co so du lieu

echo ==============================================================================
echo       PRISMA STUDIO - GIAO DIEN QUAN TRI CO SO DU LIEU (POSTGRESQL)
echo ==============================================================================
echo.

cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin;C:\Users\ADMIN\AppData\Local\Programs\DockerDesktop\resources\bin;C:\Program Files\Docker\Docker\resources\bin;%APPDATA%\npm;C:\Users\ADMIN\AppData\Roaming\npm;%ProgramFiles%\nodejs;%PATH%"

if not exist ".env" (
    echo [!] Thieu .env. Sao chep .env.example thanh .env va cau hinh CSDL.
    pause
    exit /b 1
)
if not exist "node_modules\.bin\prisma.cmd" (
    echo [!] Chua cai dat thu vien. Hay chay "pnpm install" hoac chay start-dev.bat truoc!
    pause
    exit /b 1
)

:: 1. Kiem tra loai co so du lieu (Cloud Neon hay Local Docker)
set "DB_TYPE="
for /f %%i in ('node tools/detect-db.mjs') do set DB_TYPE=%%i
if not defined DB_TYPE (
    echo [!] Khong the xac dinh CSDL. Kiem tra DATABASE_URL trong .env.
    exit /b 1
)

if "%DB_TYPE%"=="CLOUD" (
    echo [1/3] Phat hien Co so du lieu Cloud Neon (khong can Docker local)...
    echo   [OK] Ket noi truc tiep CSDL Cloud, bo qua Docker Engine!
    echo.
    goto skip_docker
)

:: Neu dung Local DB, kiem tra Docker
echo [1/3] Kiem tra trang thai Docker Engine (Local DB)...
node tools/check-docker.mjs >nul 2>&1
if %errorlevel% equ 0 goto docker_is_ready

echo   -^> Docker Desktop chua chay hoac dang khoi dong.
set "DOCKER_EXE="
if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" set "DOCKER_EXE=%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
if exist "C:\Users\ADMIN\AppData\Local\Programs\DockerDesktop\Docker Desktop.exe" set "DOCKER_EXE=C:\Users\ADMIN\AppData\Local\Programs\DockerDesktop\Docker Desktop.exe"
if exist "C:\Program Files\Docker\Docker\Docker Desktop.exe" set "DOCKER_EXE=C:\Program Files\Docker\Docker\Docker Desktop.exe"

if defined DOCKER_EXE (
    echo   -^> Dang tien hanh khoi dong Docker Desktop: "!DOCKER_EXE!"...
    start "" "!DOCKER_EXE!"
) else (
    echo   [!] Khong tim thay Docker Desktop.exe tu dong. Vui long bat Docker Desktop thu cong!
)

echo   -^> Dang cho Docker Engine khoi dong va ket noi (toi da 60s)...
set docker_wait_count=0

:wait_docker_loop
ping 127.0.0.1 -n 3 >nul
node tools/check-docker.mjs >nul 2>&1
if %errorlevel% equ 0 goto docker_is_ready

set /a docker_wait_count+=1
set /a elapsed=docker_wait_count*2
echo   -^> Dang cho Docker Engine... (!elapsed!s / 60s)

if !docker_wait_count! geq 30 goto docker_timeout
goto wait_docker_loop

:docker_timeout
echo.
echo [!] Docker Desktop chua san sang sau 60 giay.
echo     Huong dan: Mo ung dung "Docker Desktop" tu Menu Start roi thu lai.
pause
exit /b 1

:docker_is_ready
echo   [OK] Docker Engine da san sang!
echo.

:: 2. Khoi dong PostgreSQL
echo [2/3] Khoi dong Database PostgreSQL 18 container...
docker compose -f infra/compose.yaml up -d postgres
if %errorlevel% neq 0 (
    echo   [!] Khong the khoi dong container PostgreSQL.
    pause
    exit /b 1
)

:: Cho PostgreSQL san sang ket noi tren port 5433
set pg_wait=0
:wait_pg_loop
powershell -NoProfile -Command "try { $tcp = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 5433); $tcp.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if %errorlevel% equ 0 goto pg_is_ready
ping 127.0.0.1 -n 2 >nul
set /a pg_wait+=1
if !pg_wait! geq 15 goto pg_is_ready
goto wait_pg_loop

:pg_is_ready
echo   [OK] PostgreSQL da san sang tren port 5433!
echo.

:skip_docker
:: 3. Khoi dong Prisma Studio
echo [2/3] Giai phong port 5555 neu co va khoi dong Prisma Studio...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 5555 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
ping 127.0.0.1 -n 2 >nul
start "CarSharing - Prisma Studio (Port 5555)" /D "%~dp0" cmd /k "chcp 65001 > nul && title Prisma Studio && pnpm exec prisma studio --browser none --port 5555"

:: 4. Cho Prisma Studio san sang tren port 5555 roi moi mo trinh duyet
echo [3/3] Dang cho Prisma Studio khoi dong tren cong 5555...
set studio_wait=0
:wait_studio_loop
powershell -NoProfile -Command "try { $tcp = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 5555); $tcp.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if %errorlevel% equ 0 goto studio_is_ready
ping 127.0.0.1 -n 2 >nul
set /a studio_wait+=1
if !studio_wait! geq 20 (
    echo   [!] Prisma Studio mat nhieu thoi gian de khoi dong. Kiem tra cua so "CarSharing - Prisma Studio".
    pause
    exit /b 1
)
goto wait_studio_loop

:studio_is_ready
start http://localhost:5555

echo.
echo ==============================================================================
echo [THANH CONG] Prisma Studio da duoc mo tai http://localhost:5555
echo (Ban co the xem, sua, xoa, them du lieu truc tiep tren trinh duyet)
echo ==============================================================================
echo.
pause
