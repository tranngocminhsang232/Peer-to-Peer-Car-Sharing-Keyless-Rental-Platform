@echo off
setlocal EnableDelayedExpansion
chcp 65001 > nul
title Reset va Nap lai Du lieu Mau Demo

echo ==============================================================================
echo       KHOI PHUC DU LIEU MAU BAN DAU - RESET VA SEED DATABASE
echo ==============================================================================
echo.
echo CANH BAO: Thao tac nay se xoa toan bo don dat xe thu nghiem va khoi phuc
echo          ve cac tai khoan Demo va xe goc.
echo.
set /p confirm="Ban co chac chan muon khoi phuc khong? (Y/N): "
if /i not "%confirm%"=="Y" (
    echo Da huy thao tac.
    pause
    exit /b 0
)

cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin;C:\Users\ADMIN\AppData\Local\Programs\DockerDesktop\resources\bin;C:\Program Files\Docker\Docker\resources\bin;%APPDATA%\npm;C:\Users\ADMIN\AppData\Roaming\npm;%ProgramFiles%\nodejs;%PATH%"

if not exist ".env" (
    echo [!] Thieu .env. Sao chep .env.example thanh .env va cau hinh CSDL.
    pause
    exit /b 1
)
if not exist "node_modules\.bin\prisma.cmd" (
    echo [!] Chua cai dat thu vien. Hay chay "pnpm install" truoc!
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
    echo.
    echo [1/3] Phat hien Co so du lieu Cloud Neon (khong can Docker local)...
    echo   [OK] Ket noi truc tiep CSDL Cloud, bo qua Docker Engine!
    goto skip_docker
)

:: 1. Kiem tra Docker
echo.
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
echo     Vui long mo ung dung Docker Desktop tren Windows roi thu lai.
pause
exit /b 1

:docker_is_ready
echo   [OK] Docker Engine da san sang!

:: 2. Khoi dong PostgreSQL container
echo.
echo [2/3] Kiem tra PostgreSQL Container...
docker compose -f infra/compose.yaml up -d postgres >nul 2>&1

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

:skip_docker
:: 3. Giai phong cac tien trinh dang giu ket noi DB (port 3000, 4000, 5555)
echo.
echo [2/4] Dung tam Backend/Frontend/Studio (neu dang chay) de tranh khoa CSDL...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 3000,4000,5555 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
ping 127.0.0.1 -n 2 >nul

:: 4. Xoa va tao lai schema CSDL (khong seed trung lap)
echo.
echo [3/4] Xoa va tao lai schema CSDL...
call pnpm exec prisma migrate reset --force --skip-seed
if %errorlevel% neq 0 (
    echo   -^> Dang thu ket noi lai CSDL [cho Neon Cloud thuc day]...
    ping 127.0.0.1 -n 3 >nul
    call pnpm exec prisma migrate reset --force --skip-seed
)
if %errorlevel% neq 0 (
    echo.
    echo [!] LOI: Khong the reset schema CSDL. Kiem tra ket noi mang/CSDL trong .env va thu lai!
    pause
    exit /b 1
)

:: 5. Nap lai du lieu mau ban dau
echo.
echo [4/4] Nap lai du lieu mau ban dau...
call pnpm db:seed
if %errorlevel% neq 0 (
    echo.
    echo [!] LOI: Da xoa schema nhung khong the nap lai du lieu mau (prisma db seed that bai)!
    pause
    exit /b 1
)

echo.
echo ==============================================================================
echo [THANH CONG] Du lieu da duoc lam moi hoan toan ve trang thai ban dau!
echo ==============================================================================
echo.
pause
