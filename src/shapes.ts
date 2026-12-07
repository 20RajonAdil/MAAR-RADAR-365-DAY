// Silhouettes drawn from each type's approximate wingspan and length (metres).
type Kind = 'jet' | 'rear' | 'prop' | 'light' | 'heli';
type Spec = [span: number, length: number, engines: number, kind: Kind];
const types: Record<string, Spec> = {
  A388:[80,73,4,'jet'], B744:[64,71,4,'jet'], B748:[68,76,4,'jet'], A343:[60,64,4,'jet'], A346:[63,75,4,'jet'],
  A332:[60,59,2,'jet'], A333:[60,64,2,'jet'], A339:[64,64,2,'jet'], A359:[65,67,2,'jet'], A35K:[65,74,2,'jet'],
  B763:[48,55,2,'jet'], B772:[61,64,2,'jet'], B77W:[65,74,2,'jet'], B788:[60,57,2,'jet'], B789:[60,63,2,'jet'], B78X:[60,68,2,'jet'],
  A319:[36,34,2,'jet'], A320:[36,38,2,'jet'], A20N:[36,38,2,'jet'], A321:[36,45,2,'jet'], A21N:[36,45,2,'jet'], BCS3:[35,39,2,'jet'],
  B737:[34,34,2,'jet'], B738:[34,40,2,'jet'], B38M:[36,40,2,'jet'], B39M:[36,42,2,'jet'], B752:[38,47,2,'jet'],
  E170:[26,30,2,'jet'], E190:[29,36,2,'jet'], E195:[29,39,2,'jet'], E295:[35,42,2,'jet'],
  CRJ7:[23,32,2,'rear'], CRJ9:[25,36,2,'rear'], E145:[20,30,2,'rear'], GLF6:[30,30,2,'rear'], C56X:[17,16,2,'rear'], GLEX:[29,30,2,'rear'],
  AT76:[27,27,2,'prop'], DH8D:[28,33,2,'prop'], C130:[40,30,4,'prop'], A400:[42,45,4,'prop'],
  C172:[11,8,1,'light'], P28A:[11,7,1,'light'], SR22:[12,8,1,'light'], DA42:[13,9,2,'prop'],
  EC35:[10,12,2,'heli'], A139:[14,17,2,'heli'], EC45:[11,14,2,'heli'], R44:[10,12,1,'heli'],
};

export function shape(type = ''): { size: number; body: string } {
  const [span, length, engines, kind] = types[type] ?? [34, 36, 2, 'jet'];
  const k = 90 / Math.max(span, length);
  const w = (span * k) / 2, h = (length * k) / 2;
  const size = Math.round(14 + Math.sqrt(Math.max(span, length)) * 2.6);
  if (kind === 'heli') return { size, body: `<ellipse cy="-8" rx="11" ry="22"/><path d="M-3 8h6v34h-6zM-14 36h28v6h-28z"/><path d="M-36-40L36 24M36-40L-36 24" stroke-width="5" stroke="currentColor"/>` };
  const f = Math.max(4, 3.2 * k * (span > 55 ? 1.1 : 0.9)); // fuselage half-width
  const straight = kind === 'prop' || kind === 'light';
  const root = kind === 'rear' ? h * 0.05 : -h * 0.22;
  const sweep = straight ? 2 : w * 0.55;
  const wing = `M0 ${root}L${w} ${root + sweep}v${straight ? 7 : 5}L0 ${root + (straight ? 13 : h * 0.38)}L${-w} ${root + sweep + (straight ? 7 : 5)}v${straight ? -7 : -5}Z`;
  const tail = `M0 ${h * 0.68}L${w * 0.38} ${h * 0.92}v5L0 ${h * 0.88}L${-w * 0.38} ${h * 0.92 + 5}v-5Z`;
  const spots = kind === 'rear' ? [] : engines === 4 ? [0.3, 0.58] : engines === 2 ? [0.32] : [];
  const pods = spots.flatMap(p => [-p, p]).map(p =>
    `<rect x="${p * w - 3}" y="${root + Math.abs(p) * sweep - 6}" width="6" height="${straight ? 11 : 14}" rx="3"/>`).join('');
  const rear = kind === 'rear' ? [-1, 1].map(s => `<rect x="${s * (f + 4) - 3}" y="${h * 0.35}" width="6" height="16" rx="3"/>`).join('') : '';
  return { size, body: `<path d="${wing}"/><path d="${tail}"/><rect x="${-f}" y="${-h}" width="${f * 2}" height="${h * 2}" rx="${f}"/>${pods}${rear}` };
}
