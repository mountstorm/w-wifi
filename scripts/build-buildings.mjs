// Turns the raw OpenStreetMap (Overpass) dump into data/buildings.json.
// Source query: way["building"]["name"](34.355,-89.548,34.375,-89.525)  — © OpenStreetMap contributors (ODbL)
import { readFileSync, writeFileSync } from 'node:fs';

// Off-campus businesses / non-university places that OSM tags inside the same bounding box.
const DROP = new Set(['Boys and Girls Club', 'Christ Temple CME', 'Courtyard by Marriott', 'Dunbar Davis, PLLC', 'FNB Oxford',
  'Game Day Tickets', 'Mississippi Federal Credit Union', 'Rainbow Cleaners', 'Saint John Catholic Church', 'Star Package Store',
  'Central Elementary School', 'U.S. Forest Service', 'University-Oxford Depot', 'Johnny Williams Generation Plant', 'Data Center',
  'Landscape Services Building', 'Procurement Services Building']);
const GREEK = /^(Alpha|Beta|Chi|Delta|Kappa|Phi|Pi|Sigma|Theta) .*House$/; // private chapter houses
// Spelling mistakes in the OSM names themselves.
const FIX = { 'Music Buiding': 'Music Building', 'Pavilion Parking Garage': 'Pavilion Parking Garage', 'Jamie L Whitten National Center for Physical Accoustics': 'Jamie L. Whitten National Center for Physical Acoustics' };

const raw = JSON.parse(readFileSync(new URL('../data/osm-raw.json', import.meta.url)));
const seen = new Set();
const out = [];
for (const e of raw.elements) {
  const name = FIX[e.tags.name] ?? e.tags.name.replace('Pavillion', 'Pavilion');
  if (DROP.has(name) || GREEK.test(name) || seen.has(name)) continue;
  seen.add(name);
  out.push({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name, lat: +e.center.lat.toFixed(6), lon: +e.center.lon.toFixed(6) });
}
out.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(new URL('../data/buildings.json', import.meta.url), JSON.stringify(out));
console.log(out.length, 'buildings');
