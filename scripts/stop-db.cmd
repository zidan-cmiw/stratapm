@echo off
REM Stop the bundled PostgreSQL server (data stays in _tools\pgdata).
setlocal
set "ROOT=%~dp0.."
set "PGBIN=%ROOT%\_tools\pgsql\bin"
set "PGDATA=%ROOT%\_tools\pgdata"

if not exist "%PGBIN%\pg_ctl.exe" (
  echo [x] PostgreSQL portable tidak ditemukan.
  exit /b 1
)

"%PGBIN%\pg_ctl.exe" -D "%PGDATA%" -m fast stop
endlocal
