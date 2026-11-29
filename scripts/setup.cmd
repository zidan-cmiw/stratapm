@echo off
REM =====================================================================
REM  StrataPM - one-shot local setup:
REM  dependencies -> env -> PostgreSQL -> migrate + seed -> frontend deps
REM =====================================================================
setlocal
set "ROOT=%~dp0.."
set "PHP=php"
set "COMPOSER=%ROOT%\_tools\composer.phar"

echo.
echo === 1/6 Backend dependencies ===
if not exist "%ROOT%\backend\vendor" (
  if exist "%COMPOSER%" (
    cd /d "%ROOT%\backend" && %PHP% "%COMPOSER%" install --no-interaction
  ) else (
    cd /d "%ROOT%\backend" && composer install --no-interaction
  )
) else (
  echo [=] vendor sudah ada
)

echo.
echo === 2/6 Environment file ===
cd /d "%ROOT%\backend"
if not exist ".env" copy ".env.example" ".env" >nul
%PHP% artisan key:generate --force >nul
echo [=] APP_KEY siap

echo.
echo === 3/6 PostgreSQL 16 ===
powershell -NoProfile -Command "if ((Test-NetConnection -ComputerName 127.0.0.1 -Port 5432 -WarningAction SilentlyContinue).TcpTestSucceeded) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  echo [*] Tidak ada PostgreSQL yang mendengarkan di 127.0.0.1:5432
  if exist "%ROOT%\_tools\pgsql\bin\pg_ctl.exe" (
    call "%ROOT%\scripts\start-db.cmd"
    if errorlevel 1 goto :dbmissing
  ) else (
    goto :dbmissing
  )
) else (
  echo [=] PostgreSQL sudah berjalan di 127.0.0.1:5432
)
call "%ROOT%\scripts\setup-db.cmd"
if errorlevel 1 goto :fail

echo.
echo === 4/6 Migrasi + data demo ===
cd /d "%ROOT%\backend"
%PHP% artisan migrate:fresh --seed --no-interaction
if errorlevel 1 goto :fail

echo.
echo === 5/6 Frontend dependencies ===
cd /d "%ROOT%\frontend"
if not exist "node_modules" (
  call npm install --no-audit --no-fund
) else (
  echo [=] node_modules sudah ada
)

echo.
echo === 6/6 Selesai ===
echo.
echo   Jalankan backend :  scripts\start-backend.cmd
echo   Jalankan frontend:  scripts\start-frontend.cmd
echo   Atau keduanya   :  scripts\dev.cmd
echo.
echo   Buka http://localhost:5173 dan login dengan sarah.pm@nusantaradigital.id / Stratapm2026
echo.
exit /b 0

:dbmissing
echo.
echo [x] PostgreSQL 16 tidak ditemukan di mesin ini.
echo     Pilih salah satu:
echo       1. Docker  : docker compose up -d db    (lalu jalankan setup.cmd lagi)
echo       2. Install : PostgreSQL 16 untuk Windows, buat role/database "stratapm"
echo                    (user "stratapm", password "stratapm", sesuai backend\.env)
echo.
exit /b 1

:fail
echo.
echo [x] Setup gagal. Periksa pesan di atas.
exit /b 1
