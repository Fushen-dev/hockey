import { lightIce, buildBowl, audienceMaterial } from './arena-show.js';
import { fitSkater } from './skater.js';
import skateData from '../assets/skate.js';

let skateGeometry;
function equipSkate(leg, boot, height) {
  if (!skateGeometry) {
    skateGeometry = Object.values(skateData).map(vertices => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geo.computeVertexNormals();
      return geo;
    });
  }
  const materials = [boot, mat('#e6edf6', .52), mat('#9aafc6', .26, .56)];
  skateGeometry.forEach((geo, i) => {
    addMesh(leg, geo, materials[i], 0, -height, 0, i === 0).name = 'Skate-' + i;
  });
}
import { STICK_MODELS } from './data.js';

export let engine = null;

export const mat = (c, r = 0.65, m = 0.05) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

export function addMesh(parent, geo, m, x, y, z, cast = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = cast;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

export function addBox(parent, w, h, d, m, x, y, z, cast = true) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), m, x, y, z, cast);
}

export function initEngine() {
  if (engine) return engine;
  if (typeof THREE === 'undefined') return null;

  const container = document.getElementById('game3d');
  engine = { scene: new THREE.Scene() };
  engine.scene.background = new THREE.Color('#091426');
  engine.scene.fog = new THREE.Fog('#091426', 48, 98);
  engine.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 160);
  engine.renderer = new THREE.WebGLRenderer({ antialias: true });
  engine.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  engine.renderer.shadowMap.enabled = true;
  engine.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  engine.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  engine.renderer.toneMappingExposure = 1.0;
  container.append(engine.renderer.domElement);

  // Arena Lighting
  engine.hemi = new THREE.HemisphereLight(0xeef7ff, 0x1d2b44, 0.95);
  engine.scene.add(engine.hemi);
  const mainLight = new THREE.DirectionalLight(0xffffff, 1.1);
  mainLight.position.set(-8, 24, 15);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);
  mainLight.shadow.camera.left = -24;
  mainLight.shadow.camera.right = 24;
  mainLight.shadow.camera.top = 21;
  mainLight.shadow.camera.bottom = -21;
  mainLight.shadow.bias = -0.00012;
  mainLight.shadow.normalBias = 0.024;
  engine.scene.add(mainLight);
  engine.mainLight = mainLight;

  const rimLight = new THREE.DirectionalLight(0x88ccff, 0.65);
  rimLight.position.set(10, 18, -15);
  engine.scene.add(rimLight);
  engine.rimLight = rimLight;

  // Arena entrance lighting: animated moving-color beams and roofline strobes.
  engine.entranceLights = [];
  engine.beams = [];
  for (const [x, z, color] of [[-15, -8, 0x39aaff], [15, -8, 0xff3158], [-15, 8, 0xffd34d], [15, 8, 0x7b5cff], [0, -10, 0xffffff], [0, 10, 0xffffff]]) {
    const spot = new THREE.SpotLight(color, 0, 44, Math.PI / 6, 0.6, 1.2);
    spot.position.set(x, 14, z);
    spot.target.position.set(x * 0.45, 0, z * 0.35);
    engine.scene.add(spot, spot.target);
    engine.entranceLights.push(spot);
    // visible volumetric-style cone from the lamp to the ice (additive, shown only in the pregame show)
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -7, 0); // apex at origin, opens downward
    cone.visible = false;
    engine.scene.add(cone);
    engine.beams.push({ cone, spot });
  }
  engine.iceWash = new THREE.PointLight(0x58c8ff, 0, 24, 2);
  engine.iceWash.position.set(0, 8, 0);
  engine.scene.add(engine.iceWash);

  // Rink floor: one canvas texture carries every marking (see paintIce)
  const iceCan = document.createElement('canvas');
  iceCan.width = 2048; iceCan.height = 1024;
  engine.iceCtx = iceCan.getContext('2d');
  engine.iceTex = new THREE.CanvasTexture(iceCan);
  engine.iceTex.anisotropy = engine.renderer.capabilities.getMaxAnisotropy();
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(39.6, 19.8), new THREE.MeshStandardMaterial({ map: engine.iceTex, roughness: 0.34, metalness: 0.035 }));
  ice.rotation.x = -Math.PI / 2; ice.position.y = 0.002; ice.receiveShadow = true;
  engine.house = lightIce(ice.material);
  engine.scene.add(ice);
  addBox(engine.scene, 40.2, 0.2, 20.4, mat('#9fc3d6', 0.5), 0, -0.11, 0, false);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 120), mat('#070d1a', 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.22; engine.scene.add(floor);
  paintIce(null, null);

  // Dasher-board advertising strips
  const adCan = document.createElement('canvas'); adCan.width = 2048; adCan.height = 64;
  const ac = adCan.getContext('2d');
  ac.fillStyle = '#0b1e44'; ac.fillRect(0, 0, 2048, 64);
  ac.fillStyle = '#ffffff'; ac.textBaseline = 'middle'; ac.font = 'italic 800 40px Barlow Condensed, Arial Narrow, sans-serif';
  for (let i = 0; i < 4; i++) ac.fillText('CHEL 27  \u00b7  CONTINENTAL ICE LEAGUE  \u00b7  ', 12 + i * 512, 34);
  engine.adCtx = ac; engine.adTex = new THREE.CanvasTexture(adCan);
  const adMat = new THREE.MeshBasicMaterial({ map: engine.adTex });
  for (const [w, x, z, ry] of [[39.4, 0, -9.78, 0], [39.4, 0, 9.78, Math.PI], [19.4, -19.68, 0, Math.PI / 2], [19.4, 19.68, 0, -Math.PI / 2]]) {
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.6), adMat);
    ad.position.set(x, 0.5, z); ad.rotation.y = ry; engine.scene.add(ad);
  }

  // Dasher Boards, Kickplate & Plexiglass
  const boardMat = mat('#f5f8fc', 0.4);
  const kickMat = mat('#f2c324', 0.5);
  engine.kickMat = kickMat;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcceeff,
    transparent: true,
    opacity: 0.095,
    depthWrite: false,
    roughness: 0.1
  });

  for (const z of [-9.9, 9.9]) {
    addBox(engine.scene, 39.8, 0.95, 0.22, boardMat, 0, 0.47, z, true);
    addBox(engine.scene, 39.6, 0.18, 0.24, kickMat, 0, 0.09, z, false);
    addBox(engine.scene, 39.6, 1.25, 0.05, glassMat, 0, 1.55, z, false);
  }
  for (const x of [-19.8, 19.8]) {
    addBox(engine.scene, 0.22, 0.95, 19.8, boardMat, x, 0.47, 0, true);
    addBox(engine.scene, 0.24, 0.18, 19.6, kickMat, x, 0.09, 0, false);
    addBox(engine.scene, 0.05, 1.25, 19.6, glassMat, x, 1.55, 0, false);
  }

  // 3D Goal Cages & Goal Lights
  engine.goalLights = [];
  for (const side of [-1, 1]) {
    const gx = side * 17.45;
    const g = new THREE.Group();
    g.position.set(gx, 0, 0);
    engine.scene.add(g);

    const postMat = mat('#d72d3b', 0.3, 0.2);
    const netMat = new THREE.MeshStandardMaterial({
      color: '#e8eef5',
      roughness: 0.8,
      transparent: true,
      opacity: 0.55,
      wireframe: true
    });

    addMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.05, 10), postMat, 0, 0.52, -0.92);
    addMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.05, 10), postMat, 0, 0.52, 0.92);
    const bar = addMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.88, 10), postMat, 0, 1.04, 0);
    bar.rotation.x = Math.PI / 2;
    addBox(g, 0.75, 1.0, 1.8, netMat, side * 0.4, 0.51, 0, false);

    const gl = addMesh(
      engine.scene,
      new THREE.SphereGeometry(0.22, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#330000' }),
      side * 18.6,
      1.2,
      0,
      false
    );
    engine.goalLights.push(gl);
  }

  // Stepped seating bowl with spectators on every row
  const seatMat = engine.seatMat = mat('#16264a', 0.9);
  const cPos = [], cBaseY = [], cRoll = [];
  const ROWS = 11;
  const addPeople = (x, y, z) => { if (Math.random() < 0.96) { cPos.push(x, y, z); cBaseY.push(y); cRoll.push(Math.random()); } };
  for (const sg of [-1, 1]) {
    for (let r = 0; r < ROWS; r++) {
      const top = 0.9 + r * 0.62, h = top + 0.3;
      const zz = sg * (11.0 + r * 0.95), xx = sg * (21.4 + r * 0.95);
      addBox(engine.scene, 56, h, 0.95, seatMat, 0, top - h / 2, zz, false);
      addBox(engine.scene, 0.95, h, 22, seatMat, xx, top - h / 2, 0, false);
      for (let x = -26; x <= 26; x += 0.54) addPeople(x, top + 0.41 + Math.random() * 0.14, zz);
      for (let z = -10.4; z <= 10.4; z += 0.54) addPeople(xx, top + 0.41 + Math.random() * 0.14, z);
    }
    addBox(engine.scene, 60, 14, 0.5, seatMat, 0, 5, sg * 23.5, false);
    addBox(engine.scene, 0.5, 14, 50, seatMat, sg * 33, 5, 0, false);
  }
  const crowdGeo = new THREE.BufferGeometry();
  crowdGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
  crowdGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(cPos.length).fill(1), 3));
  engine.crowdBaseY = cBaseY;
  engine.crowdRoll = cRoll;
  engine.crowdPoints = new THREE.Points(crowdGeo, audienceMaterial());
  engine.scene.add(engine.crowdPoints);
  recolorCrowd('#FF4C00', '#C8102E');

  // Center-Ice Overhead Jumbotron
  buildBowl(engine);
  const jumbo = engine.jumbo = new THREE.Group();
  jumbo.position.set(0, 9.6, 0);
  engine.scene.add(jumbo);
  addBox(jumbo, 5.2, 2.2, 5.2, mat('#0b1324', 0.4, 0.5), 0, 0, 0, false);
  addBox(jumbo, 5.5, 0.22, 5.5, mat('#58c8ff', 0.2, 0.6), 0, 1.15, 0, false);
  addBox(jumbo, 5.5, 0.22, 5.5, mat('#ffc82e', 0.2, 0.6), 0, -1.15, 0, false);

  const jCan = document.createElement('canvas');
  jCan.width = 512;
  jCan.height = 256;
  engine.jumboCtx = jCan.getContext('2d');
  engine.jumboTex = new THREE.CanvasTexture(jCan);
  const scrMat = new THREE.MeshBasicMaterial({ map: engine.jumboTex });

  for (const [rx, rz, ry] of [
    [0, 2.62, 0],
    [0, -2.62, Math.PI],
    [2.62, 0, Math.PI / 2],
    [-2.62, 0, -Math.PI / 2]
  ]) {
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.9), scrMat);
    scr.position.set(rx, 0, rz);
    scr.rotation.y = ry;
    jumbo.add(scr);
  }

  resizeEngine();
  window.addEventListener('resize', resizeEngine);
  return engine;
}

export function resizeEngine() {
  if (!engine) return;
  const el = document.getElementById('game3d');
  const w = el.clientWidth || 800;
  const h = el.clientHeight || 450;
  engine.camera.aspect = w / h;
  engine.camera.updateProjectionMatrix();
  engine.renderer.setSize(w, h, false);
}

// Player model (shared by gameplay and every menu preview).
// Pivot groups (userData.legs / arms / stick) and their rest positions are the animation contract
// used by gameplay.js — geometry inside them can change freely.
const _lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const _lumHex = h => (parseInt(h.slice(1, 3), 16) * 0.299 + parseInt(h.slice(3, 5), 16) * 0.587 + parseInt(h.slice(5, 7), 16) * 0.114) / 255;
function _crestTex(label, bg, fg) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = fg; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
  x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'italic 800 46px Saira Condensed, Arial Narrow, Arial, sans-serif'; x.fillText(String(label || '').slice(0, 3), 64, 68);
  return new THREE.CanvasTexture(cv);
}

export function createSkater(team, info, goalie = false, custom = null, away = false) {
  const root = new THREE.Group();
  if (engine) engine.scene.add(root);

  if (!goalie && fitSkater(root,team,info,custom,away)) {
    Object.assign(root.userData, {
      goalie, team, info, vel:new THREE.Vector3(), stamina:100, downTimer:0, pokeTimer:0,
      dekeTimer:0, checkTimer:0, shotAnim:0, saveTimer:0, pickupCd:0, aiCd:0, penTimer:0, gameObject:true
    });
    return root;
  }

  const jcol = custom && custom.jersey ? custom.jersey : away ? (team.awayJersey || '#f2f5f8') : team.c;
  const tcol = away ? team.c : team.d;
  const jersey = mat(jcol, 0.62);
  const trim = mat(tcol, 0.55);
  const stripe2 = mat(_lumHex(jcol) > 0.7 ? team.d : '#f2f5f8', 0.55);
  const dark = mat('#121822', 0.55);
  const pantsCol = custom && custom.pants ? custom.pants : _lumHex(team.d) < 0.3 ? team.d : '#141b28';
  const pants = mat(pantsCol, 0.6);
  const white = mat('#eef2f6', 0.45);
  const skin = mat(custom && custom.skin ? custom.skin : info && info.skin ? info.skin : '#c99474', 0.7);
  const helmCol = goalie ? '#eef2f6' : custom && custom.helm ? custom.helm : away ? team.c : team.d;
  const helmet = mat(helmCol, 0.32, 0.15);
  const gloveColor = custom ? (custom.gear === 'black' ? '#15181c' : custom.gear === 'white' ? '#f1f5f9' : tcol) : tcol;
  const gloveMat = mat(gloveColor, 0.5);
  const cuffMat = mat(_lumHex(gloveColor) > 0.6 ? team.c : '#f1f5f9', 0.5);
  const visorMat = new THREE.MeshStandardMaterial({ color: custom ? custom.visor : '#9edcf4', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22 });
  const skateMat = custom && custom.gear === 'white' ? white : custom && custom.skates ? mat(custom.skates, 0.4, 0.15) : mat('#101318', 0.35, 0.2);
  const stickSpec = custom && STICK_MODELS[custom.stick] ? STICK_MODELS[custom.stick] : null;
  const stickMat = mat(stickSpec ? stickSpec.shaft : '#2f353d', 0.35, 0.25);
  const bladeMat = mat(stickSpec ? stickSpec.blade : '#1b1f26', 0.4, 0.2);
  const tapeMat = mat(custom ? custom.tape : '#111111', 0.8);
  const W = goalie ? 1.14 : 1;

  // Shared procedural equipment detailing for both the menu stage and match engine.
  const seam = mat('#252b35', 0.85);
  const fabric = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0,0,64,64); x.fillStyle = '#aaa'; for(let y=0;y<64;y+=4) for(let i=0;i<64;i+=4) x.fillRect(i+(y%8?1:0),y,2,1); return c; })());
  fabric.wrapS = fabric.wrapT = THREE.RepeatWrapping; fabric.repeat.set(12, 8);
  jersey.bumpMap = fabric; jersey.bumpScale = 0.012;
  // ---- legs (pivot at hip) ----
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * (goalie ? 0.17 : 0.13), 0.86, 0);
    root.add(leg);
    if (goalie) {
      const pad = addBox(leg, 0.25, 0.66, 0.22, white, 0, -0.5, 0.05);
      addBox(leg, 0.255, 0.05, 0.225, trim, 0, -0.33, 0.05, false);
      addBox(leg, 0.255, 0.05, 0.225, trim, 0, -0.62, 0.05, false);
      addBox(leg, 0.27, 0.12, 0.2, pants, 0, -0.08, 0);
      pad.scale.z = 1;
    } else {
      addMesh(leg, new THREE.CylinderGeometry(0.145, 0.125, 0.3, 14), pants, 0, -0.17, 0);          // pant shell
      addMesh(leg, new THREE.CylinderGeometry(0.148, 0.148, 0.035, 14), trim, 0, -0.27, 0, false); // pant stripe
      addMesh(leg, new THREE.CylinderGeometry(0.085, 0.072, 0.4, 12), jersey, 0, -0.5, 0);          // sock over shin
      addMesh(leg, new THREE.CylinderGeometry(0.087, 0.086, 0.04, 12), trim, 0, -0.42, 0, false);   // sock stripes
      addMesh(leg, new THREE.CylinderGeometry(0.084, 0.083, 0.025, 12), stripe2, 0, -0.465, 0, false);
      addMesh(leg, new THREE.SphereGeometry(0.09, 10, 8), pants, 0, -0.31, 0.03, false).scale.set(1, 0.8, 0.9); // knee
    }
    // skate
    equipSkate(leg, skateMat, 0.86);
    if (goalie) for (let i=0;i<3;i++) addBox(leg, 0.258, 0.012, 0.012, seam, 0, -0.42-i*0.12, 0.164, false);
    legs.push(leg);
  }

  // ---- torso ----
  addMesh(root, _lathe([[0.0, 0.74], [0.21, 0.75], [0.25, 0.82], [0.265, 0.92], [0.25, 1.0], [0.0, 1.0]]), pants, 0, 0, 0).scale.set(W, 1, 0.74); // girdle
  addMesh(root, new THREE.CylinderGeometry(0.255, 0.255, 0.03, 28, 1, true), trim, 0, 0.88, 0, false).scale.set(W * 1.04, 1, 0.77);
  const torsoPts = goalie
    ? [[0.0, 0.92], [0.29, 0.93], [0.32, 1.05], [0.34, 1.22], [0.38, 1.38], [0.39, 1.47], [0.33, 1.56], [0.17, 1.61], [0.0, 1.62]]
    : [[0.0, 0.9], [0.265, 0.91], [0.28, 1.02], [0.29, 1.18], [0.32, 1.33], [0.34, 1.43], [0.3, 1.52], [0.16, 1.58], [0.0, 1.6]];
  addMesh(root, _lathe(torsoPts, 32), jersey, 0, 0, 0).scale.set(W, 1, 0.7);
  // hem stripes
  addMesh(root, new THREE.CylinderGeometry(0.284, 0.282, 0.06, 32, 1, true), trim, 0, 1.0, 0, false).scale.set(W * 1.01, 1, 0.71);
  addMesh(root, new THREE.CylinderGeometry(0.287, 0.285, 0.025, 32, 1, true), stripe2, 0, 1.055, 0, false).scale.set(W * 1.01, 1, 0.71);
  // shoulder yoke
  addMesh(root, _lathe([[0.336, 1.42], [0.345, 1.45], [0.305, 1.53], [0.165, 1.59], [0.0, 1.61]], 32), trim, 0, 0.004, 0, false).scale.set(W * 1.01, 1, 0.71);
  // chest crest + back name/number
  {
    // Match the jersey profile so the badge and back number stay on the fabric.
    function jerseyPatch(size, center) {
      const patch = new THREE.PlaneGeometry(size, size, 12, 12);
      const pos = patch.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = center + pos.getY(i);
        const j = torsoPts.findIndex(p => p[1] >= y);
        const [r0,y0] = torsoPts[j-1], [r1,y1] = torsoPts[j];
        const r = r0 + (r1-r0)*(y-y0)/(y1-y0);
        const angle = pos.getX(i)/(W*r);
        pos.setXYZ(i, W*r*Math.sin(angle), y, .7*r*Math.cos(angle)+.006);
      }
      patch.computeVertexNormals();
      return patch;
    }
    const badgeColor = away ? jcol : tcol;
    const fg = _lumHex(badgeColor) > .55 ? '#07182c' : '#ffffff';
    const crest = new THREE.Mesh(jerseyPatch(.27, 1.23), new THREE.MeshStandardMaterial({ map: _crestTex(team.a, away ? jcol : tcol, fg), transparent: true, roughness: 0.6 }));
    root.add(crest);
    const L = _lumHex(jcol);
    const nc = document.createElement('canvas'); nc.width = nc.height = 128;
    const x = nc.getContext('2d'); x.textAlign = 'center'; x.fillStyle = L > 0.6 ? tcol : '#ffffff';
    x.font = '800 24px Saira Condensed, Arial Narrow, Arial, sans-serif';
    x.fillText(String(info.name || '').trim().split(/\s+/).pop().toUpperCase().slice(0, 12), 64, 24);
    x.font = '800 86px Saira Condensed, Arial Narrow, Arial, sans-serif'; x.lineWidth = 6; x.strokeStyle = L > 0.6 ? '#ffffff' : tcol; x.strokeText(String(info.num), 64, 110); x.fillText(String(info.num), 64, 110);
    const tag = new THREE.Mesh(jerseyPatch(.36, 1.24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(nc), transparent: true }));
    tag.rotation.y = Math.PI; root.add(tag);
  }
  // neck, head, helmet
  addMesh(root, new THREE.CylinderGeometry(0.075, 0.085, 0.1, 12), skin, 0, 1.62, 0);
  addMesh(root, new THREE.CylinderGeometry(0.095, 0.1, 0.05, 14), dark, 0, 1.6, 0, false); // neck guard
  addMesh(root, new THREE.SphereGeometry(0.125, 16, 12), skin, 0, 1.74, 0.01).scale.set(0.92, 1.08, 1);
  if (goalie) {
    addMesh(root, new THREE.SphereGeometry(0.16, 16, 12), helmet, 0, 1.75, 0).scale.set(0.95, 1.1, 1.08);
    const cage = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 6, Math.PI / 2 - 0.9, 1.8, 0.95, 1.2), new THREE.MeshBasicMaterial({ color: '#1a1d22', wireframe: true }));
    cage.position.set(0, 1.74, 0.04); cage.rotation.y = Math.PI / 2 - Math.PI / 2; root.add(cage);
    addBox(root, 0.2, 0.14, 0.05, white, 0, 1.6, 0.11, false); // throat guard
  } else {
    const h = addMesh(root, new THREE.SphereGeometry(0.152, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.47), helmet, 0, 1.75, -0.005);
    h.scale.set(0.98, 1.0, 1.14);
    for (const s of [-1, 1]) addBox(root, 0.03, 0.08, 0.09, helmet, s * 0.14, 1.72, 0.0, false); // ear guards
    addBox(root, 0.2, 0.02, 0.05, helmet, 0, 1.77, 0.14, false); // brim
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.075, 18, 1, true, -1.05, 2.1), visorMat);
    visor.position.set(0, 1.725, 0.005); visor.scale.z = 1.12; root.add(visor);
    for (const s of [-1,1]) {
      addMesh(root, new THREE.SphereGeometry(0.017, 10, 8), white, s*0.047, 1.735, 0.121, false).scale.set(1.15,0.6,0.35);
      addMesh(root, new THREE.SphereGeometry(0.009, 8, 6), seam, s*0.047, 1.735, 0.128, false);
      addBox(root, 0.012, 0.075, 0.012, dark, s*0.115, 1.665, 0.045, false);
    }
    addMesh(root, new THREE.SphereGeometry(0.026, 10, 8), skin, 0, 1.704, 0.128, false).scale.set(0.7,1.1,0.8);
    if (custom) { // hair under the helmet + facial hair (Create-a-Player)
      const hairMat = mat(custom.hairColor || '#3b2a1e', 0.9);
      const hair = custom.hair || 'short';
      if (hair === 'short') addMesh(root, new THREE.SphereGeometry(0.135, 12, 8), hairMat, 0, 1.69, -0.06, false).scale.set(1, 0.45, 0.85);
      if (hair === 'flow' || hair === 'long') addMesh(root, new THREE.SphereGeometry(0.15, 12, 8), hairMat, 0, hair === 'long' ? 1.6 : 1.65, -0.14, false).scale.set(0.85, hair === 'long' ? 1.0 : 0.6, 0.5);
      if (hair === 'curly') for (const s2 of [-1, 0, 1]) addMesh(root, new THREE.SphereGeometry(0.055, 8, 6), hairMat, s2 * 0.1, 1.66, -0.13, false);
      const beard = custom.beard || 'none';
      if (beard !== 'none') {
        const bm = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 10, Math.PI / 2 - 1.3, 2.6, Math.PI * 0.52, Math.PI * 0.4), beard === 'stubble' ? Object.assign(mat(custom.hairColor || '#3b2a1e', 1), { transparent: true, opacity: 0.5 }) : hairMat);
        bm.position.set(0, 1.735, 0.012); bm.rotation.y = Math.PI / 2 - Math.PI / 2;
        bm.scale.set(0.94, beard === 'full' ? 1.2 : 1.1, 1.04);
        if (beard === 'goatee') { bm.geometry = new THREE.SphereGeometry(0.128, 10, 8, Math.PI / 2 - 0.45, 0.9, Math.PI * 0.62, Math.PI * 0.3); }
        root.add(bm);
      }
    }
  }

  // ---- arms (pivot at shoulder) ----
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * (goalie ? 0.39 : 0.33), 1.43, 0);
    root.add(arm);
    addMesh(arm, new THREE.SphereGeometry(0.1, 12, 10), jersey, 0, -0.02, 0).scale.set(1, 0.9, 0.95);       // shoulder cap
    addMesh(arm, new THREE.CylinderGeometry(0.098, 0.085, 0.36, 12), jersey, 0, -0.18, 0);               // sleeve
    addMesh(arm, new THREE.CylinderGeometry(0.087, 0.087, 0.045, 12), trim, 0, -0.25, 0, false);           // sleeve stripe
    addMesh(arm, new THREE.CylinderGeometry(0.083, 0.083, 0.02, 12), stripe2, 0, -0.285, 0, false);
    addMesh(arm, new THREE.CylinderGeometry(0.075, 0.07, 0.08, 12), cuffMat, 0, -0.37, 0.01, false);        // glove cuff
    if (goalie && s < 0) { // catching glove
      const g = addMesh(arm, new THREE.CylinderGeometry(0.15, 0.13, 0.07, 18), gloveMat, 0, -0.46, 0.06);
      g.rotation.x = Math.PI / 2; addMesh(arm, new THREE.TorusGeometry(0.15, 0.02, 6, 18), white, 0, -0.46, 0.1, false);
    } else if (goalie) { // blocker
      addBox(arm, 0.09, 0.26, 0.18, white, 0.06, -0.46, 0.04);
      addBox(arm, 0.092, 0.04, 0.182, trim, 0.06, -0.4, 0.04, false);
    } else {
      addBox(arm, 0.12, 0.11, 0.15, gloveMat, 0, -0.45, 0.03);
      addBox(arm, 0.122, 0.03, 0.152, cuffMat, 0, -0.415, 0.03, false);
    }
    if (!goalie) for(let i=0;i<3;i++) addMesh(arm, new THREE.SphereGeometry(0.035, 8, 6), gloveMat, -0.037+i*0.037, -0.46, 0.095, false).scale.set(0.8,1.5,0.65);
    arms.push(arm);
  }

  // ---- stick ----
  const handSign = custom && custom.hand === 'L' ? -1 : 1;
  const stick = new THREE.Group();
  stick.position.set(handSign * 0.27, 0.92, 0.14);
  root.add(stick);
  addBox(stick, 0.028, 1.18, 0.02, stickMat, 0, -0.3, 0);                  // shaft
  addBox(stick, 0.031, 0.06, 0.023, tapeMat, 0, 0.27, 0, false);           // knob tape
  if (goalie) {
    addBox(stick, 0.03, 0.36, 0.06, stickMat, 0, -0.72, 0.04, false);      // paddle
    addBox(stick, 0.02, 0.07, 0.36, bladeMat, 0, -0.88, 0.18);
  } else {
    const bl = addBox(stick, 0.014, 0.065, 0.34, bladeMat, 0, -0.88, 0.16);
    bl.rotation.y = handSign * 0.08;
    addBox(stick, 0.016, 0.066, 0.18, tapeMat, 0, -0.88, 0.21, false);
  }

  if (custom) {
    const w = custom.build === 'enforcer' ? 1.15 : custom.build === 'slim' ? 0.9 : 1.0;
    root.scale.set(w, custom.height, w);
  }

  root.userData = {
    legs, arms, stick, goalie, team, info,
    vel: new THREE.Vector3(), stamina: 100, downTimer: 0, pokeTimer: 0, dekeTimer: 0, checkTimer: 0,
    shotAnim: 0, saveTimer: 0, pickupCd: 0, aiCd: 0, penTimer: 0, gameObject: true
  };
  return root;
}

export function createRef(idx) {
  const root = new THREE.Group();
  engine.scene.add(root);

  const black = mat('#111418', 0.6);
  const stripe = mat('#f1f5f9', 0.5);
  const orange = mat('#ff6b00', 0.4);
  const skin = mat('#c99474', 0.7);
  const legs = [];
  const arms = [];

  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.16, 0.66, 0);
    root.add(leg);
    addMesh(leg, new THREE.CylinderGeometry(0.095, 0.11, 0.44, 10), black, 0, -0.14, 0);
    addBox(leg, 0.135, 0.28, 0.15, black, 0, -0.37, 0);
    equipSkate(leg, black, 0.66);
    legs.push(leg);
  }

  addMesh(root, new THREE.SphereGeometry(0.28, 14, 10), stripe, 0, 1.2, 0).scale.set(0.95, 1.15, 0.65);
  addBox(root, 0.52, 0.14, 0.4, black, 0, 1.4, 0);
  addMesh(root, new THREE.SphereGeometry(0.18, 12, 10), skin, 0, 1.74, 0);
  addMesh(root, new THREE.SphereGeometry(0.2, 12, 10), black, 0, 1.87, 0).scale.set(1, 0.66, 1);

  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.31, 1.36, 0);
    root.add(arm);
    addMesh(arm, new THREE.CylinderGeometry(0.08, 0.1, 0.38, 10), stripe, 0, -0.15, 0);
    addBox(arm, 0.14, 0.1, 0.14, orange, 0, -0.12, 0);
    addMesh(arm, new THREE.SphereGeometry(0.065, 10, 8), skin, 0, -0.39, 0);
    arms.push(arm);
  }

  root.userData = { legs, arms, idx, vel: new THREE.Vector3(), callTimer: 0, gameObject: true };
  return root;
}
export function recolorCrowd(hc, ac) {
  if (!engine || !engine.crowdPoints) return;
  const col = engine.crowdPoints.geometry.attributes.color;
  const h = new THREE.Color(hc), a = new THREE.Color(ac);
  const n = ['#ffffff', '#9fb4d0', '#2a3a5c', '#ffc82e'].map(c => new THREE.Color(c));
  engine.crowdRoll.forEach((r, i) => {
    const c = r < 0.48 ? h : r < 0.68 ? a : n[i % 4];
    col.setXYZ(i, c.r, c.g, c.b);
  });
  col.needsUpdate = true;
}

// Paints rink markings and the home logo onto the ice texture (1 unit = 51.7px)
export function paintIce(home) {
  if (!engine || !engine.iceCtx) return;
  const c = engine.iceCtx, S = 2048 / 39.6, X = x => (x + 19.8) * S, Z = z => (z + 9.9) * S;
  c.fillStyle = '#ebf1f4'; c.fillRect(0, 0, 2048, 1024);
  c.globalAlpha = 0.16;
  for (let i = 0; i < 700; i++) {
    c.strokeStyle = i % 2 ? '#ffffff' : '#a9cfe2'; c.lineWidth = 1 + Math.random();
    const x = Math.random() * 2048, y = Math.random() * 1024;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 80 * Math.random(), y + 40 * (Math.random() - 0.5), x + 200 * Math.random(), y + 60 * (Math.random() - 0.5)); c.stroke();
  }
  c.globalAlpha = 1;
  const red = '#c8202f', blue = '#1b4fa0';
  const band = (x, w, col) => { c.fillStyle = col; c.fillRect(X(x) - (w * S) / 2, 0, w * S, 1024); };
  const ring = (x, z, r, col, w) => { c.strokeStyle = col; c.lineWidth = w * S; c.beginPath(); c.arc(X(x), Z(z), r * S, 0, Math.PI * 2); c.stroke(); };
  const dot = (x, z, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(X(x), Z(z), r * S, 0, Math.PI * 2); c.fill(); };
  for (const sd of [-1, 1]) {
    c.fillStyle = '#8cc4ea'; c.beginPath();
    c.arc(X(sd * 17.4), Z(0), 1.35 * S, sd < 0 ? -Math.PI / 2 : Math.PI / 2, sd < 0 ? Math.PI / 2 : Math.PI * 1.5);
    c.closePath(); c.fill();
  }
  band(0, 0.3, red); band(-6.8, 0.6, blue); band(6.8, 0.6, blue); band(-17.4, 0.1, red); band(17.4, 0.1, red);
  c.fillStyle = '#ffffff';
  for (let z = -9.6; z < 9.6; z += 0.6) c.fillRect(X(0) - 0.03 * S, Z(z), 0.06 * S, 0.3 * S);
  ring(0, 0, 2.3, blue, 0.1); dot(0, 0, 0.34, blue);
  c.textAlign = 'center'; c.font = 'italic 800 140px Saira Condensed, Barlow Condensed, Impact, sans-serif';
  c.globalAlpha = 0.85; c.fillStyle = home ? home.c : blue; c.fillText(home ? home.a : 'CHEL', X(0), Z(0) + 48); c.globalAlpha = 1;
  for (const fx of [-13.5, 13.5]) for (const fz of [-5.2, 5.2]) {
    ring(fx, fz, 2.34, red, .066); dot(fx, fz, .2, red);
    c.strokeStyle=red; c.lineWidth=.045*S;
    for (const x of [-1,1]) for(const z of [-1,1]) {
      c.beginPath();
      c.moveTo(X(fx+.78*x),Z(fz+.25*z));
      c.lineTo(X(fx+.4*x),Z(fz+.25*z)); c.lineTo(X(fx+.4*x),Z(fz+.68*z));
      c.moveTo(X(fx+.42*x),Z(fz+2.3*z)); c.lineTo(X(fx+.42*x),Z(fz+2.63*z));
      c.stroke();
    }
  }
  for (const side of [-1,1]) {
    c.strokeStyle=red; c.lineWidth=.054*S;
    for (const z of [-1,1]) {
      c.beginPath(); c.moveTo(X(17.4*side),Z(2.32*z)); c.lineTo(X(19.8*side),Z(3.38*z)); c.stroke();
    }
  }
  for (const fx of [-5.5, 5.5]) for (const fz of [-4.5, 4.5]) dot(fx, fz, 0.22, red);
  engine.iceTex.needsUpdate = true;
}

// Dynamic ice wear: skate trails scratch the ice texture during play
export function scratchIce(x0, z0, x1, z1) {
  if (!engine || !engine.iceCtx) return;
  const c = engine.iceCtx, S = 2048 / 39.6;
  c.strokeStyle = 'rgba(150,185,205,0.35)'; c.lineWidth = 1.4;
  c.beginPath(); c.moveTo((x0 + 19.8) * S, (z0 + 9.9) * S); c.lineTo((x1 + 19.8) * S, (z1 + 9.9) * S); c.stroke();
  engine.iceDirty = true;
}
export function flushIce() { if (engine && engine.iceDirty) { engine.iceTex.needsUpdate = true; engine.iceDirty = false; } }

// Arena theming (Phase 1): board branding, kick-plate trim and lighting tint. Architecture per arena is Phase 4.
// Per-style architecture (Phase 4): each arena style adds its own roof, trim and lighting pieces.
const ARENA_STYLE = {
  // Structure sits outside the rink footprint and only on the far side / ends, so no game camera's view is blocked.
  harbor:  { seats: '#17304d', build(g) { const glass = new THREE.MeshBasicMaterial({ color: '#7fd3ff', transparent: true, opacity: 0.35 }); for (const s of [-1, 1]) addBox(g, 0.3, 3.2, 40, glass, s * 32.6, 9.5, 0, false); const steel = mat('#6c7a89', 0.4, 0.7); for (const s of [-1]) { addBox(g, 64, 0.5, 0.4, steel, 0, 16, s * 24.5, false); addBox(g, 0.4, 0.5, 48, steel, s * 33.5, 16, 0, false); for (let x = -28; x <= 28; x += 7) addBox(g, 0.3, 5, 0.3, steel, x, 13.5, s * 24.5, false); } } },
  citadel: { seats: '#2a1d2e', build(g, a, t) { const stone = mat('#8d8a84', 0.9); for (let x = -26; x <= 26; x += 6.5) for (const s of [-1]) addMesh(g, new THREE.CylinderGeometry(0.55, 0.65, 11, 10), stone, x, 6.5, s * 23.2, false); const ban = mat(t ? t.c : '#6e1630', 0.8); for (let x = -18; x <= 18; x += 9) addBox(g, 2.2, 4, 0.1, ban, x, 11.5, -23, false); } },
  foundry: { seats: '#3a1a14', build(g) { const iron = mat('#2a2522', 0.6, 0.6); const brick = mat('#6b2e22', 0.95); for (const s of [-1]) { addBox(g, 62, 5, 0.6, brick, 0, 13, s * 24, false); addBox(g, 64, 0.35, 0.35, iron, 0, 16.2, s * 23.4, false); addBox(g, 0.35, 0.35, 48, iron, s * 33.2, 16.2, 0, false); for (let x = -27; x <= 27; x += 4.5) { addBox(g, 0.25, 3.2, 0.25, iron, x, 17.6, s * 23.4, false); addBox(g, 3.2, 0.2, 0.2, iron, x + 1.6, 17.9, s * 23.4, false).rotation.z = 0.8; } } } },
  garden:  { seats: '#14301f', build(g) { const wood = mat('#7a5230', 0.8); for (const s of [-1]) { addBox(g, 66, 0.7, 0.6, wood, 0, 15, s * 24, false); addBox(g, 0.6, 0.7, 50, wood, s * 33.4, 15, 0, false); for (let x = -30; x <= 30; x += 6) addBox(g, 0.5, 6, 0.5, wood, x, 12, s * 24, false); } } },
  dome:    { seats: '#1d1640', build(g, a) { const ring = new THREE.Mesh(new THREE.TorusGeometry(28, 0.4, 8, 96), new THREE.MeshBasicMaterial({ color: a.kick })); ring.rotation.x = Math.PI / 2; ring.position.y = 14.5; ring.scale.set(1.25, 0.95, 1); g.add(ring); const r2 = ring.clone(); r2.position.y = 17; r2.scale.set(1.32, 1.02, 1); g.add(r2); } }
};
export function applyArena(arena, homeTeam) {
  if (!engine || !arena) return;
  if (engine.arenaDecor) engine.scene.remove(engine.arenaDecor);
  const style = ARENA_STYLE[arena.style || arena.id] || ARENA_STYLE.citadel;
  engine.arenaDecor = new THREE.Group();
  style.build(engine.arenaDecor, arena, homeTeam);
  engine.scene.add(engine.arenaDecor);
  if (engine.seatMat) engine.seatMat.color.set(arena.seats || style.seats).multiplyScalar(.32);
  engine.scene.background.set(arena.sky);
  engine.scene.fog.color.set(arena.sky);
  if (engine.kickMat) engine.kickMat.color.set(arena.kick);
  if (engine.adCtx) {
    const ac = engine.adCtx;
    ac.fillStyle = '#0b1220'; ac.fillRect(0, 0, 2048, 64);
    ac.fillStyle = '#ffffff'; ac.textBaseline = 'middle'; ac.font = 'italic 800 40px Saira Condensed, Barlow Condensed, Arial Narrow, sans-serif';
    const msg = `${arena.name.toUpperCase()}  \u00b7  ${homeTeam ? homeTeam.full.toUpperCase() : 'CHEL 27'}  \u00b7  `;
    let x = 12; for (let i = 0; i < 8 && x < 2048; i++) { ac.fillStyle = i % 2 ? arena.kick : '#ffffff'; ac.fillText(msg, x, 34); x += ac.measureText(msg).width; }
    engine.adTex.needsUpdate = true;
  }
}

