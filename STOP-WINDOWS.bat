@echo off
setlocal
cd /d "%~dp0"
title NEXUS Infinity - Stop Local Services

echo Stopping NEXUS Infinity services...
docker compose -f docker-compose.yml -f docker-compose.observability.yml --profile integration --profile observability down
if errorlevel 1 (
  echo [ERROR] Docker Compose could not stop the services.
  echo Make sure Docker Desktop is running.
  pause
  exit /b 1
)
echo.
echo NEXUS Infinity is stopped.
echo Persistent Docker volumes were preserved. Your saved data was not deleted.
pause
endlocal
