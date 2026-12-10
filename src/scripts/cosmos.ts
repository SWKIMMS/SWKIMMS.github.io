// The universe on the first screen: thousands of cubes on springs that assemble into a formation
// per chapter (spiral galaxy, lattice, pin field, binary system), a spacetime grid that bends under
// mass, a rotating tesseract at the centre and a far star field. It keeps moving on its own
// (differential rotation, self-shuffling lattice, rain on the pin field, a pulsar) and answers the
// visitor: the pointer is a small black hole, a click is a supernova.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export const FORMATIONS = ['Spiral galaxy', 'Lattice', 'Pin field', 'Binary system'];

const GROUND = ['#0b0e12', '#0a0f16', '#0a110f', '#110e0b'].map((c) => new THREE.Color(c));
const RAMP = ([[0, '#232b34'], [0.16, '#1a4a3b'], [0.42, '#22966a'], [0.72, '#7df9b8'], [1, '#dcfff0'], [1.3, '#ffffff']] as [number, string][])
  .map(([s, c]) => [s, new THREE.Color(c)] as [number, THREE.Color]);
const MINT = new THREE.Color('#7df9b8');
const MINT_HI = new THREE.Color('#b9ffdc');
const MINT_LO = new THREE.Color('#1f5a43');
const STEEL = new THREE.Color('#2a333d');
const WARM = new THREE.Color('#ffb86b');
const DIM = new THREE.Color('#1d2f3a');
const SKY = new THREE.Color('#6cb6ff');

function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rampColor(v: number, out: THREE.Color) {
  if (v <= RAMP[0][0]) return out.copy(RAMP[0][1]);
  for (let k = 1; k < RAMP.length; k++) {
    if (v <= RAMP[k][0]) {
      const [s0, c0] = RAMP[k - 1], [s1, c1] = RAMP[k];
      return out.copy(c0).lerp(c1, (v - s0) / (s1 - s0));
    }
  }
  return out.copy(RAMP[RAMP.length - 1][1]);
}

export interface CosmosHooks {
  onReady?: () => void;
  onStats?: (fps: number, n: number) => void;
}

export function mountCosmos(host: HTMLElement, hooks: CosmosHooks = {}) {
  const canvas = host.querySelector('canvas') as HTMLCanvasElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    host.classList.add('no-gl');
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  const bg = GROUND[0].clone();
  scene.background = bg;
  scene.fog = new THREE.FogExp2(bg.getHex(), 0.028);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);

  scene.add(new THREE.HemisphereLight(0xa9c2d4, 0x04060a, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(5, 9, 7);
  scene.add(key);
  const coreLight = new THREE.PointLight(0x7df9b8, 9, 12, 1.6);
  scene.add(coreLight);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 0 : 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.45, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------------------------------------------------------------- cubes
  const N = small ? 2400 : 6000;
  const rand = mulberry(20261210);
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

  const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.3 }), N);
  cubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  cubes.instanceColor = colAttr;
  cubes.frustumCulled = false;
  scene.add(cubes);
  const M = cubes.instanceMatrix.array as Float32Array;
  const COL = colAttr.array as Float32Array;

  const P = new Float32Array(N * 3), V = new Float32Array(N * 3), SC = new Float32Array(N * 3).fill(0.001);
  const SPF = new Float32Array(N).fill(1); // how much each cube tumbles: none in the lattice and the pin field
  // transitions blend two formations per cube; interaction lives in a separate spring offset
  const O = new Float32Array(N * 3); // offset from the formation (pointer, supernova); V is its velocity
  const B = new Float32Array(N * 3); // the formation position this frame, before the offset
  const S = new Float32Array(N * 9); // a captured state (pos, scale, colour) when a move starts mid-move
  const toF = new Int8Array(N), ts = new Float32Array(N), dur = new Float32Array(N).fill(2);
  const fa = new Float32Array(9), fb = new Float32Array(9);
  const seed = new Float32Array(N), size = new Float32Array(N), spin = new Float32Array(N), AX = new Float32Array(N * 3);
  const start = new Float32Array(N * 3);
  // galaxy
  const gR = new Float32Array(N), gA = new Float32Array(N), gY = new Float32Array(N), core = new Uint8Array(N), star = new Uint8Array(N);
  const cV = new Float32Array(N * 3);
  // lattice slots, pin cells, binary groups
  const slot = new Int32Array(N);
  const bGroup = new Uint8Array(N), bIdx = new Float32Array(N);

  for (let i = 0; i < N; i++) {
    seed[i] = rand();
    size[i] = (small ? 0.075 : 0.058) + Math.pow(rand(), 3) * 0.08;
    spin[i] = (rand() - 0.5) * 2.2;
    let ax = gauss(), ay = gauss(), az = gauss();
    const l = Math.hypot(ax, ay, az) || 1;
    AX[i * 3] = ax / l; AX[i * 3 + 1] = ay / l; AX[i * 3 + 2] = az / l;
    // scattered far away for the opening
    const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), rr = 22 + rand() * 26;
    start[i * 3] = rr * Math.sin(ph) * Math.cos(th);
    start[i * 3 + 1] = rr * Math.cos(ph);
    start[i * 3 + 2] = rr * Math.sin(ph) * Math.sin(th);
    // spiral galaxy: a bulge and three logarithmic arms
    if (i < N * 0.15) {
      core[i] = 1;
      const r = 0.12 + Math.abs(gauss()) * 0.5;
      ax = gauss(); ay = gauss() * 0.55; az = gauss();
      const n = Math.hypot(ax, ay, az) || 1;
      cV[i * 3] = (ax / n) * r; cV[i * 3 + 1] = (ay / n) * r; cV[i * 3 + 2] = (az / n) * r;
    } else {
      const arm = i % 3;
      const r = 0.55 + Math.pow(rand(), 0.8) * 6.2;
      gR[i] = r;
      gA[i] = (arm * Math.PI * 2) / 3 + r * 0.92 + gauss() * (0.22 + r * 0.035);
      gY[i] = gauss() * 0.11 * (1.25 - r / 7.5);
    }
    star[i] = rand() < 0.035 ? 1 : 0;
    slot[i] = i;
    bGroup[i] = i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2;
  }
  // shuffle lattice slots so the first fill looks scattered
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const s = slot[i]; slot[i] = slot[j]; slot[j] = s; }
  const counts = [0, 0, 0];
  for (let i = 0; i < N; i++) bIdx[i] = counts[bGroup[i]]++;
  const bCount = counts;
  P.set(start);

  const G = Math.floor(Math.cbrt(N)); // lattice side
  const G3 = G * G * G;
  const LS = 4.4 / (G - 1);
  const W = Math.floor(Math.sqrt(N)); // pin field side
  const WS = 10 / (W - 1);

  // ---------------------------------------------------------------- grid (spacetime)
  const GD = small ? 44 : 64, GSZ = 34, GY = -1.35;
  const gridPos = new Float32Array((GD + 1) * (GD + 1) * 3);
  const gridIdx: number[] = [];
  for (let z = 0; z <= GD; z++) for (let x = 0; x <= GD; x++) {
    const k = z * (GD + 1) + x;
    gridPos[k * 3] = (x / GD - 0.5) * GSZ;
    gridPos[k * 3 + 1] = GY;
    gridPos[k * 3 + 2] = (z / GD - 0.5) * GSZ;
    if (x < GD) gridIdx.push(k, k + 1);
    if (z < GD) gridIdx.push(k, k + GD + 1);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.BufferAttribute(gridPos, 3).setUsage(THREE.DynamicDrawUsage));
  gridGeo.setIndex(gridIdx);
  const gridMat = new THREE.LineBasicMaterial({ color: 0x7df9b8, transparent: true, opacity: 0, depthWrite: false });
  const grid = new THREE.LineSegments(gridGeo, gridMat);
  grid.frustumCulled = false;
  scene.add(grid);

  // ---------------------------------------------------------------- tesseract
  const T4: number[][] = [];
  for (let k = 0; k < 16; k++) T4.push([k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1, k & 8 ? 1 : -1]);
  const TE: [number, number][] = [];
  for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) { const d = a ^ b; if ((d & (d - 1)) === 0) TE.push([a, b]); }
  const tPos = new Float32Array(TE.length * 6);
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage));
  const tLines = new THREE.LineSegments(tGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(0x7df9b8).multiplyScalar(1.6), transparent: true, opacity: 0.85, depthWrite: false }));
  tLines.frustumCulled = false;
  const tNodes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb9ffdc).multiplyScalar(2.6) }), 16);
  tNodes.frustumCulled = false;
  const tess = new THREE.Group();
  tess.add(tLines, tNodes);
  tess.scale.setScalar(0.001);
  scene.add(tess);
  const T3 = new Float32Array(16 * 3);
  const mm = new THREE.Matrix4();
  const rot4 = [0, 0, 0, 0];

  // ---------------------------------------------------------------- stars and shock rings
  const SN = small ? 1400 : 2600;
  const sPos = new Float32Array(SN * 3);
  for (let k = 0; k < SN; k++) {
    const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), r = 45 + rand() * 60;
    sPos[k * 3] = r * Math.sin(ph) * Math.cos(th); sPos[k * 3 + 1] = r * Math.cos(ph); sPos[k * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const stars = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xa9b8c6, size: small ? 0.22 : 0.16, sizeAttenuation: true, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
  scene.add(stars);

  const rings = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7df9b8).multiplyScalar(2), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return { m, t0: -99, x: 0, z: 0, y: 0, power: 1 };
  });

  // ---------------------------------------------------------------- state
  let chapter = 0;
  const fromF = new Int8Array(N).fill(-1);
  for (let i = 0; i < N; i++) { ts[i] = 0.3 + Math.pow(seed[i], 0.8) * 1.5; dur[i] = 2.2; }
  const wch = [1, 0, 0, 0]; // smoothed chapter weights, so the grid and lights never jump
  const ORBIT = 0.15;
  const ripples: { x: number; z: number; t0: number; a: number }[] = [];
  const pointer = { x: 0, z: 0, on: 0, last: -99, ndcX: 0, ndcY: 0 };
  let lastPulse = 0, lastShuffle = 0, lastRain = 0, lastPointerRipple = 0, flash = 0;
  const camState = { r: 30, el: 0.5, az: 0.6, ly: 0.6 };
  const camTween = { from: { r: 30, el: 0.5, ly: 0.6 }, to: 0, t0: 0, dur: 3.2 };
  const par = { x: 0, y: 0 };
  const CAM = [
    { r: 17, el: 0.8, ly: 1.1 },
    { r: 14, el: 0.45, ly: 1.45 },
    { r: 15.5, el: 0.86, ly: 0.7 },
    { r: 14.5, el: 0.3, ly: 1.3 },
  ];
  const TESS = [
    { s: 0.62, y: 0.05 },
    { s: 2.9, y: 0 },
    { s: 0.7, y: 2.1 },
    { s: 0.5, y: 0.1 },
  ];
  const tessState = { s: 0.001, y: 0 };

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const tmpC = new THREE.Color();
  const out = new Float32Array(9); // x y z, sx sy sz, r g b

  function pinHeight(x: number, z: number, t: number) {
    let h = 0.1 * Math.sin(x * 0.55 + t * 0.7) * Math.cos(z * 0.45 - t * 0.55) + 0.06 * Math.sin((x + z) * 0.9 - t * 1.3);
    for (const r of ripples) {
      const tau = t - r.t0;
      if (tau < 0 || tau > 5) continue;
      const d = Math.hypot(x - r.x, z - r.z) - tau * 2.4;
      if (d * d > 4) continue;
      h += r.a * Math.exp(-tau * 0.75) * Math.exp(-d * d * 2.2) * Math.cos(d * 4.5);
    }
    return h;
  }

  // where cube i wants to be in formation f at time t
  function target(f: number, i: number, t: number) {
    const s = size[i];
    if (f < 0) {
      out[0] = start[i * 3]; out[1] = start[i * 3 + 1]; out[2] = start[i * 3 + 2];
      out[3] = out[4] = out[5] = s; out[6] = DIM.r; out[7] = DIM.g; out[8] = DIM.b;
      return;
    }
    if (f === 0) {
      if (core[i]) {
        const a = t * 0.5, c = Math.cos(a), sn = Math.sin(a);
        const x = cV[i * 3], z = cV[i * 3 + 2];
        out[0] = x * c - z * sn; out[1] = cV[i * 3 + 1]; out[2] = x * sn + z * c;
        out[3] = out[4] = out[5] = s * 0.9;
        tmpC.copy(MINT_HI).multiplyScalar(0.85 + seed[i] * 0.8);
      } else {
        const r = gR[i];
        const a = gA[i] + (t * 0.24) / (0.35 + r * 0.32);
        out[0] = Math.cos(a) * r; out[1] = gY[i]; out[2] = Math.sin(a) * r;
        out[3] = out[4] = out[5] = s;
        const u = Math.min(1, r / 6.5);
        if (u < 0.35) tmpC.copy(MINT).multiplyScalar(1.15 - u);
        else tmpC.copy(MINT).lerp(SKY, Math.min(1, (u - 0.35) / 0.45)).multiplyScalar(1.15 - u * 0.75);
      }
      if (star[i]) { if (seed[i] < 0.3) tmpC.copy(WARM).multiplyScalar(2); else tmpC.setRGB(2, 2.2, 2.15); }
    } else if (f === 1) {
      const k = slot[i];
      if (k < G3) {
        const ix = k % G, iy = Math.floor(k / G) % G, iz = Math.floor(k / (G * G));
        let x = (ix - (G - 1) / 2) * LS, y = (iy - (G - 1) / 2) * LS, z = (iz - (G - 1) / 2) * LS;
        const w = Math.sin((x * 0.8 + y * 0.6 + z * 0.4) * 1.4 - t * 2.1);
        const bump = Math.max(0, w) ** 6;
        // turn the block: a slow spin and a fixed tilt
        const a = t * 0.11 + Math.PI / 4, c = Math.cos(a), sn = Math.sin(a);
        const x1 = x * c - z * sn, z1 = x * sn + z * c;
        const b = 0.52, cb = Math.cos(b), sb = Math.sin(b);
        out[0] = x1; out[1] = y * cb - z1 * sb; out[2] = y * sb + z1 * cb;
        const sc = LS * (0.34 + bump * 0.32);
        out[3] = out[4] = out[5] = sc;
        tmpC.copy(STEEL).lerp(MINT, bump).multiplyScalar(1 + bump * 1.6);
        if (seed[i] > 0.985) tmpC.copy(SKY).multiplyScalar(1.6);
      } else {
        const a = seed[i] * Math.PI * 2 + t * 0.25, r = 4.6 + (seed[i] - 0.5) * 0.4;
        out[0] = Math.cos(a) * r; out[1] = Math.sin(a * 3) * 0.12; out[2] = Math.sin(a) * r;
        out[3] = out[4] = out[5] = s * 0.8;
        tmpC.copy(WARM).multiplyScalar(1.3);
      }
    } else if (f === 2) {
      if (i < W * W) {
        const ix = i % W, iz = Math.floor(i / W);
        const x = (ix - (W - 1) / 2) * WS, z = (iz - (W - 1) / 2) * WS;
        const h = pinHeight(x, z, t);
        const hh = Math.max(0.04, 0.28 + h);
        out[0] = x; out[1] = -0.75 + hh / 2; out[2] = z;
        out[3] = out[5] = WS * 0.78; out[4] = hh;
        rampColor(Math.max(0, 0.22 + h * 1.25), tmpC);
      } else {
        out[0] = (seed[i] - 0.5) * 10; out[1] = -0.75; out[2] = 5.6;
        out[3] = out[4] = out[5] = 0.001;
        tmpC.copy(DIM);
      }
    } else {
      const th = t * ORBIT;
      const cx = Math.cos(th) * 2.5, cz = Math.sin(th) * 2.5, cy = Math.sin(th * 0.7) * 0.3;
      const g = bGroup[i];
      if (g < 2) {
        const n = bCount[g], k = bIdx[i];
        const yy = 1 - (2 * (k + 0.5)) / n, rr = Math.sqrt(1 - yy * yy);
        const phi = k * 2.399963 + t * (g ? -0.5 : 0.4);
        const R = g ? 1.0 : 1.3;
        const sgn = g ? -1 : 1;
        out[0] = sgn * cx + Math.cos(phi) * rr * R; out[1] = sgn * cy + yy * R; out[2] = sgn * cz + Math.sin(phi) * rr * R;
        out[3] = out[4] = out[5] = s * 0.95;
        tmpC.copy(g ? WARM : MINT).multiplyScalar(0.9 + 0.5 * seed[i]);
      } else {
        const u = (seed[i] + t * 0.16) % 1;
        const ax = cx, ay = cy, az = cz, bx = -cx, by = -cy, bz = -cz;
        const mx = -cz * 0.9, my = 1.6, mz = cx * 0.9; // bow the stream sideways and up
        const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
        const wig = Math.sin(u * 18 + seed[i] * 40 + t * 3) * 0.12;
        out[0] = a * ax + b * mx + c * bx + wig; out[1] = a * ay + b * my + c * by + wig; out[2] = a * az + b * mz + c * bz;
        out[3] = out[4] = out[5] = s * 0.75;
        tmpC.copy(MINT).lerp(SKY, Math.sin(u * Math.PI)).lerp(WARM, u * u).multiplyScalar(1.6);
      }
    }
    out[6] = tmpC.r; out[7] = tmpC.g; out[8] = tmpC.b;
  }

  function pulseAt(x: number, y: number, z: number, power: number) {
    for (let i = 0; i < N; i++) {
      const dx = P[i * 3] - x, dy = P[i * 3 + 1] - y, dz = P[i * 3 + 2] - z;
      const d = Math.hypot(dx, dy, dz) + 0.05;
      const imp = power * Math.exp(-d * 0.7);
      V[i * 3] += (dx / d) * imp; V[i * 3 + 1] += (dy / d) * imp * 0.5 + imp * 0.1; V[i * 3 + 2] += (dz / d) * imp;
    }
    const ring = rings.reduce((a, b) => (a.t0 < b.t0 ? a : b));
    Object.assign(ring, { t0: clockT, x, z, y: chapter === 2 ? -0.7 : GY + 0.02, power });
    if (chapter === 2) ripples.push({ x, z, t0: clockT, a: Math.min(1.5, power * 0.09) });
    flash = Math.min(1.6, flash + power * 0.06);
  }

  // start a move for cube i towards formation f, from wherever it is now
  function capture(i: number) {
    const j = i * 3, k = i * 9;
    S[k] = B[j]; S[k + 1] = B[j + 1]; S[k + 2] = B[j + 2];
    S[k + 3] = SC[j]; S[k + 4] = SC[j + 1]; S[k + 5] = SC[j + 2];
    S[k + 6] = COL[j]; S[k + 7] = COL[j + 1]; S[k + 8] = COL[j + 2];
    fromF[i] = -2;
  }

  function setChapter(c: number) {
    if (c === chapter) return;
    chapter = c;
    const now = clockT;
    let maxD = 0.001;
    const d = new Float32Array(N);
    for (let i = 0; i < N; i++) { d[i] = Math.hypot(B[i * 3], B[i * 3 + 1], B[i * 3 + 2]); if (d[i] > maxD) maxD = d[i]; }
    for (let i = 0; i < N; i++) {
      // a finished cube leaves from its live formation; one still travelling leaves from where it is
      if (now >= ts[i] + dur[i]) fromF[i] = toF[i]; else capture(i);
      toF[i] = c;
      ts[i] = now + (d[i] / maxD) * 0.65 + seed[i] * 0.12; // a clean wave from the centre outwards
      dur[i] = 1.6;
    }
    camTween.from = { r: camState.r, el: camState.el, ly: camState.ly };
    camTween.to = c; camTween.t0 = now; camTween.dur = 2.2;
    if (reduce) render(0);
  }

  // ---------------------------------------------------------------- frame
  let clockT = 0, last = 0, running = false, visible = true, readyFired = false;
  let fpsAcc = 0, fpsN = 0, fpsT = 0;

  const inOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const outCubic = (u: number) => 1 - Math.pow(1 - u, 3);

  function step(dt: number) {
    const t = clockT;
    const pointerOn = pointer.on > 0.01 && chapter !== 2;
    const KO = 16, DO = 6.8; // the offset spring: firm, barely overshoots
    const se = 1 - Math.exp(-dt * 2.5);
    for (let i = 0; i < N; i++) {
      const j = i * 3, k = i * 9;
      const u = Math.min(1, Math.max(0, (t - ts[i]) / dur[i]));
      // where the cube is going (live formation)
      target(toF[i], i, t);
      if (u < 1) {
        // where it came from: the live old formation, a captured state, or the opening scatter
        if (fromF[i] === -2) { for (let q = 0; q < 9; q++) fa[q] = S[k + q]; }
        else { fb.set(out); target(fromF[i], i, t); fa.set(out); out.set(fb); }
        const e = fromF[i] === -1 ? outCubic(u) : inOut(u);
        const lift = fromF[i] === -1 ? 0 : Math.sin(Math.PI * u) * (0.25 + seed[i] * 0.35);
        for (let q = 0; q < 9; q++) out[q] = fa[q] + (out[q] - fa[q]) * e;
        out[1] += lift;
      }
      B[j] = out[0]; B[j + 1] = out[1]; B[j + 2] = out[2];
      SC[j] = out[3]; SC[j + 1] = out[4]; SC[j + 2] = out[5];
      COL[j] = out[6]; COL[j + 1] = out[7]; COL[j + 2] = out[8];

      // interaction offset: pointer swirl and supernova push, always pulled home
      let ax = -O[j] * KO - V[j] * DO, ay = -O[j + 1] * KO - V[j + 1] * DO, az = -O[j + 2] * KO - V[j + 2] * DO;
      if (pointerOn) {
        const dx = B[j] + O[j] - pointer.x, dz = B[j + 2] + O[j + 2] - pointer.z, dy = B[j + 1];
        const dist = Math.hypot(dx, dz) + 0.08;
        if (dist < 2.4 && Math.abs(dy) < 2.5) {
          const fall = (1 - dist / 2.4) * pointer.on;
          const pull = 26 * fall * fall, swirl = 20 * fall;
          ax += (-dx / dist) * pull - (dz / dist) * swirl;
          az += (-dz / dist) * pull + (dx / dist) * swirl;
          ay += -dy * pull * 0.3;
        }
      }
      V[j] += ax * dt; V[j + 1] += ay * dt; V[j + 2] += az * dt;
      O[j] += V[j] * dt; O[j + 1] += V[j + 1] * dt; O[j + 2] += V[j + 2] * dt;
      P[j] = B[j] + O[j]; P[j + 1] = B[j + 1] + O[j + 1]; P[j + 2] = B[j + 2] + O[j + 2];

      const f = u < 0.5 ? fromF[i] : toF[i];
      SPF[i] += ((f === 1 || f === 2 ? 0 : 1) - SPF[i]) * se;
      // compose: rotation about the cube's own axis, then scale, then position
      const ang = (t * spin[i] + seed[i] * 6.283) * SPF[i];
      const hs = Math.sin(ang / 2), qw = Math.cos(ang / 2);
      const qx = AX[j] * hs, qy = AX[j + 1] * hs, qz = AX[j + 2] * hs;
      const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
      const xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2;
      const wx = qw * x2, wy = qw * y2, wz = qw * z2;
      const sx = SC[j], sy = SC[j + 1], sz = SC[j + 2];
      const m = i * 16;
      M[m] = (1 - (yy + zz)) * sx; M[m + 1] = (xy + wz) * sx; M[m + 2] = (xz - wy) * sx; M[m + 3] = 0;
      M[m + 4] = (xy - wz) * sy; M[m + 5] = (1 - (xx + zz)) * sy; M[m + 6] = (yz + wx) * sy; M[m + 7] = 0;
      M[m + 8] = (xz + wy) * sz; M[m + 9] = (yz - wx) * sz; M[m + 10] = (1 - (xx + yy)) * sz; M[m + 11] = 0;
      M[m + 12] = P[j]; M[m + 13] = P[j + 1]; M[m + 14] = P[j + 2]; M[m + 15] = 1;
    }
    cubes.instanceMatrix.needsUpdate = true;
    colAttr.needsUpdate = true;

    // quiet self-motion: gentle rain on the pin field, a few lattice cubes changing places, a rare pulsar
    if (chapter === 2 && t - lastRain > 2) {
      lastRain = t;
      ripples.push({ x: (rand() - 0.5) * 8, z: (rand() - 0.5) * 8, t0: t, a: 0.25 + rand() * 0.25 });
    }
    while (ripples.length > 14 || (ripples.length && t - ripples[0].t0 > 5)) ripples.shift();
    if (chapter === 1 && t - lastShuffle > 4.5 && t > ts[0] + 2.5) {
      lastShuffle = t;
      for (let n = 0; n < (small ? 14 : 36); n++) {
        const a = Math.floor(rand() * N), b = Math.floor(rand() * N);
        if (t < ts[a] + dur[a] || t < ts[b] + dur[b]) continue;
        capture(a); capture(b);
        const tmp = slot[a]; slot[a] = slot[b]; slot[b] = tmp;
        toF[a] = toF[b] = 1;
        ts[a] = ts[b] = t; dur[a] = dur[b] = 1.6;
      }
    }
    if (chapter === 0 && built && t - Math.max(lastPulse, pointer.last) > 12) {
      lastPulse = t;
      pulseAt(0, 0, 0, 4);
    }
  }

  function updateGrid(t: number) {
    const coreMass = wch[0] * 1.7 + wch[1] * 0.7 + wch[2] * 0.7 + wch[3] * 1.1;
    for (let k = 0; k < gridPos.length; k += 3) {
      const x = gridPos[k], z = gridPos[k + 2];
      let y = GY - coreMass * Math.exp(-(x * x + z * z) / 7);
      if (pointer.on > 0.01) y -= 1.15 * pointer.on * Math.exp(-((x - pointer.x) ** 2 + (z - pointer.z) ** 2) / 1.6);
      if (wch[3] > 0.01) {
        const th = t * ORBIT, cx = Math.cos(th) * 2.5, cz = Math.sin(th) * 2.5;
        y -= wch[3] * (0.6 * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / 2) + 0.45 * Math.exp(-((x + cx) ** 2 + (z + cz) ** 2) / 1.6));
        y += wch[3] * coreMass * Math.exp(-(x * x + z * z) / 7);
      }
      for (const r of rings) {
        const tau = t - r.t0;
        if (tau < 0 || tau > 3) continue;
        const d = Math.hypot(x - r.x, z - r.z) - tau * 4.5;
        y += 0.5 * Math.exp(-tau * 1.2) * Math.exp(-d * d * 1.5) * Math.cos(d * 2.5) * Math.min(1, r.power / 8);
      }
      gridPos[k + 1] = y;
    }
    gridGeo.attributes.position.needsUpdate = true;
  }

  function updateTess(dt: number, t: number) {
    rot4[0] += dt * 0.36; rot4[1] += dt * 0.23; rot4[2] += dt * 0.15; rot4[3] += dt * 0.09;
    const [a, b, c, d] = rot4;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c), cd = Math.cos(d), sd = Math.sin(d);
    for (let k = 0; k < 16; k++) {
      let [x, y, z, w] = T4[k];
      [x, w] = [x * ca - w * sa, x * sa + w * ca];
      [y, w] = [y * cb - w * sb, y * sb + w * cb];
      [z, w] = [z * cc - w * sc, z * sc + w * cc];
      [x, y] = [x * cd - y * sd, x * sd + y * cd];
      const p = 1 / (2.8 - w);
      T3[k * 3] = x * p; T3[k * 3 + 1] = y * p; T3[k * 3 + 2] = z * p;
    }
    TE.forEach(([u, v], e) => {
      tPos.set(T3.subarray(u * 3, u * 3 + 3), e * 6);
      tPos.set(T3.subarray(v * 3, v * 3 + 3), e * 6 + 3);
    });
    tGeo.attributes.position.needsUpdate = true;
    for (let k = 0; k < 16; k++) {
      mm.makeScale(0.055, 0.055, 0.055).setPosition(T3[k * 3], T3[k * 3 + 1], T3[k * 3 + 2]);
      tNodes.setMatrixAt(k, mm);
    }
    tNodes.instanceMatrix.needsUpdate = true;
    const goal = TESS[chapter];
    const e = 1 - Math.exp(-dt * 1.4);
    const opening = built ? 1 : Math.min(1, Math.max(0, (t - 1.6) / 1.2));
    tessState.s += (goal.s * opening - tessState.s) * e;
    tessState.y += (goal.y - tessState.y) * e;
    tess.scale.setScalar(Math.max(0.001, tessState.s));
    tess.position.y = tessState.y;
    tess.rotation.y = t * 0.1;
  }

  let built = reduce;
  function render(dt: number) {
    const t = clockT;
    if (!reduce) step(dt);
    else {
      for (let i = 0; i < N; i++) {
        target(chapter, i, 0);
        const j = i * 3;
        P[j] = out[0]; P[j + 1] = out[1]; P[j + 2] = out[2];
        SC[j] = out[3]; SC[j + 1] = out[4]; SC[j + 2] = out[5];
        COL[j] = out[6]; COL[j + 1] = out[7]; COL[j + 2] = out[8];
        const m = i * 16;
        M.fill(0, m, m + 16);
        M[m] = SC[j]; M[m + 5] = SC[j + 1]; M[m + 10] = SC[j + 2]; M[m + 12] = P[j]; M[m + 13] = P[j + 1]; M[m + 14] = P[j + 2]; M[m + 15] = 1;
      }
      cubes.instanceMatrix.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
    if (!built && t > 3.2) { built = true; }
    if (built && !readyFired) { readyFired = true; hooks.onReady?.(); }

    // pointer influence eases in and out
    const want = t - pointer.last < 1.4 ? 1 : 0;
    pointer.on += (want - pointer.on) * (1 - Math.exp(-dt * 5));
    if (chapter === 2 && want && t - lastPointerRipple > 0.12) {
      lastPointerRipple = t;
      ripples.push({ x: pointer.x, z: pointer.z, t0: t, a: 0.45 });
    }
    updateGrid(t);
    updateTess(dt, t);
    gridMat.opacity += ((built || reduce ? 0.17 : Math.min(0.17, Math.max(0, t - 1) * 0.08)) - gridMat.opacity) * 0.1;

    for (const r of rings) {
      const tau = t - r.t0;
      r.m.visible = tau >= 0 && tau < 2.6;
      if (!r.m.visible) continue;
      r.m.position.set(r.x, r.y, r.z);
      r.m.scale.setScalar(0.2 + tau * 4.5);
      (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - tau / 2.6)) * Math.min(1, r.power / 7);
    }

    // ground tint per chapter
    const we = 1 - Math.exp(-dt * 1.3);
    for (let k = 0; k < 4; k++) wch[k] += ((k === chapter ? 1 : 0) - wch[k]) * we;
    bg.lerp(GROUND[chapter], we);
    (scene.fog as THREE.FogExp2).color.copy(bg);
    coreLight.intensity = wch[0] * 9 + wch[3] * 6 + (wch[1] + wch[2]) * 4;

    // camera: one eased move per chapter (same curve as the cubes), a slow drift, soft parallax
    const goal = CAM[camTween.to];
    const aspect = camera.aspect;
    const tallBoost = aspect < 1 ? Math.pow(1.15 / aspect, 0.6) : 1;
    const cu = Math.min(1, (t - camTween.t0) / camTween.dur);
    const ce = camTween.t0 === 0 ? outCubic(cu) : inOut(cu);
    camState.r = camTween.from.r + (goal.r * tallBoost - camTween.from.r) * ce;
    camState.el = camTween.from.el + (goal.el - camTween.from.el) * ce;
    camState.ly = camTween.from.ly + (goal.ly - camTween.from.ly) * ce;
    const pe = 1 - Math.exp(-dt * 1.5);
    par.x += (pointer.ndcX - par.x) * pe; par.y += (pointer.ndcY - par.y) * pe;
    camState.az = 0.6 + t * 0.02 + par.x * 0.07;
    const r = camState.r, el = camState.el + par.y * 0.035;
    camera.position.set(Math.sin(camState.az) * Math.cos(el) * r, Math.sin(el) * r + camState.ly, Math.cos(camState.az) * Math.cos(el) * r);
    camera.lookAt(0, camState.ly - (aspect < 1 ? 0.9 : 0.25), 0);

    stars.rotation.y = t * 0.006;
    flash *= Math.exp(-dt * 2.2);
    const ignite = built ? 1 : Math.min(1, Math.max(0, (t - 0.6) / 2));
    bloom.strength = 0.12 + 0.48 * ignite + flash * 0.6;
    composer.render();
  }

  const loop = (now: number) => {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(1 / 30, (now - (last || now)) / 1000);
    last = now;
    clockT += dt;
    render(dt);
    fpsAcc += dt; fpsN++;
    if (now - fpsT > 500) { hooks.onStats?.(Math.round(fpsN / Math.max(1e-3, fpsAcc)), N); fpsAcc = 0; fpsN = 0; fpsT = now; }
  };

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (reduce) render(0);
  };
  new ResizeObserver(resize).observe(host);
  resize();

  const update = () => {
    if (reduce) { render(0); return; }
    if (visible && !running) { running = true; last = 0; requestAnimationFrame(loop); }
    if (!visible) running = false;
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }, { threshold: 0 }).observe(host);
  update();

  // ---------------------------------------------------------------- input
  const toWorld = (cx: number, cy: number) => {
    const rect = host.getBoundingClientRect();
    pointer.ndcX = ((cx - rect.left) / rect.width) * 2 - 1;
    pointer.ndcY = -(((cy - rect.top) / rect.height) * 2 - 1);
    ray.setFromCamera(new THREE.Vector2(pointer.ndcX, pointer.ndcY), camera);
    plane.constant = chapter === 2 ? 0.5 : 0;
    return ray.ray.intersectPlane(plane, hit);
  };
  const onMove = (e: PointerEvent) => {
    if (reduce) return;
    const p = toWorld(e.clientX, e.clientY);
    if (!p || p.length() > 14) return;
    pointer.x = p.x; pointer.z = p.z; pointer.last = clockT;
  };
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerdown', (e) => {
    if (reduce) return;
    const p = toWorld(e.clientX, e.clientY);
    if (!p || p.length() > 14) return;
    pointer.last = clockT; pointer.x = p.x; pointer.z = p.z;
    pulseAt(p.x, chapter === 2 ? -0.5 : 0, p.z, 16);
  });

  return {
    setChapter,
    get count() { return N; },
  };
}
