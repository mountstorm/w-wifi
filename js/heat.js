// Survey-style heatmap: a soft colour field over the map plus a grid of small rings, each coloured by its measured speed.
import { tier, COLORS, heatHue } from './tier.js';

const CELL = 7, GRID = 14; // field resolution and ring spacing, in screen px
const RADIUS_M = 90;       // how far one building's reading is trusted

export function createHeat(map, getPoints, campus) {
  const pane = map.createPane('heat');
  pane.style.zIndex = 450;
  pane.style.pointerEvents = 'none';
  const field = L.DomUtil.create('canvas', '', pane), rings = L.DomUtil.create('canvas', '', pane);
  field.style.filter = 'blur(6px)'; // turns the 7px cells into a smooth gradient

  function draw() {
    const size = map.getSize(), dpr = window.devicePixelRatio || 1;
    const fc = field.getContext('2d'), rc = rings.getContext('2d');
    for (const c of [field, rings]) {
      L.DomUtil.setPosition(c, map.containerPointToLayerPoint([0, 0]));
      c.width = size.x * dpr; c.height = size.y * dpr; c.style.width = `${size.x}px`; c.style.height = `${size.y}px`;
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const R = RADIUS_M / ((156543.03392 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / 2 ** map.getZoom());
    const pts = getPoints().map((p) => ({ ...map.latLngToContainerPoint([p.lat, p.lon]), v: Math.log(Math.max(p.down, 0.5)) }))
      .filter((p) => p.x > -3 * R && p.y > -3 * R && p.x < size.x + 3 * R && p.y < size.y + 3 * R);

    // c = how much data backs this spot (0..1); v = distance-weighted log speed
    const sample = (x, y) => {
      let sw = 0, sv = 0;
      for (const p of pts) {
        const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d2 > 9 * R * R) continue;
        const w = Math.exp(-d2 / (R * R));
        sw += w; sv += w * p.v;
      }
      return { c: Math.min(1, sw), speed: sw ? Math.exp(sv / sw) : 0 };
    };

    for (let y = 0; y < size.y; y += CELL) for (let x = 0; x < size.x; x += CELL) {
      const { c, speed } = sample(x + CELL / 2, y + CELL / 2);
      if (c < 0.12) continue;
      fc.fillStyle = `hsla(${heatHue(speed)}, 90%, 46%, ${0.42 * Math.min(1, c / 0.6)})`;
      fc.fillRect(x - 1, y - 1, CELL + 2, CELL + 2);
    }
    // The ring grid covers the whole campus: coloured where we have readings, faint grey where nobody has tested yet.
    const nw = map.latLngToContainerPoint(campus.getNorthWest()), se = map.latLngToContainerPoint(campus.getSouthEast());
    for (let y = GRID / 2; y < size.y; y += GRID) for (let x = GRID / 2; x < size.x; x += GRID) {
      if (x < nw.x || x > se.x || y < nw.y || y > se.y) continue;
      const { c, speed } = sample(x, y);
      rc.beginPath(); rc.arc(x, y, 3.6, 0, 7);
      rc.strokeStyle = c < 0.3 ? 'rgb(110 120 140 / .4)' : COLORS[tier(speed)];
      rc.lineWidth = c < 0.3 ? 1.2 : 1.8; rc.stroke();
    }
  }

  let queued = false;
  const schedule = () => queued || ((queued = true), requestAnimationFrame(() => ((queued = false), draw())));
  map.on('move zoom resize viewreset', schedule);
  return { draw: schedule };
}
