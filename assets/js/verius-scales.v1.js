// VERIUS citizens' home: a real-time 3D scales of justice (Three.js, built from primitives).
// Loaded only after the page is ready, on capable devices (see citizen-home.js).
import * as THREE from "/assets/js/three.v170.min.js";
import { RoomEnvironment } from "/assets/js/room-env.v170.js";

const host = document.getElementById("scene3d");
if (host) start(host);

function start(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 1.6, 6.6);
  camera.lookAt(0, 1.25, 0);

  // materials: polished brass for the moving parts, deep ink lacquer for the stand, cobalt accent ring
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xd9b56a, metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const ink = new THREE.MeshPhysicalMaterial({ color: 0x16213a, metalness: 0.35, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 });
  const cobalt = new THREE.MeshPhysicalMaterial({ color: 0x2348c4, metalness: 0.6, roughness: 0.25, clearcoat: 1 });

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(0.8, 9, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -3; key.shadow.camera.right = 3; key.shadow.camera.top = 3; key.shadow.camera.bottom = -3;
  key.shadow.radius = 6;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xe9eefb, 0x16213a, 0.5));

  const model = new THREE.Group();
  scene.add(model);
  const add = (geo, mat, parent = model) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  // stand: stepped base, cobalt ring, column, finial
  add(new THREE.CylinderGeometry(1.05, 1.15, 0.16, 64), ink).position.y = 0.08;
  add(new THREE.CylinderGeometry(0.78, 0.86, 0.14, 64), ink).position.y = 0.23;
  add(new THREE.TorusGeometry(0.8, 0.025, 12, 80), cobalt).rotation.x = Math.PI / 2;
  model.children[model.children.length - 1].position.y = 0.3;
  add(new THREE.CylinderGeometry(0.06, 0.09, 2.45, 32), ink).position.y = 1.5;
  add(new THREE.SphereGeometry(0.11, 32, 16), brass).position.y = 2.82;
  add(new THREE.ConeGeometry(0.07, 0.22, 32), brass).position.y = 3.0;

  // beam pivots on top of the column
  const beam = new THREE.Group();
  beam.position.y = 2.68;
  model.add(beam);
  const bar = add(new THREE.CylinderGeometry(0.035, 0.035, 2.9, 24), brass, beam);
  bar.rotation.z = Math.PI / 2;
  add(new THREE.SphereGeometry(0.08, 24, 12), brass, beam);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.06, 24, 12), brass, beam).position.x = s * 1.45;

  // pans hang from the beam ends and stay level while the beam tilts
  const lathe = [];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 0.5; lathe.push(new THREE.Vector2(Math.sin(a) * 0.55, -Math.cos(a) * 0.16 + 0.16)); }
  const panGeo = new THREE.LatheGeometry(lathe, 64);
  const pans = [-1, 1].map(s => {
    const g = new THREE.Group();
    g.position.x = s * 1.45;
    beam.add(g);
    const chainLen = 1.15;
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.4;
      const end = new THREE.Vector3(Math.cos(ang) * 0.5, -chainLen, Math.sin(ang) * 0.5);
      const len = end.length();
      const c = add(new THREE.CylinderGeometry(0.008, 0.008, len, 8), brass, g);
      c.position.copy(end.clone().multiplyScalar(0.5));
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().normalize());
    }
    const pan = add(panGeo, brass, g);
    pan.position.y = -chainLen - 0.02;
    pan.material = brass;
    return g;
  });

  // soft contact shadow on an invisible floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.12 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  model.position.y = -0.05;

  // pointer: the stand turns gently towards the pointer (mouse only; touch keeps the idle motion)
  let tx = 0, ty = 0, px = 0, py = 0;
  const hero = host.closest(".hero, main") || document.body;
  hero.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const r = host.getBoundingClientRect();
    tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 500));
    ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 500));
  });
  hero.addEventListener("pointerleave", () => { tx = 0; ty = 0; });

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // render only while visible
  let visible = true, raf = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) loop(); }).observe(host);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible && !raf) loop(); });

  const clock = new THREE.Clock();
  function loop() {
    raf = 0;
    if (!visible || document.hidden) return;
    const t = clock.getElapsedTime();
    px += (tx - px) * 0.05; py += (ty - py) * 0.05;
    const tilt = Math.sin(t * 0.9) * 0.09 + px * 0.06;           // the beam balances
    beam.rotation.z = tilt;
    pans.forEach(p => { p.rotation.z = -tilt; p.rotation.x = Math.sin(t * 1.3 + p.position.x) * 0.02; });
    model.rotation.y = Math.sin(t * 0.25) * 0.45 + px * 0.5;
    model.rotation.x = py * 0.08;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  host.classList.add("ready");
  loop();
}
