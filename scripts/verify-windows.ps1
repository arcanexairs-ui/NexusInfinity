param(
  [switch]$SkipBuild
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "NEXUS Infinity Windows integration verification" -ForegroundColor Cyan

# Fail early with a useful, Windows-specific message instead of the raw
# "docker is not recognized" PowerShell error.
$dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerCommand) {
  $desktopExe = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
  if (Test-Path $desktopExe) {
    throw "Docker Desktop is installed but the Docker CLI is not on PATH. Close and reopen PowerShell (or add '$env:ProgramFiles\Docker\resources\bin' to PATH), then run this script again."
  }
  throw "Docker is not installed or its CLI is unavailable. Install Docker Desktop for Windows from https://www.docker.com/products/docker-desktop/, finish its setup, restart Windows if requested, open Docker Desktop and wait until it says Engine running, then close and reopen PowerShell. This script has not changed or deleted any project files."
}

try {
  docker version | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "Docker CLI was found, but the Docker Engine is not running. Open Docker Desktop, wait until it says Engine running, then rerun this script."
  }
  docker compose version | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose v2 is unavailable. Update Docker Desktop, then rerun this script."
  }
}
catch {
  throw "Docker preflight failed: $($_.Exception.Message)"
}

$compose = @("compose", "-f", "docker-compose.yml", "-f", "docker-compose.observability.yml", "--profile", "integration", "--profile", "observability", "up", "-d")
if (-not $SkipBuild) { $compose += "--build" }
docker @compose
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed to start the NEXUS stack." }

function Wait-Http([string]$Url, [string]$Name) {
  for ($i = 0; $i -lt 60; $i++) {
    try { Invoke-WebRequest -Uri $Url -TimeoutSec 4 -UseBasicParsing | Out-Null; Write-Host "READY $Name"; return }
    catch { Start-Sleep -Seconds 2 }
  }
  throw "Timed out waiting for $Name at $Url"
}

try {
  Wait-Http "http://localhost:8000/health" "FastAPI"
  Wait-Http "http://localhost:5173/" "Frontend"
  Wait-Http "http://localhost:1880/flows" "Node-RED"
  Wait-Http "http://localhost:8086/health" "InfluxDB"
  Wait-Http "http://localhost:3000/api/health" "Grafana"

  $flows = Invoke-RestMethod "http://localhost:1880/flows"
  if (-not ($flows.id -contains "nexus-telemetry-flow")) { throw "NEXUS Node-RED flow was not loaded." }

  $grafanaHeaders = @{ Authorization = "Basic " + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("admin:nexus-local-only-password")) }
  $dashboard = Invoke-RestMethod -Headers $grafanaHeaders "http://localhost:3000/api/dashboards/uid/nexus-overview"
  if ($dashboard.dashboard.uid -ne "nexus-overview") { throw "Grafana dashboard provisioning failed." }
  $datasource = Invoke-RestMethod -Headers $grafanaHeaders "http://localhost:3000/api/datasources/uid/nexus-influx/health"
  if ($datasource.status -ne "OK") { throw "Grafana cannot reach its InfluxDB datasource." }

  $subscriberFile = Join-Path $env:TEMP "nexus-nodered-live-sample.json"
  if (Test-Path $subscriberFile) { Remove-Item $subscriberFile -Force }
  $subscriberArgs = @("compose", "exec", "-T", "mosquitto", "mosquitto_sub", "-h", "127.0.0.1", "-t", "nexus/v1/integration/nodered/telemetry", "-C", "1", "-W", "45")
  $subscriber = Start-Process -FilePath "docker" -ArgumentList $subscriberArgs -NoNewWindow -PassThru -RedirectStandardOutput $subscriberFile
  Invoke-RestMethod -Method Post "http://localhost:8000/api/v1/simulation/start" | Out-Null

  $mqtt = $null
  for ($i = 0; $i -lt 40; $i++) {
    $mqtt = Invoke-RestMethod "http://localhost:8000/api/v1/messaging/mqtt"
    if ($mqtt.connected -and $mqtt.published -gt 0) { break }
    Start-Sleep -Seconds 1
  }
  if (-not $mqtt.connected -or $mqtt.published -lt 1) { throw "MQTT broker did not receive live telemetry." }
  if (-not $subscriber.WaitForExit(50000) -or $subscriber.ExitCode -ne 0) { throw "Node-RED did not forward a live telemetry sample." }
  $sample = Get-Content $subscriberFile -Raw
  if ($sample -notmatch '"pipeline":"nexus-node-red"') { throw "Node-RED sample did not pass through the validation flow." }

  $flux = 'from(bucket: "telemetry") |> range(start: -10m) |> filter(fn: (r) => r._measurement == "nexus_telemetry") |> limit(n: 1)'
  $influxHeaders = @{ Authorization = "Token nexus-local-development-token"; "Content-Type" = "application/vnd.flux"; Accept = "application/csv" }
  $liveData = $false
  for ($i = 0; $i -lt 40; $i++) {
    try {
      $csv = Invoke-WebRequest -Method Post -Uri "http://localhost:8086/api/v2/query?org=nexus" -Headers $influxHeaders -Body $flux -UseBasicParsing
      if ($csv.Content -match "nexus_telemetry") { $liveData = $true; break }
    } catch { }
    Start-Sleep -Seconds 2
  }
  if (-not $liveData) { throw "InfluxDB did not retain live telemetry samples." }

  $grafanaQuery = @{
    from = "now-10m"
    to = "now"
    queries = @(@{
      refId = "A"
      datasource = @{ type = "influxdb"; uid = "nexus-influx" }
      query = 'from(bucket: "telemetry") |> range(start: -10m) |> filter(fn: (r) => r._measurement == "nexus_telemetry" and r._field == "value") |> last()'
      queryType = "flux"
      rawQuery = $true
      format = "table"
      intervalMs = 1000
      maxDataPoints = 1000
    })
  } | ConvertTo-Json -Depth 10
  $panelResult = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/ds/query" -Headers $grafanaHeaders -ContentType "application/json" -Body $grafanaQuery
  $frames = @($panelResult.results.A.frames)
  if ($frames.Count -lt 1) { throw "Grafana panel query returned no live telemetry frames." }
  Write-Host "Grafana executed a live InfluxDB telemetry query."

  Write-Host "PASS: API, frontend, MQTT, Node-RED forwarding, InfluxDB live writes, Grafana dashboard, datasource and panel query." -ForegroundColor Green
  Write-Host "Open http://localhost:5173 (NEXUS), http://localhost:1880 (Node-RED), http://localhost:3000 (Grafana)."
}
catch {
  docker compose logs --tail=100 api mosquitto nodered influxdb grafana
  throw
}
finally {
  Invoke-RestMethod -Method Post "http://localhost:8000/api/v1/simulation/stop" -ErrorAction SilentlyContinue | Out-Null
  Write-Host "Containers remain running for manual inspection. Stop them with: docker compose down"
}
