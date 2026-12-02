import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const buildings = JSON.parse(readFileSync(new URL('../data/buildings.json', import.meta.url)));
export const buildingIds = new Set(buildings.map((b) => b.id));

// ARIN lists 130.74.0.0/16 as OLEMISS, its only registered block.
// shortcut: IPv4 only; an IPv6-only student gets the "not campus" page — add Ole Miss's v6 block if one appears.
export const CAMPUS_CIDRS = ['130.74.0.0/16'];

const toInt = (ip) => ip.split('.').reduce((n, o) => n * 256 + Number(o), 0);

export function inCidr(ip, cidr) {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return false;
  const [base, bits] = cidr.split('/');
  const size = 2 ** (32 - Number(bits));
  return Math.floor(toInt(ip) / size) === Math.floor(toInt(base) / size);
}

export function clientIp(req) {
  // DEV_FAKE_IP lets `npm run dev:campus` pretend to be on campus; never set it in production.
  const raw = process.env.DEV_FAKE_IP || req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress || '';
  return String(raw).split(',')[0].trim().replace(/^::ffff:/, '');
}

export const onCampus = (ip) => CAMPUS_CIDRS.some((c) => inCidr(ip, c));

// Rate limiting needs a per-visitor key, but we never store the IP itself: a salted hash that Redis forgets within a minute.
export const visitorKey = (ip) => createHash('sha256').update((process.env.RL_SALT || 'dev') + ip).digest('hex').slice(0, 24);

export function median(nums) {
  const s = [...nums].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null;
}
