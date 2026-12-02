import { buildingIds, clientIp, onCampus, visitorKey } from '../lib/campus.js';
import { redis } from '../lib/redis.js';

const num = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'post-only' });
  const ip = clientIp(req);
  if (!onCampus(ip)) return res.status(403).json({ error: 'not-campus' });

  const { b, d, u, l, j } = req.body ?? {};
  // Trust boundary: anyone on campus can call this, so every field is checked.
  if (!buildingIds.has(b) || !num(d, 2000) || !num(u, 2000) || !num(l, 5000) || !num(j, 5000)) return res.status(400).json({ error: 'bad-input' });

  const rl = `rl:${visitorKey(ip)}`;
  const [count] = await redis().pipeline([['INCR', rl], ['EXPIRE', rl, 60]]);
  if (count > 6) return res.status(429).json({ error: 'slow-down' });

  // Stored: building, four numbers, a timestamp. No coordinates, no IP.
  await redis().pipeline([
    ['LPUSH', `b:${b}`, JSON.stringify({ t: Date.now(), d, u, l, j })],
    ['LTRIM', `b:${b}`, 0, 49],
    ['EXPIRE', `b:${b}`, 3 * 60 * 60],
  ]);
  res.status(200).json({ ok: true });
}
