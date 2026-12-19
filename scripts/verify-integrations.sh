#!/usr/bin/env bash
set -euo pipefail

BASE=(docker compose -f docker-compose.yml -f docker-compose.observability.yml --profile integration --profile observability)
cleanup() { status=$?; if [ "$status" -ne 0 ]; then echo "Integration failure diagnostics:"; "${BASE[@]}" ps; "${BASE[@]}" logs --tail=120 api mosquitto nodered influxdb grafana || true; fi; "${BASE[@]}" down --remove-orphans; }
trap cleanup EXIT

"${BASE[@]}" up -d --build
wait_http() {
  local url="$1" label="$2" attempts="${3:-60}"
  for _ in $(seq 1 "$attempts"); do
    if curl -fsS "$url" >/dev/null; then echo "ready: $label"; return 0; fi
    sleep 2
  done
  echo "Timed out waiting for $label ($url)" >&2
  "${BASE[@]}" ps
  "${BASE[@]}" logs --tail=100 api mosquitto nodered influxdb grafana || true
  return 1
}

wait_http http://127.0.0.1:8000/health "NEXUS API"
wait_http http://127.0.0.1:1880/flows "Node-RED flow API"
wait_http http://127.0.0.1:8086/health "InfluxDB"
wait_http http://127.0.0.1:3000/api/health "Grafana"
curl -fsS http://127.0.0.1:1880/flows | grep -q 'nexus-telemetry-flow'
curl -fsS -u admin:nexus-local-only-password http://127.0.0.1:3000/api/dashboards/uid/nexus-overview | grep -q 'nexus-overview'
curl -fsS -u admin:nexus-local-only-password http://127.0.0.1:3000/api/datasources/uid/nexus-influx/health | grep -q 'OK'

sleep 8 # Let Node-RED finish its MQTT broker subscription handshake.\nTOPIC=nexus/v1/integration/nodered/telemetry
docker compose exec -T mosquitto mosquitto_sub -h 127.0.0.1 -t "$TOPIC" -C 1 -W 45 > /tmp/nexus-nodered-sample.json &
SUB_PID=$!
curl -fsS -X POST http://127.0.0.1:8000/api/v1/simulation/start >/dev/null

python - <<'PY'
import json, time, urllib.request
url = "http://127.0.0.1:8000/api/v1/messaging/mqtt"
deadline = time.time() + 40
while time.time() < deadline:
    with urllib.request.urlopen(url, timeout=3) as response:
        status = json.load(response)
    if status.get("connected") and status.get("published", 0) > 0:
        print("MQTT broker connected; telemetry publications observed:", status["published"])
        break
    time.sleep(1)
else:
    raise SystemExit(f"MQTT bridge did not publish: {status}")
PY

wait "$SUB_PID"
grep -q '"pipeline":"nexus-node-red"' /tmp/nexus-nodered-sample.json
echo "Node-RED validated and forwarded a live telemetry message."

for attempt in $(seq 1 40); do
  if curl -fsS -X POST "http://127.0.0.1:8086/api/v2/query?org=nexus" \
    -H "Authorization: Token nexus-local-development-token" \
    -H "Content-Type: application/vnd.flux" -H "Accept: application/csv" \
    --data-binary 'from(bucket: "telemetry") |> range(start: -10m) |> filter(fn: (r) => r._measurement == "nexus_telemetry") |> limit(n: 1)' \
    > /tmp/nexus-influx-live.csv && grep -q 'nexus_telemetry' /tmp/nexus-influx-live.csv; then
    echo "InfluxDB contains live NEXUS telemetry."
    break
  fi
  sleep 2
done
grep -q 'nexus_telemetry' /tmp/nexus-influx-live.csv
python - <<'PY'
import json
query = {
    "from": "now-10m",
    "to": "now",
    "queries": [{
        "refId": "A",
        "datasource": {"type": "influxdb", "uid": "nexus-influx"},
        "query": 'from(bucket: "telemetry") |> range(start: -10m) |> filter(fn: (r) => r._measurement == "nexus_telemetry" and r._field == "value") |> last()',
        "queryType": "flux",
        "rawQuery": True,
        "format": "table",
        "intervalMs": 1000,
        "maxDataPoints": 1000,
    }],
}
with open("/tmp/nexus-grafana-query.json", "w", encoding="utf-8") as stream:
    json.dump(query, stream)
PY
curl -fsS -u admin:nexus-local-only-password -H 'Content-Type: application/json' \
  --data-binary @/tmp/nexus-grafana-query.json http://127.0.0.1:3000/api/ds/query \
  > /tmp/nexus-grafana-result.json
python - <<'PY'
import json
with open("/tmp/nexus-grafana-result.json", encoding="utf-8") as stream:
    response = json.load(stream)
frames = response.get("results", {}).get("A", {}).get("frames", [])
rows = sum(
    max((len(column) for column in frame.get("data", {}).get("values", [])), default=0)
    for frame in frames
)
if rows < 1:
    raise SystemExit(f"Grafana query returned no live telemetry rows: {response}")
print(f"Grafana executed the live InfluxDB telemetry query ({rows} returned value(s)).")
PY
curl -fsS -u admin:nexus-local-only-password http://127.0.0.1:3000/api/datasources/uid/nexus-influx/health | grep -q 'OK'
echo "Grafana datasource health, provisioned dashboard and live panel query verified against InfluxDB."
