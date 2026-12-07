// Proxy for free community ADS-B feeds (avoids browser CORS limits). Tries each in turn.
const feeds = [
  (a: string, o: string, r: number) => `https://api.adsb.lol/v2/point/${a}/${o}/${r}`,
  (a: string, o: string, r: number) => `https://opendata.adsb.fi/api/v2/lat/${a}/lon/${o}/dist/${r}`,
  (a: string, o: string, r: number) => `https://api.airplanes.live/v2/point/${a}/${o}/${r}`,
];

export async function GET(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams;
  const lat = Number(q.get('lat') ?? NaN), lon = Number(q.get('lon') ?? NaN);
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return Response.json({ error: 'bad position' }, { status: 400 });
  const r = Math.round(Math.min(250, Math.max(5, Number(q.get('r')) || 100)));
  for (const url of feeds) {
    try {
      const res = await fetch(url(lat.toFixed(3), lon.toFixed(3), r), { signal: AbortSignal.timeout(4000) });
      if (!res.ok) continue;
      const data = await res.json();
      const ac = data.ac ?? data.aircraft;
      if (!Array.isArray(ac)) continue;
      return Response.json({ ac }, { headers: { 'Cache-Control': 's-maxage=5' } });
    } catch { /* try next feed */ }
  }
  return Response.json({ error: 'all feeds unavailable' }, { status: 502 });
}
