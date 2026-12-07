// Chase-camera view over real terrain and satellite imagery, using CesiumJS (Apache 2.0), loaded on first use.
const BASE = 'https://cdn.jsdelivr.net/npm/cesium@1.126.0/Build/Cesium/';
interface Live { lat?: number; lon?: number; track?: number; gs?: number; alt_baro?: number | 'ground'; alt_geom?: number }
let loading: Promise<any> | undefined;
let close: (() => void) | undefined;

function load(): Promise<any> {
  loading ??= new Promise((resolve, reject) => {
    const w = window as any;
    w.CESIUM_BASE_URL = BASE;
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${BASE}Widgets/widgets.css` });
    const js = Object.assign(document.createElement('script'), { src: `${BASE}Cesium.js`, onload: () => resolve(w.Cesium) });
    js.onerror = () => { loading = undefined; js.remove(); reject(new Error('load failed')); };
    document.head.append(css, js);
  });
  return loading;
}

export async function openWorld(model: string | undefined, get: () => Live | undefined, onClose: () => void) {
  close?.();
  const box = document.querySelector<HTMLElement>('#world')!;
  const back = Object.assign(document.createElement('button'), { textContent: 'Back to map', className: 'back' });
  const note = Object.assign(document.createElement('p'), { textContent: 'Loading 3D world…', className: 'hud' });
  let viewer: any, closed = false;
  box.replaceChildren(back, note);
  box.hidden = false;
  close = () => { closed = true; viewer?.destroy(); box.hidden = true; box.replaceChildren(); close = undefined; onClose(); };
  back.onclick = () => close?.();
  try {
    const C = await load();
    const terrain = await C.ArcGISTiledElevationTerrainProvider.fromUrl('https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer')
      .catch(() => new C.EllipsoidTerrainProvider()); // flat ground if terrain is unavailable
    if (closed) return;
    viewer = new C.Viewer(box, {
      terrainProvider: terrain,
      baseLayer: new C.ImageryLayer(new C.UrlTemplateImageryProvider({
        url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maximumLevel: 18, credit: 'Imagery and terrain: Esri and its data providers',
      })),
      animation: false, timeline: false, baseLayerPicker: false, geocoder: false, homeButton: false,
      sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
    });
    viewer.clock.shouldAnimate = true;
    // Lighter settings for phones and laptops.
    viewer.targetFrameRate = 30;
    viewer.resolutionScale = Math.min(1, 1.25 / window.devicePixelRatio);
    viewer.scene.globe.maximumScreenSpaceError = 4;
    viewer.scene.msaaSamples = 1;
    viewer.scene.fog.density = 0.0004;
    let last: Live | undefined, since = Date.now();
    const position = () => {
      const a = get();
      if (a && a !== last) { last = a; since = Date.now(); }
      if (!last || last.lat == null || last.lon == null) return undefined;
      // Move the plane forward between data updates, using its speed and heading.
      const metres = (last.gs ?? 0) * 0.5144 * Math.min(15, (Date.now() - since) / 1000);
      const h = ((last.track ?? 0) * Math.PI) / 180;
      const lat = last.lat + (metres * Math.cos(h)) / 111320;
      const lon = last.lon + (metres * Math.sin(h)) / (111320 * Math.cos((lat * Math.PI) / 180));
      const ground = viewer.scene.globe.getHeight(C.Cartographic.fromDegrees(lon, lat)) ?? 0;
      const feet = last.alt_geom ?? Number(last.alt_baro);
      const height = last.alt_baro === 'ground' || !Number.isFinite(feet) ? ground + 4 : Math.max(ground + 4, feet * 0.3048);
      return C.Cartesian3.fromDegrees(lon, lat, height);
    };
    const start = position();
    if (!start) { note.textContent = 'No position for this plane'; return; }
    const track = ((get()?.track ?? 0) * Math.PI) / 180;
    const plane = viewer.entities.add({
      position: new C.CallbackPositionProperty(() => position() ?? start, false),
      // These models point along -Z, hence the extra 90 degrees.
      orientation: new C.CallbackProperty(() => C.Transforms.headingPitchRollQuaternion(
        position() ?? start, C.HeadingPitchRoll.fromDegrees((get()?.track ?? 0) + 90, 0, 0)), false),
      model: { uri: `/models/${model ?? 'a320'}.glb`, minimumPixelSize: 96, maximumScale: 500 },
      viewFrom: new C.Cartesian3(-160 * Math.sin(track), -160 * Math.cos(track), 45),
    });
    viewer.trackedEntity = plane;
    note.textContent = model ? 'Drag to look around, scroll or pinch to zoom' : 'No model for this type, so an A320 stands in';
  } catch (error) {
    note.textContent = `3D world could not load: ${error instanceof Error ? error.message : String(error)}`;
  }
}
export const closeWorld = () => close?.();
