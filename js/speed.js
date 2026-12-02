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
  const jitter = median(rtts.slice(1).map((v, i) => Math.abs(v - rtts[i]))); // median, so one stray slow ping can't skew it
  return { latency: median(rtts), jitter };
}

// Steady-state throughput, like Ookla/fast.com: run several streams for TEST_MS and drop the first RAMP_MS
// (TCP slow start makes short tests read far too low — the old 12 MB test read half the real speed).
const RAMP_MS = 1500, TEST_MS = 7000, STREAMS = 6;
async function steady(stream) {
  const stop = new AbortController(), t0 = performance.now();
  let bytes = 0, mark = null, last = t0;
  const tick = (n) => { last = performance.now(); bytes += n; if (!mark && last - t0 >= RAMP_MS) mark = { t: last, bytes }; };
  setTimeout(() => stop.abort(), TEST_MS);
  await Promise.all(Array.from({ length: STREAMS }, () => stream(tick, stop.signal)));
  return mark && last > mark.t ? mbps(bytes - mark.bytes, last - mark.t) : bytes ? mbps(bytes, last - t0) : 0; // shortcut: lower bound on very slow links
}

const download = () => steady(async (tick, signal) => {
  try {
    while (!signal.aborted) {
      const r = await fetch(`${BASE}/__down?bytes=25000000&r=${Math.random()}`, { cache: 'no-store', signal });
      const reader = r.body.getReader();
      for (;;) { const { done, value } = await reader.read(); if (done) break; tick(value.length); }
    }
  } catch (e) { if (e.name !== 'AbortError') throw e; }
});

// Upload counts a chunk only once the server has answered (XHR progress events count bytes still in the local send buffer
// and read 1.5-2x too high). Chunks adapt to ~1 s of data so fast links aren't dominated by per-request overhead.
const upload = () => {
  const zeros = new Uint8Array(16e6);
  return steady((tick, signal) => new Promise((resolve, reject) => {
    let size = 1e6;
    const send = () => {
      if (signal.aborted) return resolve();
      const x = new XMLHttpRequest(), t = performance.now(), n = Math.round(size);
      x.open('POST', `${BASE}/__up`);
      x.onload = () => { tick(n); size = Math.min(16e6, Math.max(25e4, (n / (performance.now() - t)) * 1000)); send(); };
      x.onerror = () => reject(new Error('upload failed'));
      signal.addEventListener('abort', () => { x.abort(); resolve(); }, { once: true });
      x.send(zeros.subarray(0, n));
    };
    send();
  }));
};

/** Runs the test; calls onStep('latency' | 'download' | 'upload') as each phase starts. */
export async function runSpeedTest(onStep = () => {}) {
  onStep('latency'); const { latency: l, jitter: j } = await latency();
  onStep('download'); const d = await download();
  onStep('upload'); const u = await upload();
  return { d: Math.round(d * 10) / 10, u: Math.round(u * 10) / 10, l: Math.round(l), j: Math.round(j * 10) / 10 };
}
