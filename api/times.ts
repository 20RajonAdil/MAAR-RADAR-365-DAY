// Departure and arrival times from AeroDataBox. Needs the AERODATABOX_KEY environment variable.
export async function GET(req: Request): Promise<Response> {
  const cs = new URL(req.url).searchParams.get('callsign') ?? '';
  if (!/^[A-Z0-9]{3,8}$/i.test(cs)) return Response.json({ error: 'Bad callsign' }, { status: 400 });
  const key = process.env.AERODATABOX_KEY;
  if (!key) return Response.json({ error: 'Add AERODATABOX_KEY in Vercel to see times' }, { status: 501 });
  const res = await fetch(`https://aerodatabox.p.rapidapi.com/flights/callsign/${cs}`, {
    headers: { 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' },
  });
  if (res.status === 204 || res.status === 404) return Response.json({ error: 'No times found for this flight' }, { status: 404 });
  if (!res.ok) return Response.json({ error: `Times lookup failed (${res.status})` }, { status: 502 });
  const [f] = await res.json();
  if (!f) return Response.json({ error: 'No times found for this flight' }, { status: 404 });
  const leg = (l: any) => ({ scheduled: l?.scheduledTime?.utc, revised: l?.revisedTime?.utc ?? l?.predictedTime?.utc, runway: l?.runwayTime?.utc });
  return Response.json({ status: f.status, departure: leg(f.departure), arrival: leg(f.arrival) },
    { headers: { 'Cache-Control': 's-maxage=300' } });
}
declare const process: { env: Record<string, string | undefined> };
