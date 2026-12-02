import { tier } from './tier.js';
import { runSpeedTest } from './speed.js';
import { createHeat } from './heat.js';

const $ = (id) => document.getElementById(id);
const PERSON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';
const fmt = (s) => `↓ ${Math.round(s.down)} · ↑ ${Math.round(s.up)} Mbps · ${Math.round(s.lat)} ms`;

const bldIcon = (cls) => L.divIcon({ className: '', iconSize: cls ? [16, 16] : [10, 10], html: `<div class="dot ${cls}"></div>` });
// The user is a blue pin (blue never appears in the speed scale); after a test a badge shows their result in its tier colour.
const meIcon = (badge, cls) => L.divIcon({ className: '', iconSize: [64, 64], html: `<div class="me"><i class="halo"></i><b class="core">${PERSON}</b>${badge ? `<em class="badge ${cls}">${badge}</em>` : ''}</div>` });
const dist = (a, b) => { // metres, haversine
  const r = (x) => (x * Math.PI) / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
};

let buildings, stats = {}, map, heat, me, markers = {}, nearest = [];

async function loadStats() {
  const res = await fetch('/api/map', { cache: 'no-store' });
  if (res.status === 403) return false;
  if (!res.ok) throw new Error(`map ${res.status}`);
  stats = (await res.json()).buildings;
  return true;
}

function popup(b) {
  const el = document.createElement('div'), s = stats[b.id];
  el.innerHTML = '<b></b><span></span>';
  el.firstChild.textContent = b.name;
  el.lastChild.textContent = s ? `${fmt(s)} · ${Math.round(s.jit)} ms jitter · ${s.n} test${s.n > 1 ? 's' : ''} in the last 2 h` : 'No recent tests here yet — be the first: connect to campus WiFi, stand here and run a test.';
  return el;
}

function drawBuildings() {
  for (const b of buildings) {
    const s = stats[b.id], icon = bldIcon(s ? tier(s.down) : '');
    if (markers[b.id]) markers[b.id].setIcon(icon).setPopupContent(popup(b));
    else markers[b.id] = L.marker([b.lat, b.lon], { icon, title: b.name, riseOnHover: true }).bindPopup(popup(b)).addTo(map);
  }
  heat.draw();
}

function showNearby() {
  $('nearby').replaceChildren(...nearest.map((b) => {
    const s = stats[b.id], li = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('div'), val = document.createElement('span');
    if (s) li.className = tier(s.down);
    name.textContent = b.name;
    val.textContent = s ? `${Math.round(s.down)} Mbps` : 'no data';
    li.append(dot, name, val);
    return li;
  }));
}

function onPosition({ coords }) {
  const pos = [coords.latitude, coords.longitude], first = !me;
  me ??= L.marker(pos, { icon: meIcon(), zIndexOffset: 1000, keyboard: false }).addTo(map);
  me.setLatLng(pos);
  if (first) map.setView(pos, 17);

  const here = { lat: coords.latitude, lon: coords.longitude };
  nearest = [...buildings].sort((a, b) => dist(here, a) - dist(here, b)).slice(0, 5);
  const chosen = $('bld').value;
  $('bld').replaceChildren(...nearest.map((b) => new Option(b.name, b.id)));
  if (nearest.some((b) => b.id === chosen)) $('bld').value = chosen;
  $('where').hidden = $('test').hidden = false;
  $('status').textContent = coords.accuracy > 60 ? `GPS is rough indoors (±${Math.round(coords.accuracy)} m) — check the building below.` : 'Location found.';
  showNearby();
  if (first) map.panBy([0, $('panel').offsetHeight / 2], { animate: false }); // keep the dot clear of the bottom panel
}

async function test() {
  $('test').disabled = true;
  const labels = { latency: 'Checking latency…', download: 'Testing download…', upload: 'Testing upload…' };
  try {
    const r = await runSpeedTest((step) => ($('status').textContent = labels[step]));
    me.setIcon(meIcon(`↓ ${r.d}`, tier(r.d)));
    $('status').textContent = `↓ ${r.d} · ↑ ${r.u} Mbps · ${r.l} ms latency · ${r.j} ms jitter`;
    const res = await fetch('/api/measure', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ b: $('bld').value, ...r }) });
    if (res.status === 429) $('status').textContent += ' — too many tests, wait a minute to share the next one.';
    else if (!res.ok) throw new Error(`measure ${res.status}`);
    else if (await loadStats()) { drawBuildings(); showNearby(); }
  } catch (e) {
    $('status').textContent = 'Test failed — check your connection and try again.';
    console.error(e);
  } finally {
    $('test').disabled = false;
  }
}

function startLocation() {
  $('intro').hidden = true;
  $('panel').hidden = false;
  if (!navigator.geolocation) return ($('status').textContent = 'This browser has no location support — showing the map only.');
  $('status').textContent = 'Finding you…';
  navigator.geolocation.watchPosition(onPosition, () => ($('status').textContent = 'Location is off — turn it on to test your spot. Tap any dot to see its speeds.'), { enableHighAccuracy: true, maximumAge: 10000 });
}

async function init() {
  buildings = await (await fetch('data/buildings.json')).json();
  let ok;
  try { ok = await loadStats(); } catch { $('gate').querySelector('h1').textContent = 'Can’t reach the server'; ok = false; }
  if (!ok) return void ($('gate').hidden = false);

  const lats = buildings.map((b) => b.lat), lons = buildings.map((b) => b.lon);
  const bounds = L.latLngBounds([Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]).pad(0.06);
  map = L.map('map', { maxBounds: bounds.pad(0.8), minZoom: 15, maxZoom: 19, zoomAnimation: false }).fitBounds(bounds);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  heat = createHeat(map, () => buildings.filter((b) => stats[b.id]).map((b) => ({ lat: b.lat, lon: b.lon, down: stats[b.id].down })), bounds);
  drawBuildings();

  $('intro').hidden = false;
  $('allow').onclick = startLocation;
  $('skip').onclick = () => { $('intro').hidden = true; $('panel').hidden = false; $('status').textContent = 'Tap any dot to see its speeds.'; };
  $('test').onclick = test;
}
init();
