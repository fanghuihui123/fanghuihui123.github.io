@echo off
set PATH=C:\Program Files\nodejs;%PATH%
cd /d %~dp0

echo Building production files...
call npm.cmd run build
if errorlevel 1 (
  echo Build failed.
  pause
  exit /b 1
)

echo.
echo Starting preview server...
echo Open the Local or Network URL shown below.
echo.
call npm.cmd run preview -- --host 0.0.0.0
pause
