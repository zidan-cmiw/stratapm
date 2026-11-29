@echo off
REM =====================================================================
REM  StrataPM - start the bundled PostgreSQL 16 server (portable build).
REM  Data lives in _tools\pgdata and is NOT part of the application repo.
REM =====================================================================
setlocal
set "ROOT=%~dp0.."
set "PGBIN=%ROOT%\_tools\pgsql\bin"
set "PGDATA=%ROOT%\_tools\pgdata"

if not exist "%PGBIN%\pg_ctl.exe" (
  echo [x] PostgreSQL portable tidak ditemukan di "%PGBIN%".
  echo     Unduh postgresql-16.x-windows-x64-binaries.zip lalu ekstrak ke _tools\pgsql,
  echo     atau jalankan "docker compose up -d db" untuk memakai container.
  exit /b 1
)

if not exist "%PGDATA%\PG_VERSION" (
  echo [*] Inisialisasi cluster PostgreSQL baru di "%PGDATA%" ...
  "%PGBIN%\initdb.exe" -D "%PGDATA%" -U postgres -E UTF8 --locale=C -A trust
  if errorlevel 1 exit /b 1
)

"%PGBIN%\pg_isready.exe" -h 127.0.0.1 -p 5432 >nul 2>&1
if not errorlevel 1 (
  echo [=] PostgreSQL sudah berjalan di 127.0.0.1:5432
  exit /b 0
)

echo [*] Menjalankan PostgreSQL 16 ...
"%PGBIN%\pg_ctl.exe" -D "%PGDATA%" -o "-p 5432" -l "%PGDATA%\server.log" -w start
if errorlevel 1 (
  echo [x] Gagal menjalankan server. Lihat "%PGDATA%\server.log".
  exit /b 1
)

echo [=] PostgreSQL siap di 127.0.0.1:5432 (log: _tools\pgdata\server.log)
endlocal
