@echo off
REM Starts the Laravel API on 127.0.0.1:8000.
setlocal
cd /d "%~dp0..\backend"
php artisan serve --host=127.0.0.1 --port=8000
endlocal
