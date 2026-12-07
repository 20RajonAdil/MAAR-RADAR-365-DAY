import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';
import { shape } from './shapes';
import { showExtras } from './extras';
import { glideSlope } from './approach';
import { showModel, modelId } from './model';
import { openWorld, closeWorld } from './world';

interface Aircraft {
  hex: string; lat?: number; lon?: number; flight?: string; r?: string; t?: string;
  alt_baro?: number | 'ground'; nav_qnh?: number; alt_geom?: number; gs?: number; track?: number; baro_rate?: number; squawk?: string;
}
interface Entry { data: Aircraft; marker: L.Marker; seen: number; trail: L.LatLng[]; look?: string }

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const map = L.map('map', { worldCopyJump: true, minZoom: 4 }).setView([52.48, -1.89], 8);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18,
  attribution: '© OpenStreetMap contributors | Flight data: adsb.lol (ODbL), adsb.fi, airplanes.live | Routes: adsbdb',
}).addTo(map);

const planes = new Map<string, Entry>();
const trail = L.polyline([], { color: '#ffb703', weight: 2 }).addTo(map);
let selected: string | null = null;
let tracking = false;
let ends: [L.LatLngTuple, L.LatLngTuple] | null = null; // origin, destination of the selected flight
const path = L.polyline([], { color: '#fff', weight: 2, dashArray: '6 8' }).addTo(map);

function drawPath() {
  const e = selected ? planes.get(selected) : undefined;
  path.setLatLngs(e && ends ? [ends[0], e.marker.getLatLng(), ends[1]] : []);
}

function setTracking(on: boolean) {
  tracking = on;
  $('#track').textContent = on ? 'Stop tracking' : 'Track this flight';
  applyFilter();
  const e = selected ? planes.get(selected) : undefined;
  if (on && e) map.setView(e.marker.getLatLng(), Math.max(map.getZoom(), 7));
  else refresh();
}

const name = (a: Aircraft) => a.flight?.trim() || a.r || a.hex.toUpperCase();
const colour = (a: Aircraft) =>
  `hsl(${30 + Math.min(1, Math.max(0, Number(a.alt_baro) || 0) / 40000) * 240} 95% 60%)`;
const icon = (a: Aircraft) => {
  const { size, body } = shape(a.t);
  return L.divIcon({
    className: `plane${a.hex === selected ? ' sel' : ''}`, iconSize: [size, size],
    html: `<svg width="${size}" height="${size}" viewBox="-50 -50 100 100" style="transform:rotate(${Number(a.track) || 0}deg);color:${colour(a)}" fill="currentColor">${body}</svg>`,
  });
};

function applyFilter() {
  const q = $<HTMLInputElement>('#search').value.trim().toLowerCase();
  let shown = 0;
  for (const { data: a, marker } of planes.values()) {
    const hit = tracking ? a.hex === selected : !q || [name(a), a.r, a.t, a.hex].some(v => v?.toLowerCase().includes(q));
    if (hit) { marker.addTo(map); shown++; } else marker.remove();
  }
  return shown;
}

function details() {
  const entry = selected ? planes.get(selected) : undefined;
  $('#panel').hidden = !entry;
  trail.setLatLngs(entry?.trail ?? []);
  if (!entry) return;
  const a = entry.data;
  $('#panel h2').textContent = name(a);
  showModel(a.t);
  glideSlope(a).then(text => { if (selected === a.hex) $('#slope').textContent = text; });
  const rows: [string, string][] = [
    ['Registration', a.r ?? 'Unknown'], ['Type', a.t ?? 'Unknown'],
    ['Altitude', a.alt_baro === 'ground' ? 'On ground' : a.alt_baro != null ? `${a.alt_baro.toLocaleString()} ft` : 'Unknown'],
    ['Ground speed', a.gs != null ? `${Math.round(a.gs)} kt` : 'Unknown'],
    ['Heading', a.track != null ? `${Math.round(a.track)}°` : 'Unknown'],
    ['Vertical rate', a.baro_rate != null ? `${a.baro_rate} ft/min` : 'Unknown'],
    ['Squawk', a.squawk ?? 'Unknown'], ['ICAO hex', a.hex.toUpperCase()],
  ];
  $('#panel dl').replaceChildren(...rows.flatMap(([k, v]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v;
    return [dt, dd];
  }));
}

async function select(hex: string | null) {
  const previous = selected;
  selected = hex;
  ends = null;
  drawPath();
  if (tracking) setTracking(false);
  for (const id of [previous, hex]) {
    const e = id ? planes.get(id) : undefined;
    if (e) e.marker.setIcon(icon(e.data));
  }
  $('#route').textContent = '';
  $('#slope').textContent = '';
  details();
  const callsign = hex ? planes.get(hex)?.data.flight?.trim() : undefined;
  if (hex) showExtras(hex, callsign ?? '');
  if (!callsign) return;
  try {
    const res = await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign)}`);
    const route = res.ok ? (await res.json()).response?.flightroute : undefined;
    if (selected !== hex) return;
    if (route) {
      ends = [[route.origin.latitude, route.origin.longitude], [route.destination.latitude, route.destination.longitude]];
      drawPath();
    }
    $('#route').textContent = route
      ? `${route.origin.municipality} (${route.origin.iata_code}) to ${route.destination.municipality} (${route.destination.iata_code})`
      : 'Route not available';
  } catch { if (selected === hex) $('#route').textContent = 'Route lookup failed'; }
}

let busy = false, timer = 0;
async function refresh() {
  if (busy || document.hidden) return;
  busy = true;
  const followed = tracking && selected ? planes.get(selected) : undefined;
  const c = (followed?.marker.getLatLng() ?? map.getCenter()).wrap();
  const radius = Math.ceil(map.distance(map.getCenter(), map.getBounds().getNorthEast()) / 1852);
  try {
    const res = await fetch(`/api/flights?lat=${c.lat}&lon=${c.lng}&r=${radius}`);
    if (!res.ok) throw new Error(String(res.status));
    const { ac } = (await res.json()) as { ac: Aircraft[] };
    const now = Date.now();
    for (const a of ac) {
      if (a.lat == null || a.lon == null) continue;
      const pos = L.latLng(a.lat, a.lon);
      let e = planes.get(a.hex);
      if (!e) {
        e = { data: a, seen: now, trail: [], marker: L.marker(pos).on('click', () => select(a.hex)) };
        planes.set(a.hex, e);
      }
      e.data = a; e.seen = now;
      e.trail = [...e.trail.slice(-59), pos];
      e.marker.setLatLng(pos);
      // Rebuilding every icon on each update is slow, so only do it when its look changes.
      const look = `${a.t}|${Math.round((a.track ?? 0) / 5)}|${colour(a)}|${a.hex === selected}`;
      if (e.look !== look) { e.look = look; e.marker.setIcon(icon(a)); }
    }
    for (const [hex, e] of planes) if (now - e.seen > 30000 && !(tracking && hex === selected)) { e.marker.remove(); planes.delete(hex); }
    const shown = applyFilter();
    details();
    drawPath();
    const target = tracking && selected ? planes.get(selected) : undefined;
    if (target) map.panTo(target.marker.getLatLng());
    $('#status').textContent = target
      ? now - target.seen > 30000 ? `Signal lost for ${name(target.data)}` : `Tracking ${name(target.data)}`
      : `${shown} aircraft${radius > 250 ? ' (zoom in for full coverage)' : ''}, updated ${new Date().toLocaleTimeString('en-GB')}`;
  } catch {
    $('#status').textContent = 'Flight data unavailable. Retrying shortly.';
  } finally { busy = false; }
}

$('#search').addEventListener('input', applyFilter);
$('#close').addEventListener('click', () => { closeWorld(); select(null); });
$('#locate').addEventListener('click', () => navigator.geolocation.getCurrentPosition(
  p => map.setView([p.coords.latitude, p.coords.longitude], 9),
  () => { $('#status').textContent = 'Location blocked. Allow it in your browser settings.'; },
));
$('#open3d').addEventListener('click', () => {
  const hex = selected;
  if (!hex) return;
  const wasTracking = tracking;
  if (!wasTracking) setTracking(true);
  document.body.classList.add('in3d'); // stops the small model rendering underneath
  openWorld(modelId(planes.get(hex)?.data.t), () => planes.get(hex)?.data, () => { document.body.classList.remove('in3d'); if (!wasTracking) setTracking(false); });
});
$('#track').addEventListener('click', () => setTracking(!tracking));
map.on('moveend', () => { if (tracking) return; clearTimeout(timer); timer = window.setTimeout(refresh, 600); });
setInterval(refresh, 8000);
refresh();
