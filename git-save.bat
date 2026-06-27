@echo off
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 (
  echo Git was not found. Please install Git first.
  pause
  exit /b 1
)
git init
git config user.name "zuming"
git config user.email "zuming@example.local"
git add .
git commit -m "Initial course platform"
echo.
git status --short
echo.
echo Saved. Press any key to close.
pause
