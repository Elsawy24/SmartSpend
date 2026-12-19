@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 or newer first. & pause & exit /b 1)
node server.js --open
pause
