// Cinematic menu stage: one persistent Three.js scene behind every menu screen.
// A dark arena bowl with sweeping volumetric spotlights, haze, a reflective sheet of ice,
// twinkling crowd, a glowing video board, and posed player models built with the same
// createSkater() the gameplay engine uses (so uniforms shown in menus match the game).

import { createSkater, mat } from './engine3d.js';
import { posePlayer, bindReflection, releasePlayer } from './skater.js';
import { crestURL } from './logos.js';

let S = null; // stage singleton

const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- shot presets: camera position / target / light mood ----------
// Positions are in metres. The hero stands near the origin facing +z (toward the camera).
const SHOTS = {
  boot:   { pos: [0.4, 0.55, 9.5],  tgt: [0, 1.6, 0],    fov: 30, exposure: 0.55, cones: 0.5 },
  home:   { pos: [-1.6, 0.86, 5.7], tgt: [-0.68, 1.0, 0], fov: 28, exposure: 1.0, cones: 1 },
  modes:  { pos: [2.8, 1.1, 6.6],   tgt: [0.9, 1.3, 0],  fov: 32, exposure: 0.95, cones: 1 },
  teams:  { pos: [0, 0.85, 6.4],    tgt: [0, 1.05, 0],   fov: 33, exposure: 1.0, cones: 1 },
  setup:  { pos: [3.2, 1.6, 8.2],   tgt: [1.6, 1.0, 0],  fov: 34, exposure: 0.85, cones: 0.8 },
  motion: { pos: [-1.1, .93, 4.85], tgt: [-1.51, .94, 0], fov: 30, exposure: 1.12, cones: .74 },
  custom: { pos: [-1.25, 1.2, 4.2], tgt: [-1.49, 1.025, 0], fov: 33, exposure: 1.05, cones: 0.9 },
  customHead: { pos: [-1.15, 1.62, 2.5], tgt: [-1.22, 1.62, 0], fov: 26, exposure: 1.05, cones: 0.9 },
  customGear: { pos: [-1.35, 1.0, 3.1], tgt: [-1.0, 0.85, 0], fov: 32, exposure: 1.05, cones: 0.9 },
  wide:   { pos: [0, 5.5, 13.5],   tgt: [0, 6.5, -18],  fov: 44, exposure: 1.1, cones: 1.2 },
  plain:  { pos: [0, 2.2, 9.5],     tgt: [0, 1.4, 0],    fov: 34, exposure: 0.6, cones: 0.6 },
  trophy: { pos: [1.2, 1.1, 4.8],   tgt: [0.8, 1.15, 0], fov: 32, exposure: 1.0, cones: 1 }
};

export function initStage(host) {
  if (S || typeof THREE === 'undefined') return S;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  renderer.setClearColor('#03060c');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#04070e', 0.034);
  scene.background = new THREE.Color('#03060c');
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 220);

  S = {
    renderer, scene, camera, host, quality: 'high', running: true, t: 0,
    cur: { pos: new THREE.Vector3(0, 1, 8), tgt: new THREE.Vector3(0, 1.3, 0), fov: 34, exposure: 1, cones: 1 },
    from: null, to: null, tw: 1, twDur: 1.4,
    actors: new THREE.Group(), mirror: new THREE.Group(), props: new THREE.Group(),
    accent: new THREE.Color('#58c8ff'), accent2: new THREE.Color('#ff3a5c'),
    accentTo: new THREE.Color('#58c8ff'), accent2To: new THREE.Color('#ff3a5c'),
    drag: { on: false, active: false, x: 0, yaw: 0, vel: 0 },
    turntable: false, mouse: { x: 0, y: 0 }
  };
  scene.add(S.actors, S.props);
  S.mirror.scale.y = -1;
  scene.add(S.mirror);

  buildArena();
  buildLights();
  buildHaze();
  setShot('boot', true);
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', e => { S.mouse.x = e.clientX / innerWidth - 0.5; S.mouse.y = e.clientY / innerHeight - 0.5; });
  bindDrag();
  let last = performance.now();
  const loop = now => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!S.running || document.hidden) return;
    tick(dt);
    renderer.render(scene, camera);
  };
  requestAnimationFrame(loop);
  return S;
}

function resize() {
  if (!S) return;
  const w = innerWidth, h = innerHeight;
  const pr = S.quality === 'low' ? 0.75 : S.quality === 'medium' ? 1 : Math.min(devicePixelRatio || 1, 1.75);
  S.renderer.setPixelRatio(pr);
  S.renderer.setSize(w, h, false);
  S.renderer.domElement.style.width = '100%';
  S.renderer.domElement.style.height = '100%';
  S.camera.aspect = w / h;
  S.camera.updateProjectionMatrix();
}

export function setStageQuality(q) {
  if (!S) return;
  S.quality = q;
  S.renderer.shadowMap.enabled = q !== 'low';
  S.key.castShadow = q !== 'low';
  S.haze.visible = q !== 'low';
  S.cones.forEach(c => (c.visible = q !== 'low'));
  S.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  resize();
}

export function pauseStage(p) { if (S) S.running = !p; }

// ---------- arena ----------
function rinkTexture() {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(1024, 512, 50, 1024, 512, 1100);
  g.addColorStop(0, '#dfeaf2'); g.addColorStop(1, '#a9bccb');
  c.fillStyle = g; c.fillRect(0, 0, 2048, 1024);
  c.globalAlpha = 0.18;
  for (let i = 0; i < 900; i++) {
    c.strokeStyle = i % 2 ? '#ffffff' : '#8fb0c6'; c.lineWidth = 0.6 + Math.random() * 1.4;
    const x = Math.random() * 2048, y = Math.random() * 1024;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 90 * Math.random(), y + 30 * (Math.random() - 0.5), x + 240 * Math.random(), y + 50 * (Math.random() - 0.5)); c.stroke();
  }
  c.globalAlpha = 1;
  const S2 = 2048 / 60, X = x => (x + 30) * S2, Z = z => (z + 15) * S2;
  const band = (x, w, col) => { c.fillStyle = col; c.fillRect(X(x) - (w * S2) / 2, 0, w * S2, 1024); };
  band(0, 0.3, '#b3122e'); band(-7.6, 0.6, '#1b4fa0'); band(7.6, 0.6, '#1b4fa0'); band(-26, 0.1, '#b3122e'); band(26, 0.1, '#b3122e');
  c.strokeStyle = '#1b4fa0'; c.lineWidth = 0.12 * S2; c.beginPath(); c.arc(X(0), Z(0), 4.6 * S2, 0, 7); c.stroke();
  c.fillStyle = '#1b4fa0'; c.beginPath(); c.arc(X(0), Z(0), 0.3 * S2, 0, 7); c.fill();
  c.strokeStyle = '#b3122e';
  for (const fx of [-20, 20]) for (const fz of [-6.6, 6.6]) { c.beginPath(); c.arc(X(fx), Z(fz), 4.6 * S2, 0, 7); c.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

function buildArena() {
  const { scene } = S;
  // Ice: slightly transparent so the mirrored actors below read as a polished reflection.
  S.iceMat = new THREE.MeshStandardMaterial({ map: rinkTexture(), roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.86, color: '#7f8fa0' });
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), S.iceMat);
  ice.rotation.x = -Math.PI / 2; ice.receiveShadow = true; ice.renderOrder = 1;
  scene.add(ice);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: '#020409' }));
  under.rotation.x = -Math.PI / 2; under.position.y = -4; scene.add(under);

  // Dasher boards behind the hero (far side) with an LED ribbon.
  const boards = new THREE.Group();
  const white = mat('#e9eef3', 0.45);
  const kick = mat('#121823', 0.5);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(60, 1.05, 0.25), white); b1.position.set(0, 0.52, -15); boards.add(b1);
  const k1 = new THREE.Mesh(new THREE.BoxGeometry(60, 0.2, 0.27), kick); k1.position.set(0, 0.1, -15); boards.add(k1);
  const ledCv = document.createElement('canvas'); ledCv.width = 2048; ledCv.height = 64;
  S.ledCtx = ledCv.getContext('2d'); S.ledTex = new THREE.CanvasTexture(ledCv); S.ledTex.wrapS = THREE.RepeatWrapping; S.ledTex.repeat.x = 2;
  const led = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.42), new THREE.MeshBasicMaterial({ map: S.ledTex, toneMapped: false }));
  led.position.set(0, 0.6, -14.86); boards.add(led);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.4), new THREE.MeshPhysicalMaterial({ color: '#9fd6ff', transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  glass.position.set(0, 2.25, -15); boards.add(glass);
  scene.add(boards);
  paintLED('CHEL 27', '#58c8ff');

  // Crowd: tiered points rising into darkness, with phone-light twinkles.
  const N = 9000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const tier = Math.random();
    const a = (Math.random() - 0.5) * Math.PI * 1.55; // wrap around the far side
    const r = 17 + tier * 26;
    pos[i * 3] = Math.sin(a) * r * 1.35;
    pos[i * 3 + 1] = 1.4 + tier * 17 + Math.random() * 0.6;
    pos[i * 3 + 2] = -Math.cos(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  S.crowd = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, fog: true }));
  S.crowdN = N;
  scene.add(S.crowd);
  recolorCrowd(['#1b2a44', '#2b3c5c', '#58c8ff', '#ffffff']);

  // Ring of upper-deck light panels + roof trusses for scale.
  const ringMat = new THREE.MeshBasicMaterial({ color: '#1a2c48', toneMapped: false });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26 - 0.5) * Math.PI * 1.55, r = 44;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.5), ringMat);
    p.position.set(Math.sin(a) * r * 1.35, 19.5, -Math.cos(a) * r); p.lookAt(0, 19.5, 0); scene.add(p);
  }
  S.ringMat = ringMat;

  // Center-hung video board.
  const vb = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.2, 9.6), mat('#0b0f16', 0.6, 0.4));
  vb.add(frame);
  const scrCv = document.createElement('canvas'); scrCv.width = 512; scrCv.height = 288;
  S.vbCtx = scrCv.getContext('2d'); S.vbTex = new THREE.CanvasTexture(scrCv);
  const scrMat = new THREE.MeshBasicMaterial({ map: S.vbTex, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 4.6), scrMat);
    s.position.set(Math.sin(i * Math.PI / 2) * 4.82, 0, Math.cos(i * Math.PI / 2) * 4.82); s.rotation.y = i * Math.PI / 2; vb.add(s);
  }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.12, 8, 64), new THREE.MeshBasicMaterial({ color: '#58c8ff', toneMapped: false }));
  halo.rotation.x = Math.PI / 2; halo.position.y = -2.9; vb.add(halo); S.halo = halo;
  vb.position.set(0, 16, -22); S.videoBoard = vb;
  scene.add(vb);
  paintVideoBoard(null, null, 'TONIGHT');
}

function paintLED(text, color) {
  const c = S.ledCtx; c.fillStyle = '#05070c'; c.fillRect(0, 0, 2048, 64);
  c.font = 'italic 800 40px Saira Condensed, Arial Narrow, sans-serif'; c.textBaseline = 'middle';
  let x = 10, i = 0;
  while (x < 2048) { c.fillStyle = i++ % 2 ? color : '#e8f2ff'; const m = `${text}   ◆   `; c.fillText(m, x, 34); x += c.measureText(m).width; }
  S.ledTex.needsUpdate = true;
}

const imgCache = new Map();
function loadImg(url) {
  if (imgCache.has(url)) return imgCache.get(url);
  const p = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
  imgCache.set(url, p); return p;
}

async function paintVideoBoard(home, away, label) {
  const c = S.vbCtx, W = 512, H = 288;
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, home ? home.c : '#0b1a33'); g.addColorStop(0.5, '#05070c'); g.addColorStop(1, away ? away.c : '#0b1a33');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
  c.textAlign = 'center'; c.fillStyle = '#fff';
  if (home && away) {
    const [a, b] = await Promise.all([loadImg(crestURL(home, { wordmark: false })), loadImg(crestURL(away, { wordmark: false }))]);
    if (a) c.drawImage(a, 30, 50, 170, 170);
    if (b) c.drawImage(b, W - 200, 50, 170, 170);
    c.font = 'italic 800 64px Saira Condensed, Arial Narrow, sans-serif'; c.fillText('VS', W / 2, 160);
    c.font = '700 22px Saira Condensed, Arial Narrow, sans-serif'; c.fillStyle = '#cfe3ff'; c.fillText(label || 'TONIGHT', W / 2, 250);
  } else {
    c.font = 'italic 900 92px Saira Condensed, Arial Narrow, sans-serif'; c.fillText('CHEL', W / 2, 160);
    c.font = '700 26px Saira Condensed, Arial Narrow, sans-serif'; c.fillStyle = '#58c8ff'; c.fillText(label || 'SEASON 27', W / 2, 210);
  }
  S.vbTex.needsUpdate = true;
}

function recolorCrowd(palette) {
  const cols = palette.map(h => new THREE.Color(h));
  const a = S.crowd.geometry.attributes.color;
  for (let i = 0; i < S.crowdN; i++) {
    const r = Math.random();
    const c = r < 0.55 ? cols[0] : r < 0.8 ? cols[1] : r < 0.95 ? cols[2] : cols[3];
    const k = 0.35 + Math.random() * 0.4;
    a.setXYZ(i, c.r * k, c.g * k, c.b * k);
  }
  a.needsUpdate = true;
  S.crowdBase = Float32Array.from(a.array);
}

// ---------- lights ----------
function coneMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uInt: { value: 1 } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uInt; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float fade = pow(vY, 1.4); gl_FragColor = vec4(uColor, edge*fade*0.16*uInt); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false
  });
}

function buildLights() {
  const { scene } = S;
  S.hemi = new THREE.HemisphereLight(0x9cc4ff, 0x05070c, 0.28);
  scene.add(S.hemi);
  // Key spot on the subject.
  const key = new THREE.SpotLight(0xffffff, 2.2, 30, Math.PI / 9, 0.55, 1.2);
  key.position.set(-3.5, 8, 5.5); key.target.position.set(0, 0.9, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.camera.near = 4; key.shadow.camera.far = 20;
  scene.add(key, key.target); S.key = key;
  // Colored rim lights from behind.
  S.rimA = new THREE.SpotLight(0x58c8ff, 3.2, 26, Math.PI / 7, 0.6, 1.3); S.rimA.position.set(-6, 6, -6); S.rimA.target.position.set(0, 1.2, 0);
  S.rimB = new THREE.SpotLight(0xff3a5c, 3.2, 26, Math.PI / 7, 0.6, 1.3); S.rimB.position.set(6, 6, -6); S.rimB.target.position.set(0, 1.2, 0);
  scene.add(S.rimA, S.rimA.target, S.rimB, S.rimB.target);
  // Soft front fill.
  S.fill = new THREE.PointLight(0xdceaff, 1.36, 12, 2); S.fill.position.set(0.5, 1.8, 3.6); scene.add(S.fill);

  // Volumetric beams sweeping from the rafters.
  S.cones = [];
  const coneSpecs = [[-9, -10, 0.58, 'a'], [-3.5, -14, 0.0, 'b'], [3.5, -14, 0.3, 'a'], [9, -10, 0.85, 'b'], [0, -4, 0.15, 'w']];
  for (const [x, z, ph, kind] of coneSpecs) {
    const h = 24;
    const geo = new THREE.ConeGeometry(3.4, h, 40, 1, true);
    geo.translate(0, -h / 2, 0); // apex at origin, opens downward
    const m = new THREE.Mesh(geo, coneMaterial(kind === 'w' ? '#ffffff' : '#58c8ff'));
    m.position.set(x, 20, z); m.userData = { ph, kind, baseX: x }; m.renderOrder = 5;
    scene.add(m); S.cones.push(m);
    // glow sprite at the lamp head
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#cfe8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9, fog: false }));
    spr.scale.set(2.4, 2.4, 1); m.add(spr); m.userData.spr = spr;
  }
}

let _glow = null;
function glowTex() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'); const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  return (_glow = new THREE.CanvasTexture(cv));
}

function buildHaze() {
  const N = 700, pos = new Float32Array(N * 3), spd = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 26; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = (Math.random() - 0.7) * 22; spd[i] = 0.05 + Math.random() * 0.15; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  S.haze = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.09, map: glowTex(), color: '#bcd8ff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  S.hazeSpd = spd;
  S.scene.add(S.haze);
}

// ---------- actors ----------
function syncMirror() {
  // Copy every actor transform into its mirrored twin (reflection in the ice).
  const copy = (a, b) => {
    b.position.copy(a.position); b.rotation.copy(a.rotation); b.scale.copy(a.scale); b.visible = a.visible;
    for (let i = 0; i < a.children.length && i < b.children.length; i++) copy(a.children[i], b.children[i]);
  };
  for (let i = 0; i < S.actors.children.length; i++) copy(S.actors.children[i], S.mirror.children[i]);
  for (let i = 0; i < S.props.children.length; i++) copy(S.props.children[i], S.mirror.children[S.actors.children.length + i]);
}

function rebuildMirror() {
  S.mirror.clear();
  for (const a of [...S.actors.children, ...S.props.children]) {
    // Exclude gameplay state and its scene references from Object3D's JSON clone.
    const state=a.userData;
    a.userData={rigged:state.rigged};
    let m;
    try { m=a.clone(true); } finally { a.userData=state; }
    bindReflection(m);
    m.traverse(o => { o.castShadow = false; o.receiveShadow = false; if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = (o.material.opacity ?? 1) * 0.42; o.material.depthWrite = false; } });
    S.mirror.add(m);
  }
}

function pose(root, kind, seed = 0) {
  const u = root.userData;
  if(u.rigged){
    u.poseKind=({stand:'Idle',shoot:'Windup',celebrate:'Salute',ready:'Ready',skate:'Stride'})[kind]||'Ready';
    posePlayer(root,0,u.poseKind);
    return;
  }
  const L = u.legs, A = u.arms;
  root.userData.poseKind = kind; root.userData.seed = seed;
  // reset
  [...L, ...A].forEach(g => g.rotation.set(0, 0, 0));
  u.stick.rotation.set(0, 0, 0);
  if (kind === 'ready') { // athletic stance, stick on the ice
    L[0].rotation.x = -0.32; L[1].rotation.x = 0.22; L[0].rotation.z = 0.08; L[1].rotation.z = -0.08;
    A[0].rotation.x = -0.75; A[1].rotation.x = -0.45; A[0].rotation.z = 0.25; A[1].rotation.z = -0.2;
    u.stick.rotation.x = 0.55; u.stick.rotation.z = -0.15;
  } else if (kind === 'stand') { // relaxed, stick planted upright
    L[0].rotation.z = 0.05; L[1].rotation.z = -0.05;
    A[0].rotation.x = -0.25; A[1].rotation.x = -0.55; A[1].rotation.z = -0.15;
    u.stick.rotation.x = 0.12;
  } else if (kind === 'shoot') { // loading a slapper
    L[0].rotation.x = -0.55; L[1].rotation.x = 0.45;
    A[0].rotation.x = -2.2; A[1].rotation.x = -1.8; A[0].rotation.z = 0.5;
    u.stick.rotation.x = -1.4; u.stick.rotation.z = 0.7;
  } else if (kind === 'goalie') { // butterfly-ready
    L[0].rotation.z = 0.45; L[1].rotation.z = -0.45; L[0].rotation.x = -0.2; L[1].rotation.x = -0.2;
    A[0].rotation.x = -0.9; A[1].rotation.x = -0.9; A[0].rotation.z = 0.6; A[1].rotation.z = -0.6;
    u.stick.rotation.x = 0.4;
  } else if (kind === 'celebrate') {
    L[0].rotation.x = -0.4; L[1].rotation.x = 0.15;
    A[0].rotation.x = -2.9; A[0].rotation.z = 0.3; A[1].rotation.x = -0.6;
    u.stick.rotation.x = -2.4;
  }
  u.base = { L: L.map(g => g.rotation.clone()), A: A.map(g => g.rotation.clone()), s: u.stick.rotation.clone() };
}

function animateActors(dt) {
  const t = S.t;
  S.actors.children.forEach((r, i) => {
    const u = r.userData;
    if(u.rigged){
      if(u.rate!==0) posePlayer(r,dt*(u.rate??1),u.poseKind,4.5);
      r.rotation.y=(u.baseRy||0)+(u.spin?S.drag.yaw:Math.sin(t*.3+i)*.08);
      return;
    }
    if (!u || !u.base) return;
    const ph = t * 1.6 + i * 1.3 + (u.seed || 0);
    const br = Math.sin(ph) * 0.025;
    r.position.y = (u.baseY || 0) + Math.sin(ph) * 0.006;
    u.arms[0].rotation.x = u.base.A[0].x + br;
    u.arms[1].rotation.x = u.base.A[1].x - br * 0.7;
    u.legs[0].rotation.x = u.base.L[0].x + br * 0.4;
    u.stick.rotation.z = u.base.s.z + Math.sin(ph * 0.5) * 0.02;
    if (u.spin) r.rotation.y = (u.baseRy || 0) + S.drag.yaw;
    else r.rotation.y = (u.baseRy || 0) + Math.sin(t * 0.25 + i) * 0.06;
  });
  // trophy shimmer
  S.props.children.forEach(p => { if (p.userData.spinProp) p.rotation.y += dt * 0.35; });
}

/**
 * setLineup([{ team, info, x, z, ry, pose, goalie, custom, away, spin, scale }], props)
 * Rebuilds the posed models on the stage.
 */
export function setLineup(list = [], props = [], temporary = false) {
  if (!S) return;
  if(!temporary) disposeLineup();
  S.actors.clear(); S.props.clear();
  list.forEach((d, i) => {
    const r = createSkater(d.team, d.info || { name: '', num: '' }, !!d.goalie, d.custom || null, !!d.away);
    r.position.set(d.x || 0, 0, d.z || 0);
    r.userData.baseY = 0; r.userData.baseRy = d.ry || 0; r.userData.spin = !!d.spin;
    if (d.scale) r.scale.multiplyScalar(d.scale);
    pose(r, d.pose || (d.goalie ? 'goalie' : 'ready'), i * 0.7);
    if(d.clip && r.userData.rigged){
      r.userData.poseKind=previewClip(r,d.clip); r.userData.rate=d.rate;
      posePlayer(r,0,r.userData.poseKind,4.5);
    }
    r.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } });
    S.actors.add(r);
  });
  props.forEach(p => {
    const m = p.kind === 'trophy' ? makeTrophy() : p.kind === 'net' ? makeNet() : p.kind === 'pucks' ? makePucks() : null;
    if (!m) return;
    m.position.set(p.x || 0, 0, p.z || 0); m.rotation.y = p.ry || 0; if (p.scale) m.scale.setScalar(p.scale);
    S.props.add(m);
  });
  rebuildMirror();
}

function disposeLineup(){
  for(const actor of S.actors.children) releasePlayer(actor);
  for(const mirror of S.mirror.children) releasePlayer(mirror,true);
}

function makeTrophy() {
  const g = new THREE.Group();
  const silver = new THREE.MeshStandardMaterial({ color: '#e9eef4', metalness: 0.45, roughness: 0.22, emissive: '#1a2230' });
  const dark = new THREE.MeshStandardMaterial({ color: '#141a22', metalness: 0.4, roughness: 0.5 });
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(0.62, 0.7, 0.5, 48), dark, 0.25);           // plinth
  add(new THREE.CylinderGeometry(0.5, 0.58, 0.32, 48), silver, 0.66);
  add(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 48), silver, 0.97);
  add(new THREE.CylinderGeometry(0.34, 0.42, 0.28, 48), silver, 1.26);
  add(new THREE.CylinderGeometry(0.1, 0.16, 0.45, 32), silver, 1.62);          // stem
  const bowl = add(new THREE.SphereGeometry(0.42, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), silver, 2.0);
  bowl.rotation.x = Math.PI; bowl.scale.y = 0.6;
  add(new THREE.TorusGeometry(0.42, 0.03, 12, 48), silver, 2.0).rotation.x = Math.PI / 2;
  for (const y of [0.52, 0.82, 1.12]) add(new THREE.TorusGeometry(y < 0.6 ? 0.58 : y < 0.9 ? 0.5 : 0.42, 0.012, 8, 48), dark, y).rotation.x = Math.PI / 2;
  g.userData.spinProp = true;
  return g;
}

function makeNet() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: '#c8202f', roughness: 0.35, metalness: 0.3 });
  const white = new THREE.MeshBasicMaterial({ color: '#e8eef5', wireframe: true, transparent: true, opacity: 0.5 });
  const post = (x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.22, 12), red); p.position.set(x, 0.61, 0); p.castShadow = true; g.add(p); };
  post(-0.915); post(0.915);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.86, 12), red); bar.rotation.z = Math.PI / 2; bar.position.y = 1.22; g.add(bar);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.83, 1.2, 1.0, 10, 6, 5), white); mesh.position.set(0, 0.6, -0.5); g.add(mesh);
  return g;
}

function makePucks() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#0b0c0f', roughness: 0.6 });
  for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.025, 20), m); p.position.set((i % 3) * 0.18 - 0.18, 0.013, Math.floor(i / 3) * 0.16); p.castShadow = true; g.add(p); }
  return g;
}

// ---------- mood / camera ----------
export function setShot(name, instant = false) {
  if (!S) return;
  const sh = SHOTS[name] || SHOTS.home;
  const to = { pos: new THREE.Vector3(...sh.pos), tgt: new THREE.Vector3(...sh.tgt), fov: sh.fov, exposure: sh.exposure, cones: sh.cones };
  if (instant) { Object.assign(S.cur, { pos: to.pos.clone(), tgt: to.tgt.clone(), fov: to.fov, exposure: to.exposure, cones: to.cones }); S.tw = 1; S.from = null; return; }
  S.from = { pos: S.cur.pos.clone(), tgt: S.cur.tgt.clone(), fov: S.cur.fov, exposure: S.cur.exposure, cones: S.cur.cones };
  S.to = to; S.tw = 0;
  S.drag.yaw = 0;
}

export function setMood({ a, b, led, board } = {}) {
  if (!S) return;
  if (a) S.accentTo.set(a);
  if (b) S.accent2To.set(b);
  if (led) paintLED(led, a || '#58c8ff');
  if (board) paintVideoBoard(board.home || null, board.away || null, board.label);
  if (a && b) recolorCrowd(['#121a28', a, b, '#ffffff']);
}

export function enableDrag(on) { if (S) { S.drag.on = on; S.drag.yaw = 0; } }

function bindDrag() {
  const el = S.renderer.domElement;
  // The canvas sits behind the UI; drag is captured on the stage hit-area provided by the UI.
  window.addEventListener('pointerdown', e => {
    if (!S.drag.on || !e.target.closest || !e.target.closest('[data-stage-drag]')) return;
    S.drag.active = true; S.drag.x = e.clientX;
  });
  window.addEventListener('pointermove', e => {
    if (!S.drag.active) return;
    S.drag.vel = (e.clientX - S.drag.x) * 0.012; S.drag.yaw += S.drag.vel; S.drag.x = e.clientX;
  });
  window.addEventListener('pointerup', () => (S.drag.active = false));
  el.style.touchAction = 'none';
}
function previewClip(actor,mode){
  if(actor.scale.x>=0)return mode;
  return mode==='CrossLeft'?'CrossRight':mode==='CrossRight'?'CrossLeft':mode;
}
export function previewMotion(mode,rate){
  const actor=S?.actors.children[0];
  if(!actor?.userData.rigged)return;
  const u=actor.userData;
  mode=previewClip(actor,mode); u.poseKind=mode; u.rate=rate;
  if(rate===0 && u.motion!==mode)posePlayer(actor,0,mode,4.5);
}

export function nudgeYaw(d) { if (S) S.drag.yaw += d; }

function tick(dt) {
  S.t += dt;
  const t = S.t;
  // camera tween
  if (S.from && S.tw < 1) {
    S.tw = Math.min(1, S.tw + dt / S.twDur);
    const k = ease(S.tw);
    S.cur.pos.lerpVectors(S.from.pos, S.to.pos, k);
    S.cur.tgt.lerpVectors(S.from.tgt, S.to.tgt, k);
    S.cur.fov = lerp(S.from.fov, S.to.fov, k);
    S.cur.exposure = lerp(S.from.exposure, S.to.exposure, k);
    S.cur.cones = lerp(S.from.cones, S.to.cones, k);
  }
  // handheld drift + mouse parallax
  const dx = Math.sin(t * 0.21) * 0.18 + S.mouse.x * 0.35;
  const dy = Math.sin(t * 0.17 + 1) * 0.06 - S.mouse.y * 0.12;
  S.camera.position.set(S.cur.pos.x + dx, S.cur.pos.y + dy, S.cur.pos.z + Math.sin(t * 0.13) * 0.12);
  S.camera.lookAt(S.cur.tgt.x + dx * 0.25, S.cur.tgt.y, S.cur.tgt.z);
  if (Math.abs(S.camera.fov - S.cur.fov) > 0.01) { S.camera.fov = S.cur.fov; S.camera.updateProjectionMatrix(); }
  S.renderer.toneMappingExposure = S.cur.exposure;

  // accent colors ease toward targets
  S.accent.lerp(S.accentTo, Math.min(1, dt * 2.5));
  S.accent2.lerp(S.accent2To, Math.min(1, dt * 2.5));
  S.rimA.color.copy(S.accent).lerp(new THREE.Color('#a6dcff'), .43); S.rimB.color.copy(S.accent2);
  S.halo.material.color.copy(S.accent);
  S.ringMat.color.copy(S.accent).multiplyScalar(0.35);
  S.hemi.color.copy(S.accent).lerp(new THREE.Color('#ffffff'), 0.6);

  // sweeping beams
  S.cones.forEach((c, i) => {
    const u = c.userData;
    const sw = Math.sin(t * 0.32 + u.ph * 6.28);
    c.rotation.z = sw * 0.32; c.rotation.x = Math.cos(t * 0.27 + u.ph * 4) * 0.14 + 0.05;
    const col = u.kind === 'a' ? S.accent : u.kind === 'b' ? S.accent2 : new THREE.Color('#ffffff');
    c.material.uniforms.uColor.value.copy(col);
    c.material.uniforms.uInt.value = S.cur.cones * (u.kind === 'w' ? 0.55 : 1) * (0.75 + 0.25 * Math.sin(t * 0.9 + i));
    u.spr.material.color.copy(col).lerp(new THREE.Color('#ffffff'), 0.5);
  });

  // haze drift
  if (S.haze.visible) {
    const p = S.haze.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + S.hazeSpd[i] * dt; if (y > 9) y = 0;
      p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.05);
    }
    p.needsUpdate = true;
  }
  // crowd twinkle (camera flashes / phone lights)
  if (S.quality !== 'low' && Math.random() < 0.6) {
    const a = S.crowd.geometry.attributes.color, base = S.crowdBase;
    for (let k = 0; k < 14; k++) {
      const i = (Math.random() * S.crowdN) | 0;
      const flash = Math.random() < 0.08;
      a.setXYZ(i, flash ? 3 : base[i * 3] * 1.8, flash ? 3 : base[i * 3 + 1] * 1.8, flash ? 3 : base[i * 3 + 2] * 1.8);
      const j = (Math.random() * S.crowdN) | 0;
      a.setXYZ(j, base[j * 3], base[j * 3 + 1], base[j * 3 + 2]);
    }
    a.needsUpdate = true;
  }
  S.ledTex.offset.x = (S.ledTex.offset.x + dt * 0.02) % 1;
  S.videoBoard.rotation.y += dt * 0.05;

  // key light breathes slightly
  S.key.intensity = 2.1 + Math.sin(t * 0.7) * 0.08;
  animateActors(dt);
  syncMirror();
}

/** Render the current stage into an image (used for mode artwork). Returns a data URL. */
export function captureArt(w, h, shotName, lineup, props, mood) {
  if (!S) return null;
  const save = { pos: S.cur.pos.clone(), tgt: S.cur.tgt.clone(), fov: S.cur.fov, exp: S.cur.exposure, cones: S.cur.cones };
  const actors = [...S.actors.children], prs = [...S.props.children], mir = [...S.mirror.children];
  const acc = S.accent.clone(), acc2 = S.accent2.clone();
  setLineup(lineup, props, true);
  if (mood) { S.accent.set(mood.a); S.accent2.set(mood.b); S.accentTo.copy(S.accent); S.accent2To.copy(S.accent2); }
  setShot(shotName, true);
  const prevRunning = S.running; S.running = false;
  tick(0.0001);
  const r = S.renderer, size = new THREE.Vector2(); r.getSize(size);
  const pr = r.getPixelRatio();
  r.setPixelRatio(1); r.setSize(w, h, false);
  S.camera.aspect = w / h; S.camera.updateProjectionMatrix();
  r.render(S.scene, S.camera);
  const url = r.domElement.toDataURL('image/jpeg', 0.86);
  // restore
  r.setPixelRatio(pr); r.setSize(size.x, size.y, false);
  S.camera.aspect = size.x / size.y; S.camera.updateProjectionMatrix();
  disposeLineup();
  S.actors.clear(); S.props.clear(); S.mirror.clear();
  actors.forEach(a => S.actors.add(a)); prs.forEach(p => S.props.add(p)); mir.forEach(m => S.mirror.add(m));
  S.accent.copy(acc); S.accent2.copy(acc2);
  Object.assign(S.cur, { pos: save.pos, tgt: save.tgt, fov: save.fov, exposure: save.exp, cones: save.cones });
  S.running = prevRunning;
  return url;
}

export const stageReady = () => !!S;

