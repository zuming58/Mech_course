@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Please install Node.js first.
  pause
  exit /b 1
)
start "Course Platform Server" cmd /k ""%~dp0run-server.bat""
powershell -NoProfile -Command "Start-Sleep -Seconds 2" >nul 2>nul
start http://127.0.0.1:8787
