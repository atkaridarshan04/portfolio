import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export type Harbour = { visit: (id: string | null) => void; stop: () => void };
type Spot = [x: number, z: number];

const CARGO = ["#e4472f", "#f3b43f", "#1f5f8b", "#f7f3e8", "#2e8f7b"];
/* where each island lies, on a wide screen and on a phone */
const PLACES: Record<string, { wide: Spot; tall: Spot; top: number }> = {
  about: { wide: [0, 1], tall: [-6.2, 16], top: 5.6 },
  delivery: { wide: [13, 6], tall: [6.4, 3.5], top: 7.6 },
  cloud: { wide: [-13.5, 7], tall: [-6.4, 3.5], top: 6.4 },
  reliability: { wide: [-7.5, -10], tall: [-6.2, -21.5], top: 9.6 },
  security: { wide: [3, -13], tall: [6.2, -21.5], top: 7.2 },
  ml: { wide: [16, -8], tall: [6.4, -9], top: 6.6 },
  notes: { wide: [-20, -5], tall: [-6.4, -9], top: 4.6 },
  certs: { wide: [0.5, 12.5], tall: [6.4, 15.5], top: 4.9 },
};
const ROUTE: Record<"wide" | "tall", Spot[]> = {
  wide: [[6.2, 11], [0, 7.4], [-6.4, 11], [-7.2, 1], [-5.5, -4.5], [2, -6.5], [8.5, -4], [6.2, 1], [6, 6]],
  tall: [[-9, -15.2], [9, -15.2], [14, -9], [9, -2.8], [-9, -2.8], [-14, -9]],
};

/* a tall screen gets its own places for the islands */
export const isTall = (root: HTMLElement) => root.clientWidth / root.clientHeight < 0.9;

export function start(root: HTMLElement, tags: HTMLButtonElement[], show: (id: string | null) => void): Harbour {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const page = new AbortController();
  const tall = isTall(root);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true");
  root.prepend(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color("#8fd6dc");
  if (!tall) scene.fog = new T.Fog("#8fd6dc", 78, 150);
  const camera = new T.PerspectiveCamera(30, 1, 1, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, minPolarAngle: 0.6, maxPolarAngle: 1.2, minAzimuthAngle: -0.7, maxAzimuthAngle: 0.7 });
  /* a finger moving up or down scrolls the page, sideways turns the harbour */
  renderer.domElement.style.touchAction = "pan-y";

  const sky = new T.HemisphereLight("#eafcff", "#5b9a86", 1.9);
  scene.add(sky);
  const sun = new T.DirectionalLight("#fff0cf", 3.2);
  sun.position.set(-22, 34, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, far: 100 });
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  /* ── building blocks ── */
  const paints = new Map<string, T.MeshStandardMaterial>();
  const paint = (color: string) => {
    const found = paints.get(color) ?? new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 });
    paints.set(color, found);
    return found;
  };
  const put = (g: T.Object3D, shape: T.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const mesh = new T.Mesh(shape, paint(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  const box = (g: T.Object3D, w: number, h: number, d: number, color: string, x: number, y: number, z: number) => put(g, new T.BoxGeometry(w, h, d), color, x, y + h / 2, z);
  const tube = (g: T.Object3D, top: number, bottom: number, h: number, color: string, x: number, y: number, z: number, sides = 10) => put(g, new T.CylinderGeometry(top, bottom, h, sides), color, x, y + h / 2, z);
  const tree = (g: T.Object3D, x: number, z: number, k = 1) => {
    tube(g, 0.12 * k, 0.16 * k, 0.7 * k, "#7a5136", x, 1, z, 6);
    put(g, new T.ConeGeometry(0.75 * k, 1.7 * k, 7), "#2f7d54", x, 1 + 1.4 * k, z);
    put(g, new T.ConeGeometry(0.55 * k, 1.3 * k, 7), "#3b9163", x, 1 + 2.1 * k, z);
  };
  const container = (g: T.Object3D, color: string, x: number, y: number, z: number) => {
    box(g, 2, 0.9, 0.9, color, x, y, z);
    for (let i = -3; i < 4; i++) box(g, 0.07, 0.74, 0.95, "#12343b", x + i * 0.28, y + 0.08, z);
  };

  const beamLight = new T.MeshBasicMaterial({ color: "#fff3b8", transparent: true, opacity: 0.4, depthWrite: false });
  const moves: ((t: number) => void)[] = [];
  const spots = new Map<string, { group: T.Group; top: T.Vector3 }>();
  const island = (id: string, radius: number, build: (g: T.Group) => void) => {
    const place = PLACES[id];
    const [x, z] = tall ? place.tall : place.wide;
    const group = new T.Group();
    group.position.set(x, 0, z);
    tube(group, radius * 1.12, radius * 1.3, 0.9, "#f1d9a0", 0, -0.45, 0, 11);
    tube(group, radius * 0.98, radius * 1.08, 0.6, "#79bf62", 0, 0.4, 0, 11);
    build(group);
    group.traverse((o) => (o.userData.isle = id));
    scene.add(group);
    spots.set(id, { group, top: new T.Vector3(x, place.top, z) });
  };

  /* ── the islands ── */
  island("about", 3.6, (g) => {
    box(g, 2.8, 1.8, 2.2, "#fbf4e4", 0, 1, 0);
    put(g, new T.ConeGeometry(2.3, 1.5, 4), "#e4472f", 0, 3.55, 0).rotation.y = Math.PI / 4;
    box(g, 0.6, 1.1, 0.1, "#1f5f8b", 0, 1, 1.12);
    for (const x of [-0.9, 0.9]) box(g, 0.55, 0.55, 0.1, "#ffd76b", x, 1.7, 1.12);
    box(g, 0.4, 1, 0.4, "#fbf4e4", 0.8, 3.2, -0.4);
    tree(g, -2.4, 0.3);
    tree(g, 2.3, -0.9, 1.2);
    tree(g, -1.7, -1.9, 0.8);
    box(g, 0.9, 0.18, 2.6, "#a8754b", 0, 0.6, 3.6);
  });
  island("delivery", 4.4, (g) => {
    const stack: [number, number, number][] = [[-1.6, 1, 1.6], [0.6, 1, 1.6], [-1.6, 1.9, 1.6], [-1.6, 1, 0.4], [0.6, 1, 0.4], [-0.5, 1.9, 0.4], [-1.6, 1, -0.8]];
    stack.forEach((p, i) => container(g, CARGO[i % 5], ...p));
    for (const x of [1.6, 3.2]) for (const z of [-2.4, -0.9]) box(g, 0.22, 5, 0.22, "#f3b43f", x, 0.9, z);
    box(g, 8, 0.35, 0.5, "#f3b43f", 0.4, 5.8, -1.65);
    box(g, 0.5, 1.4, 0.5, "#f3b43f", 2.4, 6, -1.65);
    const hook = new T.Group();
    box(hook, 0.05, 1.9, 0.05, "#12343b", 0, 0, 0);
    container(hook, "#e4472f", 0, -0.9, 0);
    g.add(hook);
    moves.push((t) => hook.position.set(-1.2 + Math.sin(t * 0.5) * 1.9, 3.8 + Math.sin(t * 0.9) * 0.3, -1.65));
  });
  island("cloud", 4, (g) => {
    for (const [x, h] of [[-1.8, 2.6], [-0.3, 3.5], [1.2, 2.2]]) {
      box(g, 1.2, h, 1.4, "#e9f0f2", x, 1, 0.8);
      for (let y = 1.3; y < h + 0.7; y += 0.45) {
        box(g, 0.8, 0.14, 0.05, "#1f5f8b", x - 0.1, y, 1.51);
        box(g, 0.12, 0.14, 0.05, "#79e08b", x + 0.42, y, 1.52);
      }
    }
    const blades = new T.Group();
    blades.position.set(1.9, 5.6, -1.7);
    for (let i = 0; i < 3; i++) {
      const blade = new T.Group();
      box(blade, 0.28, 2.2, 0.08, "#ffffff", 0, 0.1, 0);
      blade.rotation.z = (i * Math.PI * 2) / 3;
      blades.add(blade);
    }
    tube(g, 0.12, 0.24, 4.7, "#ffffff", 1.9, 0.9, -1.9);
    g.add(blades);
    moves.push((t) => (blades.rotation.z = t * 1.3));
    tree(g, -2, -1.7);
  });
  island("reliability", 3, (g) => {
    for (let i = 0; i < 5; i++) tube(g, 1.05 - i * 0.1, 1.15 - i * 0.1, 1.15, i % 2 ? "#ffffff" : "#e4472f", 0, 1 + i * 1.15, 0, 14);
    tube(g, 1, 1, 0.2, "#12343b", 0, 6.75, 0, 14);
    tube(g, 0.5, 0.5, 0.9, "#ffe48a", 0, 6.95, 0, 10);
    put(g, new T.ConeGeometry(0.85, 0.8, 12), "#12343b", 0, 8.25, 0);
    const beam = new T.Group();
    for (const side of [1, -1]) {
      const cone = new T.Mesh(new T.ConeGeometry(0.8, 4.5, 16, 1, true), beamLight);
      cone.rotation.z = (side * Math.PI) / 2;
      cone.position.x = side * 2.25;
      beam.add(cone);
    }
    beam.position.y = 7.4;
    g.add(beam);
    moves.push((t) => (beam.rotation.y = t * 0.7));
    tree(g, 1.9, 0.9, 0.8);
    tree(g, -1.9, -0.6, 0.9);
  });
  island("security", 3.7, (g) => {
    const stone = "#c9b99b";
    for (const x of [-2, 2]) for (const z of [-1.7, 1.7]) {
      tube(g, 0.7, 0.8, 3.2, stone, x, 1, z, 8);
      put(g, new T.ConeGeometry(0.95, 1.2, 8), "#1f5f8b", x, 4.8, z);
    }
    for (const z of [-1.7, 1.7]) box(g, 3.4, 2, 0.5, stone, 0, 1, z);
    for (const x of [-2, 2]) box(g, 0.5, 2, 3, stone, x, 1, 0);
    for (let x = -1.2; x <= 1.2; x += 0.6) box(g, 0.3, 0.35, 0.55, stone, x, 3, 1.7);
    box(g, 1, 1.4, 0.1, "#7a5136", 0, 1, 1.98);
    box(g, 1.5, 3.6, 1.5, stone, 0, 1, 0);
    box(g, 0.07, 1.7, 0.07, "#12343b", 0, 4.6, 0);
    box(g, 1, 0.55, 0.06, "#e4472f", 0.5, 5.7, 0);
  });
  island("ml", 3.5, (g) => {
    tube(g, 1.9, 2, 1.6, "#fbf4e4", 0, 1, 0, 16);
    put(g, new T.SphereGeometry(1.9, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), "#2e8f7b", 0, 2.6, 0);
    const scope = new T.Group();
    tube(scope, 0.34, 0.42, 2.8, "#f3b43f", 0, 0, 0, 12);
    scope.position.y = 3.4;
    scope.rotation.z = -0.8;
    g.add(scope);
    moves.push((t) => (scope.rotation.y = Math.sin(t * 0.35) * 0.8));
    tree(g, -2.4, 0.9, 0.9);
    tree(g, 2.2, 1.4, 0.7);
  });
  /* the things the notes are drawn as: a server rack, a safe, a parcel and a pod */
  island("notes", 2.7, (g) => {
    box(g, 1.2, 2.6, 1.1, "#35505a", -0.95, 1, -0.6);
    for (const [i, color] of ["#f3b43f", "#f3b43f", "#e4472f", "#f3b43f"].entries()) box(g, 1, 0.42, 0.1, color, -0.95, 1.2 + i * 0.58, 0);
    box(g, 1.5, 1.4, 1.3, "#2e8f7b", 0.7, 1, -0.5);
    const wheel = tube(g, 0.38, 0.38, 0.12, "#e9eef0", 0.7, 1.64, 0.2, 14);
    wheel.rotation.x = Math.PI / 2;
    box(g, 1.1, 0.8, 0.9, "#e4472f", 0.75, 2.4, -0.5);
    box(g, 0.24, 0.82, 0.92, "#ffe3b0", 0.75, 2.4, -0.5);
    box(g, 0.95, 0.95, 0.95, "#1f5f8b", -0.5, 1, 1.05);
    tree(g, 2, -1.2, 0.7);
  });
  /* three medals, one for each certificate */
  island("certs", 2.5, (g) => {
    ["#f3b43f", "#e4472f", "#1f5f8b"].forEach((color, i) => {
      const x = [0, -1.35, 1.35][i], h = [1.4, 0.95, 0.7][i];
      box(g, 1.25, h, 1.25, "#fbf4e4", x, 1, 0);
      box(g, 0.34, 0.9, 0.08, color, x, 1 + h, 0);
      const medal = tube(g, 0.42, 0.42, 0.14, "#ffd76b", x, 1 + h + 1, 0, 16);
      medal.rotation.x = Math.PI / 2;
    });
  });

  /* ── sky, water and ships ── */
  const clouds: [number, number, number, number][] = [[9, 11, -13, 1.1], [20, 10, -3, 0.9]];
  for (const [x, y, z, k] of tall ? [] : clouds) {
    const cloud = new T.Group();
    for (const [a, b, c, r] of [[0, 0, 0, 1.3], [1.3, -0.2, 0.2, 1], [-1.3, -0.25, 0, 0.95], [0.4, 0.5, -0.3, 1]]) put(cloud, new T.IcosahedronGeometry(r, 1), "#ffffff", a, b, c);
    cloud.scale.setScalar(k);
    scene.add(cloud);
    moves.push((t) => cloud.position.set(x + Math.sin(t * 0.12 + z) * 2, y, z));
  }
  const sea = new T.PlaneGeometry(260, 260, 90, 90).rotateX(-Math.PI / 2);
  const sheen = new T.MeshStandardMaterial({ color: "#19b3c8", flatShading: true, roughness: 0.5 });
  const water = new T.Mesh(sea, sheen);
  water.receiveShadow = true;
  scene.add(water);
  const waves = sea.attributes.position as T.BufferAttribute;
  moves.push((t) => {
    for (let i = 0; i < waves.count; i++) waves.setY(i, Math.sin(waves.getX(i) * 0.35 + t) * 0.13 + Math.cos(waves.getZ(i) * 0.4 + t * 0.8) * 0.13 - 0.12);
    waves.needsUpdate = true;
  });
  const route = new T.CatmullRomCurve3((tall ? ROUTE.tall : ROUTE.wide).map(([x, z]) => new T.Vector3(x, 0.1, z)), true);
  ["#1f5f8b", "#e4472f", "#12343b"].forEach((hull, i) => {
    const ship = new T.Group();
    box(ship, 1.5, 0.9, 4.6, hull, 0, -0.1, 0);
    tube(ship, 0.75, 0.75, 0.9, hull, 0, -0.1, 2.3, 3).scale.z = 1.5;
    box(ship, 1.2, 1.5, 0.8, "#ffffff", 0, 0.8, -1.7);
    box(ship, 1.22, 0.3, 0.82, "#12343b", 0, 1.7, -1.68);
    for (let k = 0; k < 4; k++) box(ship, 1.15, 0.6, 0.75, CARGO[(k + i) % 5], 0, 0.8 + (k > 2 ? 0.6 : 0), k > 2 ? 0 : -0.75 + k * 0.85);
    ship.scale.setScalar(0.8);
    scene.add(ship);
    const offset = [0, 0.36, 0.7][i];
    moves.push((t) => {
      const u = (offset + t * 0.012) % 1;
      route.getPointAt(u, ship.position);
      ship.position.y = 0.15 + Math.sin(t * 1.5 + offset * 9) * 0.07;
      const ahead = route.getTangentAt(u);
      ship.rotation.y = Math.atan2(ahead.x, ahead.z);
    });
  });

  /* ── day and night ── */
  const lamps = ["about", "delivery", "cloud", "security", "ml", "notes", "certs"].map((id) => {
    const spot = spots.get(id)!;
    const lamp = new T.PointLight("#ffb45e", 0, 13, 1.6);
    lamp.position.set(spot.top.x + 1.2, 4.2, spot.top.z + 3);
    scene.add(lamp);
    return lamp;
  });
  const dress = () => {
    const night = document.documentElement.dataset.theme === "dark";
    const air = night ? "#0c2430" : "#8fd6dc";
    (scene.background as T.Color).set(air);
    scene.fog?.color.set(air);
    sky.color.set(night ? "#7fa6d8" : "#eafcff");
    sky.groundColor.set(night ? "#12303a" : "#5b9a86");
    sky.intensity = night ? 0.75 : 1.9;
    sun.color.set(night ? "#9dbcf5" : "#fff0cf");
    sun.intensity = night ? 0.9 : 3.2;
    sheen.color.set(night ? "#0f6678" : "#19b3c8");
    beamLight.opacity = night ? 0.55 : 0.4;
    lamps.forEach((lamp) => (lamp.intensity = night ? 38 : 0));
    /* windows, the lighthouse lamp and the server lights */
    for (const color of ["#ffd76b", "#ffe48a", "#79e08b"]) paint(color).emissive.set(night ? color : "#000000");
  };
  dress();
  const theme = new MutationObserver(dress);
  theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });

  /* ── camera ── */
  const home = tall ? { eye: new T.Vector3(0, 79, 70), look: new T.Vector3(0, 0, -9) } : { eye: new T.Vector3(0, 37, 54), look: new T.Vector3(0, 2, -1) };
  let goal: { eye: T.Vector3; look: T.Vector3 } | null = null;
  camera.position.copy(home.eye);
  controls.target.copy(home.look);
  const resize = () => {
    renderer.setSize(root.clientWidth, root.clientHeight);
    camera.aspect = root.clientWidth / root.clientHeight;
    /* a narrow window steps back instead of losing the outer islands */
    camera.zoom = tall ? 1 : Math.min(1, camera.aspect / 1.55);
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize, { signal: page.signal });
  resize();
  const visit = (id: string | null) => {
    const spot = id && spots.get(id);
    if (!spot) {
      goal = { eye: home.eye.clone(), look: home.look.clone() };
      return;
    }
    const narrow = root.clientWidth < 700;
    const aside = spot.group.position.clone().add(new T.Vector3(narrow ? 0 : 4, 0, 0));
    goal = { look: aside.clone().add(new T.Vector3(0, narrow ? -4 : 2, 0)), eye: aside.clone().add(new T.Vector3(0, 15, 27)) };
  };

  const ray = new T.Raycaster();
  let down: [number, number] = [0, 0];
  renderer.domElement.addEventListener("pointerdown", (e) => {
    down = [e.clientX, e.clientY];
    goal = null;
  });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const area = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((e.clientX - area.left) / area.width) * 2 - 1, 1 - ((e.clientY - area.top) / area.height) * 2), camera);
    show((ray.intersectObjects([...spots.values()].map((s) => s.group))[0]?.object.userData.isle as string | undefined) ?? null);
  });

  /* ── every frame ── */
  const point = new T.Vector3();
  let time = 0;
  let before = performance.now();
  const frame = (now: number) => {
    /* the first frame can carry a time from just before the scene began */
    const step = Math.max(0, Math.min((now - before) / 1000, 0.05));
    before = now;
    if (!still) time += step;
    if (!still || time === 0) moves.forEach((move) => move(time));
    if (goal) {
      const k = still ? 1 : 1 - Math.exp(-step * 4);
      camera.position.lerp(goal.eye, k);
      controls.target.lerp(goal.look, k);
      if (camera.position.distanceTo(goal.eye) < 0.05) goal = null;
    }
    controls.update();
    for (const tag of tags) {
      const spot = spots.get(tag.dataset.isle ?? "");
      if (!spot) continue;
      point.copy(spot.top).project(camera);
      tag.style.transform = `translate(${((point.x + 1) / 2) * root.clientWidth}px, ${((1 - point.y) / 2) * root.clientHeight}px) translate(-50%, -50%)`;
    }
    renderer.render(scene, camera);
  };
  /* no drawing while the harbour is scrolled out of view */
  const watch = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? frame : null));
  watch.observe(root);

  return {
    visit,
    stop() {
      page.abort();
      watch.disconnect();
      theme.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      scene.traverse((o) => o instanceof T.Mesh && o.geometry.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
