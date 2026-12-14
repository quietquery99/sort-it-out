@echo off
setlocal
cd /d "%~dp0"
if "%~1"=="" (
  echo Drop the complete Locations CSV onto this file.
  pause
  exit /b 1
)
node scripts/locations.mjs --import "%~1" || goto failed
call npm.cmd run build || goto failed
choice /m "Publish the validated snapshot to the live Sort It website"
if errorlevel 2 exit /b 0
call node_modules\.bin\wrangler.cmd deploy --keep-vars || goto failed
echo Published. Keep the marked rows for the next export.
pause
exit /b 0
:failed
echo Update stopped. Check the error above.
pause
exit /b 1
