# w-wifi

Crowd-sourced WiFi speed heatmap for the University of Mississippi campus. Students on campus WiFi run a quick test from where they're standing; every building shows a glowing dot — green, yellow or red — for how fast its WiFi has been in the last 2 hours.

## How it works
- **Campus-only gate.** The server checks the request's public IP against Ole Miss's registered block (`130.74.0.0/16`, ARIN org OLEMISS). Home, office and cellular IPs get an error page and no data.
- **Location stays on the device.** GPS is used in the browser to find the nearest building. Only the building id and four numbers (download, upload, latency, jitter) are sent. No accounts, no cookies, no stored coordinates, no stored IP (rate limiting uses a salted hash that expires in 60 s).
- **Speed test** runs in the browser against Cloudflare's public speed endpoints: 6 parallel streams for 7 s per direction, with the first 1.5 s (TCP ramp-up) discarded, like Ookla/fast.com. Upload counts only chunks the server has acknowledged.
- **Why it won't match fast.com/Ookla exactly:** each tool tests a different few seconds, against a different server (fast.com uses Netflix's, Ookla a nearby ISP server), and WiFi speed swings a lot second to second. A single test is a sample; the map shows the median of recent tests and how many there were.
- **Map** is the real OpenStreetMap; building names come from OSM (`data/osm-raw.json` → `scripts/build-buildings.mjs` → `data/buildings.json`).
- **Colours** (download Mbps): green 300 / 150 / 75, yellow 50 / 30 / 15, red 8 / 3 / <3 (dark / medium / light).

## Run
```
npm run dev          # http://localhost:8770 — shows the "campus only" page
npm run dev:campus   # same, pretending to be on campus
npm test
```
Without `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` it uses in-memory storage. Deploys to Vercel as-is (static files + `api/`); set those two vars and a random `RL_SALT`.

## Known limits
- **Latency reads high.** On campus WiFi, fast.com showed ~21 ms while w-wifi showed 68-81 ms: w-wifi times a full HTTPS request to Cloudflare (TCP connect alone was ~35 ms), so it includes server response time. Treat it as a relative number between buildings, not as a ping.
- **Accuracy so far** (one Mac, Weir Hall, back to back with fast.com): download within fast.com's own run-to-run spread (90-120 Mbps); upload within about 25%. Not yet checked against Ookla or on a second device.
- IPv4 only; the campus VPN counts as campus; indoor GPS is rough, so the building dropdown lets the user correct it.
- OSM tiles are fine for a small project; heavy traffic needs a tile provider.
- Data © OpenStreetMap contributors (ODbL).
