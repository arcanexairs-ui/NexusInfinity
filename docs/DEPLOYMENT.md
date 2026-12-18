# Public Free-Tier Deployment

NEXUS is designed to be publicly accessible without Vercel Deployment Protection or sign-in gates. The frontend and API are separate services.

## Target layout
- Frontend: Vercel static deployment from the `frontend/` directory.
- API: Render web service using the repository's `render.yaml`.
- WebSocket: served by the same FastAPI API service.
- MQTT and InfluxDB: local/advanced self-hosted services for now. The public free-tier API does not require them.

## Render API
1. Push the repository to GitHub.
2. In Render, create a new Blueprint deployment and select this repository.
3. Review the `nexus-infinity-api` service from `render.yaml`.
4. Deploy the service and wait for its health check to pass.
5. Copy the public service URL, for example `https://your-api-name.onrender.com`.
6. Verify `/health` and `/docs` load publicly.

The free instance may sleep after inactivity and take time to wake. The API is configured to snapshot devices, automation rules and retained telemetry to SQLite; this can restore state after a process restart while the instance filesystem remains available. Render free filesystems are ephemeral and are not durable across redeploys or instance replacement, so this is not production-grade persistence.

## Vercel frontend
1. Import this GitHub repository into Vercel.
2. Set the project Root Directory to `frontend`.
3. Keep the project public; do not enable Deployment Protection or password protection.
4. Add environment variable `VITE_API_BASE_URL` with the Render API base URL (no trailing slash).
5. Deploy.
6. Open the public Vercel URL in a signed-out/private browser window to verify visitors can access it.

The frontend's `vercel.json` configures Vite output and SPA route fallback. Vercel builds the client with the API base URL at build time.

## Public-service safety
- The API is intentionally open for public simulation and has no account system yet.
- Fleet capacity is capped at 20,000 virtual devices and each bulk-seed request is capped at 2,000.
- Do not connect this public service to physical IoT devices or industrial controllers.
- Do not put broker passwords, Influx tokens or private credentials into `VITE_*` variables.
- A public MQTT broker is not enabled in this deployment template. If added later, require TLS, authentication, topic ACLs, quotas and abuse monitoring.
- Free-tier provider limits can change; confirm current platform limits before deployment.
