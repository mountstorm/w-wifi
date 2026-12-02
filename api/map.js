import { buildings, clientIp, onCampus, median } from '../lib/campus.js';
import { redis } from '../lib/redis.js';

export const FRESH_MS = 2 * 60 * 60 * 1000; // stale speeds mislead, so only the last 2 hours count

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!onCampus(clientIp(req))) return res.status(403).json({ error: 'not-campus' });

  const lists = await redis().pipeline(buildings.map((b) => ['LRANGE', `b:${b.id}`, 0, 49]));
  const cutoff = Date.now() - FRESH_MS;
  const out = {};
  buildings.forEach((b, i) => {
    const rows = lists[i].map((s) => JSON.parse(s)).filter((r) => r.t > cutoff);
    if (rows.length) out[b.id] = { n: rows.length, down: median(rows.map((r) => r.d)), up: median(rows.map((r) => r.u)), lat: median(rows.map((r) => r.l)), jit: median(rows.map((r) => r.j)) };
  });
  res.status(200).json({ onCampus: true, buildings: out });
}
