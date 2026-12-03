// Same tiny interface two ways: pipeline([[cmd, ...args], ...]) -> results.
// Upstash over REST (no dependency) in production; an in-memory stand-in for local dev and tests.
export function upstashRedis(url, token) {
  return {
    async pipeline(cmds) {
      const res = await fetch(`${url.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(cmds.map((c) => c.map(String))),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) throw new Error(`Upstash ${res.status}`);
      return data.map((r) => { if (r.error) throw new Error(r.error); return r.result; });
    },
  };
}

export function memoryRedis() {
  const m = new Map(); // key -> { v, exp }
  const live = (k) => { const e = m.get(k); if (e?.exp && e.exp <= Date.now()) m.delete(k); return m.get(k); };
  const ops = {
    LPUSH: (k, v) => { const e = live(k) ?? m.set(k, { v: [] }).get(k); e.v.unshift(v); return e.v.length; },
    LTRIM: (k, a, b) => { const e = live(k); if (e) e.v = e.v.slice(+a, +b + 1); return 'OK'; },
    LRANGE: (k, a, b) => live(k)?.v.slice(+a, +b + 1) ?? [],
    INCR: (k) => { const e = live(k) ?? m.set(k, { v: 0 }).get(k); return ++e.v; },
    EXPIRE: (k, s) => { const e = live(k); if (e) e.exp = Date.now() + s * 1000; return e ? 1 : 0; },
  };
  return { pipeline: async (cmds) => cmds.map(([n, ...a]) => ops[n](...a)) };
}

let shared;
export function redis() {
  // Vercel's Upstash integration names the vars KV_REST_API_*; plain Upstash uses UPSTASH_REDIS_REST_*.
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  // Serverless instances don't share memory, so memoryRedis there would silently lose every reading.
  if (!(url && token) && process.env.VERCEL) throw new Error('Redis is not configured (set UPSTASH_REDIS_REST_URL / _TOKEN)');
  return (shared ??= url && token ? upstashRedis(url, token) : memoryRedis());
}
