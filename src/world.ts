// Lightweight chase view: a tilted MapLibre satellite map (BSD-3) with the plane model held in front.
// No terrain or 3D globe, so it stays usable on low-end devices.
import { camera, controls, inside, labels, setView, type View } from './camera';

interface Live { lat?: number; lon?: number; track?: number; gs?: number; alt_baro?: number | 'ground' }
let close: (() => void) | undefined;

export async function openWorld(model: string | undefined, get: () => Live | undefined, onClose: () => void) {
  close?.();
  const box = document.querySelector<HTMLElement>('#world')!;
  const ground = Object.assign(document.createElement('div'), { className: 'ground' });
  const back = Object.assign(document.createElement('button'), { textContent: 'Back to map', className: 'back' });
  const hud = Object.assign(document.createElement('p'), { textContent: 'Loading view…', className: 'hud' });
  const plane = document.createElement('model-viewer');
  plane.className = 'chase';
  plane.setAttribute('src', `/models/${model ?? 'a320'}.glb`);
  plane.setAttribute('min-camera-orbit', 'auto 0deg 40%');
  plane.setAttribute('max-camera-orbit', 'auto 100deg 900%');
  plane.setAttribute('interaction-prompt', 'none');
  plane.setAttribute('alt', 'Selected aircraft seen from behind');
  let map: import('maplibre-gl').Map | undefined, timer = 0, closed = false;
  const frame = Object.assign(document.createElement('div'), { className: 'frame' });
  const bar = Object.assign(document.createElement('div'), { className: 'views' });
  const abort = new AbortController();
  const button = (text: string, act: () => void) => {
    const b = Object.assign(document.createElement('button'), { textContent: text, onclick: act });
    bar.append(b);
    return b;
  };
  setView('chase');
  box.replaceChildren(ground, plane, frame, back, hud, bar);
  box.hidden = false;
  close = () => { closed = true; abort.abort(); clearInterval(timer); map?.remove(); box.hidden = true; box.replaceChildren(); close = undefined; onClose(); };
  back.onclick = () => close?.();
  try {
    const { default: gl } = await import('maplibre-gl');
    await import('maplibre-gl/dist/maplibre-gl.css');
    if (closed) return;
    let last: Live | undefined, since = Date.now();
    // Estimate the position between data updates from speed and heading.
    const where = (): [number, number] | undefined => {
      const a = get();
      if (a && a !== last) { last = a; since = Date.now(); }
      if (!last || last.lat == null || last.lon == null) return undefined;
      const metres = (last.gs ?? 0) * 0.5144 * Math.min(15, (Date.now() - since) / 1000);
      const h = ((last.track ?? 0) * Math.PI) / 180;
      const lat = last.lat + (metres * Math.cos(h)) / 111320;
      return [last.lon + (metres * Math.sin(h)) / (111320 * Math.cos((lat * Math.PI) / 180)), lat];
    };
    const start = where();
    if (!start) { hud.textContent = 'No position for this plane'; return; }
    map = new gl.Map({
      container: ground, center: start, zoom: 13, pitch: 72, maxPitch: 85, bearing: get()?.track ?? 0,
      interactive: false, pixelRatio: 1, maxTileCacheSize: 60, fadeDuration: 0,
      style: {
        version: 8,
        sources: { sat: { type: 'raster', tileSize: 256, maxzoom: 17, attribution: 'Imagery: Esri and its data providers',
          tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] } },
        layers: [{ id: 'sat', type: 'raster', source: 'sat' }],
      },
    });
    // Point the map and the model the same way for the chosen view.
    const look = () => {
      const alt = last?.alt_baro, feet = typeof alt === 'number' ? alt : 0;
      box.dataset.view = camera.view;
      plane.setAttribute('camera-orbit', `${camera.azimuth}deg ${camera.tilt}deg ${105 * 2 ** (-camera.zoom / 1.5)}%`);
      return {
        bearing: (last?.track ?? 0) - camera.azimuth,
        pitch: camera.tilt,
        // Zoom out as the plane climbs.
        zoom: 15 - Math.min(5, Math.max(0, feet) / 7000) + camera.zoom - (inside() ? 1 : 0),
      };
    };
    const redraw = () => map?.jumpTo(look());
    const input = controls(box, redraw, abort.signal);
    const buttons = (Object.keys(labels) as View[]).map(view => button(labels[view], () => {
      setView(view);
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b.textContent === labels[view])));
      redraw();
    }));
    buttons[0].setAttribute('aria-pressed', 'true');
    button('Zoom in', () => input.zoom(0.5));
    button('Zoom out', () => input.zoom(-0.5));
    const update = () => {
      const pos = where();
      if (!pos || !map || input.busy()) return;
      const alt = last?.alt_baro, feet = typeof alt === 'number' ? alt : 0;
      map.easeTo({ center: pos, ...look(), duration: 1000, easing: t => t, essential: true });
      hud.textContent = `${alt === 'ground' ? 'On ground' : `${feet.toLocaleString()} ft`}, ${Math.round(last?.gs ?? 0)} kt, heading ${Math.round(last?.track ?? 0)}°${model ? '' : ' (A320 stand-in)'}`;
    };
    update();
    timer = window.setInterval(update, 1000);
  } catch (error) {
    hud.textContent = `View could not load: ${error instanceof Error ? error.message : String(error)}`;
  }
}
export const closeWorld = () => close?.();
