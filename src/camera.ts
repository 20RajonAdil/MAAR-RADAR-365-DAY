// Camera views and drag / pinch / wheel controls for the chase view.
export type View = 'chase' | 'left' | 'right' | 'tail' | 'gear' | 'cockpit' | 'cabin';
export const labels: Record<View, string> = { chase: 'Chase', left: 'Left wingtip', right: 'Right wingtip', tail: 'Tail', gear: 'Landing gear', cockpit: 'Cockpit', cabin: 'Passenger' };
// yaw: degrees clockwise from the nose. el: degrees above level.
export const camera = { view: 'chase' as View, yaw: 0, el: -15, zoom: 0 };
export const inside = () => camera.view === 'cockpit' || camera.view === 'cabin';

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
    camera.yaw += (e.clientX - was.x) * 0.3;
    camera.el = clamp(camera.el - (e.clientY - was.y) * 0.25, -85, camera.view === 'chase' ? -6 : 85);
    changed();
  }, { signal });
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, e => fingers.delete((e as PointerEvent).pointerId), { signal });
  box.addEventListener('wheel', e => { e.preventDefault(); zoom(-e.deltaY * 0.002); }, { signal, passive: false });
  return { zoom };
}
