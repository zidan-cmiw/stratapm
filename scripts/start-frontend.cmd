@echo off
REM Starts the React SPA (Vite) on http://localhost:5173 with /api proxied to :8000.
setlocal
cd /d "%~dp0..\frontend"
call npm run dev
endlocal
