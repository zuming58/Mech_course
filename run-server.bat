@echo off
cd /d "%~dp0"
node server\index.js
echo.
echo Server stopped. If there is an error above, send the screenshot to Codex.
pause
