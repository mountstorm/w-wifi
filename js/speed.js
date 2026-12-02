// Browser-side speed test against Cloudflare's public speed endpoints (they allow cross-origin requests).
const BASE = 'https://speed.cloudflare.com';
const mbps = (bytes, ms) => (bytes * 8) / (ms / 1000) / 1e6;
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

async function latency(n = 9) {
  const rtts = [];
  for (let i = 0; i < n; i++) {
    const t = performance.now();
    await fetch(`${BASE}/__down?bytes=0&r=${Math.random()}`, { cache: 'no-store' });
    rtts.push(performance.now() - t);
  }
  rtts.shift(); // first one pays for DNS + TLS
  const jitter = rtts.slice(1).reduce((s, v, i) => s + Math.abs(v - rtts[i]), 0) / (rtts.length - 1);
  return { latency: median(rtts), jitter };
}

async function download(streams = 4, bytes = 12e6, maxMs = 7000) {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), maxMs);
  let got = 0;
  const t = performance.now();
  await Promise.all(Array.from({ length: streams }, async () => {
    try {
      const r = await fetch(`${BASE}/__down?bytes=${bytes}&r=${Math.random()}`, { cache: 'no-store', signal: stop.signal });
      const reader = r.body.getReader();
      for (;;) { const { done, value } = await reader.read(); if (done) break; got += value.length; }
    } catch (e) { if (e.name !== 'AbortError') throw e; }
  }));
  return mbps(got, performance.now() - t);
}

async function upload(streams = 4, bytes = 2e6) {
  const body = new Uint8Array(bytes);
  const t = performance.now();
  await Promise.all(Array.from({ length: streams }, () => fetch(`${BASE}/__up`, { method: 'POST', body, cache: 'no-store' })));
  return mbps(streams * bytes, performance.now() - t);
}

/** Runs the test; calls onStep('latency' | 'download' | 'upload') as each phase starts. */
export async function runSpeedTest(onStep = () => {}) {
  onStep('latency'); const { latency: l, jitter: j } = await latency();
  onStep('download'); const d = await download();
  onStep('upload'); const u = await upload();
  return { d: Math.round(d * 10) / 10, u: Math.round(u * 10) / 10, l: Math.round(l), j: Math.round(j * 10) / 10 };
}
