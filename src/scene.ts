// three.js layer drawn over the map: the aircraft with mounted cameras, plus simple original interiors.
// Models point along -Z with +X to the right. Frames are drawn only when something changes.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { camera as state, inside, type View } from './camera';

type Add = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number, glow?: boolean) => void;
function room(build: (add: Add) => void) {
  const group = new T.Group();
  build((w, h, d, x, y, z, color, glow) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), glow ? new T.MeshBasicMaterial({ color }) : new T.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    group.add(mesh);
  });
  return group;
}

const cockpit = () => room(add => {
  add(3, 0.1, 3, 0, -1.3, 0, 0x22262b); add(3, 0.1, 2.4, 0, 0.75, 0.2, 0x30353c);
  add(3, 0.55, 0.2, 0, -0.75, -1, 0x2b3036); add(3, 0.07, 0.4, 0, -0.44, -0.95, 0x14171a); // panel, glare shield
  for (const x of [-0.95, -0.55, -0.15, 0.15, 0.55, 0.95]) {
    add(0.32, 0.26, 0.02, x, -0.69, -0.89, 0x0a1b2a, true);
    add(0.26, 0.02, 0.01, x, -0.68, -0.875, 0x35e07a, true); add(0.02, 0.18, 0.01, x, -0.69, -0.874, 0xffb703, true);
  }
  for (const x of [-1.45, 0, 1.45]) add(0.07, 1.2, 0.07, x, 0.15, -1.15, 0x1b1f24); // window posts
  for (const x of [-1.5, 1.5]) { add(0.1, 1, 3, x, -0.8, 0, 0x3a4048); add(0.1, 0.1, 3, x, 0.7, 0, 0x30353c); }
  add(0.5, 0.35, 0.9, 0, -1.05, -0.45, 0x353b42); // pedestal and thrust levers
  for (const x of [-0.08, 0.08]) { add(0.04, 0.25, 0.04, x, -0.78, -0.5, 0x99a0a8); add(0.1, 0.05, 0.06, x, -0.65, -0.5, 0xe6e8ea); }
  for (const x of [-0.55, 0.55]) { add(0.55, 0.12, 0.5, x, -0.85, 0.35, 0x1f3550); add(0.55, 0.9, 0.12, x, -0.4, 0.65, 0x1f3550); }
  add(3, 2, 0.1, 0, -0.3, 1.5, 0x3a4048); // rear bulkhead
});

const cabin = () => room(add => {
  add(3.8, 0.1, 14, 0, -1.3, 0, 0x2f3a4a); add(3.8, 0.1, 14, 0, 1.15, 0, 0xe9ebee);
  for (const x of [-1.85, 1.85]) {
    add(0.1, 1.05, 14, x, -0.74, 0, 0xcfd3d8); add(0.1, 0.65, 14, x, 0.82, 0, 0xdde0e4);
    for (let z = -6.8; z <= 6.8; z += 0.85) add(0.1, 0.75, 0.5, x, 0.15, z + 0.43, 0xd5d8dd); // gaps are windows
  }
  for (let z = -5.9; z <= 6; z += 0.85) for (const x of [-1.5, -1, -0.5, 0.5, 1, 1.5]) {
    if (x === 1.5 && Math.abs(z) < 0.45) continue; // your seat
    add(0.44, 0.12, 0.45, x, -0.8, z, 0x1f3550); add(0.44, 0.75, 0.1, x, -0.38, z + 0.24, 0x274266);
  }
  add(3.8, 2.5, 0.1, 0, 0, -7, 0xc3c8ce); add(3.8, 2.5, 0.1, 0, 0, 7, 0xc3c8ce);
});

export async function createScene(canvas: HTMLCanvasElement, model: string) {
  const draco = new DRACOLoader().setDecoderPath('/draco/');
  const plane = (await new GLTFLoader().setDRACOLoader(draco).loadAsync(`/models/${model}.glb`)).scene;
  draco.dispose();
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
  const scene = new T.Scene();
  const eye = new T.PerspectiveCamera(60, 1, 0.05, 3000);
  const sun = new T.DirectionalLight(0xffffff, 1.4);
  sun.position.set(1, 2, 1);
  const rooms = { cockpit: cockpit(), cabin: cabin() };
  scene.add(new T.HemisphereLight(0xffffff, 0x445566, 1.8), sun, plane, rooms.cockpit, rooms.cabin);

  plane.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(plane);
  const centre = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
  const left = centre.clone(), right = centre.clone(), top = centre.clone(), v = new T.Vector3();
  plane.traverse(o => {
    const points = (o as T.Mesh).geometry?.getAttribute('position');
    for (let i = 0; points && i < points.count; i++) {
      v.fromBufferAttribute(points, i).applyMatrix4(o.matrixWorld);
      if (v.x < left.x) left.copy(v);
      if (v.x > right.x) right.copy(v);
      if (v.y > top.y) top.copy(v);
    }
  });
  const mounts: Partial<Record<View, T.Vector3>> = {
    left: left.add(new T.Vector3(-1, 1.5, 3)),
    right: right.add(new T.Vector3(1, 1.5, 3)),
    tail: top.add(new T.Vector3(0, 2.5, 3)),
    gear: new T.Vector3(centre.x + 2, box.min.y - 0.5, centre.z + size.z * 0.18),
  };

  const draw = () => {
    const yaw = T.MathUtils.degToRad(state.yaw), el = T.MathUtils.degToRad(state.el);
    const dir = new T.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el));
    const mount = mounts[state.view];
    if (inside()) eye.position.set(state.view === 'cockpit' ? -0.55 : 1.5, 0, state.view === 'cockpit' ? 0.2 : 0);
    else if (mount) eye.position.copy(mount);
    else eye.position.copy(centre).addScaledVector(dir, -(Math.max(size.x, size.z) * 1.8 / Math.min(1, canvas.clientWidth / canvas.clientHeight)) * 2 ** (-state.zoom / 1.5));
    eye.lookAt(v.copy(eye.position).add(dir));
    eye.fov = mount || inside() ? Math.min(100, Math.max(25, 75 - state.zoom * 15)) : 36.87; // matches the map, so plane and ground share one perspective
    const w = canvas.clientWidth, h = canvas.clientHeight;
    eye.aspect = w / h;
    eye.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.render(scene, eye);
  };

  // Switching view aims the camera at something useful; dragging then turns it freely.
  const select = (view: View) => {
    Object.assign(state, { view, zoom: 0, yaw: view === 'cabin' ? 90 : 0, el: view === 'chase' ? -15 : -5 });
    const mount = mounts[view];
    if (mount) {
      const to = centre.clone().sub(mount);
      if (view === 'gear') to.set(-2, size.y * 0.2, -size.z * 0.25);
      state.yaw = T.MathUtils.radToDeg(Math.atan2(to.x, -to.z));
      state.el = T.MathUtils.radToDeg(Math.atan2(to.y, Math.hypot(to.x, to.z)));
    }
    plane.visible = !inside();
    rooms.cockpit.visible = view === 'cockpit';
    rooms.cabin.visible = view === 'cabin';
    draw();
  };
  return { draw, select, dispose: () => { renderer.dispose(); renderer.forceContextLoss(); } };
}
