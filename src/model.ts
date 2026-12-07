// Models from Flightradar24/fr24-3d-models (GPLv2), converted to glTF 2.
const have = new Set('a318 a319 a320 a321 a332 a333 a343 a346 a359 a380 atr42 b736 b737 b738 b739 b744 b748 b752 b753 b763 b764 b772 b773 b788 b789 bae146 citation crj700 crj900 cs100 cs300 e170 e190 heli pa28 q400'.split(' '));
const alias: Record<string, string> = {
  A20N: 'a320', A21N: 'a321', A19N: 'a319', A388: 'a380', A339: 'a333', A35K: 'a359', B38M: 'b738', B39M: 'b739',
  B77W: 'b773', B77L: 'b772', B78X: 'b789', AT72: 'atr42', AT76: 'atr42', AT45: 'atr42', DH8D: 'q400',
  CRJ7: 'crj700', CRJ9: 'crj900', BCS1: 'cs100', BCS3: 'cs300', E75L: 'e170', E195: 'e190', P28A: 'pa28',
  C550: 'citation', C56X: 'citation', EC35: 'heli', EC45: 'heli', A139: 'heli',
};
let shown = '';
export const modelId = (type = '') => { const id = alias[type] ?? type.toLowerCase(); return have.has(id) ? id : undefined; };

export function showModel(type = '') {
  const id = alias[type] ?? type.toLowerCase();
  const box = document.querySelector<HTMLElement>('#model')!;
  if (box.dataset.type === type && shown === id) return;
  box.dataset.type = type; shown = id;
  if (!have.has(id)) { box.textContent = 'No 3D model for this type yet'; return; }
  const viewer = document.createElement('model-viewer');
  viewer.setAttribute('src', `/models/${id}.glb`);
  viewer.setAttribute('camera-controls', '');
  viewer.setAttribute('auto-rotate', '');
  viewer.setAttribute('alt', `3D model of ${type}, without airline livery`);
  box.replaceChildren(viewer);
}
