param([switch]$SkipBuild)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
Write-Host "NEXUS Infinity Windows integration verification" -ForegroundColor Cyan
$dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerCommand) {
  $desktopExe = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
  if (Test-Path $desktopExe) { throw "Docker Desktop is installed but docker.exe is not on PATH. Reopen PowerShell or add '$env:ProgramFiles\Docker\resources\bin' to PATH." }
  throw "Docker Desktop is not installed or Docker CLI is unavailable. Install Docker Desktop, finish setup, open it, wait for Engine running, then reopen PowerShell."
}
docker version | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Docker Engine is not running. Open Docker Desktop and wait for Engine running." }
docker compose version | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Docker Compose v2 is unavailable. Update Docker Desktop." }
$compose = @("compose", "-f", "docker-compose.yml", "-f", "docker-compose.observability.yml", "--profile", "integration", "--profile", "observability", "up", "-d")
if (-not $SkipBuild) { $compose += "--build" }
docker @compose
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed to start NEXUS." }

function Wait-Http([string]$Url, [string]$Name) {
  for ($i = 0; $i -lt 60; $i++) {
    try { Invoke-WebRequest -Uri $Url -TimeoutSec 4 -UseBasicParsing | Out-Null; Write-Host "READY $Name"; return }
    catch { Start-Sleep -Seconds 2 }
  }
  throw "Timed out waiting for $Name at $Url"
}
$subscriber = $null
$subscriberFile = Join-Path $env:TEMP "nexus-nodered-live-sample.json"
try {
  Wait-Http "http://127.0.0.1:8000/health" "FastAPI"
  Wait-Http "http://127.0.0.1:5173/" "Frontend"
  Wait-Http "http://127.0.0.1:1880/flows" "Node-RED"
  Wait-Http "http://127.0.0.1:8086/health" "InfluxDB"
  Wait-Http "http://127.0.0.1:3000/api/health" "Grafana"
  $flows = Invoke-RestMethod "http://127.0.0.1:1880/flows"
  if (-not ($flows.id -contains "nexus-telemetry-flow")) { throw "NEXUS Node-RED flow was not loaded." }
  $grafanaHeaders = @{ Authorization = "Basic " + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("admin:nexus-local-only-password")) }
  $dashboard = Invoke-RestMethod -Headers $grafanaHeaders "http://127.0.0.1:3000/api/dashboards/uid/nexus-overview"
  if ($dashboard.dashboard.uid -ne "nexus-overview") { throw "Grafana dashboard provisioning failed." }
  $datasource = Invoke-RestMethod -Headers $grafanaHeaders "http://127.0.0.1:3000/api/datasources/uid/nexus-influx/health"
  if ($datasource.status -ne "OK") { throw "Grafana cannot reach its InfluxDB datasource." }

  # Node-RED's flow API can be ready before its MQTT subscription has connected.
  Write-Host "Waiting for Node-RED to confirm its MQTT broker connection..."
  $brokerReady = $false
  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    $nodeRedStartupLogs = docker compose logs --no-color --tail=120 nodered 2>&1 | Out-String
    if ($nodeRedStartupLogs -match "Connected to broker") { $brokerReady = $true; break }
    Start-Sleep -Seconds 2
  }
  if (-not $brokerReady) { throw ("Node-RED did not confirm its MQTT broker connection." + [Environment]::NewLine + $nodeRedStartupLogs) }
  if (Test-Path $subscriberFile) { Remove-Item $subscriberFile -Force }
  $subscriberArgs = @("compose", "exec", "-T", "mosquitto", "mosquitto_sub", "-h", "127.0.0.1", "-t", "nexus/v1/integration/nodered/telemetry", "-C", "1", "-W", "90")
  $subscriber = Start-Process -FilePath "docker" -ArgumentList ($subscriberArgs -join " ") -NoNewWindow -PassThru -RedirectStandardOutput $subscriberFile
  Start-Sleep -Seconds 2
  Invoke-RestMethod -Method Post "http://127.0.0.1:8000/api/v1/simulation/start" | Out-Null
  $mqtt = $null
  for ($i = 0; $i -lt 40; $i++) {
    $mqtt = Invoke-RestMethod "http://127.0.0.1:8000/api/v1/messaging/mqtt"
    if ($mqtt.connected -and $mqtt.published -gt 0) { break }
    Start-Sleep -Seconds 1
  }
  if (-not $mqtt.connected -or $mqtt.published -lt 1) { throw "MQTT broker did not receive live telemetry. Status: $($mqtt | ConvertTo-Json -Compress)" }
  if (-not $subscriber.WaitForExit(95000)) {
    try { $subscriber.Kill() } catch { }
    $logs = docker compose logs --no-color --tail=100 nodered 2>&1 | Out-String
    throw ("Node-RED did not forward telemetry within 90 seconds." + [Environment]::NewLine + $logs)
  }
  if ($subscriber.ExitCode -ne 0) {
    $logs = docker compose logs --no-color --tail=100 nodered 2>&1 | Out-String
    throw ("MQTT output subscriber exited with code $($subscriber.ExitCode)." + [Environment]::NewLine + $logs)
  }
  $sample = Get-Content $subscriberFile -Raw
  if ($sample -notmatch '"pipeline":"nexus-node-red"') {
    $logs = docker compose logs --no-color --tail=100 nodered 2>&1 | Out-String
    throw ("Unexpected Node-RED sample: $sample" + [Environment]::NewLine + $logs)
  }
  Write-Host "Node-RED validated and forwarded a live telemetry sample."

  $flux = 'from(bucket: "telemetry") |> range(start: -10m) |> filter(fn: (r) => r._measurement == "nexus_telemetry") |> limit(n: 1)'
  $influxHeaders = @{ Authorization = "Token nexus-local-development-token"; "Content-Type" = "application/vnd.flux"; Accept = "application/csv" }
  $liveData = $false
  for ($i = 0; $i -lt 40; $i++) {
    try {
      $csv = Invoke-WebRequest -Method Post -Uri "http://127.0.0.1:8086/api/v2/query?org=nexus" -Headers $influxHeaders -Body $flux -UseBasicParsing
      if ($csv.Content -match "nexus_telemetry") { $liveData = $true; break }
    } catch { }
    Start-Sleep -Seconds 2
  }
  if (-not $liveData) { throw "InfluxDB did not retain live telemetry samples." }
  $grafanaQuery = @{
    from = "now-10m"; to = "now"
    queries = @(@{
      refId = "A"; datasource = @{ type = "influxdb"; uid = "nexus-influx" }
      query = 'from(bucket: "telemetry") |> range(start: -10m) |> filter(fn: (r) => r._measurement == "nexus_telemetry" and r._field == "value") |> last()'
      queryType = "flux"; rawQuery = $true; format = "table"; intervalMs = 1000; maxDataPoints = 1000
    })
  } | ConvertTo-Json -Depth 10
  $panelResult = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3000/api/ds/query" -Headers $grafanaHeaders -ContentType "application/json" -Body $grafanaQuery
  if (@($panelResult.results.A.frames).Count -lt 1) { throw "Grafana panel query returned no live telemetry frames." }
  Write-Host "PASS: API, frontend, MQTT, Node-RED forwarding, InfluxDB and Grafana live telemetry checks." -ForegroundColor Green
  Write-Host "NEXUS: http://127.0.0.1:5173 | Node-RED: http://127.0.0.1:1880 | Grafana: http://127.0.0.1:3000"
}
catch {
  docker compose logs --no-color --tail=120 api mosquitto nodered influxdb grafana
  throw
}
finally {
  Invoke-RestMethod -Method Post "http://127.0.0.1:8000/api/v1/simulation/stop" -ErrorAction SilentlyContinue | Out-Null
  if ($subscriber -and -not $subscriber.HasExited) { try { $subscriber.Kill() } catch { } }
  Write-Host "Containers remain running and persistent volumes are preserved. Stop with STOP-WINDOWS.bat."
}
