@echo off
REM Creates the stratapm role + database on the local PostgreSQL 16 server.
REM If only Docker is available, the compose file already creates them.
setlocal
set "ROOT=%~dp0.."
set "PGBIN=%ROOT%\_tools\pgsql\bin"

if not exist "%PGBIN%\psql.exe" (
  echo [=] psql lokal tidak ada. Jika memakai Docker, role/database sudah dibuat oleh compose:
  echo     docker compose up -d db
  echo [=] Lanjut dengan migrasi: cd backend ^&^& php artisan migrate:fresh --seed
  exit /b 0
)

echo [*] Memastikan role "stratapm" ...
"%PGBIN%\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname='stratapm'" | findstr /r "^1$" >nul
if errorlevel 1 (
  "%PGBIN%\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "CREATE ROLE stratapm LOGIN PASSWORD 'stratapm' CREATEDB;"
) else (
  echo [=] Role sudah ada.
)

echo [*] Memastikan database "stratapm" ...
"%PGBIN%\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='stratapm'" | findstr /r "^1$" >nul
if errorlevel 1 (
  "%PGBIN%\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "CREATE DATABASE stratapm OWNER stratapm ENCODING 'UTF8';"
) else (
  echo [=] Database sudah ada.
)

echo [=] Database siap. Lanjutkan dengan: cd backend ^&^& php artisan migrate:fresh --seed
endlocal
