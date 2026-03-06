@echo off
set "NODE_PATH=C:\Program Files\nodejs"
if exist "%NODE_PATH%\node.exe" set "PATH=%NODE_PATH%;%PATH%"
cd /d "%~dp0"
call npm run dev
pause
