@echo off
set PATH=C:\Program Files\nodejs;%PATH%
cd /d E:\FYH\try
echo Starting dev server...
npm run dev
echo Server exited with code %ERRORLEVEL%
pause
