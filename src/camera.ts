// Camera views and drag / pinch / wheel controls for the chase view.
export type View = 'chase' | 'side' | 'front' | 'top' | 'cockpit' | 'window';
export const labels: Record<View, string> = { chase: 'Chase', side: 'Side', front: 'Front', top: 'Top', cockpit: 'Cockpit', window: 'Passenger' };
// azimuth: degrees round the plane from behind. tilt: 0 looks straight down.
const presets: Record<View, [azimuth: number, tilt: number]> = {
  chase: [0, 72], side: [90, 75], front: [180, 74], top: [0, 5], cockpit: [0, 82], window: [-90, 76],
};
export const camera = { view: 'chase' as View, azimuth: 0, tilt: 72, zoom: 0 };
export const inside = () => camera.view === 'cockpit' || camera.view === 'window';
export function setView(view: View) {
  const [azimuth, tilt] = presets[view];
  Object.assign(camera, { view, azimuth, tilt, zoom: 0 });
}

export function controls(box: HTMLElement, changed: () => void, signal: AbortSignal) {
  const fingers = new Map<number, { x: number; y: number }>();
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const zoom = (by: number) => { camera.zoom = clamp(camera.zoom + by, -3, 2); changed(); };
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  box.addEventListener('pointerdown', e => {
    if ((e.target as Element).closest('button')) return;
    box.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }, { signal });
  box.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const before = fingers.size === 2 ? spread() : 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { if (before) zoom(Math.log2(spread() / before || 1)); return; }
    camera.azimuth -= (e.clientX - was.x) * 0.35;
    camera.tilt = clamp(camera.tilt - (e.clientY - was.y) * 0.25, inside() ? 55 : 5, 84);
    changed();
  }, { signal });
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, e => fingers.delete((e as PointerEvent).pointerId), { signal });
  box.addEventListener('wheel', e => { e.preventDefault(); zoom(-e.deltaY * 0.002); }, { signal, passive: false });
  return { zoom, busy: () => fingers.size > 0 };
}
