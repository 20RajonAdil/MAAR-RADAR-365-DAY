const el = (s: string) => document.querySelector<HTMLElement>(s)!;
let current = '';

// Planespotters terms: fetch from the browser, credit the photographer, link to the photo page.
export async function showExtras(hex: string, callsign: string) {
  current = hex;
  const photo = el('#photo'), times = el('#times'), button = el('#getTimes') as HTMLButtonElement;
  photo.replaceChildren(); times.textContent = '';
  button.hidden = !callsign; button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    try {
      const res = await fetch(`/api/times?callsign=${encodeURIComponent(callsign)}`);
      const d = await res.json();
      if (current !== hex) return;
      if (!res.ok) { times.textContent = d.error; button.disabled = false; return; }
      const when = (v?: string) => v ? new Date(v.replace(' ', 'T')).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'not reported';
      const line = (label: string, l: any) => `${label}\n  Scheduled: ${when(l.scheduled)}\n  Updated: ${when(l.revised)}\n  Runway: ${when(l.runway)}`;
      times.textContent = `Status: ${d.status}\n${line('Departure', d.departure)}\n${line('Arrival', d.arrival)}`;
    } catch { times.textContent = 'Times lookup failed'; button.disabled = false; }
  };
  try {
    const res = await fetch(`https://api.planespotters.net/pub/photos/hex/${encodeURIComponent(hex)}`);
    const p = (await res.json()).photos?.[0];
    if (current !== hex) return;
    if (!p) { photo.textContent = 'No photo of this aircraft'; return; }
    const a = document.createElement('a'), img = new Image(), credit = document.createElement('span');
    a.href = p.link; a.target = '_blank'; a.rel = 'noopener';
    img.src = p.thumbnail_large.src; img.alt = 'Photo of the selected aircraft';
    credit.textContent = `© ${p.photographer} via Planespotters.net`;
    a.append(img, credit); photo.replaceChildren(a);
  } catch { if (current === hex) photo.textContent = 'Photo unavailable'; }
}
