@echo off
setlocal EnableExtensions
title NEXUS Infinity - Local Launcher
cd /d "%~dp0"

echo.
echo  ==========================================
echo       NEXUS INFINITY - LOCAL STARTUP
echo  ==========================================
echo.

where docker >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Docker CLI was not found.
  echo Install Docker Desktop for Windows, then reopen this launcher.
  echo https://www.docker.com/products/docker-desktop/
  pause
  exit /b 1
)

docker compose version >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Docker Compose v2 is unavailable.
  echo Update Docker Desktop and try again.
  pause
  exit /b 1
)

docker info >nul 2>nul
if errorlevel 1 (
  echo Docker Engine is not running. Trying to start Docker Desktop...
  set "DOCKER_DESKTOP=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
  if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
    start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
  ) else (
    echo [ERROR] Docker Desktop was not found in the standard installation folder.
    echo Open Docker Desktop manually, wait for "Engine running", then run START-WINDOWS.bat again.
    pause
    exit /b 1
  )
)

echo Waiting for Docker Engine. This can take a minute on first startup...
set /a WAIT_COUNT=0
:WAIT_DOCKER
docker info >nul 2>nul
if not errorlevel 1 goto DOCKER_READY
set /a WAIT_COUNT+=1
if %WAIT_COUNT% GEQ 90 (
  echo [ERROR] Docker Engine did not become ready within 3 minutes.
  echo Open Docker Desktop, resolve any startup message, then run this launcher again.
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto WAIT_DOCKER

:DOCKER_READY
echo.
echo [1/3] Building and starting NEXUS Infinity and its local services...
docker compose -f docker-compose.yml -f docker-compose.observability.yml --profile integration --profile observability up -d --build
if errorlevel 1 (
  echo.
  echo [ERROR] Docker Compose could not start the stack.
  echo Diagnostic command: docker compose -f docker-compose.yml -f docker-compose.observability.yml --profile integration --profile observability logs --tail=100
  pause
  exit /b 1
)

echo.
echo [2/3] Waiting for the NEXUS API and website to become ready...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$checks=@(@{Name='API';Url='http://localhost:8000/health'},@{Name='Website';Url='http://localhost:5173/'}); foreach($c in $checks){$ok=$false; for($i=0;$i -lt 90;$i++){try{Invoke-WebRequest -Uri $c.Url -UseBasicParsing -TimeoutSec 4 | Out-Null;$ok=$true;break}catch{Start-Sleep -Seconds 2}}; if(-not $ok){Write-Host ('Timed out waiting for '+$c.Name+' at '+$c.Url) -ForegroundColor Red; exit 1}; Write-Host ($c.Name+' is ready.') -ForegroundColor Green}"
if errorlevel 1 (
  echo [ERROR] One or more services did not become ready.
  echo Run: docker compose -f docker-compose.yml -f docker-compose.observability.yml --profile integration --profile observability logs --tail=100
  pause
  exit /b 1
)

echo.
echo [3/3] Opening NEXUS Infinity in your browser...
start "" "http://localhost:5173"

echo.
echo  ==========================================
echo       NEXUS INFINITY IS RUNNING
echo  ==========================================
echo.
echo  Website:    http://localhost:5173
echo  API docs:   http://localhost:8000/docs
echo  Node-RED:   http://localhost:1880
echo  InfluxDB:   http://localhost:8086
echo  Grafana:    http://localhost:3000
echo.
echo  Your project data is stored in Docker volumes.
echo  Closing this window does NOT stop the services.
echo.
echo  To stop NEXUS safely, run:
echo  STOP-WINDOWS.bat
echo.
pause
endlocal
