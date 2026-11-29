@echo off
REM Opens the API and the SPA in two separate terminals (Windows demo).
setlocal
start "StrataPM API :8000" cmd /k "%~dp0start-backend.cmd"
timeout /t 2 /nobreak >nul
start "StrataPM SPA :5173" cmd /k "%~dp0start-frontend.cmd"
echo [=] API  : http://127.0.0.1:8000
echo [=] SPA  : http://localhost:5173
echo [=] Login: sarah.pm@nusantaradigital.id / Stratapm2026
endlocal
