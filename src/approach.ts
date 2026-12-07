// Estimate against a standard 3° path to the nearest aligned runway. Not the aircraft's real ILS reading.
type Runway = [airport: string, runway: string, lat: number, lon: number, heading: number, elevation: number];
let runways: Promise<Runway[]> | undefined;

export async function glideSlope(a: { lat?: number; lon?: number; track?: number; alt_baro?: number | 'ground'; nav_qnh?: number; baro_rate?: number }): Promise<string> {
  const { lat, lon, track, alt_baro: alt } = a;
  if (lat == null || lon == null || track == null || typeof alt !== 'number' || alt > 8000 || (a.baro_rate ?? 0) > 300) return 'Glide slope: not on approach';
  runways ??= fetch('/runways.json').then(r => { if (!r.ok) throw new Error(); return r.json(); });
  let best: { r: Runway; along: number; cross: number } | undefined;
  for (const r of await runways.catch(() => { runways = undefined; return [] as Runway[]; })) {
    const north = (lat - r[2]) * 60, east = (lon - r[3]) * 60 * Math.cos((r[2] * Math.PI) / 180);
    if (Math.abs(north) > 15 || Math.abs(east) > 15) continue;
    if (Math.abs(((track - r[4] + 540) % 360) - 180) > 12) continue;
    const h = (r[4] * Math.PI) / 180;
    const along = -(east * Math.sin(h) + north * Math.cos(h));
    const cross = Math.abs(east * Math.cos(h) - north * Math.sin(h));
    if (along < 0.3 || along > 15 || cross > Math.max(0.3, along * 0.07)) continue;
    if (!best || cross < best.cross) best = { r, along, cross };
  }
  if (!best) return 'Glide slope: not lined up with a runway';
  const where = `${best.r[0]} runway ${best.r[1]}, ${best.along.toFixed(1)} nm out`;
  if (a.nav_qnh == null) return `Approaching ${where}. No pressure setting received, so height can’t be judged.`;
  const height = alt + (a.nav_qnh - 1013.25) * 27.3 - best.r[5];
  const ideal = best.along * 6076 * Math.tan((3 * Math.PI) / 180) + 50;
  const diff = Math.round((height - ideal) / 10) * 10;
  const verdict = Math.abs(diff) <= Math.max(150, ideal * 0.1) ? 'On a 3° glide slope' : `${Math.abs(diff)} ft ${diff > 0 ? 'above' : 'below'} a 3° glide slope`;
  return `${verdict} (estimate)\n${where}`;
}
