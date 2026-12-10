import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { LIGHTING_OPTIONS, SOUND_OPTIONS } from '../../data/catalogue';
import { SfxTriggerId, stageSoundEngine } from '../../engine/soundEngine';
import {
  CameraPreset,
  DanceFloorStyle,
  DemoTier,
  EventPresetId,
  StageConfig,
  UploadedMedia,
  VenueId,
} from '../../types/configurator';

export interface Stage3DHandle {
  captureSnapshot: () => string | null;
  goToCamera: (preset: CameraPreset) => void;
  startTour: () => void;
  stopTour: () => void;
  triggerFxBurst: (fx: SfxTriggerId) => void;
}

interface Stage3DCanvasProps {
  config: StageConfig;
  tier: DemoTier;
  uploadedMedia: UploadedMedia | null;
  showDj?: boolean;
  onTourStateChange?: (touring: boolean, caption?: string) => void;
  onWebGLUnavailable?: () => void;
}

const STAGE_HEIGHT = 0.88;
const STAGE_DEPTH = 5.4;

interface BeamRig {
  pivot: THREE.Group;
  moving: boolean;
  index: number;
  count: number;
  outerMat: THREE.ShaderMaterial;
  coreMat: THREE.ShaderMaterial;
  pool: THREE.Mesh;
  poolMat: THREE.MeshBasicMaterial;
  lensMat: THREE.MeshBasicMaterial;
  flareMat: THREE.SpriteMaterial;
}

interface SparkParticle {
  originX: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

type DanceStyle = 'baila' | 'handsUp' | 'clap' | 'wave' | 'couple' | 'groove';

interface CrowdPersonSpec {
  x: number;
  z: number;
  baseY: number;
  heightScale: number;
  buildScale: number;
  yaw: number;
  phase: number;
  speed: number;
  isFemale: boolean;
  hasSkirt: boolean;
  hairKind: 'short' | 'long' | 'updo';
  onDanceFloor: boolean;
  danceStyle: DanceStyle;
  coupleCenterX?: number;
  coupleCenterZ?: number;
  coupleRadius?: number;
  coupleAngleOffset?: number;
  coupleSpinDir?: number;
}

interface DjRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
}

interface HumanPartGeometries {
  leg: THREE.BufferGeometry;
  shoe: THREE.BufferGeometry;
  skirt: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  hairShort: THREE.BufferGeometry;
  hairLong: THREE.BufferGeometry;
  hairUpdo: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
}

/** Procedural woven cloth + garment fold texture so suits & dresses look like real fabric, not shiny plastic */
function createHumanFabricTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#f0f0f3');
  grad.addColorStop(1, '#d8dae2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle vertical cloth drapery folds
  for (let x = 0; x < 128; x += 8) {
    const fg = ctx.createLinearGradient(x, 0, x + 8, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0.06)');
    fg.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    fg.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = fg;
    ctx.fillRect(x, 0, 8, 128);
  }
  // Micro textile weave grain
  ctx.fillStyle = 'rgba(0,0,0,0.045)';
  for (let y = 0; y < 128; y += 3) {
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillRect(x, 0, 1, 128);
  }
  // Subtle waist/belt shadow line
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 108, 128, 7);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Procedural hair strand texture to eliminate glossy plastic helmet reflections */
function createHumanHairTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 2) {
    const shade = 175 + ((x * 37) % 65);
    ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 4})`;
    ctx.fillRect(x, 0, 1.5, 128);
  }
  // Natural soft specular band across crown
  const shine = ctx.createLinearGradient(0, 18, 0, 62);
  shine.addColorStop(0, 'rgba(255,255,255,0)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 18, 128, 44);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Subtle realistic skin + soft facial shading texture (face centered at u = 0.5 -> +Z after rotateY(PI)) */
function createHumanHeadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const base = ctx.createLinearGradient(0, 0, 0, 128);
  base.addColorStop(0, '#fcf4ee');
  base.addColorStop(0.68, '#f5e7dc');
  base.addColorStop(0.84, '#dfcabd'); // subtle under-jaw neck shadow
  base.addColorStop(1, '#e8d5c8');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 128);

  const cx = 128; // u = 0.5 -> front face (+Z)
  // Soft warm cheeks
  for (const side of [-1, 1]) {
    const ch = ctx.createRadialGradient(cx + side * 20, 64, 2, cx + side * 20, 64, 15);
    ch.addColorStop(0, 'rgba(204, 118, 102, 0.2)');
    ch.addColorStop(1, 'rgba(204, 118, 102, 0)');
    ctx.fillStyle = ch;
    ctx.beginPath();
    ctx.arc(cx + side * 20, 64, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  // Natural eyebrows
  ctx.strokeStyle = 'rgba(42, 28, 22, 0.58)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 21, 46);
  ctx.quadraticCurveTo(cx - 13, 43, cx - 6, 46);
  ctx.moveTo(cx + 6, 46);
  ctx.quadraticCurveTo(cx + 13, 43, cx + 21, 46);
  ctx.stroke();

  // Subtle realistic shaded eyes
  for (const side of [-1, 1]) {
    const ex = cx + side * 13;
    ctx.fillStyle = 'rgba(255, 252, 248, 0.72)';
    ctx.beginPath();
    ctx.ellipse(ex, 54, 6.2, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(36, 24, 18, 0.78)';
    ctx.beginPath();
    ctx.arc(ex, 54, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(38, 25, 19, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ex, 55, 6.2, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Subtle nose bridge highlight & under-nose contour
  ctx.fillStyle = 'rgba(255, 250, 244, 0.25)';
  ctx.fillRect(cx - 2, 50, 4, 14);
  ctx.fillStyle = 'rgba(92, 62, 48, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, 66, 4.5, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft natural mouth / smile
  ctx.strokeStyle = 'rgba(138, 72, 64, 0.58)';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(cx - 9, 76);
  ctx.quadraticCurveTo(cx, 80, cx + 9, 76);
  ctx.stroke();

  // Subtle ear shading on left/right sides (u = 0.25 and u = 0.75)
  ctx.fillStyle = 'rgba(115, 78, 60, 0.22)';
  ctx.beginPath();
  ctx.ellipse(64, 58, 5, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(192, 58, 5, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObjectTree(group: THREE.Object3D) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
      seenGeo.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

/** Anatomically proportioned, seamless articulated human geometries for GPU-instanced dancers & DJ */
function createRealisticHumanPartGeometries(): HumanPartGeometries {
  // 1. Tailored Trouser / Leg (pivoted at hip y = 0, down to ankle y = -0.74)
  const legPts = [
    new THREE.Vector2(0.0, -0.75),
    new THREE.Vector2(0.052, -0.74), // ankle hem
    new THREE.Vector2(0.056, -0.58),
    new THREE.Vector2(0.064, -0.42), // calf
    new THREE.Vector2(0.068, -0.32), // knee
    new THREE.Vector2(0.086, -0.09), // thigh
    new THREE.Vector2(0.078, 0.03), // hip seat overlap
    new THREE.Vector2(0.0, 0.05),
  ];
  const leg = new THREE.LatheGeometry(legPts, 12);
  leg.scale(0.96, 1.0, 1.08);
  leg.computeVertexNormals();

  // 1B. Sleek Dress Shoe / Heel (pivoted at leg hip space, positioned at ankle/sole y = -0.80..-0.72)
  const shoe = new THREE.BoxGeometry(0.092, 0.072, 0.21);
  shoe.translate(0, -0.768, 0.042);

  // 2. Flowing Evening Gown / Saree Skirt (pivoted at waist y = 0, flaring smoothly to y = -0.76)
  const skirtPts = [
    new THREE.Vector2(0.0, -0.76),
    new THREE.Vector2(0.255, -0.76),
    new THREE.Vector2(0.228, -0.52),
    new THREE.Vector2(0.188, -0.26),
    new THREE.Vector2(0.158, -0.06),
    new THREE.Vector2(0.136, 0.03),
    new THREE.Vector2(0.0, 0.05),
  ];
  const skirt = new THREE.LatheGeometry(skirtPts, 16);
  skirt.scale(1.04, 1.0, 0.78);
  skirt.computeVertexNormals();

  // 3. Sculpted Tailored Torso (broad natural shoulder yoke + tapered waist, y = 0..0.565)
  const torsoPts = [
    new THREE.Vector2(0.0, -0.04),
    new THREE.Vector2(0.154, -0.02), // pelvis/hips
    new THREE.Vector2(0.136, 0.14), // waist
    new THREE.Vector2(0.182, 0.34), // ribcage/chest
    new THREE.Vector2(0.218, 0.465), // broad natural shoulders
    new THREE.Vector2(0.186, 0.535), // traps/collar shoulder blend
    new THREE.Vector2(0.074, 0.568), // collar base
    new THREE.Vector2(0.0, 0.568),
  ];
  const torso = new THREE.LatheGeometry(torsoPts, 16);
  torso.scale(1.04, 1.0, 0.68);
  torso.computeVertexNormals();

  // 4. Sculpted Neck + Natural Oval Head (rotateY(PI) puts seamless UV u=0.5 face toward +Z!)
  const headPts = [
    new THREE.Vector2(0.0, -0.025),
    new THREE.Vector2(0.058, -0.025),
    new THREE.Vector2(0.054, 0.065), // neck
    new THREE.Vector2(0.088, 0.118), // chin/jaw
    new THREE.Vector2(0.106, 0.178), // cheekbones
    new THREE.Vector2(0.107, 0.236), // temples
    new THREE.Vector2(0.082, 0.282), // crown
    new THREE.Vector2(0.0, 0.298),
  ];
  const head = new THREE.LatheGeometry(headPts, 16);
  head.rotateY(Math.PI);
  head.scale(0.92, 1.0, 1.04);
  head.computeVertexNormals();

  // 5. Realistic Short Styled Hair (wraps cleanly around crown, temples, and down the back nape!)
  const hairShortPts = [
    new THREE.Vector2(0.0, 0.085),
    new THREE.Vector2(0.088, 0.088), // back nape hairline
    new THREE.Vector2(0.114, 0.145),
    new THREE.Vector2(0.117, 0.215),
    new THREE.Vector2(0.112, 0.268),
    new THREE.Vector2(0.082, 0.302),
    new THREE.Vector2(0.0, 0.314),
  ];
  const hairShort = new THREE.LatheGeometry(hairShortPts, 16, Math.PI * 0.26, Math.PI * 1.48);
  hairShort.scale(0.96, 1.0, 1.07);
  hairShort.translate(0, 0.0, -0.008);
  hairShort.computeVertexNormals();

  // 6. Layered Long Wavy Hair (flows naturally over crown, sides, and upper back)
  const hairLongPts = [
    new THREE.Vector2(0.0, -0.07),
    new THREE.Vector2(0.112, -0.05),
    new THREE.Vector2(0.132, 0.045),
    new THREE.Vector2(0.128, 0.16),
    new THREE.Vector2(0.118, 0.245),
    new THREE.Vector2(0.084, 0.298),
    new THREE.Vector2(0.0, 0.314),
  ];
  const hairLong = new THREE.LatheGeometry(hairLongPts, 16, Math.PI * 0.3, Math.PI * 1.4);
  hairLong.scale(0.98, 1.0, 1.07);
  hairLong.translate(0, 0.0, -0.01);
  hairLong.computeVertexNormals();

  // 6B. Sleek Ballroom / Wedding Updo Bun (chignon volume at back-crown!)
  const hairUpdoPts = [
    new THREE.Vector2(0.0, 0.095),
    new THREE.Vector2(0.096, 0.105),
    new THREE.Vector2(0.118, 0.165),
    new THREE.Vector2(0.132, 0.215), // sculpted chignon fullness
    new THREE.Vector2(0.118, 0.268),
    new THREE.Vector2(0.084, 0.302),
    new THREE.Vector2(0.0, 0.314),
  ];
  const hairUpdo = new THREE.LatheGeometry(hairUpdoPts, 16, Math.PI * 0.24, Math.PI * 1.52);
  hairUpdo.scale(0.97, 1.02, 1.18);
  hairUpdo.translate(0, 0.004, -0.022);
  hairUpdo.computeVertexNormals();

  // 7. Fuller Seamless Upper Arm (deltoid cap blends directly inside torso shoulder!)
  const upperArmPts = [
    new THREE.Vector2(0.0, 0.062),
    new THREE.Vector2(0.066, 0.036), // fuller deltoid cap
    new THREE.Vector2(0.06, -0.055),
    new THREE.Vector2(0.051, -0.175),
    new THREE.Vector2(0.045, -0.275), // elbow
    new THREE.Vector2(0.0, -0.295),
  ];
  const upperArm = new THREE.LatheGeometry(upperArmPts, 12);
  upperArm.computeVertexNormals();

  // 8. Natural Forearm + Sculpted Hand (pivoted at elbow y = 0, down to fingertips y = -0.30)
  const forearmPts = [
    new THREE.Vector2(0.0, 0.034),
    new THREE.Vector2(0.046, 0.018), // seamless elbow cap
    new THREE.Vector2(0.043, -0.075),
    new THREE.Vector2(0.033, -0.205), // wrist
    new THREE.Vector2(0.04, -0.252), // palm
    new THREE.Vector2(0.028, -0.295), // fingers
    new THREE.Vector2(0.0, -0.308),
  ];
  const forearm = new THREE.LatheGeometry(forearmPts, 12);
  forearm.scale(0.92, 1.0, 1.12);
  forearm.computeVertexNormals();

  return { leg, shoe, skirt, torso, head, hairShort, hairLong, hairUpdo, upperArm, forearm };
}

/** Procedural PMREM studio/venue IBL matching each venue & Day/Night mood */
function buildVenuePmrem(
  renderer: THREE.WebGLRenderer,
  venue: VenueId,
  night: boolean,
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const isDay = !night;
  const isBallroom = venue === 'hotel';
  const isOutdoor = venue === 'outdoor';

  envScene.background = new THREE.Color(
    isOutdoor
      ? isDay
        ? 0x7cb5ec
        : 0x132242
      : isBallroom
        ? isDay
          ? 0x5c4632
          : 0x2b1e14
        : 0x121b2e,
  );

  const addCard = (
    color: number,
    intensity: number,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    envScene.add(m);
  };

  if (isOutdoor && isDay) {
    addCard(0xfff5e0, 2.5, 28, 14, 10, 12, -14, 0.3, -0.4);
    addCard(0x8bc4ff, 1.9, 32, 32, 0, 18, 0, Math.PI / 2, 0);
    addCard(0xffe0b2, 1.8, 24, 10, -10, 8, -14, 0.2, 0.4);
  } else if (isBallroom) {
    addCard(0xffe0a3, 2.8, 18, 18, 0, 13, 2, Math.PI / 2, 0);
    addCard(0xf5c478, 1.9, 18, 9, -14, 6, 0, 0, Math.PI / 2);
    addCard(0xf5c478, 1.9, 18, 9, 14, 6, 0, 0, -Math.PI / 2);
  } else {
    addCard(0x9ec0ff, 2.1, 24, 10, 0, 15, 0, Math.PI / 2, 0);
    addCard(0x38bdf8, 1.6, 12, 12, -15, 5, 2, 0, Math.PI / 2);
    addCard(0xf5c469, 1.5, 12, 12, 15, 5, 2, 0, -Math.PI / 2);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  disposeObjectTree(envScene);
  pmrem.dispose();
  return rt;
}

function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#0E1A36') },
      midColor: { value: new THREE.Color('#1A2E56') },
      horizonColor: { value: new THREE.Color('#2B4678') },
      groundColor: { value: new THREE.Color('#0C1322') },
      sunDir: { value: new THREE.Vector3(0.35, 0.22, -0.91).normalize() },
      sunColor: { value: new THREE.Color('#FFD29D') },
      sunIntensity: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float sunIntensity;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;
        vec3 col;
        if (h >= 0.0) {
          vec3 lowMix = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(lowMix, topColor, smoothstep(0.22, 0.85, h));
        } else {
          col = mix(horizonColor * 0.65, groundColor, smoothstep(0.0, -0.25, h));
        }
        if (sunIntensity > 0.01) {
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * pow(s, 8.0) * 0.45 * sunIntensity;
          col += vec3(1.0, 0.97, 0.9) * pow(s, 140.0) * 1.1 * sunIntensity;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createVolumetricBeamMaterial(softness = 2.4): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      color: { value: new THREE.Color('#FF3D57') },
      opacity: { value: 0.24 },
      len: { value: 5.5 },
      softness: { value: softness },
      time: { value: 0 },
    },
    vertexShader: `
      varying float vH;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vH = position.y;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform float opacity;
      uniform float len;
      uniform float softness;
      uniform float time;
      varying float vH;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 V = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormalView), V));
        float edge = pow(clamp(ndotv, 0.0, 1.0), softness);
        float vertical = pow(clamp(1.0 + vH / len, 0.0, 1.0), 1.65);
        float topSmooth = smoothstep(0.0, -0.32, vH);
        float shimmer = 0.94 + 0.06 * sin(vH * 2.0 + time * 1.2);
        float a = opacity * edge * vertical * topSmooth * shimmer;
        gl_FragColor = vec4(color, a);
      }
    `,
  });
}

function createSoftCircleTexture(innerAlpha = 1.0, midStop = 0.4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(255,255,255,${innerAlpha})`);
  g.addColorStop(midStop, `rgba(255,255,255,${innerAlpha * 0.3})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createLensFlareTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 58);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const streak = ctx.createLinearGradient(6, 64, 122, 64);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(6, 62, 116, 4);
  return new THREE.CanvasTexture(c);
}

function createStudioFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#131b2c';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createHoneycombGrilleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b212e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#07090f';
  for (let y = 4; y < 128; y += 7) {
    const offset = (y / 7) % 2 === 0 ? 0 : 3.5;
    for (let x = 4; x < 128; x += 7) {
      ctx.beginPath();
      ctx.arc(x + offset, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createRearCabinetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f1420';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#2a364d';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.fillStyle = '#182032';
  ctx.fillRect(72, 72, 112, 112);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(122, 122, 10, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createLedMeshPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const c = document.createElement('canvas');
  c.width = 6;
  c.height = 6;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = 'rgba(0,0,0,0.24)';
    g.fillRect(5, 0, 1, 6);
    g.fillRect(0, 5, 6, 1);
  }
  return ctx.createPattern(c, 'repeat');
}

function hexToRgbStr(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 255;
  const g = parseInt(clean.slice(2, 4), 16) || 61;
  const b = parseInt(clean.slice(4, 6), 16) || 87;
  return `${r}, ${g}, ${b}`;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const Stage3DCanvas = forwardRef<Stage3DHandle, Stage3DCanvasProps>(
  ({ config, tier, uploadedMedia, showDj = true, onTourStateChange, onWebGLUnavailable }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const configRef = useRef(config);
    const tierRef = useRef(tier);
    const mediaRef = useRef(uploadedMedia);
    const showDjRef = useRef(showDj);
    const tourCbRef = useRef(onTourStateChange);

    configRef.current = config;
    tierRef.current = tier;
    mediaRef.current = uploadedMedia;
    showDjRef.current = showDj;
    tourCbRef.current = onTourStateChange;

    const runtimeRef = useRef<{
      renderNow: () => void;
      goToCamera: (preset: CameraPreset) => void;
      startTour: () => void;
      stopTour: () => void;
      syncScene: () => void;
      markLedDirty: () => void;
      triggerFxBurst: (fx: SfxTriggerId) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        const canvas = canvasRef.current;
        if (!canvas || !runtimeRef.current) return null;
        runtimeRef.current.renderNow();
        return canvas.toDataURL('image/png');
      },
      goToCamera: (preset) => runtimeRef.current?.goToCamera(preset),
      startTour: () => runtimeRef.current?.startTour(),
      stopTour: () => runtimeRef.current?.stopTour(),
      triggerFxBurst: (fx) => runtimeRef.current?.triggerFxBurst(fx),
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
      } catch {
        onWebGLUnavailable?.();
        return;
      }

      const isMobile = window.innerWidth < 768;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.shadowMap.enabled = !isMobile;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0f1729);
      scene.fog = new THREE.FogExp2(0x10192c, 0.011);

      const pmremCache = new Map<string, THREE.WebGLRenderTarget>();

      const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 240);
      camera.position.set(0, 3.25, 16.8);

      const controls = new OrbitControls(camera, canvas);
      controls.target.set(0, 2.55, -0.4);
      controls.maxPolarAngle = Math.PI / 2.04;
      controls.minPolarAngle = 0.14;
      controls.minAzimuthAngle = -Math.PI * 0.48;
      controls.maxAzimuthAngle = Math.PI * 0.48;
      controls.minDistance = 5.5;
      controls.maxDistance = 30;
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;

      // 360° Atmospheric Sky Dome
      const skyMat = createSkyDomeMaterial();
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(110, 36, 24), skyMat);
      scene.add(skyDome);

      // Balanced Architectural Venue + Stage Lighting (NO pitch-black backgrounds!)
      const hemiLight = new THREE.HemisphereLight(0xc2d8ff, 0x1e2638, 0.85);
      const keySun = new THREE.DirectionalLight(0xfff4e4, 0.95);
      keySun.position.set(10, 18, 14);
      if (!isMobile) {
        keySun.castShadow = true;
        keySun.shadow.mapSize.width = 1024;
        keySun.shadow.mapSize.height = 1024;
        keySun.shadow.camera.near = 2;
        keySun.shadow.camera.far = 48;
        keySun.shadow.camera.left = -16;
        keySun.shadow.camera.right = 16;
        keySun.shadow.camera.top = 16;
        keySun.shadow.camera.bottom = -16;
        keySun.shadow.bias = -0.0005;
      }
      const rimBack = new THREE.DirectionalLight(0x9ec0ff, 0.78);
      rimBack.position.set(-8, 10, -10);

      // Dedicated Venue Interior Illumination Lights so Ballroom/Hall architecture shines!
      const venueAmbL = new THREE.PointLight(0xffdba0, 14, 34, 1.25);
      venueAmbL.position.set(-8.5, 5.8, -1.5);
      const venueAmbR = new THREE.PointLight(0xffdba0, 14, 34, 1.25);
      venueAmbR.position.set(8.5, 5.8, -1.5);

      const ledBounceLight = new THREE.PointLight(0xff3d57, 18, 34, 1.45);
      ledBounceLight.position.set(0, 3.6, -0.2);
      const stageWashL = new THREE.PointLight(0xff3d57, 12, 24, 1.55);
      stageWashL.position.set(-5.2, 4.2, 2.8);
      const stageWashR = new THREE.PointLight(0xff3d57, 12, 24, 1.55);
      stageWashR.position.set(5.2, 4.2, 2.8);
      const crowdRimLight = new THREE.PointLight(0xff3d57, 12, 26, 1.5);
      crowdRimLight.position.set(0, 3.0, 4.2);
      const danceFloorFillLight = new THREE.PointLight(0xfff0d8, 13, 24, 1.35);
      danceFloorFillLight.position.set(0, 5.8, 7.4);
      const strobeFlashLight = new THREE.PointLight(0xffffff, 0, 40, 1.2);
      strobeFlashLight.position.set(0, 6.5, 2.8);

      scene.add(
        hemiLight,
        keySun,
        rimBack,
        venueAmbL,
        venueAmbR,
        ledBounceLight,
        stageWashL,
        stageWashR,
        crowdRimLight,
        danceFloorFillLight,
        strobeFlashLight,
      );

      // Reflective Architectural Venue Floor
      const floorGridTex = createStudioFloorTexture();
      const reflectorGeo = new THREE.PlaneGeometry(56, 50);
      const mirrorFloor = new Reflector(reflectorGeo, {
        clipBias: 0.004,
        textureWidth: isMobile ? 256 : 512,
        textureHeight: isMobile ? 256 : 512,
        color: 0x55627a,
      });
      mirrorFloor.rotation.x = -Math.PI / 2;
      mirrorFloor.position.set(0, -0.005, 4.0);
      scene.add(mirrorFloor);

      const floorOverlayMat = new THREE.MeshStandardMaterial({
        color: 0x162033,
        map: floorGridTex,
        roughness: 0.2,
        metalness: 0.35,
        transparent: true,
        opacity: 0.68,
      });
      const floorOverlay = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), floorOverlayMat);
      floorOverlay.rotation.x = -Math.PI / 2;
      floorOverlay.position.set(0, 0.002, 4.0);
      floorOverlay.receiveShadow = true;
      scene.add(floorOverlay);

      // Reusable Procedural Textures
      const poolTex = createSoftCircleTexture(1.0, 0.4);
      const bokehTex = createSoftCircleTexture(0.95, 0.35);
      const flareTex = createLensFlareTexture();
      const grilleTex = createHoneycombGrilleTexture();
      const rearCabTex = createRearCabinetTexture();

      // Contact Shadow beneath Stage Platform
      const shadowPadMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: 0x000000,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const stageContactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowPadMat);
      stageContactShadow.rotation.x = -Math.PI / 2;
      stageContactShadow.position.set(0, 0.008, 0.3);
      scene.add(stageContactShadow);

      // Post-Processing Composer
      const composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.38, 0.58, 0.86);
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);

      // Dynamic LED Wall Canvas
      const ledCanvas = document.createElement('canvas');
      ledCanvas.width = 896;
      ledCanvas.height = 448;
      const ledCtx = ledCanvas.getContext('2d')!;
      const cachedGridPattern = createLedMeshPattern(ledCtx);
      const ledTex = new THREE.CanvasTexture(ledCanvas);
      ledTex.colorSpace = THREE.SRGBColorSpace;
      ledTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      // Dynamic Illuminated Dance Floor Canvas Texture
      const dfCanvas = document.createElement('canvas');
      dfCanvas.width = 512;
      dfCanvas.height = 384;
      const dfCtx = dfCanvas.getContext('2d')!;
      const danceFloorTex = new THREE.CanvasTexture(dfCanvas);
      danceFloorTex.colorSpace = THREE.SRGBColorSpace;
      danceFloorTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      // Dynamic 3-Panel Wrap-Around DJ Booth Front LED Pixel Matrix Texture
      const boothLedCanvas = document.createElement('canvas');
      boothLedCanvas.width = 576;
      boothLedCanvas.height = 192;
      const boothLedCtx = boothLedCanvas.getContext('2d')!;
      const boothLedTex = new THREE.CanvasTexture(boothLedCanvas);
      boothLedTex.colorSpace = THREE.SRGBColorSpace;
      boothLedTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      // Persistent Sub-Groups
      const venueGroup = new THREE.Group();
      const stageGroup = new THREE.Group();
      const danceFloorGroup = new THREE.Group();
      const planDecorGroup = new THREE.Group();
      const ledGroup = new THREE.Group();
      const ledSupportGroup = new THREE.Group();
      const boothGroup = new THREE.Group();
      const speakersGroup = new THREE.Group();
      const trussLightsGroup = new THREE.Group();
      const fxGroup = new THREE.Group();
      const crowdGroup = new THREE.Group();
      const ambientDustGroup = new THREE.Group();
      scene.add(
        venueGroup,
        stageGroup,
        danceFloorGroup,
        planDecorGroup,
        ledGroup,
        ledSupportGroup,
        boothGroup,
        speakersGroup,
        trussLightsGroup,
        fxGroup,
        crowdGroup,
        ambientDustGroup,
      );

      // Subtle Floating Bokeh Motes
      const dustCount = isMobile ? 55 : 110;
      const dustPos = new Float32Array(dustCount * 3);
      const dustPhases = new Float32Array(dustCount);
      for (let i = 0; i < dustCount; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 22;
        dustPos[i * 3 + 1] = 1.0 + Math.random() * 7.5;
        dustPos[i * 3 + 2] = -3 + Math.random() * 14;
        dustPhases[i] = Math.random() * Math.PI * 2;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      const dustMat = new THREE.PointsMaterial({
        color: 0xffffff,
        map: bokehTex,
        size: 0.13,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      ambientDustGroup.add(new THREE.Points(dustGeo, dustMat));

      // Shared Procedural Human Textures (woven fabric, layered hair strands, realistic shaded face)
      const humanFabricTex = createHumanFabricTexture();
      const humanHairTex = createHumanHairTexture();
      const humanHeadTex = createHumanHeadTexture();

      // Shared Accent Materials
      const stageNeonMat = new THREE.MeshBasicMaterial({ color: '#FF3D57', toneMapped: false });
      const dfNeonMat = new THREE.MeshBasicMaterial({ color: '#E5B96F', toneMapped: false });
      const archFinGlowMat = new THREE.MeshBasicMaterial({
        color: '#FF3D57',
        transparent: true,
        opacity: 0.55,
        toneMapped: false,
      });
      const boothFacadeMat = new THREE.MeshBasicMaterial({
        map: boothLedTex,
        toneMapped: false,
        color: new THREE.Color(1.0, 1.0, 1.0),
      });
      const boothProScreenMat = new THREE.MeshBasicMaterial({
        map: ledTex,
        toneMapped: false,
        color: new THREE.Color(0.95, 0.95, 0.95),
      });
      const boothStdFrontMat = new THREE.MeshPhysicalMaterial({
        color: 0x121826,
        emissive: new THREE.Color('#FF3D57'),
        emissiveIntensity: 0.28,
        roughness: 0.16,
        metalness: 0.45,
        clearcoat: 0.9,
      });
      const ledHaloMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#FF3D57',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const stageSpillMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#FF3D57',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });

      const keys = {
        venue: '',
        stage: '',
        danceFloor: '',
        planDecor: '',
        ledSupport: '',
        booth: '',
        speakers: '',
        trussLights: '',
        fx: '',
        crowd: '',
      };

      let beams: BeamRig[] = [];
      let laserCones: { mesh: THREE.Mesh; idx: number }[] = [];
      let woofers: THREE.Mesh[] = [];
      let djRig: DjRig | null = null;
      let sparkSystem: {
        points: THREE.Points;
        positions: Float32Array;
        particles: SparkParticle[];
        emitters: number[];
        alwaysOn: boolean;
      } | null = null;

      let crowdData: {
        specs: CrowdPersonSpec[];
        shadowDisc: THREE.InstancedMesh;
        leftLeg: THREE.InstancedMesh;
        rightLeg: THREE.InstancedMesh;
        leftShoe: THREE.InstancedMesh;
        rightShoe: THREE.InstancedMesh;
        skirt: THREE.InstancedMesh;
        torso: THREE.InstancedMesh;
        head: THREE.InstancedMesh;
        hairShort: THREE.InstancedMesh;
        hairLong: THREE.InstancedMesh;
        hairUpdo: THREE.InstancedMesh;
        leftUpperArm: THREE.InstancedMesh;
        rightUpperArm: THREE.InstancedMesh;
        leftForearm: THREE.InstancedMesh;
        rightForearm: THREE.InstancedMesh;
      } | null = null;

      let danceFloorDeckMat: THREE.MeshPhysicalMaterial | null = null;
      let lastDfDrawMs = 0;
      let lastBoothLedDrawMs = 0;

      const fxBursts = { spark: 0, laser: 0, cheer: 0, drop: 0 };

      // Persistent Scalable LED Wall + Satin Glass Glaze Overlay
      const ledScreenMat = new THREE.MeshBasicMaterial({
        map: ledTex,
        toneMapped: false,
        color: new THREE.Color(1.0, 1.0, 1.0),
      });
      const ledGlassGlazeMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b0e16,
        roughness: 0.12,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      });
      const ledBezelMat = new THREE.MeshStandardMaterial({
        color: 0x111724,
        map: rearCabTex,
        roughness: 0.34,
        metalness: 0.78,
      });
      const ledScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ledScreenMat);
      const ledGlassMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ledGlassGlazeMat);
      const ledBezelMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.26), ledBezelMat);
      ledBezelMesh.castShadow = true;
      const ledHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ledHaloMat);
      const ledDeckSpillMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), stageSpillMat);
      ledDeckSpillMesh.rotation.x = -Math.PI / 2;
      ledGroup.add(ledScreenMesh, ledGlassMesh, ledBezelMesh, ledHaloMesh, ledDeckSpillMesh);

      let camAnim: {
        startPos: THREE.Vector3;
        endPos: THREE.Vector3;
        startTarget: THREE.Vector3;
        endTarget: THREE.Vector3;
        elapsed: number;
        duration: number;
      } | null = null;
      let touring = false;
      let tourTimer: number | null = null;

      const stopTour = () => {
        if (tourTimer !== null) {
          window.clearTimeout(tourTimer);
          tourTimer = null;
        }
        if (touring) {
          touring = false;
          tourCbRef.current?.(false);
        }
      };

      controls.addEventListener('start', () => {
        camAnim = null;
        stopTour();
      });

      const goToCamera = (preset: CameraPreset) => {
        const cfg = configRef.current;
        const span = Math.max(cfg.stW, cfg.ledW + 2.5);
        const heroDist = Math.max(14.6, span * 1.18 + 3.8);

        const map: Record<CameraPreset, [[number, number, number], [number, number, number]]> = {
          front: [
            [0, STAGE_HEIGHT + 3.25, heroDist + 0.65],
            [0, STAGE_HEIGHT + 1.85, 0.55],
          ],
          crowd: [
            [2.4, 2.25, heroDist - 0.8],
            [0, STAGE_HEIGHT + 2.15, -0.6],
          ],
          dj: [
            [0, STAGE_HEIGHT + 2.05, -0.92],
            [0, 1.55, 11],
          ],
          top: [
            [0, 21.5, 6.8],
            [0, 0, 2.0],
          ],
          side: [
            [12.8, 3.8, 10.6],
            [0, 2.3, -0.3],
          ],
        };
        const [p, tgt] = map[preset];
        camAnim = {
          startPos: camera.position.clone(),
          endPos: new THREE.Vector3(...p),
          startTarget: controls.target.clone(),
          endTarget: new THREE.Vector3(...tgt),
          elapsed: 0,
          duration: 0.85,
        };
      };

      const startTour = () => {
        stopTour();
        touring = true;
        const seq: Array<{ cam: CameraPreset; label: string }> = [
          { cam: 'front', label: 'Signature Architectural Elevation' },
          { cam: 'side', label: 'Line-Array & Rigging Profile' },
          { cam: 'dj', label: 'Performer Console POV' },
          { cam: 'crowd', label: 'Audience Perspective' },
          { cam: 'top', label: '360° Venue Overview' },
          { cam: 'front', label: 'Ready for Showtime' },
        ];
        let idx = 0;
        const next = () => {
          if (!touring || idx >= seq.length) {
            stopTour();
            return;
          }
          const item = seq[idx++];
          goToCamera(item.cam);
          tourCbRef.current?.(true, item.label);
          tourTimer = window.setTimeout(next, 3200);
        };
        next();
      };

      const addBox = (
        w: number,
        h: number,
        d: number,
        mat: THREE.Material,
        x: number,
        y: number,
        z: number,
        parent: THREE.Object3D,
        castShadow = false,
      ) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        if (castShadow) m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      };

      const addContactAo = (
        w: number,
        d: number,
        x: number,
        y: number,
        z: number,
        parent: THREE.Object3D,
        opacity = 0.62,
      ) => {
        const aoMat = new THREE.MeshBasicMaterial({
          map: poolTex,
          color: 0x000000,
          transparent: true,
          opacity,
          depthWrite: false,
        });
        const ao = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aoMat);
        ao.rotation.x = -Math.PI / 2;
        ao.position.set(x, y, z);
        parent.add(ao);
      };

      const addBar = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, parent: THREE.Object3D) => {
        const dir = new THREE.Vector3().subVectors(b, a);
        const len = dir.length();
        if (len < 0.001) return;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
        m.position.copy(a).addScaledVector(dir, 0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        parent.add(m);
      };

      const buildBoxTrussSpan = (
        xStart: number,
        xEnd: number,
        yBottom: number,
        zCenter: number,
        size: number,
        mat: THREE.Material,
        parent: THREE.Object3D,
      ) => {
        const half = size / 2;
        const yTop = yBottom + size;
        const zFront = zCenter + half;
        const zBack = zCenter - half;

        for (const y of [yBottom, yTop]) {
          for (const z of [zFront, zBack]) {
            addBar(new THREE.Vector3(xStart, y, z), new THREE.Vector3(xEnd, y, z), 0.032, mat, parent);
          }
        }
        const span = Math.abs(xEnd - xStart);
        const bays = Math.max(5, Math.round(span / 0.66));
        for (let i = 0; i < bays; i++) {
          const x0 = xStart + (i * span) / bays;
          const x1 = xStart + ((i + 1) * span) / bays;
          const flip = i % 2 === 0;
          addBar(new THREE.Vector3(flip ? x0 : x1, yBottom, zFront), new THREE.Vector3(flip ? x1 : x0, yTop, zFront), 0.014, mat, parent);
          addBar(new THREE.Vector3(flip ? x1 : x0, yBottom, zBack), new THREE.Vector3(flip ? x0 : x1, yTop, zBack), 0.014, mat, parent);
          addBar(new THREE.Vector3(flip ? x0 : x1, yBottom, zFront), new THREE.Vector3(flip ? x1 : x0, yBottom, zBack), 0.012, mat, parent);
          addBar(new THREE.Vector3(x0, yBottom, zFront), new THREE.Vector3(x0, yTop, zFront), 0.012, mat, parent);
          addBar(new THREE.Vector3(x0, yBottom, zBack), new THREE.Vector3(x0, yTop, zBack), 0.012, mat, parent);
        }
      };

      const buildVerticalTrussTower = (
        x: number,
        yBottom: number,
        yTop: number,
        zCenter: number,
        size: number,
        mat: THREE.Material,
        parent: THREE.Object3D,
      ) => {
        const half = size / 2;
        for (const dx of [-half, half]) {
          for (const dz of [-half, half]) {
            addBar(new THREE.Vector3(x + dx, yBottom, zCenter + dz), new THREE.Vector3(x + dx, yTop, zCenter + dz), 0.032, mat, parent);
          }
        }
        const h = yTop - yBottom;
        const bays = Math.max(6, Math.round(h / 0.62));
        for (let i = 0; i < bays; i++) {
          const y0 = yBottom + (i * h) / bays;
          const y1 = yBottom + ((i + 1) * h) / bays;
          const flip = i % 2 === 0;
          addBar(new THREE.Vector3(x + (flip ? -half : half), y0, zCenter + half), new THREE.Vector3(x + (flip ? half : -half), y1, zCenter + half), 0.014, mat, parent);
          addBar(new THREE.Vector3(x - half, y0, zCenter + (flip ? -half : half)), new THREE.Vector3(x - half, y1, zCenter + (flip ? half : -half)), 0.012, mat, parent);
          addBar(new THREE.Vector3(x + half, y0, zCenter + (flip ? half : -half)), new THREE.Vector3(x + half, y1, zCenter + (flip ? -half : half)), 0.012, mat, parent);
        }
      };

      /**
       * Well-Lit, Camera-Framed Indoor & Outdoor 3D Venues!
       * Every column, chandelier, ceiling cove, festoon string, and palm sits
       * cleanly inside the camera FOV (y = 0..7.6m, x = -12..+12m) — NEVER pitch-black!
       */
      const buildArchitecturalVenue = (venue: VenueId, night: boolean) => {
        disposeObjectTree(venueGroup);

        if (venue === 'hotel') {
          // === 5-STAR LUXURY INDOOR HOTEL BALLROOM (Warm Cream, Walnut & Champagne Gold!) ===
          skyMat.uniforms.topColor.value.set(night ? '#261B12' : '#4A3726');
          skyMat.uniforms.midColor.value.set(night ? '#35261A' : '#5E4733');
          skyMat.uniforms.horizonColor.value.set(night ? '#473322' : '#735840');
          skyMat.uniforms.groundColor.value.set('#1C140E');
          skyMat.uniforms.sunIntensity.value = 0;

          const creamPanelMat = new THREE.MeshStandardMaterial({
            color: night ? 0x3d2e20 : 0x705842,
            roughness: 0.55,
            metalness: 0.12,
          });
          const walnutTrimMat = new THREE.MeshStandardMaterial({
            color: night ? 0x241911 : 0x3b2a1d,
            roughness: 0.45,
            metalness: 0.2,
          });
          const marbleColMat = new THREE.MeshPhysicalMaterial({
            color: night ? 0x574432 : 0x9c846c,
            roughness: 0.22,
            metalness: 0.1,
            clearcoat: 0.7,
          });
          const champagneGold = new THREE.MeshStandardMaterial({
            color: 0xf0c475,
            metalness: 0.88,
            roughness: 0.22,
          });
          const warmCrystal = new THREE.MeshBasicMaterial({ color: 0xffe6ad, toneMapped: false });

          // Framed Rear & Side Ballroom Wainscot Walls (Right inside camera FOV!)
          addBox(30, 8.6, 0.5, walnutTrimMat, 0, 4.3, -6.2, venueGroup);
          for (let px = -11.5; px <= 11.5; px += 4.6) {
            addBox(3.8, 6.8, 0.12, creamPanelMat, px, 4.1, -5.9, venueGroup);
            // Gold rectangular molding frame
            addBox(3.9, 0.06, 0.16, champagneGold, px, 7.5, -5.88, venueGroup);
            addBox(3.9, 0.06, 0.16, champagneGold, px, 0.75, -5.88, venueGroup);
          }

          // Fluted Marble Columns + Glowing Wall Sconces at x = ±12.8 & Rear Pilasters
          for (const cx of [-11.8, -6.9, 6.9, 11.8]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 8.2, 16), marbleColMat);
            col.position.set(cx, 4.1, -5.65);
            venueGroup.add(col);
            addBox(0.82, 0.22, 0.82, champagneGold, cx, 0.12, -5.65, venueGroup);
            addBox(0.82, 0.22, 0.82, champagneGold, cx, 8.05, -5.65, venueGroup);
            // Warm Glowing Ballroom Wall Sconce at y = 4.2m
            addBox(0.14, 0.65, 0.14, warmCrystal, cx, 4.4, -5.3, venueGroup);
            const sconceGlow = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: bokehTex,
                color: 0xffd588,
                transparent: true,
                opacity: 0.55,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
              }),
            );
            sconceGlow.scale.set(2.4, 2.4, 1);
            sconceGlow.position.set(cx, 4.4, -5.2);
            venueGroup.add(sconceGlow);
          }

          for (const side of [-1, 1]) {
            addBox(0.5, 8.6, 28, walnutTrimMat, side * 14.2, 4.3, 4.5, venueGroup);
            for (let z = -3; z <= 12; z += 5.0) {
              const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 8.2, 14), marbleColMat);
              col.position.set(side * 13.7, 4.1, z);
              venueGroup.add(col);
              addBox(0.12, 0.65, 0.12, warmCrystal, side * 13.35, 4.3, z, venueGroup);
            }
          }

          // Coffered Ballroom Ceiling Beams at y = 8.25m (Visible in Hero View!)
          for (let z = -5.5; z <= 12.5; z += 4.5) {
            addBox(28.5, 0.32, 0.42, walnutTrimMat, 0, 8.25, z, venueGroup);
            addBox(28.0, 0.05, 0.09, champagneGold, 0, 8.08, z, venueGroup);
          }

          // 3 Sparkling Multi-Tier Crystal-Gold Chandeliers at y = 6.75m (RIGHT INSIDE HERO FOV!)
          for (const cx of [-6.4, 0, 6.4]) {
            const cz = cx === 0 ? 3.8 : 2.2;
            const ch = new THREE.Group();
            ch.position.set(cx, 6.85, cz);
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8), champagneGold);
            rod.position.y = 0.7;
            ch.add(rod);
            const radii = [1.18, 0.78, 0.42];
            radii.forEach((rad, rIdx) => {
              const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.038, 10, 28), champagneGold);
              ring.rotation.x = Math.PI / 2;
              ring.position.y = -rIdx * 0.36;
              ch.add(ring);
              const bulbs = 12 - rIdx * 3;
              for (let b = 0; b < bulbs; b++) {
                const ang = (b / bulbs) * Math.PI * 2;
                const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), warmCrystal);
                crystal.position.set(Math.cos(ang) * rad, -rIdx * 0.36 - 0.11, Math.sin(ang) * rad);
                ch.add(crystal);
              }
            });
            const glow = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: bokehTex,
                color: 0xffd78e,
                transparent: true,
                opacity: 0.62,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
              }),
            );
            glow.scale.set(4.4, 3.2, 1);
            glow.position.y = -0.25;
            ch.add(glow);
            venueGroup.add(ch);
          }
        } else if (venue === 'outdoor') {
          // === LUXURY OUTDOOR COASTAL ESTATE / OPEN-AIR LAWN (Day & Night!) ===
          if (night) {
            skyMat.uniforms.topColor.value.set('#0B1938');
            skyMat.uniforms.midColor.value.set('#172E5C');
            skyMat.uniforms.horizonColor.value.set('#2C4D82');
            skyMat.uniforms.groundColor.value.set('#0D1E15');
            skyMat.uniforms.sunIntensity.value = 0.0;
          } else {
            // Crisp Bright Coastal Daylight / Golden Afternoon!
            skyMat.uniforms.topColor.value.set('#3A7BD5');
            skyMat.uniforms.midColor.value.set('#7BB5F5');
            skyMat.uniforms.horizonColor.value.set('#FFE8C8');
            skyMat.uniforms.groundColor.value.set('#264D2C');
            skyMat.uniforms.sunDir.value.set(0.35, 0.22, -0.91).normalize();
            skyMat.uniforms.sunColor.value.set('#FFE1A8');
            skyMat.uniforms.sunIntensity.value = 1.0;
          }

          if (night) {
            const rand = seededRandom(42);
            const starCount = 240;
            const sPos = new Float32Array(starCount * 3);
            for (let i = 0; i < starCount; i++) {
              const theta = rand() * Math.PI * 2;
              const phi = 0.1 + rand() * 0.65;
              const R = 82;
              sPos[i * 3] = Math.cos(theta) * Math.cos(phi) * R;
              sPos[i * 3 + 1] = Math.sin(phi) * R;
              sPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * R;
            }
            const sGeo = new THREE.BufferGeometry();
            sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
            const sMat = new THREE.PointsMaterial({
              color: 0xf0f6ff,
              map: bokehTex,
              size: 0.72,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              toneMapped: false,
            });
            venueGroup.add(new THREE.Points(sGeo, sMat));
          }

          // White Resort Stone Balustrade Terrace + Shimmering Coastal Ocean Behind Stage
          const terraceStone = new THREE.MeshStandardMaterial({
            color: night ? 0x3c475c : 0xe8edf5,
            roughness: 0.48,
            metalness: 0.1,
          });
          const waterMat = new THREE.MeshPhysicalMaterial({
            color: night ? 0x132b52 : 0x3c82c4,
            roughness: 0.12,
            metalness: 0.55,
            clearcoat: 1.0,
          });
          addBox(46, 0.42, 0.8, terraceStone, 0, 0.21, -7.2, venueGroup);
          addBox(46, 0.12, 0.45, terraceStone, 0, 0.92, -7.2, venueGroup);
          for (let bx = -20; bx <= 20; bx += 2.0) {
            addBox(0.18, 0.5, 0.18, terraceStone, bx, 0.65, -7.2, venueGroup);
          }

          const ocean = new THREE.Mesh(new THREE.PlaneGeometry(180, 65), waterMat);
          ocean.rotation.x = -Math.PI / 2;
          ocean.position.set(0, -0.06, -40);
          venueGroup.add(ocean);

          // Warm Architectural Festoon String Lights Draped Visibly Inside Camera FOV!
          const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e2533, metalness: 0.8, roughness: 0.3 });
          const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe29e, toneMapped: false });
          for (const side of [-1, 1]) {
            const poleXs = [side * 10.6, side * 11.4, side * 12.2];
            const poleZs = [-4.2, 3.2, 10.6];
            for (let i = 0; i < poleXs.length; i++) {
              const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 5.8, 8), poleMat);
              p.position.set(poleXs[i], 2.9, poleZs[i]);
              venueGroup.add(p);
              if (i < poleXs.length - 1) {
                const p0 = new THREE.Vector3(poleXs[i], 5.65, poleZs[i]);
                const p1 = new THREE.Vector3(poleXs[i + 1], 5.65, poleZs[i + 1]);
                for (let b = 1; b < 8; b++) {
                  const u = b / 8;
                  const bx = THREE.MathUtils.lerp(p0.x, p1.x, u);
                  const bz = THREE.MathUtils.lerp(p0.z, p1.z, u);
                  const sag = Math.sin(u * Math.PI) * 0.58;
                  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bulbMat);
                  bulb.position.set(bx, 5.65 - sag, bz);
                  venueGroup.add(bulb);
                }
              }
            }
          }

          // Uplit Resort Tropical Palms Framed Cleanly on Left & Right Sides (x = ±10.8..13.5)
          const trunkMat = new THREE.MeshStandardMaterial({
            color: night ? 0x3b3128 : 0x6e5641,
            roughness: 0.85,
          });
          const frondMat = new THREE.MeshStandardMaterial({
            color: night ? 0x1f4532 : 0x347846,
            roughness: 0.72,
            side: THREE.DoubleSide,
          });
          const palmSpecs = [
            { x: -11.2, z: -5.4, h: 7.4, lean: 0.14 },
            { x: -13.8, z: -2.8, h: 6.6, lean: 0.2 },
            { x: 11.2, z: -5.4, h: 7.6, lean: -0.14 },
            { x: 13.8, z: -2.8, h: 6.8, lean: -0.2 },
          ];
          for (const ps of palmSpecs) {
            const tree = new THREE.Group();
            tree.position.set(ps.x, 0, ps.z);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, ps.h, 8), trunkMat);
            trunk.position.set(ps.lean * ps.h * 0.45, ps.h / 2, 0);
            trunk.rotation.z = -ps.lean;
            tree.add(trunk);
            const crown = new THREE.Group();
            crown.position.set(ps.lean * ps.h * 0.88, ps.h - 0.15, 0);
            for (let f = 0; f < 9; f++) {
              const ang = (f / 9) * Math.PI * 2;
              const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.9, 4), frondMat);
              frond.scale.set(1, 1, 0.18);
              frond.position.set(Math.cos(ang) * 1.25, -0.16, Math.sin(ang) * 1.25);
              frond.rotation.y = -ang + Math.PI / 2;
              frond.rotation.x = Math.PI * 0.42;
              crown.add(frond);
            }
            tree.add(crown);
            venueGroup.add(tree);
          }
        } else {
          // === MODERN ARCHITECTURAL INDOOR KEYNOTE / CONCERT HALL (Well-Lit Platinum & Slate!) ===
          skyMat.uniforms.topColor.value.set(night ? '#0E172B' : '#243454');
          skyMat.uniforms.midColor.value.set(night ? '#162440' : '#334970');
          skyMat.uniforms.horizonColor.value.set(night ? '#1F3154' : '#46618F');
          skyMat.uniforms.groundColor.value.set('#0D1424');
          skyMat.uniforms.sunIntensity.value = 0;

          const archSteel = new THREE.MeshStandardMaterial({
            color: 0x2d3a52,
            metalness: 0.76,
            roughness: 0.3,
          });
          const acousticSlate = new THREE.MeshStandardMaterial({
            color: night ? 0x1c273d : 0x344666,
            roughness: 0.62,
            metalness: 0.2,
          });
          const ceilingCoveLed = new THREE.MeshBasicMaterial({
            color: 0x8ec5ff,
            transparent: true,
            opacity: 0.5,
            toneMapped: false,
          });

          // Camera-Framed Curved Architectural Ceiling Portal Arches (y up to 8.2m — clearly visible!)
          const archZs = [-5.6, -1.2, 3.2, 7.6, 12.0];
          for (const az of archZs) {
            const arch = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.18, 8, 40, Math.PI), archSteel);
            arch.scale.set(1.05, 0.64, 1);
            arch.position.set(0, 0, az);
            venueGroup.add(arch);

            const cove = new THREE.Mesh(new THREE.TorusGeometry(13.0, 0.04, 6, 36, Math.PI), ceilingCoveLed);
            cove.scale.set(1.05, 0.64, 1);
            cove.position.set(0, 0, az + 0.12);
            venueGroup.add(cove);

            for (const side of [-1, 1]) {
              addBox(0.35, 6.6, 1.2, acousticSlate, side * 13.2, 3.3, az, venueGroup);
              addBox(0.06, 5.2, 0.08, archFinGlowMat, side * 12.95, 3.3, az, venueGroup);
            }
          }

          // Illuminated Architectural Slatted Rear Backdrop Wall
          for (let rx = -12; rx <= 12; rx += 1.5) {
            addBox(0.95, 7.8, 0.24, acousticSlate, rx, 3.9, -6.2, venueGroup);
          }

          // Subtle Studio Perimeter Floor Ring
          const floorRing = new THREE.Mesh(
            new THREE.RingGeometry(10.6, 10.7, 72),
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.22,
              side: THREE.DoubleSide,
              toneMapped: false,
            }),
          );
          floorRing.rotation.x = -Math.PI / 2;
          floorRing.position.set(0, 0.007, 1.5);
          venueGroup.add(floorRing);
        }
      };

      /**
       * Bespoke Architectural Decor per Event Plan (All 4 Plans Distinct!)
       * - Wedding: Twin Pearl/Gold Floral Lattice Arch Pillars + Warm Fairy Light Sparkles
       * - Corporate: Angled Brushed-Titanium Keynote Presentation Wings + Cobalt Coves
       * - DJNight: Triple Angled Cyber-Neon Club Light Blades
       * - Concert: Arched Stadium Festival Roof Crown + Front Ego-Riser Catwalk Lip
       */
      const buildPlanSignatureDecor = (presetId: EventPresetId, stW: number, ledW: number, ledH: number, trussY: number) => {
        disposeObjectTree(planDecorGroup);
        const wz = -STAGE_DEPTH / 2 + 0.55;
        const flankX = Math.min(stW / 2 - 0.45, Math.max(ledW / 2 + 0.85, 2.7));

        if (presetId === 'Wedding') {
          const pearlPillarMat = new THREE.MeshPhysicalMaterial({
            color: 0xf5efe4,
            roughness: 0.22,
            metalness: 0.08,
            clearcoat: 0.75,
          });
          const goldTrim = new THREE.MeshStandardMaterial({ color: 0xf0c475, metalness: 0.88, roughness: 0.22 });
          const fairyGlow = new THREE.MeshBasicMaterial({ color: 0xffe8b3, toneMapped: false });

          for (const side of [-1, 1]) {
            const px = side * flankX;
            const colH = Math.max(2.9, ledH + 0.2);
            // Sculpted Pearl-Ivory Wedding Pedestal + Twin Gold Arch Rings
            addBox(0.58, colH, 0.42, pearlPillarMat, px, STAGE_HEIGHT + colH / 2, wz, planDecorGroup, true);
            addBox(0.68, 0.12, 0.52, goldTrim, px, STAGE_HEIGHT + 0.06, wz, planDecorGroup);
            addBox(0.68, 0.12, 0.52, goldTrim, px, STAGE_HEIGHT + colH, wz, planDecorGroup);
            // Warm Fairy-Light Vertical Strands
            for (const dx of [-0.16, 0, 0.16]) {
              addBox(0.025, colH - 0.24, 0.03, fairyGlow, px + dx, STAGE_HEIGHT + colH / 2, wz + 0.23, planDecorGroup);
            }
          }
        } else if (presetId === 'Corporate') {
          const titaniumWingMat = new THREE.MeshPhysicalMaterial({
            color: 0x28364d,
            metalness: 0.82,
            roughness: 0.24,
            clearcoat: 0.6,
          });
          const iceLedMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, toneMapped: false });
          const wingH = Math.max(3.1, ledH + 0.25);

          for (const side of [-1, 1]) {
            const wx = side * flankX;
            const wing = new THREE.Group();
            wing.position.set(wx, STAGE_HEIGHT + wingH / 2, wz + 0.15);
            wing.rotation.y = side * -0.28;
            addBox(0.92, wingH, 0.12, titaniumWingMat, 0, 0, 0, wing, true);
            addBox(0.05, wingH - 0.2, 0.14, iceLedMat, -side * 0.44, 0, 0.01, wing);
            addBox(0.035, wingH - 0.5, 0.14, stageNeonMat, 0, 0, 0.02, wing);
            planDecorGroup.add(wing);
          }
        } else if (presetId === 'DJNight') {
          const darkCarbon = new THREE.MeshStandardMaterial({ color: 0x0e131f, metalness: 0.75, roughness: 0.3 });
          const cyanNeon = new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false });

          for (const side of [-1, 1]) {
            for (let b = 0; b < 3; b++) {
              const bx = side * (flankX - 0.2 + b * 0.34);
              const bh = 2.6 - b * 0.35;
              const blade = new THREE.Group();
              blade.position.set(bx, STAGE_HEIGHT + bh / 2, wz + 0.2 + b * 0.22);
              blade.rotation.z = side * -0.14;
              addBox(0.12, bh, 0.12, darkCarbon, 0, 0, 0, blade);
              addBox(0.05, bh - 0.12, 0.05, b % 2 === 0 ? stageNeonMat : cyanNeon, 0, 0, 0.06, blade);
              planDecorGroup.add(blade);
            }
          }
        } else if (presetId === 'Concert') {
          // Arched Stadium Festival Crown Truss + Front Center Catwalk Ego-Riser!
          const crownMat = new THREE.MeshStandardMaterial({ color: 0x2d364a, metalness: 0.86, roughness: 0.26 });
          const spanHalf = stW / 2 + 1.15;
          const archSegs = 16;
          for (let i = 0; i < archSegs; i++) {
            const u0 = i / archSegs;
            const u1 = (i + 1) / archSegs;
            const x0 = THREE.MathUtils.lerp(-spanHalf, spanHalf, u0);
            const x1 = THREE.MathUtils.lerp(-spanHalf, spanHalf, u1);
            const y0 = trussY + 0.58 + Math.sin(u0 * Math.PI) * 1.25;
            const y1 = trussY + 0.58 + Math.sin(u1 * Math.PI) * 1.25;
            addBar(new THREE.Vector3(x0, y0, 1.38), new THREE.Vector3(x1, y1, 1.38), 0.048, crownMat, planDecorGroup);
            addBar(new THREE.Vector3(x0, trussY + 0.5, 1.38), new THREE.Vector3(x0, y0, 1.38), 0.02, crownMat, planDecorGroup);
          }

          // Center Festival Catwalk Thrust Lip jutting forward from Stage Deck
          const deckMat = new THREE.MeshPhysicalMaterial({
            color: 0x111724,
            roughness: 0.16,
            metalness: 0.4,
            clearcoat: 0.85,
          });
          addBox(3.4, STAGE_HEIGHT, 1.25, deckMat, 0, STAGE_HEIGHT / 2, STAGE_DEPTH / 2 + 0.6, planDecorGroup, true);
          addBox(3.46, 0.045, 0.04, stageNeonMat, 0, STAGE_HEIGHT - 0.06, STAGE_DEPTH / 2 + 1.24, planDecorGroup);
        }
      };

      const getDanceFloorBounds = (cfg: StageConfig) => {
        const dfW = Math.max(4, Math.min(12, cfg.dfW || 7));
        const dfD = Math.max(3, Math.min(7, cfg.dfD || 5));
        const dfStartZ = cfg.presetId === 'Concert' ? STAGE_DEPTH / 2 + 1.42 : STAGE_DEPTH / 2 + 0.48;
        const dfCenterZ = dfStartZ + dfD / 2;
        return { dfW, dfD, dfStartZ, dfEndZ: dfStartZ + dfD, dfCenterZ, enabled: cfg.dfStyle !== 'none' };
      };

      const drawDanceFloorTexture = (timeSec: number, beat: number, force = false) => {
        const cfg = configRef.current;
        if (cfg.dfStyle === 'none') return;
        const nowMs = performance.now();
        if (!force && nowMs - lastDfDrawMs < 40) return;
        lastDfDrawMs = nowMs;

        const w = dfCanvas.width;
        const h = dfCanvas.height;
        const accentHex = cfg.dfColor || cfg.color;
        const rgb = hexToRgbStr(accentHex);
        const cols = Math.max(4, Math.round(cfg.dfW));
        const rows = Math.max(3, Math.round(cfg.dfD));
        const tw = w / cols;
        const th = h / rows;
        const style: DanceFloorStyle = cfg.dfStyle;

        if (style === 'starlight') {
          // Luxury Starlit Ivory/Champagne Acrylic Floor (calibrated below bloom threshold so zero white glare!)
          const baseGrad = dfCtx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.68);
          baseGrad.addColorStop(0, '#D4C7B2');
          baseGrad.addColorStop(0.65, '#C4B399');
          baseGrad.addColorStop(1, '#AE9A7C');
          dfCtx.fillStyle = baseGrad;
          dfCtx.fillRect(0, 0, w, h);

          // Glossy Acrylic Panel Checkerboard Contrast
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const x = c * tw;
              const y = r * th;
              const alt = (r + c) % 2 === 0;
              dfCtx.fillStyle = alt ? 'rgba(244, 236, 222, 0.42)' : 'rgba(138, 114, 82, 0.24)';
              dfCtx.fillRect(x + 2, y + 2, tw - 4, th - 4);
            }
          }

          // Crisp Champagne Bronze Panel Grout Seams
          dfCtx.strokeStyle = 'rgba(116, 86, 44, 0.55)';
          dfCtx.lineWidth = 2;
          dfCtx.beginPath();
          for (let c = 0; c <= cols; c++) {
            dfCtx.moveTo(c * tw, 0);
            dfCtx.lineTo(c * tw, h);
          }
          for (let r = 0; r <= rows; r++) {
            dfCtx.moveTo(0, r * th);
            dfCtx.lineTo(w, r * th);
          }
          dfCtx.stroke();

          // Double Gold Inlay Border + Subtle Center Monogram Ring
          dfCtx.strokeStyle = `rgba(${rgb}, 0.88)`;
          dfCtx.lineWidth = 4;
          dfCtx.strokeRect(14, 14, w - 28, h - 28);
          dfCtx.strokeStyle = `rgba(${rgb}, 0.48)`;
          dfCtx.lineWidth = 1.6;
          dfCtx.strokeRect(24, 24, w - 48, h - 48);

          const crestR = h * 0.23;
          dfCtx.strokeStyle = `rgba(${rgb}, 0.72)`;
          dfCtx.lineWidth = 2.6;
          dfCtx.beginPath();
          dfCtx.arc(w * 0.5 - crestR * 0.18, h * 0.5, crestR, 0, Math.PI * 2);
          dfCtx.stroke();
          dfCtx.beginPath();
          dfCtx.arc(w * 0.5 + crestR * 0.18, h * 0.5, crestR, 0, Math.PI * 2);
          dfCtx.stroke();

          if (cfg.title.trim()) {
            dfCtx.save();
            dfCtx.font = '700 22px "Plus Jakarta Sans", "Noto Sans Sinhala", sans-serif';
            dfCtx.fillStyle = 'rgba(68, 48, 22, 0.62)';
            dfCtx.textAlign = 'center';
            dfCtx.textBaseline = 'middle';
            dfCtx.fillText(cfg.title.slice(0, 20), w * 0.5, h * 0.5);
            dfCtx.restore();
          }

          // Twinkling Starlight LED Pin-Lights
          for (let i = 0; i < 88; i++) {
            const sx = (((i * 193 + 37) % 977) / 977) * (w - 40) + 20;
            const sy = (((i * 131 + 71) % 971) / 971) * (h - 40) + 20;
            const twinkle = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * (2.3 + (i % 5) * 0.45) + i * 1.7), 2);
            const rad = 1.6 + twinkle * (1.8 + beat * 1.1);
            const sg = dfCtx.createRadialGradient(sx, sy, 0.3, sx, sy, rad * 2.5);
            sg.addColorStop(0, `rgba(255, 250, 226, ${0.95 * twinkle})`);
            sg.addColorStop(0.5, `rgba(${rgb}, ${0.55 * twinkle})`);
            sg.addColorStop(1, 'rgba(255, 224, 150, 0)');
            dfCtx.fillStyle = sg;
            dfCtx.beginPath();
            dfCtx.arc(sx, sy, rad * 2.5, 0, Math.PI * 2);
            dfCtx.fill();
          }
        } else if (style === 'checkered') {
          // Classic Glossy Black & Pearl Marble Ballroom Checkered Dance Floor!
          dfCtx.fillStyle = '#0D121D';
          dfCtx.fillRect(0, 0, w, h);
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const x = c * tw;
              const y = r * th;
              const isLight = (r + c) % 2 === 0;
              const g = dfCtx.createLinearGradient(x, y, x + tw, y + th);
              if (isLight) {
                g.addColorStop(0, '#DCD6CA');
                g.addColorStop(0.5, '#C8C0B2');
                g.addColorStop(1, '#B8AF9F');
              } else {
                g.addColorStop(0, '#1B2231');
                g.addColorStop(0.5, '#121824');
                g.addColorStop(1, '#0C1019');
              }
              dfCtx.fillStyle = g;
              dfCtx.fillRect(x + 1.5, y + 1.5, tw - 3, th - 3);
              // Subtle diagonal marble vein
              dfCtx.strokeStyle = isLight ? 'rgba(130, 120, 108, 0.16)' : 'rgba(180, 195, 220, 0.1)';
              dfCtx.lineWidth = 1;
              dfCtx.beginPath();
              dfCtx.moveTo(x + tw * 0.15, y + th * 0.8);
              dfCtx.quadraticCurveTo(x + tw * 0.5, y + th * 0.45, x + tw * 0.88, y + th * 0.2);
              dfCtx.stroke();
            }
          }
          dfCtx.strokeStyle = `rgba(${rgb}, 0.85)`;
          dfCtx.lineWidth = 5;
          dfCtx.strokeRect(5, 5, w - 10, h - 10);
        } else if (style === 'wood') {
          // Warm Polished Oak Ballroom Parquet Dance Floor!
          dfCtx.fillStyle = '#6B4226';
          dfCtx.fillRect(0, 0, w, h);
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const x = c * tw;
              const y = r * th;
              const horiz = (r + c) % 2 === 0;
              const planks = 4;
              for (let p = 0; p < planks; p++) {
                const shade = (p + r + c) % 3 === 0 ? '#8E5A35' : (p + r + c) % 3 === 1 ? '#7B4C2B' : '#9B673F';
                dfCtx.fillStyle = shade;
                if (horiz) {
                  const ph = th / planks;
                  dfCtx.fillRect(x + 1, y + p * ph + 0.8, tw - 2, ph - 1.6);
                } else {
                  const pw = tw / planks;
                  dfCtx.fillRect(x + p * pw + 0.8, y + 1, pw - 1.6, th - 2);
                }
              }
              dfCtx.strokeStyle = 'rgba(42, 24, 12, 0.42)';
              dfCtx.lineWidth = 1.4;
              dfCtx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
            }
          }
          dfCtx.strokeStyle = `rgba(${rgb}, 0.78)`;
          dfCtx.lineWidth = 4;
          dfCtx.strokeRect(6, 6, w - 12, h - 12);
        } else {
          // Interactive Beat-Synced RGB LED Matrix Dance Floor!
          dfCtx.fillStyle = '#070B14';
          dfCtx.fillRect(0, 0, w, h);
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const x = c * tw;
              const y = r * th;
              const dx = (c + 0.5) / cols - 0.5;
              const dy = (r + 0.5) / rows - 0.5;
              const dist = Math.hypot(dx, dy);
              const wave = 0.5 + 0.5 * Math.sin(timeSec * 3.8 - dist * 10.5 + (r + c) * 0.45);
              const diag = 0.5 + 0.5 * Math.cos(timeSec * 2.4 + (c - r) * 0.85);
              const glow = Math.min(1, 0.22 + wave * 0.48 + diag * 0.22 + beat * 0.34);

              const useAlt = (r + c) % 2 === 1 && cfg.presetId === 'DJNight';
              const tileRgb = useAlt ? '34, 211, 238' : rgb;

              const tg = dfCtx.createRadialGradient(x + tw / 2, y + th / 2, 2, x + tw / 2, y + th / 2, tw * 0.68);
              tg.addColorStop(0, `rgba(${tileRgb}, ${0.28 + glow * 0.58})`);
              tg.addColorStop(0.68, `rgba(${tileRgb}, ${0.14 + glow * 0.24})`);
              tg.addColorStop(1, 'rgba(8, 12, 22, 0.94)');
              dfCtx.fillStyle = tg;
              dfCtx.fillRect(x + 2.5, y + 2.5, tw - 5, th - 5);

              dfCtx.strokeStyle = `rgba(${tileRgb}, ${0.42 + glow * 0.5})`;
              dfCtx.lineWidth = 1.8;
              dfCtx.strokeRect(x + 3, y + 3, tw - 6, th - 6);
            }
          }
          dfCtx.strokeStyle = `rgba(${rgb}, 0.92)`;
          dfCtx.lineWidth = 5;
          dfCtx.strokeRect(5, 5, w - 10, h - 10);
        }

        danceFloorTex.needsUpdate = true;
      };

      const buildDanceFloor = (cfg: StageConfig, night: boolean) => {
        disposeObjectTree(danceFloorGroup);
        danceFloorDeckMat = null;
        if (cfg.dfStyle === 'none') return;

        const { dfW, dfD, dfCenterZ } = getDanceFloorBounds(cfg);
        const isGoldTrim = cfg.dfStyle === 'starlight' || cfg.dfStyle === 'wood';

        const rampTrimMat = new THREE.MeshStandardMaterial({
          color: isGoldTrim ? 0xd9a85b : 0x526078,
          metalness: 0.86,
          roughness: 0.24,
        });
        const plinthMat = new THREE.MeshStandardMaterial({
          color: isGoldTrim ? 0x2b2016 : 0x0d121d,
          roughness: 0.48,
          metalness: 0.32,
        });
        const baseEmissive =
          cfg.dfStyle === 'led'
            ? night
              ? 0.56
              : 0.22
            : cfg.dfStyle === 'starlight'
              ? night
                ? 0.18
                : 0.08
              : cfg.dfStyle === 'checkered'
                ? night
                  ? 0.14
                  : 0.06
                : night
                  ? 0.1
                  : 0.04;

        const deckMat = new THREE.MeshPhysicalMaterial({
          map: danceFloorTex,
          emissiveMap: danceFloorTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: baseEmissive,
          roughness: cfg.dfStyle === 'wood' ? 0.24 : 0.12,
          metalness: cfg.dfStyle === 'led' ? 0.22 : 0.08,
          clearcoat: 0.95,
          clearcoatRoughness: cfg.dfStyle === 'wood' ? 0.16 : 0.08,
        });
        danceFloorDeckMat = deckMat;

        // Ground contact shadow beneath dance floor deck
        addContactAo(dfW + 1.1, dfD + 1.1, 0, 0.006, dfCenterZ, danceFloorGroup, 0.55);

        // Low-profile bevelled dance floor plinth + chamfered aluminum/gold edging ramps
        const deckH = 0.048;
        addBox(dfW + 0.28, deckH * 0.74, dfD + 0.28, plinthMat, 0, deckH * 0.37, dfCenterZ, danceFloorGroup);
        addBox(dfW + 0.36, 0.024, 0.1, rampTrimMat, 0, 0.018, dfCenterZ - dfD / 2 - 0.09, danceFloorGroup);
        addBox(dfW + 0.36, 0.024, 0.1, rampTrimMat, 0, 0.018, dfCenterZ + dfD / 2 + 0.09, danceFloorGroup);
        addBox(0.1, 0.024, dfD + 0.26, rampTrimMat, -dfW / 2 - 0.09, 0.018, dfCenterZ, danceFloorGroup);
        addBox(0.1, 0.024, dfD + 0.26, rampTrimMat, dfW / 2 + 0.09, 0.018, dfCenterZ, danceFloorGroup);

        // Customizable Glowing Perimeter LED Strip (colored with cfg.dfColor!)
        addBox(dfW + 0.14, 0.028, 0.036, dfNeonMat, 0, deckH * 0.74, dfCenterZ - dfD / 2 - 0.022, danceFloorGroup);
        addBox(dfW + 0.14, 0.028, 0.036, dfNeonMat, 0, deckH * 0.74, dfCenterZ + dfD / 2 + 0.022, danceFloorGroup);
        addBox(0.036, 0.028, dfD + 0.08, dfNeonMat, -dfW / 2 - 0.022, deckH * 0.74, dfCenterZ, danceFloorGroup);
        addBox(0.036, 0.028, dfD + 0.08, dfNeonMat, dfW / 2 + 0.022, deckH * 0.74, dfCenterZ, danceFloorGroup);

        // Glossy Top Surface
        const surface = new THREE.Mesh(new THREE.PlaneGeometry(dfW, dfD), deckMat);
        surface.rotation.x = -Math.PI / 2;
        surface.position.set(0, deckH + 0.002, dfCenterZ);
        surface.receiveShadow = true;
        danceFloorGroup.add(surface);

        drawDanceFloorTexture(0, 0.3, true);
      };

      /** Realistic Textured Multi-Part 3D Crowd & Active Dance Floor Dancers */
      const rebuild3DCrowd = (cfg: StageConfig) => {
        disposeObjectTree(crowdGroup);
        crowdData = null;
        const count = cfg.crowd;
        if (count <= 0) return;

        const presetId = cfg.presetId;
        const stageW = cfg.stW;
        const rand = seededRandom(101 + count * 17 + presetId.length * 31 + Math.round(cfg.dfW * 7));
        const specs: CrowdPersonSpec[] = [];
        const { dfW, dfD, dfStartZ, dfEndZ, enabled: hasDanceFloor } = getDanceFloorBounds(cfg);
        const placed: Array<{ x: number; z: number }> = [];

        const isTooClose = (x: number, z: number, minDist: number) => {
          const minSq = minDist * minDist;
          for (let k = 0; k < placed.length; k++) {
            const dx = placed[k].x - x;
            const dz = placed[k].z - z;
            if (dx * dx + dz * dz < minSq) return true;
          }
          return false;
        };

        // Keep central showcase window on the dance floor clearly visible so tiles & monogram shine!
        const inCenterShowcase = (x: number, z: number) =>
          hasDanceFloor && Math.abs(x) < Math.min(1.65, dfW * 0.24) && z > dfStartZ + 0.35 && z < dfStartZ + dfD * 0.72;

        const floorSurfaceY = hasDanceFloor ? 0.05 : 0.0;

        // 1. Active Dancers ON the Dance Floor (Curated density so the dance floor stays clearly visible!)
        const targetDancers = hasDanceFloor
          ? Math.min(Math.round(count * 0.26), Math.max(8, Math.round(dfW * dfD * 0.52)))
          : Math.min(Math.round(count * 0.3), 24);
        const couplePairs =
          presetId === 'Wedding'
            ? Math.min(5, Math.floor(targetDancers / 3))
            : presetId === 'Corporate'
              ? Math.min(3, Math.floor(targetDancers / 4))
              : Math.min(2, Math.floor(targetDancers / 6));

        for (let cp = 0; cp < couplePairs; cp++) {
          let cx = 0;
          let cz = 0;
          let ok = false;
          for (let attempt = 0; attempt < 28; attempt++) {
            cx = (rand() - 0.5) * (dfW - 1.35);
            cz = dfStartZ + 0.85 + rand() * Math.max(1.2, dfD - 1.65);
            if (inCenterShowcase(cx, cz)) continue;
            if (!isTooClose(cx, cz, 1.45)) {
              ok = true;
              break;
            }
          }
          if (!ok) continue;

          const baseAngle = rand() * Math.PI * 2;
          const pairPhase = rand() * Math.PI * 2;
          const spinDir = rand() > 0.5 ? 1 : -1;
          const radius = 0.32;

          for (let partner = 0; partner < 2; partner++) {
            const ang = baseAngle + partner * Math.PI;
            const px = cx + Math.cos(ang) * radius;
            const pz = cz + Math.sin(ang) * radius;
            const isFemale = partner === 1;
            const yaw = Math.atan2(cx - px, cz - pz);
            placed.push({ x: px, z: pz });
            specs.push({
              x: px,
              z: pz,
              baseY: floorSurfaceY,
              heightScale: isFemale ? 0.91 + rand() * 0.07 : 0.99 + rand() * 0.08,
              buildScale: isFemale ? 0.89 : 1.03,
              yaw,
              phase: pairPhase,
              speed: presetId === 'Wedding' ? 0.84 + rand() * 0.16 : 1.05 + rand() * 0.18,
              isFemale,
              hasSkirt: isFemale,
              hairKind: isFemale ? (cp % 2 === 0 ? 'updo' : 'long') : 'short',
              onDanceFloor: hasDanceFloor,
              danceStyle: 'couple',
              coupleCenterX: cx,
              coupleCenterZ: cz,
              coupleRadius: radius,
              coupleAngleOffset: ang,
              coupleSpinDir: spinDir,
            });
          }
        }

        // Energetic solo/group dancers around the dance floor (keeping center showcase clear!)
        const floorStyles: DanceStyle[] =
          presetId === 'Wedding'
            ? ['baila', 'baila', 'clap', 'wave', 'handsUp']
            : presetId === 'Corporate'
              ? ['clap', 'wave', 'baila', 'groove', 'handsUp']
              : ['handsUp', 'baila', 'wave', 'baila', 'clap', 'handsUp'];

        let floorTries = 0;
        while (specs.length < targetDancers && floorTries < targetDancers * 18) {
          floorTries++;
          const x = (rand() - 0.5) * (dfW - 0.85);
          const z = dfStartZ + 0.65 + rand() * Math.max(1.2, dfD - 1.15);
          if (inCenterShowcase(x, z)) continue;
          if (isTooClose(x, z, 0.95)) continue;
          placed.push({ x, z });
          const isFemale = rand() < 0.5;
          const yaw = Math.atan2(-x, -z) + (rand() - 0.5) * 0.6;
          specs.push({
            x,
            z,
            baseY: floorSurfaceY,
            heightScale: isFemale ? 0.9 + rand() * 0.1 : 0.97 + rand() * 0.11,
            buildScale: isFemale ? 0.88 + rand() * 0.07 : 0.99 + rand() * 0.09,
            yaw,
            phase: rand() * Math.PI * 2,
            speed: 0.92 + rand() * 0.22,
            isFemale,
            hasSkirt: isFemale && rand() < (presetId === 'Wedding' ? 0.86 : 0.55),
            hairKind: isFemale ? (rand() < 0.42 ? 'updo' : 'long') : 'short',
            onDanceFloor: hasDanceFloor,
            danceStyle: floorStyles[Math.floor(rand() * floorStyles.length)],
          });
        }

        // 2. Surrounding Audience framing left, right & behind the dance floor
        const spreadX = Math.max(stageW + 5.2, dfW + 5.6, 14.0);
        const remaining = Math.max(0, count - specs.length);
        const outerStyles: DanceStyle[] =
          presetId === 'DJNight' || presetId === 'Concert'
            ? ['handsUp', 'wave', 'clap', 'baila', 'groove']
            : ['groove', 'clap', 'wave', 'groove', 'baila'];

        let outerTries = 0;
        let addedOuter = 0;
        while (addedOuter < remaining && outerTries < remaining * 18) {
          outerTries++;
          const flankSide = rand() < 0.48;
          let x: number;
          let z: number;
          if (flankSide) {
            const side = rand() < 0.5 ? -1 : 1;
            x = side * (dfW / 2 + 0.55 + rand() * Math.max(2.6, (spreadX - dfW) * 0.55));
            z = dfStartZ + 0.45 + rand() * (dfD + 2.0);
          } else {
            const backDepth = Math.min(5.2, 1.5 + remaining * 0.036);
            z = dfEndZ + 0.62 + rand() * backDepth;
            x = (rand() - 0.5) * (spreadX * (0.94 + (z - dfEndZ) * 0.05));
          }
          if (isTooClose(x, z, 0.74)) continue;
          placed.push({ x, z });
          addedOuter++;
          const isFemale = rand() < 0.48;
          const yaw = Math.atan2(-x, -z) + (rand() - 0.5) * 0.28;
          specs.push({
            x,
            z,
            baseY: 0.0,
            heightScale: isFemale ? 0.9 + rand() * 0.1 : 0.97 + rand() * 0.11,
            buildScale: isFemale ? 0.88 + rand() * 0.07 : 0.99 + rand() * 0.09,
            yaw,
            phase: rand() * Math.PI * 2,
            speed: 0.86 + rand() * 0.2,
            isFemale,
            hasSkirt: isFemale && rand() < (presetId === 'Wedding' ? 0.84 : 0.48),
            hairKind: isFemale ? (rand() < 0.4 ? 'updo' : 'long') : 'short',
            onDanceFloor: false,
            danceStyle: outerStyles[Math.floor(rand() * outerStyles.length)],
          });
        }

        const geos = createRealisticHumanPartGeometries();
        const n = specs.length;

        // Matte textured realistic PBR materials (zero shiny plastic mannequin highlights!)
        const fabricMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: humanFabricTex,
          roughness: 0.78,
          metalness: 0.04,
        });
        const shoeMat = new THREE.MeshStandardMaterial({
          color: 0x16171c,
          roughness: 0.42,
          metalness: 0.18,
        });
        const skinMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.72,
          metalness: 0.02,
        });
        const headSkinMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: humanHeadTex,
          roughness: 0.72,
          metalness: 0.02,
        });
        const hairMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: humanHairTex,
          roughness: 0.76,
          metalness: 0.06,
        });

        const shadowDiscGeo = new THREE.PlaneGeometry(0.66, 0.66);
        shadowDiscGeo.rotateX(-Math.PI / 2);
        const shadowDiscMat = new THREE.MeshBasicMaterial({
          map: poolTex,
          color: 0x05070e,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        });
        const shadowDisc = new THREE.InstancedMesh(shadowDiscGeo, shadowDiscMat, n);

        const leftLeg = new THREE.InstancedMesh(geos.leg, fabricMat, n);
        const rightLeg = new THREE.InstancedMesh(geos.leg, fabricMat, n);
        const leftShoe = new THREE.InstancedMesh(geos.shoe, shoeMat, n);
        const rightShoe = new THREE.InstancedMesh(geos.shoe, shoeMat, n);
        const skirt = new THREE.InstancedMesh(geos.skirt, fabricMat, n);
        const torso = new THREE.InstancedMesh(geos.torso, fabricMat, n);
        const head = new THREE.InstancedMesh(geos.head, headSkinMat, n);
        const hairShort = new THREE.InstancedMesh(geos.hairShort, hairMat, n);
        const hairLong = new THREE.InstancedMesh(geos.hairLong, hairMat, n);
        const hairUpdo = new THREE.InstancedMesh(geos.hairUpdo, hairMat, n);
        const leftUpperArm = new THREE.InstancedMesh(geos.upperArm, fabricMat, n);
        const rightUpperArm = new THREE.InstancedMesh(geos.upperArm, fabricMat, n);
        const leftForearm = new THREE.InstancedMesh(geos.forearm, skinMat, n);
        const rightForearm = new THREE.InstancedMesh(geos.forearm, skinMat, n);

        // Diverse Realistic Skin Tones, Hair Tones & Refined Event-Tailored Clothing Palettes
        const skinPalette = [
          new THREE.Color('#cfa07c'),
          new THREE.Color('#bc845d'),
          new THREE.Color('#9f6842'),
          new THREE.Color('#dcb291'),
          new THREE.Color('#885434'),
          new THREE.Color('#b37a52'),
        ];
        const hairPalette = [
          new THREE.Color('#191513'),
          new THREE.Color('#271c16'),
          new THREE.Color('#34241a'),
          new THREE.Color('#1d191c'),
          new THREE.Color('#422e20'),
        ];

        const maleOutfits =
          presetId === 'Wedding'
            ? ['#1e273a', '#2c252f', '#1d2d2d', '#332b24', '#cfc4b2', '#263147']
            : presetId === 'Corporate'
              ? ['#1b263b', '#262e3e', '#1e334f', '#2e3444', '#bcc7d6']
              : ['#1c2233', '#2e1f33', '#1f2e42', '#3a242d', '#cbd2de', '#26283b'];

        const femaleOutfits =
          presetId === 'Wedding'
            ? ['#991f36', '#c48d3f', '#1e6655', '#682855', '#d9cab2', '#b9495c', '#265075', '#a8572d']
            : presetId === 'Corporate'
              ? ['#203b5e', '#78253c', '#284754', '#3d3257', '#bfae95', '#2c3a52']
              : ['#c92854', '#255cd6', '#8630d9', '#1492cc', '#d98c16', '#cbd5e1', '#d6458c'];

        const trouserColors = ['#181d28', '#222836', '#2b2624', '#1c2433', '#252a38'];
        const tmpCol = new THREE.Color();

        specs.forEach((sp, idx) => {
          const skin = skinPalette[(idx * 7 + (sp.isFemale ? 1 : 0)) % skinPalette.length];
          const hair = hairPalette[(idx * 5) % hairPalette.length];
          const outfitHex = sp.isFemale
            ? femaleOutfits[(idx * 3 + 1) % femaleOutfits.length]
            : maleOutfits[(idx * 3) % maleOutfits.length];
          tmpCol.set(outfitHex);

          torso.setColorAt(idx, tmpCol);
          skirt.setColorAt(idx, tmpCol);

          const sleeveless = sp.isFemale && idx % 3 !== 0;
          leftUpperArm.setColorAt(idx, sleeveless ? skin : tmpCol);
          rightUpperArm.setColorAt(idx, sleeveless ? skin : tmpCol);
          leftForearm.setColorAt(idx, sp.isFemale || presetId === 'DJNight' || presetId === 'Concert' ? skin : tmpCol);
          rightForearm.setColorAt(idx, sp.isFemale || presetId === 'DJNight' || presetId === 'Concert' ? skin : tmpCol);

          const pantsHex = sp.hasSkirt ? outfitHex : trouserColors[idx % trouserColors.length];
          tmpCol.set(pantsHex);
          leftLeg.setColorAt(idx, tmpCol);
          rightLeg.setColorAt(idx, tmpCol);

          head.setColorAt(idx, skin);
          hairShort.setColorAt(idx, hair);
          hairLong.setColorAt(idx, hair);
          hairUpdo.setColorAt(idx, hair);
        });

        const allMeshes = [
          shadowDisc,
          leftLeg,
          rightLeg,
          leftShoe,
          rightShoe,
          skirt,
          torso,
          head,
          hairShort,
          hairLong,
          hairUpdo,
          leftUpperArm,
          rightUpperArm,
          leftForearm,
          rightForearm,
        ];
        for (const m of allMeshes) {
          m.frustumCulled = false;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
          crowdGroup.add(m);
        }

        crowdData = {
          specs,
          shadowDisc,
          leftLeg,
          rightLeg,
          leftShoe,
          rightShoe,
          skirt,
          torso,
          head,
          hairShort,
          hairLong,
          hairUpdo,
          leftUpperArm,
          rightUpperArm,
          leftForearm,
          rightForearm,
        };
      };

      /** Modern 3-Panel Wrap-Around DJ Booth Front LED Pixel Matrix Renderer */
      const drawBoothLedTexture = (
        timeSec: number,
        beat: number,
        audioBins: Uint8Array | null,
        force = false,
      ) => {
        const cfg = configRef.current;
        if (cfg.booth === 'none') return;
        const nowMs = performance.now();
        if (!force && nowMs - lastBoothLedDrawMs < 33) return;
        lastBoothLedDrawMs = nowMs;

        const w = boothLedCanvas.width;
        const h = boothLedCanvas.height;
        const pattern = cfg.boothLed || 'chevron';
        const rgbAccent = hexToRgbStr(cfg.color);

        // Deep matte obsidian LED pixel carrier background
        boothLedCtx.fillStyle = '#05070d';
        boothLedCtx.fillRect(0, 0, w, h);

        if (pattern === 'sync') {
          boothLedCtx.drawImage(ledCanvas, 0, 0, w, h);
          // Subtle physical LED pixel-grid mask over mirrored content
          boothLedCtx.fillStyle = 'rgba(0,0,0,0.28)';
          for (let y = 0; y < h; y += 6) boothLedCtx.fillRect(0, y, w, 1.5);
          for (let x = 0; x < w; x += 6) boothLedCtx.fillRect(x, 0, 1.5, h);
        } else {
          const cols = 48;
          const rows = 16;
          const cellW = w / cols;
          const cellH = h / rows;
          const dotR = Math.min(cellW, cellH) * 0.34;
          const pulse = 0.72 + beat * 0.32;

          for (let r = 0; r < rows; r++) {
            const ny = (r + 0.5) / rows; // 0..1 top to bottom
            const cy = Math.abs(ny - 0.5) * 2; // 0 at center, 1 at edge
            const py = (r + 0.5) * cellH;

            for (let c = 0; c < cols; c++) {
              const nx = (c + 0.5) / cols; // 0..1 left to right
              const cx = Math.abs(nx - 0.5) * 2; // 0 at center, 1 at outer wing edge
              const px = (c + 0.5) * cellW;

              let cr = 18;
              let cg = 22;
              let cb = 34;
              let intensity = 0.14;

              if (pattern === 'rgb') {
                // Iconic Modern RGB X-Chevron Pixel Matrix (Crimson X + Emerald Chevrons + Electric Blue Triangles!)
                const diagDist = Math.abs(cx - cy);
                const wave = Math.sin(timeSec * 4.2 - (cx + cy) * 5.2);
                const shimmer = 0.75 + 0.25 * wave;

                if (diagDist < 0.21) {
                  // Primary Crimson-Red X Cross
                  cr = 255;
                  cg = 34 + Math.max(0, Math.round(wave * 32));
                  cb = 52;
                  intensity = (0.85 + beat * 0.25) * shimmer;
                } else if (diagDist < 0.44 && cy > cx) {
                  // Emerald-Green Flanking Chevron Bands (Top & Bottom)
                  cr = 26;
                  cg = 255;
                  cb = 92;
                  intensity = (0.78 + beat * 0.24) * (0.75 + 0.25 * Math.cos(timeSec * 3.6 - cy * 5));
                } else if (cy > cx + 0.42) {
                  // Electric-Blue Inner Top/Bottom Triangles
                  cr = 38;
                  cg = 108;
                  cb = 255;
                  intensity = 0.76 + beat * 0.22;
                } else if (cx > 0.76 && diagDist > 0.36) {
                  // Side Wing Rim Accent Glow
                  const sideWave = 0.5 + 0.5 * Math.sin(timeSec * 3.2 + ny * 6);
                  cr = sideWave > 0.5 ? 255 : 24;
                  cg = sideWave > 0.5 ? 48 : 235;
                  cb = sideWave > 0.5 ? 64 : 110;
                  intensity = 0.48 + sideWave * 0.34;
                } else {
                  // Dim matte unlit diode socket
                  cr = 20;
                  cg = 26;
                  cb = 40;
                  intensity = 0.2;
                }
              } else if (pattern === 'chevron') {
                // Luxury Architectural Geometric X-Chevron & Nested Diamond LED Matrix (Synced to Event Color!)
                const [ar, ag, ab] = rgbAccent.split(',').map((v) => Number(v.trim()) || 229);
                const diagDist = Math.abs(cx - cy);
                const diamond = Math.abs(cx * 0.85 + cy * 0.85 - ((timeSec * 0.65) % 1.6));
                const secondary = Math.abs(cx * 0.85 + cy * 0.85 - (((timeSec * 0.65) + 0.8) % 1.6));
                const edgeFrame = cx > 0.92 || cy > 0.88;

                if (diagDist < 0.16) {
                  // Bright white-hot accent X beam
                  cr = Math.min(255, Math.round(ar * 0.65 + 100));
                  cg = Math.min(255, Math.round(ag * 0.65 + 100));
                  cb = Math.min(255, Math.round(ab * 0.65 + 100));
                  intensity = 0.92 + beat * 0.2;
                } else if (diamond < 0.16 || secondary < 0.14) {
                  // Expanding rhythmic geometric diamonds
                  cr = ar;
                  cg = ag;
                  cb = ab;
                  intensity = 0.8 + beat * 0.25;
                } else if (edgeFrame) {
                  cr = ar;
                  cg = ag;
                  cb = ab;
                  intensity = 0.72;
                } else if (diagDist < 0.34) {
                  // Soft warm halo chevron flank
                  cr = Math.round(ar * 0.75);
                  cg = Math.round(ag * 0.75);
                  cb = Math.round(ab * 0.75);
                  intensity = 0.42 + beat * 0.15;
                } else {
                  cr = 22;
                  cg = 26;
                  cb = 38;
                  intensity = 0.18;
                }
              } else {
                // Live 48-Band Pixel EQ Spectrum Across All 3 Wrap-Around Panels!
                const [ar, ag, ab] = rgbAccent.split(',').map((v) => Number(v.trim()) || 56);
                let amp: number;
                if (audioBins && audioBins.length > 0) {
                  const binIdx = Math.min(audioBins.length - 1, Math.floor(cx * (audioBins.length * 0.65)));
                  amp = 0.14 + (audioBins[binIdx] / 255) * 0.84;
                } else {
                  const env = 1 - cx * 0.35;
                  amp =
                    (0.18 +
                      0.62 *
                        Math.abs(Math.sin(timeSec * 2.8 + c * 0.36)) *
                        (0.6 + 0.4 * Math.cos(timeSec * 1.5 - c * 0.24)) +
                      beat * 0.22) *
                    env;
                }
                const rowFromBottom = (rows - 1 - r) / (rows - 1);
                if (rowFromBottom <= amp) {
                  const isPeak = rowFromBottom > amp - 0.11;
                  if (isPeak) {
                    cr = 255;
                    cg = 255;
                    cb = 255;
                    intensity = 0.96;
                  } else if (rowFromBottom > 0.62) {
                    cr = 255;
                    cg = 72;
                    cb = 112;
                    intensity = 0.9;
                  } else {
                    cr = ar;
                    cg = ag;
                    cb = ab;
                    intensity = 0.78 + rowFromBottom * 0.25;
                  }
                } else {
                  cr = 18;
                  cg = 22;
                  cb = 34;
                  intensity = 0.16;
                }
              }

              // Draw individual glowing LED pixel diode + soft halo
              const alpha = Math.min(1, intensity * pulse);
              if (intensity > 0.35) {
                const glowR = dotR * 2.25;
                const g = boothLedCtx.createRadialGradient(px, py, dotR * 0.2, px, py, glowR);
                g.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${alpha})`);
                g.addColorStop(0.55, `rgba(${cr}, ${cg}, ${cb}, ${alpha * 0.36})`);
                g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
                boothLedCtx.fillStyle = g;
                boothLedCtx.beginPath();
                boothLedCtx.arc(px, py, glowR, 0, Math.PI * 2);
                boothLedCtx.fill();
              }

              boothLedCtx.fillStyle =
                intensity > 0.65
                  ? `rgba(${Math.min(255, cr + 48)}, ${Math.min(255, cg + 48)}, ${Math.min(255, cb + 48)}, ${alpha})`
                  : `rgba(${cr}, ${cg}, ${cb}, ${Math.min(1, intensity + 0.15)})`;
              boothLedCtx.beginPath();
              boothLedCtx.arc(px, py, dotR, 0, Math.PI * 2);
              boothLedCtx.fill();
            }
          }
        }

        // Crisp subtle vertical panel divider mullions (Left Wing | Center Panel | Right Wing)
        boothLedCtx.fillStyle = 'rgba(6, 9, 16, 0.92)';
        boothLedCtx.fillRect(Math.round(w * 0.23) - 2, 0, 4, h);
        boothLedCtx.fillRect(Math.round(w * 0.77) - 2, 0, 4, h);
        boothLedCtx.strokeStyle = `rgba(${rgbAccent}, 0.55)`;
        boothLedCtx.lineWidth = 2;
        boothLedCtx.strokeRect(1, 1, w - 2, h - 2);

        boothLedTex.needsUpdate = true;
      };

      // Cinema-Grade LED Wall Drawing (Bespoke graphics per Event Plan!)
      let ledDirty = true;
      let lastLedDrawMs = 0;

      const drawLedTexture = (
        timeSec: number,
        beat: number,
        audioBins: Uint8Array | null,
        force = false,
      ) => {
        const cfg = configRef.current;
        if (cfg.ledW <= 0 && cfg.booth !== 'pro') return;

        const media = mediaRef.current;
        const isVideoPlaying =
          cfg.ledMode === 'custom' &&
          Boolean(media?.isVideo) &&
          Boolean(
            (media?.element as HTMLVideoElement | undefined)?.readyState &&
              (media!.element as HTMLVideoElement).readyState >= 2,
          );
        const isAnimated = cfg.ledMode === 'eq' || cfg.ledMode === 'waves';

        const nowMs = performance.now();
        if (!force && !ledDirty) {
          if (!isAnimated && !isVideoPlaying) return;
          if (nowMs - lastLedDrawMs < 33) return;
        }
        ledDirty = false;
        lastLedDrawMs = nowMs;

        const targetW = Math.min(1024, Math.max(512, Math.round(Math.max(cfg.ledW, 6) * 96)));
        const targetH = Math.min(512, Math.max(256, Math.round(Math.max(cfg.ledH, 3) * 96)));
        if (ledCanvas.width !== targetW || ledCanvas.height !== targetH) {
          ledCanvas.width = targetW;
          ledCanvas.height = targetH;
        }

        const w = ledCanvas.width;
        const h = ledCanvas.height;
        const rgb = hexToRgbStr(cfg.color);

        const bgGrad = ledCtx.createRadialGradient(w * 0.5, h * 0.72, w * 0.04, w * 0.5, h * 0.45, w * 0.75);
        bgGrad.addColorStop(0, `rgba(${rgb}, ${0.38 + beat * 0.15})`);
        bgGrad.addColorStop(0.5, cfg.presetId === 'Wedding' ? '#1c140b' : '#0b1224');
        bgGrad.addColorStop(1, '#050811');
        ledCtx.fillStyle = bgGrad;
        ledCtx.fillRect(0, 0, w, h);

        const hasMedia =
          cfg.ledMode === 'custom' &&
          media &&
          (media.isVideo
            ? (media.element as HTMLVideoElement).readyState >= 2
            : (media.element as HTMLImageElement).complete &&
              (media.element as HTMLImageElement).naturalWidth > 0);

        if (hasMedia && media) {
          const mw = media.width || 16;
          const mh = media.height || 9;
          const scale = Math.max(w / mw, h / mh);
          ledCtx.drawImage(media.element, (w - mw * scale) / 2, (h - mh * scale) / 2, mw * scale, mh * scale);
        } else if (cfg.ledMode === 'waves') {
          // Bespoke Wedding Golden Crest Rings when presetId === 'Wedding'
          if (cfg.presetId === 'Wedding') {
            ledCtx.save();
            ledCtx.strokeStyle = `rgba(${rgb}, 0.34)`;
            ledCtx.lineWidth = 2.2;
            const rBase = h * 0.34;
            ledCtx.beginPath();
            ledCtx.arc(w * 0.47, h * 0.42, rBase, 0, Math.PI * 2);
            ledCtx.stroke();
            ledCtx.beginPath();
            ledCtx.arc(w * 0.53, h * 0.42, rBase, 0, Math.PI * 2);
            ledCtx.stroke();
            ledCtx.restore();
          }

          for (let k = 0; k < 6; k++) {
            ledCtx.beginPath();
            ledCtx.moveTo(0, h);
            for (let x = 0; x <= w; x += 8) {
              const y =
                h * (0.56 + k * 0.055) +
                Math.sin(x / (w / 6.5) + timeSec * (0.85 + k * 0.2) + k * 1.1) * h * (0.06 + beat * 0.05);
              ledCtx.lineTo(x, y);
            }
            ledCtx.lineTo(w, h);
            ledCtx.closePath();
            const wg = ledCtx.createLinearGradient(0, h * 0.42, 0, h);
            wg.addColorStop(0, `rgba(${rgb}, ${0.42 - k * 0.045})`);
            wg.addColorStop(1, `rgba(${rgb}, 0.03)`);
            ledCtx.fillStyle = wg;
            ledCtx.fill();
          }
          for (let i = 0; i < 42; i++) {
            const sx = (i * 151 + timeSec * 12 * (1 + (i % 3) * 0.25)) % w;
            const sy = ((i * 83) % (h * 0.74)) + h * 0.06;
            const alpha = 0.28 + 0.55 * Math.abs(Math.sin(timeSec * 1.7 + i));
            ledCtx.fillStyle = `rgba(255,248,225,${alpha})`;
            ledCtx.beginPath();
            ledCtx.arc(sx, sy, 1.5 + (i % 3) * 0.8, 0, Math.PI * 2);
            ledCtx.fill();
          }
        } else {
          // Executive Keynote Grid Accent for Corporate Plan
          if (cfg.presetId === 'Corporate') {
            ledCtx.strokeStyle = `rgba(${rgb}, 0.14)`;
            ledCtx.lineWidth = 1;
            for (let gx = 0; gx < w; gx += 48) {
              ledCtx.beginPath();
              ledCtx.moveTo(gx, 0);
              ledCtx.lineTo(gx, h);
              ledCtx.stroke();
            }
          }

          const nb = 64;
          const bw = w / nb;
          const barPad = Math.max(2, bw * 0.34);
          const barThick = Math.max(2, bw - barPad * 2);
          const baselineY = h * 0.9;

          for (let i = 0; i < nb; i++) {
            const distFromCenter = Math.abs(i - (nb - 1) / 2) / ((nb - 1) / 2);
            let amp: number;
            if (audioBins && audioBins.length > 0) {
              const binIdx = Math.min(audioBins.length - 1, Math.floor(distFromCenter * (audioBins.length * 0.65)));
              amp = 0.08 + (audioBins[binIdx] / 255) * 0.46;
            } else {
              const env = Math.pow(1 - distFromCenter * 0.72, 1.25);
              amp =
                (0.12 +
                  0.34 *
                    Math.abs(Math.sin(timeSec * 2.1 + i * 0.28)) *
                    (0.65 + 0.35 * Math.cos(timeSec * 1.2 - i * 0.45)) +
                  beat * 0.13) *
                env;
            }
            const barH = h * Math.min(0.46, amp);
            const x = i * bw + barPad;
            const yTop = baselineY - barH;

            const g = ledCtx.createLinearGradient(0, yTop, 0, baselineY);
            g.addColorStop(0, 'rgba(255,255,255,0.95)');
            g.addColorStop(0.22, `rgba(${rgb}, 0.92)`);
            g.addColorStop(1, `rgba(${rgb}, 0.16)`);
            ledCtx.fillStyle = g;
            ledCtx.beginPath();
            ledCtx.roundRect(x, yTop, barThick, barH, barThick / 2);
            ledCtx.fill();

            ledCtx.fillStyle = `rgba(${rgb}, 0.2)`;
            ledCtx.fillRect(x, baselineY + 2, barThick, barH * 0.18);
          }

          const hl = ledCtx.createLinearGradient(0, 0, w, 0);
          hl.addColorStop(0, 'rgba(255,255,255,0)');
          hl.addColorStop(0.5, `rgba(${rgb}, 0.82)`);
          hl.addColorStop(1, 'rgba(255,255,255,0)');
          ledCtx.fillStyle = hl;
          ledCtx.fillRect(0, baselineY, w, 1.5);
        }

        if (cfg.title.trim()) {
          const scrim = ledCtx.createRadialGradient(w * 0.5, h * 0.34, 12, w * 0.5, h * 0.34, w * 0.46);
          scrim.addColorStop(0, 'rgba(5, 8, 16, 0.68)');
          scrim.addColorStop(1, 'rgba(5, 8, 16, 0)');
          ledCtx.fillStyle = scrim;
          ledCtx.fillRect(0, 0, w, h * 0.62);

          ledCtx.textAlign = 'center';
          ledCtx.textBaseline = 'middle';
          let fs = h * 0.185;
          ledCtx.font = `800 ${fs}px "Plus Jakarta Sans", "Noto Sans Sinhala", system-ui`;
          while (ledCtx.measureText(cfg.title).width > w * 0.82 && fs > 14) {
            fs -= 3;
            ledCtx.font = `800 ${fs}px "Plus Jakarta Sans", "Noto Sans Sinhala", system-ui`;
          }
          ledCtx.shadowColor = `rgba(${rgb}, 0.8)`;
          ledCtx.shadowBlur = 18;
          ledCtx.fillStyle = '#FFFFFF';
          ledCtx.fillText(cfg.title, w / 2, h * 0.34);
          ledCtx.shadowBlur = 0;

          const ruleW = Math.min(w * 0.32, ledCtx.measureText(cfg.title).width * 0.58);
          const rGrad = ledCtx.createLinearGradient(w / 2 - ruleW / 2, 0, w / 2 + ruleW / 2, 0);
          rGrad.addColorStop(0, 'rgba(255,255,255,0)');
          rGrad.addColorStop(0.5, `rgba(${rgb}, 0.96)`);
          rGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ledCtx.fillStyle = rGrad;
          ledCtx.fillRect(w / 2 - ruleW / 2, h * 0.455, ruleW, Math.max(2, h * 0.007));
        }

        if (cachedGridPattern) {
          ledCtx.fillStyle = cachedGridPattern;
          ledCtx.fillRect(0, 0, w, h);
        }

        ledCtx.strokeStyle = `rgba(${rgb}, 0.48)`;
        ledCtx.lineWidth = 2.5;
        ledCtx.strokeRect(2, 2, w - 4, h - 4);
        ledTex.needsUpdate = true;
      };

      const syncScene = () => {
        const cfg = configRef.current;
        const activeTier = tierRef.current;
        // Let each of the 4 plans display its authentic Indoor/Outdoor venue across all tiers!
        const effVenue: VenueId = cfg.venue;
        const effNight = activeTier >= 3 ? cfg.night : true;
        const djVisible = showDjRef.current;

        renderer.toneMappingExposure = effNight ? 1.15 : 1.22;
        stageNeonMat.color.set(cfg.color);
        dfNeonMat.color.set(cfg.dfColor || cfg.color);
        archFinGlowMat.color.set(cfg.color);
        boothStdFrontMat.emissive.set(cfg.color);
        ledHaloMat.color.set(cfg.color);
        stageSpillMat.color.set(cfg.color);
        stageSpillMat.opacity = effNight ? 0.26 : 0.1;
        ledBounceLight.color.set(cfg.color);
        stageWashL.color.set(cfg.color);
        stageWashR.color.set(cfg.color);
        crowdRimLight.color.set(cfg.color);
        dustMat.color.set(cfg.color).lerp(new THREE.Color('#ffffff'), 0.6);

        // Venue-Specific Interior Ambient Lights & Fog (Richly Lit, Zero Pitch-Black Void!)
        const fog = scene.fog as THREE.FogExp2;
        if (effVenue === 'outdoor') {
          fog.color.set(effNight ? 0x132444 : 0x8dbbf0);
          fog.density = effNight ? 0.01 : 0.006;
          venueAmbL.color.set(effNight ? 0xffd58f : 0xfff3db);
          venueAmbR.color.set(effNight ? 0xffd58f : 0xfff3db);
          venueAmbL.intensity = effNight ? 10 : 6;
          venueAmbR.intensity = effNight ? 10 : 6;
        } else if (effVenue === 'hotel') {
          fog.color.set(effNight ? 0x291d13 : 0x4f3b29);
          fog.density = 0.009;
          venueAmbL.color.set(0xffd794);
          venueAmbR.color.set(0xffd794);
          venueAmbL.intensity = effNight ? 18 : 24;
          venueAmbR.intensity = effNight ? 18 : 24;
        } else {
          fog.color.set(effNight ? 0x101a2e : 0x293b5c);
          fog.density = 0.01;
          venueAmbL.color.set(0x88b4ff);
          venueAmbR.color.set(0x88b4ff);
          venueAmbL.intensity = effNight ? 13 : 18;
          venueAmbR.intensity = effNight ? 13 : 18;
        }

        keySun.color.set(effNight ? 0xe6eeff : 0xfff0d4);
        hemiLight.color.set(effNight ? 0xb5ccff : 0xfff6e6);
        scene.environmentIntensity = effNight ? 0.72 : 1.05;
        hemiLight.intensity = effNight ? 0.82 : 1.25;
        keySun.intensity = effNight ? 0.85 : 1.48;
        bloomPass.strength = effNight ? 0.4 : 0.16;

        const envKey = `${effVenue}-${effNight}`;
        let envRT = pmremCache.get(envKey);
        if (!envRT) {
          envRT = buildVenuePmrem(renderer, effVenue, effNight);
          pmremCache.set(envKey, envRT);
        }
        scene.environment = envRT.texture;

        if (effVenue === 'outdoor') {
          mirrorFloor.visible = false;
          floorOverlayMat.opacity = 1.0;
          floorOverlayMat.roughness = 0.82;
          floorOverlayMat.metalness = 0.05;
          floorOverlayMat.map = null;
          floorOverlayMat.color.set(effNight ? 0x152b1c : 0x2e5c36);
          floorOverlayMat.needsUpdate = true;
        } else {
          mirrorFloor.visible = true;
          floorOverlayMat.opacity = effNight ? 0.66 : 0.56;
          floorOverlayMat.roughness = 0.16;
          floorOverlayMat.metalness = 0.38;
          floorOverlayMat.map = effVenue === 'hotel' ? null : floorGridTex;
          floorOverlayMat.color.set(effVenue === 'hotel' ? 0x2b1f15 : 0x131c2e);
          floorOverlayMat.needsUpdate = true;
        }

        // 2. Build 360° Well-Lit Architectural Venue
        const venueKey = `${effVenue}-${effNight}`;
        if (keys.venue !== venueKey) {
          keys.venue = venueKey;
          buildArchitecturalVenue(effVenue, effNight);
        }

        // 3. Stage Platform (Tailored Finish per Plan: Pearl-Marble for Wedding vs Obsidian/Titanium!)
        const stageKey = `${cfg.stW}-${cfg.presetId}`;
        if (keys.stage !== stageKey) {
          keys.stage = stageKey;
          disposeObjectTree(stageGroup);

          stageContactShadow.scale.set(cfg.stW + 7.5, STAGE_DEPTH + 6.5, 1);

          const isWeddingPlan = cfg.presetId === 'Wedding';
          const deckTopMat = new THREE.MeshPhysicalMaterial({
            color: isWeddingPlan ? 0xe8e0d2 : cfg.presetId === 'Corporate' ? 0x1a2336 : 0x101521,
            roughness: 0.14,
            metalness: isWeddingPlan ? 0.08 : 0.42,
            clearcoat: 0.88,
            clearcoatRoughness: 0.14,
          });
          const fasciaMat = new THREE.MeshStandardMaterial({
            color: isWeddingPlan ? 0x2a2017 : 0x0c101a,
            roughness: 0.48,
            metalness: 0.35,
          });
          const trimMetal = new THREE.MeshStandardMaterial({
            color: isWeddingPlan ? 0xf0c475 : 0x8290a6,
            metalness: 0.9,
            roughness: 0.22,
          });

          addBox(cfg.stW - 0.3, 0.16, STAGE_DEPTH - 0.25, fasciaMat, 0, 0.08, 0, stageGroup, true);
          addBox(cfg.stW, STAGE_HEIGHT - 0.22, STAGE_DEPTH, fasciaMat, 0, 0.16 + (STAGE_HEIGHT - 0.22) / 2, 0, stageGroup, true);
          addBox(cfg.stW + 0.18, 0.09, STAGE_DEPTH + 0.18, deckTopMat, 0, STAGE_HEIGHT - 0.045, 0, stageGroup);

          addBox(cfg.stW + 0.22, 0.035, 0.048, trimMetal, 0, STAGE_HEIGHT - 0.015, STAGE_DEPTH / 2 + 0.085, stageGroup);
          addBox(cfg.stW + 0.1, 0.048, 0.035, stageNeonMat, 0, STAGE_HEIGHT - 0.085, STAGE_DEPTH / 2 + 0.025, stageGroup);
          addBox(cfg.stW - 0.15, 0.03, 0.035, stageNeonMat, 0, 0.15, STAGE_DEPTH / 2 - 0.06, stageGroup);
          addBox(0.035, 0.048, STAGE_DEPTH, stageNeonMat, -cfg.stW / 2 - 0.025, STAGE_HEIGHT - 0.085, 0, stageGroup);
          addBox(0.035, 0.048, STAGE_DEPTH, stageNeonMat, cfg.stW / 2 + 0.025, STAGE_HEIGHT - 0.085, 0, stageGroup);

          for (const side of [-1, 1]) {
            const sx = side * (cfg.stW / 2 + 0.52);
            for (let st = 0; st < 3; st++) {
              const stepH = STAGE_HEIGHT * ((3 - st) / 3);
              addBox(0.92, stepH, 0.44, fasciaMat, sx, stepH / 2, -1.2 + st * 0.46, stageGroup);
              addBox(0.94, 0.022, 0.03, stageNeonMat, sx, stepH - 0.015, -1.2 + st * 0.46 + 0.22, stageGroup);
            }
          }

          // Sleek Modern Stage-Front Architectural Floor LED Wash Bars along the Stage Lip
          const barCount = cfg.stW >= 10 ? 6 : 4;
          const barHousingMat = new THREE.MeshStandardMaterial({ color: 0x131824, metalness: 0.85, roughness: 0.26 });
          for (let b = 0; b < barCount; b++) {
            const bx = -cfg.stW / 2 + 0.85 + (b / Math.max(1, barCount - 1)) * (cfg.stW - 1.7);
            addBox(0.58, 0.06, 0.09, barHousingMat, bx, STAGE_HEIGHT + 0.03, STAGE_DEPTH / 2 - 0.14, stageGroup);
            addBox(0.52, 0.018, 0.04, stageNeonMat, bx, STAGE_HEIGHT + 0.065, STAGE_DEPTH / 2 - 0.14, stageGroup);
          }
        }

        // 3B. Customizable Illuminated Event Dance Floor directly in front of the Stage!
        const dfKey = `${cfg.dfStyle}-${cfg.dfW}-${cfg.dfD}-${cfg.dfColor}-${cfg.title}-${cfg.presetId}-${effNight}`;
        if (keys.danceFloor !== dfKey) {
          keys.danceFloor = dfKey;
          buildDanceFloor(cfg, effNight);
        }

        // 4. Bespoke Plan Signature Decor (Wedding Arch Pillars / Corporate Wings / Club Blades / Concert Crown)
        const trussY = STAGE_HEIGHT + Math.max(cfg.ledH, 2.5) + 1.2;
        const planKey = `${cfg.presetId}-${cfg.stW}-${cfg.ledW}-${cfg.ledH}-${trussY.toFixed(2)}`;
        if (keys.planDecor !== planKey) {
          keys.planDecor = planKey;
          buildPlanSignatureDecor(cfg.presetId, cfg.stW, cfg.ledW, cfg.ledH, trussY);
        }

        // 5. Scalable LED Wall
        const ledVisible = cfg.ledW > 0;
        ledGroup.visible = ledVisible;
        ledSupportGroup.visible = ledVisible;
        if (ledVisible) {
          const wy = STAGE_HEIGHT + 0.18 + cfg.ledH / 2;
          const wz = -STAGE_DEPTH / 2 + 0.52;
          ledScreenMesh.scale.set(cfg.ledW, cfg.ledH, 1);
          ledScreenMesh.position.set(0, wy, wz);
          ledGlassMesh.scale.set(cfg.ledW, cfg.ledH, 1);
          ledGlassMesh.position.set(0, wy, wz + 0.008);
          ledBezelMesh.scale.set(cfg.ledW + 0.3, cfg.ledH + 0.3, 1);
          ledBezelMesh.position.set(0, wy, wz - 0.14);
          rearCabTex.repeat.set(Math.max(2, Math.round(cfg.ledW / 0.5)), Math.max(2, Math.round(cfg.ledH / 0.5)));
          ledHaloMesh.scale.set(cfg.ledW * 1.52, cfg.ledH * 1.58, 1);
          ledHaloMesh.position.set(0, wy, wz - 0.42);
          ledHaloMesh.visible = effNight;
          ledDeckSpillMesh.scale.set(cfg.ledW * 1.32, STAGE_DEPTH * 0.95, 1);
          ledDeckSpillMesh.position.set(0, STAGE_HEIGHT + 0.012, -0.35);

          const ledSupKey = `${cfg.ledW}-${cfg.ledH}`;
          if (keys.ledSupport !== ledSupKey) {
            keys.ledSupport = ledSupKey;
            disposeObjectTree(ledSupportGroup);
            const supportMetal = new THREE.MeshStandardMaterial({ color: 0x242c3d, metalness: 0.86, roughness: 0.3 });
            const spines = Math.max(2, Math.round(cfg.ledW / 2.5) + 1);
            for (let i = 0; i < spines; i++) {
              const sx = -cfg.ledW / 2 + 0.35 + (i / Math.max(1, spines - 1)) * (cfg.ledW - 0.7);
              addBox(0.09, cfg.ledH + 0.2, 0.09, supportMetal, sx, wy, wz - 0.32, ledSupportGroup);
              addBox(0.14, 0.08, 0.68, supportMetal, sx, STAGE_HEIGHT + 0.04, wz - 0.46, ledSupportGroup);
              addBar(
                new THREE.Vector3(sx, STAGE_HEIGHT + 0.08, wz - 0.74),
                new THREE.Vector3(sx, STAGE_HEIGHT + cfg.ledH * 0.65, wz - 0.32),
                0.022,
                supportMetal,
                ledSupportGroup,
              );
            }
          }
        }

        // 6. Modern Faceted 3-Panel Wrap-Around LED Matrix DJ Booth (Center + Angled Left/Right LED Wings!)
        const boothKey = `${cfg.booth}-${djVisible}-${cfg.presetId}`;
        if (keys.booth !== boothKey) {
          keys.booth = boothKey;
          disposeObjectTree(boothGroup);
          djRig = null;

          if (cfg.booth !== 'none') {
            const isPro = cfg.booth === 'pro';
            const isWeddingPlan = cfg.presetId === 'Wedding';
            const bz = 0.18;
            const chassisMat = new THREE.MeshPhysicalMaterial({
              color: 0x0b0f18,
              roughness: 0.2,
              metalness: 0.72,
              clearcoat: 0.9,
              clearcoatRoughness: 0.1,
            });
            const accentMetal = new THREE.MeshStandardMaterial({
              color: isWeddingPlan ? 0xe5b96f : 0x5c6b85,
              metalness: 0.9,
              roughness: 0.2,
            });
            const darkDeckMat = new THREE.MeshStandardMaterial({ color: 0x101520, roughness: 0.28, metalness: 0.72 });
            const glassGlazeMat = new THREE.MeshPhysicalMaterial({
              color: 0x090d16,
              roughness: 0.08,
              metalness: 0.12,
              clearcoat: 1.0,
              clearcoatRoughness: 0.06,
              transparent: true,
              opacity: 0.14,
              depthWrite: false,
            });
            const cyanLed = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
            const greenCue = new THREE.MeshBasicMaterial({ color: 0x22c55e, toneMapped: false });
            const amberLed = new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false });
            const crimsonLed = new THREE.MeshBasicMaterial({ color: 0xff3d57, toneMapped: false });
            const wedgeGrilleMat = new THREE.MeshStandardMaterial({
              color: 0x1f2636,
              map: grilleTex,
              roughness: 0.48,
              metalness: 0.55,
            });

            // Helper creating a UV-sliced LED panel so the pixel matrix wraps seamlessly across Left | Center | Right!
            const createSlicedLedPlane = (pw: number, ph: number, u0: number, u1: number) => {
              const g = new THREE.PlaneGeometry(pw, ph);
              const uv = g.attributes.uv as THREE.BufferAttribute;
              for (let k = 0; k < uv.count; k++) {
                uv.setX(k, THREE.MathUtils.lerp(u0, u1, uv.getX(k)));
              }
              uv.needsUpdate = true;
              return g;
            };

            addContactAo(4.5, 2.2, 0, STAGE_HEIGHT + 0.008, bz, boothGroup, 0.7);

            // Subtle front deck light-spill glowing in front of the LED DJ facade
            const boothSpill = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.0), stageSpillMat);
            boothSpill.rotation.x = -Math.PI / 2;
            boothSpill.position.set(0, STAGE_HEIGHT + 0.014, bz + 0.95);
            boothGroup.add(boothSpill);

            // Floating illuminated plinth + inner deck chassis behind the 3-panel LED facade
            addBox(3.2, 0.11, 0.96, chassisMat, 0, STAGE_HEIGHT + 0.055, bz - 0.06, boothGroup, true);
            addBox(3.28, 0.028, 1.02, stageNeonMat, 0, STAGE_HEIGHT + 0.118, bz - 0.04, boothGroup);
            addBox(2.96, 0.96, 0.92, chassisMat, 0, STAGE_HEIGHT + 0.62, bz - 0.06, boothGroup, true);
            // Sleek brushed metallic DJ tabletop counter
            addBox(3.52, 0.06, 1.18, accentMetal, 0, STAGE_HEIGHT + 1.11, bz - 0.02, boothGroup, true);
            addBox(3.38, 0.025, 1.06, darkDeckMat, 0, STAGE_HEIGHT + 1.148, bz - 0.02, boothGroup);

            // === 3-PANEL FACETED WRAP-AROUND LED PIXEL FACADE ===
            const panelH = 0.98;
            const panelY = STAGE_HEIGHT + 0.62;
            const centerW = 2.32;
            const wingW = 0.94;
            const frontZ = bz + 0.56;
            const wingAngle = 0.44; // ~25 deg wrap-around fold!

            // 1) Center Wide Front LED Panel (UV 0.23 .. 0.77)
            const centerGroup = new THREE.Group();
            centerGroup.position.set(0, panelY, frontZ);
            addBox(centerW + 0.06, panelH + 0.06, 0.08, chassisMat, 0, 0, -0.045, centerGroup, true);
            addBox(centerW + 0.08, 0.036, 0.1, accentMetal, 0, panelH / 2 + 0.032, -0.035, centerGroup);
            addBox(centerW + 0.08, 0.036, 0.1, accentMetal, 0, -panelH / 2 - 0.032, -0.035, centerGroup);
            if (isPro) {
              addBox(centerW + 0.06, 0.022, 0.03, stageNeonMat, 0, panelH / 2 + 0.056, 0.01, centerGroup);
            }
            const centerLedMesh = new THREE.Mesh(
              createSlicedLedPlane(centerW, panelH, 0.23, 0.77),
              boothFacadeMat,
            );
            centerLedMesh.position.z = 0.004;
            const centerGlass = new THREE.Mesh(new THREE.PlaneGeometry(centerW, panelH), glassGlazeMat);
            centerGlass.position.z = 0.012;
            centerGroup.add(centerLedMesh, centerGlass);
            boothGroup.add(centerGroup);

            // 2) Left & Right Angled Wing LED Panels (UV 0.0..0.23 & 0.77..1.0)
            for (const side of [-1, 1]) {
              const hingeX = side * (centerW / 2 + 0.02);
              // Vertical metallic corner hinge mullion
              addBox(0.055, panelH + 0.1, 0.1, accentMetal, hingeX, panelY, frontZ - 0.02, boothGroup);
              addBox(0.018, panelH, 0.025, stageNeonMat, hingeX, panelY, frontZ + 0.03, boothGroup);

              const wingPivot = new THREE.Group();
              wingPivot.position.set(hingeX, panelY, frontZ);
              wingPivot.rotation.y = side * -wingAngle;

              const wx = side * (wingW / 2);
              addBox(wingW + 0.04, panelH + 0.06, 0.08, chassisMat, wx, 0, -0.045, wingPivot, true);
              addBox(wingW + 0.06, 0.036, 0.1, accentMetal, wx, panelH / 2 + 0.032, -0.035, wingPivot);
              addBox(wingW + 0.06, 0.036, 0.1, accentMetal, wx, -panelH / 2 - 0.032, -0.035, wingPivot);
              // Outer end-cap rail + optional Pro vertical neon edge blade
              addBox(0.05, panelH + 0.1, 0.1, accentMetal, side * (wingW + 0.02), 0, -0.03, wingPivot);
              if (isPro) {
                addBox(0.028, panelH + 0.04, 0.035, stageNeonMat, side * (wingW + 0.048), 0, 0.01, wingPivot);
                addBox(wingW + 0.04, 0.022, 0.03, stageNeonMat, wx, panelH / 2 + 0.056, 0.01, wingPivot);
              }

              const wingLed = new THREE.Mesh(
                createSlicedLedPlane(wingW, panelH, side === -1 ? 0.0 : 0.77, side === -1 ? 0.23 : 1.0),
                boothFacadeMat,
              );
              wingLed.position.set(wx, 0, 0.004);
              const wingGlass = new THREE.Mesh(new THREE.PlaneGeometry(wingW, panelH), glassGlazeMat);
              wingGlass.position.set(wx, 0, 0.012);
              wingPivot.add(wingLed, wingGlass);
              boothGroup.add(wingPivot);
            }

            // Pioneer CDJ-3000 Style Twin Decks + Glowing Waveform Screens + 4-Ch Club Mixer
            for (const x of [-0.76, 0.76]) {
              addBox(0.56, 0.075, 0.46, darkDeckMat, x, STAGE_HEIGHT + 1.185, bz - 0.02, boothGroup);
              // Tilted glowing CDJ waveform screen
              const screen = addBox(0.32, 0.02, 0.12, cyanLed, x, STAGE_HEIGHT + 1.23, bz - 0.16, boothGroup);
              screen.rotation.x = 0.28;
              const jog = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.03, 24), accentMetal);
              jog.position.set(x, STAGE_HEIGHT + 1.235, bz + 0.04);
              const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.012, 8, 24), cyanLed);
              ring.rotation.x = Math.PI / 2;
              ring.position.set(x, STAGE_HEIGHT + 1.25, bz + 0.04);
              boothGroup.add(jog, ring);
              addBox(0.036, 0.014, 0.036, greenCue, x - 0.2, STAGE_HEIGHT + 1.23, bz + 0.15, boothGroup);
              addBox(0.036, 0.014, 0.036, amberLed, x - 0.2, STAGE_HEIGHT + 1.23, bz + 0.09, boothGroup);
            }
            // Center Club Mixer with Glowing Dual VU Meters
            addBox(0.46, 0.085, 0.46, darkDeckMat, 0, STAGE_HEIGHT + 1.19, bz - 0.02, boothGroup);
            for (const mx of [-0.06, 0.06]) {
              addBox(0.024, 0.016, 0.14, greenCue, mx, STAGE_HEIGHT + 1.24, bz + 0.03, boothGroup);
              addBox(0.024, 0.016, 0.06, amberLed, mx, STAGE_HEIGHT + 1.24, bz - 0.08, boothGroup);
              addBox(0.024, 0.016, 0.04, crimsonLed, mx, STAGE_HEIGHT + 1.24, bz - 0.14, boothGroup);
            }

            // Sleek Angled Pro DJ Laptop on Aluminum Riser Stand (left-side console)
            const laptopGroup = new THREE.Group();
            laptopGroup.position.set(-1.14, STAGE_HEIGHT + 1.16, bz - 0.18);
            laptopGroup.rotation.y = 0.28;
            addBox(0.03, 0.22, 0.03, accentMetal, 0, 0.11, -0.04, laptopGroup);
            addBox(0.38, 0.016, 0.26, accentMetal, 0, 0.21, 0, laptopGroup);
            const lid = new THREE.Group();
            lid.position.set(0, 0.22, -0.12);
            lid.rotation.x = -0.32;
            addBox(0.38, 0.25, 0.014, accentMetal, 0, 0.125, 0, lid);
            addBox(0.35, 0.22, 0.008, new THREE.MeshBasicMaterial({ color: 0x1e3a5f, toneMapped: false }), 0, 0.125, 0.008, lid);
            addBox(0.3, 0.025, 0.01, cyanLed, 0, 0.16, 0.012, lid);
            addBox(0.24, 0.02, 0.01, stageNeonMat, 0, 0.11, 0.012, lid);
            laptopGroup.add(lid);
            boothGroup.add(laptopGroup);

            for (const side of [-1, 1]) {
              const monX = side * 1.48;
              addBox(0.055, 0.34, 0.055, accentMetal, monX, STAGE_HEIGHT + 1.3, bz - 0.08, boothGroup);
              const mon = new THREE.Group();
              mon.position.set(monX, STAGE_HEIGHT + 1.5, bz - 0.08);
              mon.rotation.y = side * -0.45;
              mon.rotation.x = 0.12;
              addBox(0.28, 0.36, 0.26, darkDeckMat, 0, 0, 0, mon, true);
              addBox(0.23, 0.3, 0.02, wedgeGrilleMat, 0, 0, 0.13, mon);
              addBox(0.03, 0.015, 0.02, cyanLed, 0, 0.13, 0.14, mon);
              boothGroup.add(mon);
            }

            for (const mx of [-2.45, 2.45]) {
              addContactAo(0.95, 0.72, mx, STAGE_HEIGHT + 0.008, 1.75, boothGroup, 0.55);
              const wedge = new THREE.Group();
              wedge.position.set(mx, STAGE_HEIGHT + 0.16, 1.75);
              wedge.rotation.x = -0.42;
              wedge.rotation.y = mx < 0 ? 0.18 : -0.18;
              addBox(0.68, 0.3, 0.42, darkDeckMat, 0, 0, 0, wedge, true);
              addBox(0.6, 0.24, 0.03, wedgeGrilleMat, 0, 0, -0.21, wedge);
              boothGroup.add(wedge);
            }

            drawBoothLedTexture(0, 0.3, null, true);

            if (djVisible) {
              const djGeos = createRealisticHumanPartGeometries();
              const dj = new THREE.Group();
              dj.position.set(0, STAGE_HEIGHT + 0.04, bz - 0.54);

              const djJacketMat = new THREE.MeshStandardMaterial({
                color: isWeddingPlan ? 0x1b2232 : cfg.presetId === 'Corporate' ? 0x1e293b : 0x171822,
                map: humanFabricTex,
                roughness: 0.72,
                metalness: 0.08,
              });
              const djPantsMat = new THREE.MeshStandardMaterial({
                color: 0x121620,
                map: humanFabricTex,
                roughness: 0.78,
                metalness: 0.05,
              });
              const djSkinMat = new THREE.MeshStandardMaterial({
                color: 0xc2875e,
                roughness: 0.72,
                metalness: 0.02,
              });
              const djHeadMat = new THREE.MeshStandardMaterial({
                color: 0xc2875e,
                map: humanHeadTex,
                roughness: 0.72,
                metalness: 0.02,
              });
              const djHairMat = new THREE.MeshStandardMaterial({
                color: 0x1a1412,
                map: humanHairTex,
                roughness: 0.76,
                metalness: 0.06,
              });
              const hpPadMat = new THREE.MeshStandardMaterial({
                color: 0x1b2232,
                roughness: 0.3,
                metalness: 0.6,
              });

              const djScale = 1.08;
              const lLeg = new THREE.Mesh(djGeos.leg, djPantsMat);
              lLeg.position.set(0.105 * djScale, 0.8 * djScale, 0);
              lLeg.scale.setScalar(djScale);
              const rLeg = new THREE.Mesh(djGeos.leg, djPantsMat);
              rLeg.position.set(-0.105 * djScale, 0.8 * djScale, 0);
              rLeg.scale.setScalar(djScale);
              dj.add(lLeg, rLeg);

              const djTorso = new THREE.Group();
              djTorso.position.set(0, 0.78 * djScale, 0);
              const torsoMesh = new THREE.Mesh(djGeos.torso, djJacketMat);
              torsoMesh.scale.set(djScale * 1.06, djScale, djScale * 1.04);
              djTorso.add(torsoMesh);

              // Subtle sculpted shirt collar tucked inside jacket neckline
              const shirtV = new THREE.Mesh(
                new THREE.CylinderGeometry(0.055, 0.032, 0.14, 10),
                new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 0.75 }),
              );
              shirtV.position.set(0, 0.47 * djScale, 0.088 * djScale);
              shirtV.scale.set(1.1, 1, 0.55);
              djTorso.add(shirtV);

              // Articulated Head + Realistic Face + Hair + Over-Ear Studio Headphones
              const djHead = new THREE.Group();
              djHead.position.set(0, 0.545 * djScale, 0);
              const headMesh = new THREE.Mesh(djGeos.head, djHeadMat);
              headMesh.scale.setScalar(djScale);
              const hairMesh = new THREE.Mesh(djGeos.hairShort, djHairMat);
              hairMesh.scale.setScalar(djScale);
              const headband = new THREE.Mesh(new THREE.TorusGeometry(0.128 * djScale, 0.015, 8, 22, Math.PI), accentMetal);
              headband.position.set(0, 0.215 * djScale, 0);
              for (const side of [-1, 1]) {
                const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.036, 14), hpPadMat);
                cup.rotation.z = Math.PI / 2;
                cup.position.set(side * 0.12 * djScale, 0.195 * djScale, 0);
                const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 8, 16), stageNeonMat);
                cupRing.rotation.y = Math.PI / 2;
                cupRing.position.set(side * 0.138 * djScale, 0.195 * djScale, 0);
                djHead.add(cup, cupRing);
              }
              djHead.add(headMesh, hairMesh, headband);
              djTorso.add(djHead);

              // Seamless Articulated Left & Right Arms (Shoulders tucked smoothly into torso!)
              const leftShoulder = new THREE.Group();
              leftShoulder.position.set(0.192 * djScale, 0.47 * djScale, 0);
              const lUpper = new THREE.Mesh(djGeos.upperArm, djJacketMat);
              lUpper.scale.setScalar(djScale);
              const leftElbow = new THREE.Group();
              leftElbow.position.set(0, -0.275 * djScale, 0);
              const lFore = new THREE.Mesh(djGeos.forearm, djSkinMat);
              lFore.scale.setScalar(djScale);
              leftElbow.add(lFore);
              leftShoulder.add(lUpper, leftElbow);

              const rightShoulder = new THREE.Group();
              rightShoulder.position.set(-0.192 * djScale, 0.47 * djScale, 0);
              const rUpper = new THREE.Mesh(djGeos.upperArm, djJacketMat);
              rUpper.scale.setScalar(djScale);
              const rightElbow = new THREE.Group();
              rightElbow.position.set(0, -0.275 * djScale, 0);
              const rFore = new THREE.Mesh(djGeos.forearm, djSkinMat);
              rFore.scale.setScalar(djScale);
              rightElbow.add(rFore);
              rightShoulder.add(rUpper, rightElbow);

              djTorso.add(leftShoulder, rightShoulder);
              dj.add(djTorso);
              boothGroup.add(dj);

              djRig = {
                root: dj,
                torso: djTorso,
                head: djHead,
                leftShoulder,
                leftElbow,
                rightShoulder,
                rightElbow,
              };
            }
          }
        }

        // 7. Tour-Grade J-Curve Flown Line Arrays + Grounded Subs
        const speakerKey = `${cfg.sound}-${cfg.stW}-${trussY.toFixed(2)}`;
        if (keys.speakers !== speakerKey) {
          keys.speakers = speakerKey;
          disposeObjectTree(speakersGroup);
          woofers = [];

          const spec = SOUND_OPTIONS[cfg.sound];
          if (spec.stacksPerSide > 0) {
            const cabMat = new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.55, metalness: 0.3 });
            const grilleMat = new THREE.MeshStandardMaterial({
              color: 0x202838,
              map: grilleTex,
              roughness: 0.46,
              metalness: 0.58,
            });
            const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x6c7a91, metalness: 0.88, roughness: 0.26 });
            const hoistBlack = new THREE.MeshStandardMaterial({ color: 0x161c28, metalness: 0.8, roughness: 0.32 });
            const statusLed = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });

            for (const side of [-1, 1]) {
              const subCols = spec.stacksPerSide;
              const subRows = cfg.sound === 's' ? 1 : cfg.sound === 'm' ? 2 : 3;
              const bankCenterX = side * (cfg.stW / 2 + 1.25 + ((subCols - 1) * 1.05) / 2);
              addContactAo(subCols * 1.15 + 0.9, 1.7, bankCenterX, 0.01, 1.55, speakersGroup, 0.68);

              for (let c = 0; c < subCols; c++) {
                for (let r = 0; r < subRows; r++) {
                  const x = side * (cfg.stW / 2 + 1.25 + c * 1.05);
                  const y = 0.34 + r * 0.68;
                  const z = 1.55;
                  addBox(0.96, 0.64, 0.78, cabMat, x, y, z, speakersGroup, true);
                  const frontMesh = addBox(0.88, 0.56, 0.04, grilleMat, x, y, z + 0.39, speakersGroup);
                  woofers.push(frontMesh);
                  addBox(0.032, 0.58, 0.06, titaniumMat, x - 0.46, y, z + 0.38, speakersGroup);
                  addBox(0.032, 0.58, 0.06, titaniumMat, x + 0.46, y, z + 0.38, speakersGroup);
                  addBox(0.04, 0.018, 0.02, statusLed, x + 0.36, y + 0.23, z + 0.415, speakersGroup);
                }
              }

              if (cfg.sound === 's') {
                const px = side * (cfg.stW / 2 + 1.25);
                const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), titaniumMat);
                pole.position.set(px, 1.4, 1.55);
                speakersGroup.add(pole);
                addBox(0.56, 0.85, 0.46, cabMat, px, 2.35, 1.55, speakersGroup, true);
                addBox(0.48, 0.76, 0.04, grilleMat, px, 2.35, 1.78, speakersGroup);
              } else {
                const hangCount = cfg.sound === 'l' ? 6 : 4;
                const hangX = side * (cfg.stW / 2 + 0.86);
                const topHangY = trussY - 0.28;

                const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.38, 12), hoistBlack);
                motor.position.set(hangX, trussY + 0.66, 1.38);
                speakersGroup.add(motor);
                addBox(0.14, 0.24, 0.12, cabMat, hangX + side * 0.18, trussY + 0.58, 1.38, speakersGroup);
                addBar(new THREE.Vector3(hangX, trussY + 0.46, 1.38), new THREE.Vector3(hangX, topHangY + 0.24, 1.38), 0.016, titaniumMat, speakersGroup);
                addBar(new THREE.Vector3(hangX, topHangY + 0.24, 1.38), new THREE.Vector3(hangX - 0.36, topHangY + 0.04, 1.38), 0.01, titaniumMat, speakersGroup);
                addBar(new THREE.Vector3(hangX, topHangY + 0.24, 1.38), new THREE.Vector3(hangX + 0.36, topHangY + 0.04, 1.38), 0.01, titaniumMat, speakersGroup);

                addBox(0.98, 0.08, 0.74, titaniumMat, hangX, topHangY, 1.38, speakersGroup);

                let curY = topHangY - 0.22;
                let curZ = 1.38;
                for (let k = 0; k < hangCount; k++) {
                  const tilt = Math.pow(k / Math.max(1, hangCount - 1), 1.35) * 0.42;
                  const cab = new THREE.Group();
                  cab.position.set(hangX, curY, curZ);
                  cab.rotation.x = tilt;
                  addBox(0.92, 0.29, 0.58, cabMat, 0, 0, 0, cab);
                  addBox(0.84, 0.23, 0.04, grilleMat, 0, 0, 0.29, cab);
                  addBox(0.038, 0.26, 0.08, titaniumMat, -0.45, 0, 0.26, cab);
                  addBox(0.038, 0.26, 0.08, titaniumMat, 0.45, 0, 0.26, cab);
                  speakersGroup.add(cab);
                  curY -= 0.315;
                  curZ -= Math.sin(tilt) * 0.24;
                }
              }
            }
          }
        }

        // 8. Touring Box Truss Canopy + Moving Heads
        const hasTruss = cfg.extras.includes('truss');
        const lightSpec = LIGHTING_OPTIONS[cfg.lights];
        const trussKey = `${cfg.lights}-${hasTruss}-${cfg.stW}-${trussY.toFixed(2)}-${cfg.presetId}`;
        if (keys.trussLights !== trussKey) {
          keys.trussLights = trussKey;
          disposeObjectTree(trussLightsGroup);
          beams = [];

          const tzFront = 1.38;
          const tzRear = -STAGE_DEPTH / 2 + 0.42;
          const isWeddingPlan = cfg.presetId === 'Wedding';
          const trussMat = new THREE.MeshStandardMaterial({
            color: isWeddingPlan ? 0xbba47e : 0x354056,
            metalness: 0.86,
            roughness: 0.26,
          });
          const canopyMat = new THREE.MeshPhysicalMaterial({
            color: isWeddingPlan ? 0x261d15 : 0x111724,
            roughness: 0.32,
            metalness: 0.55,
            clearcoat: 0.45,
          });
          const basePlateMat = new THREE.MeshStandardMaterial({
            color: 0x1a202e,
            metalness: 0.85,
            roughness: 0.32,
          });

          if (hasTruss || lightSpec.fixtureCount > 0) {
            const spanHalf = cfg.stW / 2 + 1.18;
            const towerOffset = cfg.stW / 2 + 0.2;

            buildBoxTrussSpan(-spanHalf, spanHalf, trussY, tzFront, 0.46, trussMat, trussLightsGroup);
            buildBoxTrussSpan(-towerOffset, towerOffset, trussY, tzRear, 0.38, trussMat, trussLightsGroup);
            buildVerticalTrussTower(-towerOffset, 0, trussY + 0.46, tzFront, 0.4, trussMat, trussLightsGroup);
            buildVerticalTrussTower(towerOffset, 0, trussY + 0.46, tzFront, 0.4, trussMat, trussLightsGroup);
            buildVerticalTrussTower(-towerOffset, 0, trussY + 0.38, tzRear, 0.34, trussMat, trussLightsGroup);
            buildVerticalTrussTower(towerOffset, 0, trussY + 0.38, tzRear, 0.34, trussMat, trussLightsGroup);

            addBox(spanHalf * 2 + 0.2, 0.14, tzFront - tzRear + 0.85, canopyMat, 0, trussY + 0.54, (tzFront + tzRear) / 2, trussLightsGroup, true);
            addBox(spanHalf * 2 + 0.16, 0.036, 0.04, stageNeonMat, 0, trussY + 0.48, tzFront + 0.42, trussLightsGroup);

            for (const side of [-1, 1]) {
              const tx = side * towerOffset;
              addContactAo(1.35, 1.35, tx, 0.01, tzFront, trussLightsGroup, 0.65);
              addBox(0.86, 0.08, 0.86, basePlateMat, tx, 0.04, tzFront, trussLightsGroup);
              addBox(0.5, 0.5, 0.5, trussMat, tx, trussY + 0.23, tzFront, trussLightsGroup);
              addBox(0.44, 0.44, 0.44, trussMat, tx, trussY + 0.19, tzRear, trussLightsGroup);
              addBar(new THREE.Vector3(tx, trussY + 0.22, tzFront), new THREE.Vector3(tx, trussY + 0.22, tzRear), 0.035, trussMat, trussLightsGroup);
            }
          }

          const fixtureBodyMat = new THREE.MeshStandardMaterial({ color: 0x151b28, metalness: 0.78, roughness: 0.28 });
          const yokeMetal = new THREE.MeshStandardMaterial({ color: 0x333e54, metalness: 0.84, roughness: 0.3 });

          for (let i = 0; i < lightSpec.fixtureCount; i++) {
            const x = -cfg.stW / 2 + ((i + 0.5) * cfg.stW) / lightSpec.fixtureCount;
            const moving = cfg.lights === 'moving' || (cfg.lights === 'full' && i % 2 === 0);

            const mount = new THREE.Group();
            mount.position.set(x, trussY - 0.02, tzFront);
            trussLightsGroup.add(mount);
            addBox(0.24, 0.09, 0.22, fixtureBodyMat, 0, -0.045, 0, mount);
            addBox(0.035, 0.2, 0.05, yokeMetal, -0.11, -0.16, 0, mount);
            addBox(0.035, 0.2, 0.05, yokeMetal, 0.11, -0.16, 0, mount);

            const pivot = new THREE.Group();
            pivot.position.set(0, -0.18, 0);
            mount.add(pivot);

            const barrel = new THREE.Mesh(
              new THREE.CylinderGeometry(moving ? 0.12 : 0.095, moving ? 0.145 : 0.115, moving ? 0.32 : 0.22, 14),
              fixtureBodyMat,
            );
            barrel.position.y = -0.12;
            pivot.add(barrel);

            const lensMat = new THREE.MeshBasicMaterial({ color: cfg.color, toneMapped: false });
            const lens = new THREE.Mesh(new THREE.CircleGeometry(moving ? 0.105 : 0.08, 16), lensMat);
            lens.rotation.x = Math.PI / 2;
            lens.position.y = moving ? -0.285 : -0.235;
            pivot.add(lens);

            const flareMat = new THREE.SpriteMaterial({
              map: flareTex,
              color: new THREE.Color(cfg.color),
              transparent: true,
              opacity: 0.88,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              toneMapped: false,
            });
            const flareSprite = new THREE.Sprite(flareMat);
            flareSprite.position.set(0, moving ? -0.3 : -0.25, 0);
            flareSprite.scale.set(moving ? 1.18 : 0.9, moving ? 1.18 : 0.9, 1);
            pivot.add(flareSprite);

            const beamLen = trussY - STAGE_HEIGHT + 1.35;
            const outerMat = createVolumetricBeamMaterial(2.35);
            outerMat.uniforms.len.value = beamLen;
            const outerGeo = new THREE.ConeGeometry(moving ? 1.65 : 1.1, beamLen, 28, 1, true);
            outerGeo.translate(0, -beamLen / 2 - 0.25, 0);
            pivot.add(new THREE.Mesh(outerGeo, outerMat));

            const coreMat = createVolumetricBeamMaterial(3.5);
            coreMat.uniforms.len.value = beamLen;
            const coreGeo = new THREE.ConeGeometry(moving ? 0.5 : 0.38, beamLen, 20, 1, true);
            coreGeo.translate(0, -beamLen / 2 - 0.25, 0);
            pivot.add(new THREE.Mesh(coreGeo, coreMat));

            const poolMat = new THREE.MeshBasicMaterial({
              map: poolTex,
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              toneMapped: false,
              color: new THREE.Color(cfg.color),
            });
            const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolMat);
            pool.rotation.x = -Math.PI / 2;
            trussLightsGroup.add(pool);

            beams.push({
              pivot,
              moving,
              index: i,
              count: lightSpec.fixtureCount,
              outerMat,
              coreMat,
              pool,
              poolMat,
              lensMat,
              flareMat,
            });
          }
        }

        // 9. FX: Lasers, Haze & Cold-Spark Fountains
        const hasLaser = cfg.extras.includes('laser');
        const hasFog = cfg.extras.includes('fog');
        const alwaysSparks =
          cfg.presetId === 'Wedding' || cfg.extras.includes('laser') || cfg.booth === 'pro' || cfg.lights === 'full';
        const fxKey = `${hasLaser}-${hasFog}-${alwaysSparks}-${cfg.stW}-${trussY.toFixed(2)}`;
        if (keys.fx !== fxKey) {
          keys.fx = fxKey;
          disposeObjectTree(fxGroup);
          laserCones = [];
          sparkSystem = null;

          const laserMat = new THREE.MeshBasicMaterial({
            color: 0x35ff9f,
            transparent: true,
            opacity: 0.58,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          });
          for (let i = 0; i < 11; i++) {
            const lGeo = new THREE.CylinderGeometry(0.01, 0.06, 24, 6, 1, true);
            lGeo.rotateX(Math.PI / 2);
            lGeo.translate(0, 0, 12);
            const lMesh = new THREE.Mesh(lGeo, laserMat);
            lMesh.position.set(0, trussY - 0.22, 1.5);
            lMesh.visible = hasLaser;
            fxGroup.add(lMesh);
            laserCones.push({ mesh: lMesh, idx: i });
          }

          if (hasFog) {
            for (let k = 0; k < 4; k++) {
              const fMat = new THREE.MeshBasicMaterial({
                color: 0xd8e6ff,
                map: poolTex,
                transparent: true,
                opacity: 0.08,
                depthWrite: false,
                toneMapped: false,
              });
              const fogPlane = new THREE.Mesh(new THREE.PlaneGeometry(cfg.stW + 7, STAGE_DEPTH + 7), fMat);
              fogPlane.rotation.x = -Math.PI / 2;
              fogPlane.position.set((k % 2 === 0 ? -1 : 1) * 0.6, STAGE_HEIGHT + 0.15 + k * 0.36, 0.8);
              fxGroup.add(fogPlane);
            }
          }

          const emitters =
            cfg.stW >= 10
              ? [-cfg.stW / 2 + 0.9, -cfg.stW / 4, cfg.stW / 4, cfg.stW / 2 - 0.9]
              : [-cfg.stW / 2 + 0.9, cfg.stW / 2 - 0.9];
          const sparkUnitMat = new THREE.MeshStandardMaterial({ color: 0x1a202e, metalness: 0.78, roughness: 0.28 });
          for (const ex of emitters) {
            addBox(0.24, 0.22, 0.24, sparkUnitMat, ex, STAGE_HEIGHT + 0.11, STAGE_DEPTH / 2 - 0.25, fxGroup);
          }
          const totalSparks = emitters.length * 42;
          const positions = new Float32Array(totalSparks * 3);
          const particles: SparkParticle[] = [];
          for (let i = 0; i < totalSparks; i++) {
            const originX = emitters[i % emitters.length];
            particles.push({
              originX,
              x: originX,
              y: STAGE_HEIGHT + 0.22,
              z: STAGE_DEPTH / 2 - 0.25,
              vx: (Math.random() - 0.5) * 0.5,
              vy: 2.3 + Math.random() * 2.4,
              vz: (Math.random() - 0.5) * 0.35,
              life: Math.random(),
              maxLife: 0.65 + Math.random() * 0.55,
            });
          }
          const sGeo = new THREE.BufferGeometry();
          sGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          const sMat = new THREE.PointsMaterial({
            color: 0xffd78a,
            map: bokehTex,
            size: 0.18,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          });
          const points = new THREE.Points(sGeo, sMat);
          fxGroup.add(points);
          sparkSystem = { points, positions, particles, emitters, alwaysOn: alwaysSparks };
        }

        // 10. Realistic Articulated 3D Crowd & Active Dance Floor Dancers
        const crowdKey = `${cfg.crowd}-${cfg.stW}-${cfg.presetId}-${cfg.dfStyle}-${cfg.dfW}-${cfg.dfD}`;
        if (keys.crowd !== crowdKey) {
          keys.crowd = crowdKey;
          rebuild3DCrowd(cfg);
        }

        ledDirty = true;
      };

      const resize = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        composer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };

      const ro = new ResizeObserver(resize);
      ro.observe(canvas);

      const clock = new THREE.Clock();
      const scratchDir = new THREE.Vector3();
      const scratchBase = new THREE.Color();
      const scratchCol = new THREE.Color();

      // Zero-allocation scratch transform hierarchy for 180 articulated dancers at 60fps
      const matRoot = new THREE.Matrix4();
      const matTorso = new THREE.Matrix4();
      const matHead = new THREE.Matrix4();
      const matPart = new THREE.Matrix4();
      const matUpper = new THREE.Matrix4();
      const matFore = new THREE.Matrix4();
      const matZero = new THREE.Matrix4().makeScale(0, 0, 0);
      const qTmp = new THREE.Quaternion();
      const eTmp = new THREE.Euler();
      const vPos = new THREE.Vector3();
      const vScl = new THREE.Vector3();

      runtimeRef.current = {
        renderNow: () => {
          drawLedTexture(clock.getElapsedTime(), 0.25, null, true);
          drawBoothLedTexture(clock.getElapsedTime(), 0.25, null, true);
          drawDanceFloorTexture(clock.getElapsedTime(), 0.25, true);
          composer.render();
        },
        goToCamera,
        startTour,
        stopTour,
        syncScene,
        markLedDirty: () => {
          ledDirty = true;
        },
        triggerFxBurst: (fx) => {
          if (fx === 'spark') fxBursts.spark = 2.4;
          else if (fx === 'laser') fxBursts.laser = 2.0;
          else if (fx === 'cheer') fxBursts.cheer = 2.4;
          else if (fx === 'drop') {
            fxBursts.drop = 1.6;
            fxBursts.spark = Math.max(fxBursts.spark, 1.5);
          }
        },
      };

      syncScene();
      resize();
      goToCamera('front');

      let rafId = 0;
      let prevTime = 0;
      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        const dt = Math.min(0.05, Math.max(0.001, t - prevTime));
        prevTime = t;

        fxBursts.spark = Math.max(0, fxBursts.spark - dt);
        fxBursts.laser = Math.max(0, fxBursts.laser - dt);
        fxBursts.cheer = Math.max(0, fxBursts.cheer - dt);
        fxBursts.drop = Math.max(0, fxBursts.drop - dt);

        const cfg = configRef.current;
        const activeTier = tierRef.current;
        const effNight = activeTier >= 3 ? cfg.night : true;
        const effLmode = activeTier >= 3 ? cfg.lmode : 'pulse';

        const audio = activeTier >= 3 ? stageSoundEngine.sampleTelemetry() : null;
        const synthBeat = Math.pow(Math.abs(Math.sin(t * Math.PI * 2.1)), 5);
        const beat = audio && audio.active ? Math.min(1.2, audio.bass * 1.15 + audio.energy * 0.35) : synthBeat;
        const dropBoost = fxBursts.drop > 0 ? fxBursts.drop * 0.9 : 0;

        drawLedTexture(t, Math.min(1.2, beat + dropBoost), audio && audio.active ? audio.bins : null, false);
        drawBoothLedTexture(t, Math.min(1.2, beat + dropBoost), audio && audio.active ? audio.bins : null, false);
        drawDanceFloorTexture(t, Math.min(1.2, beat + dropBoost), false);
        if (danceFloorDeckMat) {
          if (cfg.dfStyle === 'led') {
            danceFloorDeckMat.emissiveIntensity = effNight
              ? 0.52 + Math.min(0.32, (beat + dropBoost) * 0.22)
              : 0.22;
          } else if (cfg.dfStyle === 'starlight') {
            danceFloorDeckMat.emissiveIntensity = effNight ? 0.18 + Math.min(0.08, beat * 0.05) : 0.08;
          } else if (cfg.dfStyle === 'checkered') {
            danceFloorDeckMat.emissiveIntensity = effNight ? 0.14 : 0.06;
          } else {
            danceFloorDeckMat.emissiveIntensity = effNight ? 0.1 : 0.04;
          }
        }

        strobeFlashLight.intensity =
          fxBursts.drop > 0.5
            ? Math.sin(t * 48) > 0
              ? 30 * (fxBursts.drop / 1.6)
              : 4
            : fxBursts.spark > 0
              ? 12 * (fxBursts.spark / 2.4)
              : 0;
        strobeFlashLight.color.set(fxBursts.spark > 0 && fxBursts.drop <= 0 ? 0xffd78a : 0xffffff);

        if (effNight) {
          ledBounceLight.intensity = (cfg.ledW > 0 ? 18 : 5) + (beat + dropBoost) * 9;
          stageWashL.intensity = 10 + (beat + dropBoost) * 8;
          stageWashR.intensity = 10 + (beat + dropBoost) * 8;
          crowdRimLight.intensity = 11 + (beat + dropBoost) * 7;
          danceFloorFillLight.color.set(cfg.presetId === 'Wedding' ? 0xffe8c2 : 0xdce8ff);
          danceFloorFillLight.intensity = (cfg.presetId === 'Wedding' ? 16 : 12) + (beat + dropBoost) * 5;
        } else {
          ledBounceLight.intensity = 6.5;
          stageWashL.intensity = 4.2;
          stageWashR.intensity = 4.2;
          crowdRimLight.intensity = 5.0;
          danceFloorFillLight.color.set(0xfff4e0);
          danceFloorFillLight.intensity = 9.0;
        }

        scratchBase.set(cfg.color);
        for (const b of beams) {
          const swingSpeed = fxBursts.drop > 0 ? 3.2 : 1.15;
          const swing = Math.sin(t * swingSpeed + b.index * 0.85);
          b.pivot.rotation.z = b.moving || fxBursts.drop > 0 ? swing * 0.52 : Math.sin(t * 0.35 + b.index) * 0.08;
          b.pivot.rotation.x = b.moving ? 0.24 + Math.cos(t * 0.85 + b.index) * 0.22 : 0.28;

          let k = 1.0;
          if (effLmode === 'pulse') k = 0.54 + 0.55 * beat + 0.1;
          else if (effLmode === 'chase')
            k = Math.max(0, Math.sin(t * 4.8 - b.index * ((Math.PI * 2) / b.count) * 1.4)) * 1.15 + 0.08;
          else if (effLmode === 'rainbow') k = 0.95 + beat * 0.25;
          k += dropBoost * 0.65;

          scratchCol.copy(scratchBase);
          if (effLmode === 'rainbow') {
            scratchCol.setHSL((t * 0.11 + b.index / b.count) % 1, 0.88, 0.58);
          }

          b.outerMat.uniforms.color.value.copy(scratchCol);
          b.outerMat.uniforms.opacity.value = (effNight ? 0.28 : 0.11) * k;
          b.outerMat.uniforms.time.value = t;

          b.coreMat.uniforms.color.value.copy(scratchCol).lerp(new THREE.Color('#ffffff'), 0.45);
          b.coreMat.uniforms.opacity.value = (effNight ? 0.25 : 0.09) * k;
          b.coreMat.uniforms.time.value = t;

          b.lensMat.color.copy(scratchCol).multiplyScalar(0.85 + 1.2 * k);
          b.flareMat.color.copy(scratchCol).lerp(new THREE.Color('#ffffff'), 0.55);
          b.flareMat.opacity = (effNight ? 0.88 : 0.45) * Math.min(1.2, k);

          scratchDir.set(0, -1, 0).applyQuaternion(b.pivot.quaternion);
          const worldOrigin = b.pivot.parent ? b.pivot.parent.position : b.pivot.position;
          const dist = (worldOrigin.y - STAGE_HEIGHT - 0.02) / -scratchDir.y;
          const px = worldOrigin.x + scratchDir.x * dist;
          const pz = worldOrigin.z + scratchDir.z * dist;
          const insideStage = Math.abs(px) < cfg.stW / 2 + 0.6 && Math.abs(pz) < STAGE_DEPTH / 2 + 0.6;
          b.pool.visible = effNight && insideStage;
          b.pool.position.set(px, STAGE_HEIGHT + 0.02, pz);
          const poolScale = b.moving ? 3.5 : 2.6;
          b.pool.scale.set(poolScale, poolScale, 1);
          b.poolMat.color.copy(scratchCol).multiplyScalar(0.75 * k);
        }

        const showLasers = effNight && (cfg.extras.includes('laser') || fxBursts.laser > 0);
        const laserSpeed = fxBursts.laser > 0 ? 3.6 : 1.25;
        for (const l of laserCones) {
          l.mesh.visible = showLasers;
          if (showLasers) {
            l.mesh.rotation.y = Math.sin(t * laserSpeed + l.idx * 0.68) * 0.92;
            l.mesh.rotation.x = 0.22 + Math.cos(t * (laserSpeed * 0.8) + l.idx * 1.15) * 0.22;
          }
        }

        const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < dustCount; i++) {
          const ph = dustPhases[i];
          const ny = dAttr.getY(i) + dt * 0.14;
          dAttr.setY(i, ny > 8.8 ? 0.8 : ny);
          dAttr.setX(i, dAttr.getX(i) + Math.sin(t * 0.4 + ph) * dt * 0.08);
        }
        dAttr.needsUpdate = true;

        if (sparkSystem) {
          const sparksLive = effNight && (sparkSystem.alwaysOn || fxBursts.spark > 0);
          sparkSystem.points.visible = sparksLive;
          if (sparksLive) {
            const surge = fxBursts.spark > 0 ? 1.65 : 1.0;
            const { particles, positions, points } = sparkSystem;
            for (let i = 0; i < particles.length; i++) {
              const p = particles[i];
              p.life += dt;
              if (p.life >= p.maxLife) {
                p.life = 0;
                p.x = p.originX + (Math.random() - 0.5) * 0.08;
                p.y = STAGE_HEIGHT + 0.22;
                p.z = STAGE_DEPTH / 2 - 0.25 + (Math.random() - 0.5) * 0.08;
                p.vx = (Math.random() - 0.5) * 0.65 * surge;
                p.vy = (2.4 + Math.random() * 2.5) * surge;
                p.vz = (Math.random() - 0.5) * 0.45;
              } else {
                p.vy -= 3.6 * dt;
                p.x += p.vx * dt;
                p.y = Math.max(STAGE_HEIGHT + 0.05, p.y + p.vy * dt);
                p.z += p.vz * dt;
              }
              positions[i * 3] = p.x;
              positions[i * 3 + 1] = p.y;
              positions[i * 3 + 2] = p.z;
            }
            (points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
          }
        }

        const wOff = Math.min(0.04, (beat + dropBoost) * 0.02);
        for (const w of woofers) {
          const prev = (w.userData.off as number | undefined) ?? 0;
          w.position.z += wOff - prev;
          w.userData.off = wOff;
        }
        if (djRig) {
          const djGroove = Math.sin(t * Math.PI * 2.1);
          const hypeWave = Math.sin(t * 0.85) > 0.25 || fxBursts.drop > 0 || fxBursts.cheer > 0;
          djRig.root.position.y = STAGE_HEIGHT + 0.04 + beat * 0.025;
          djRig.torso.rotation.z = djGroove * (0.045 + beat * 0.02);
          djRig.torso.rotation.y = Math.sin(t * 1.4) * 0.14;
          djRig.head.rotation.x = 0.08 + beat * 0.14 + Math.sin(t * Math.PI * 2.1) * 0.05;
          djRig.head.rotation.y = Math.sin(t * 0.9) * 0.16;

          // Right hand mixing on the jog-wheel / faders
          djRig.rightShoulder.rotation.set(-0.62 - Math.sin(t * 4.2) * 0.1, 0, -0.14);
          djRig.rightElbow.rotation.set(-0.85 + Math.cos(t * 4.2) * 0.12, 0, 0);

          // Left hand alternates between mixing and pumping up to hype the crowd!
          if (hypeWave) {
            const pump = Math.sin(t * Math.PI * 4.2) * 0.18;
            djRig.leftShoulder.rotation.set(-2.55 + pump, 0, 0.34);
            djRig.leftElbow.rotation.set(-0.35 + pump * 0.8, 0, 0);
          } else {
            djRig.leftShoulder.rotation.set(-0.58 + Math.cos(t * 3.8) * 0.1, 0, 0.16);
            djRig.leftElbow.rotation.set(-0.88 - Math.sin(t * 3.8) * 0.12, 0, 0);
          }
        }

        if (crowdData) {
          const cheer = fxBursts.cheer > 0 ? 1.0 : 0.0;
          const drop = fxBursts.drop > 0 ? 1.0 : 0.0;
          const excitement = Math.min(1, cheer + drop * 0.85);
          const {
            specs,
            shadowDisc,
            leftLeg,
            rightLeg,
            leftShoe,
            rightShoe,
            skirt,
            torso,
            head,
            hairShort,
            hairLong,
            hairUpdo,
            leftUpperArm,
            rightUpperArm,
            leftForearm,
            rightForearm,
          } = crowdData;

          const baseTempo = cfg.presetId === 'Wedding' ? 4.4 : cfg.presetId === 'Corporate' ? 4.6 : 5.8;

          for (let i = 0; i < specs.length; i++) {
            const sp = specs[i];
            const s = sp.heightScale;
            const b = sp.buildScale;
            const w = t * baseTempo * sp.speed + sp.phase;
            const halfW = w * 0.5;
            const style = excitement > 0.3 && sp.danceStyle === 'groove' ? 'handsUp' : sp.danceStyle;

            let px = sp.x;
            let pz = sp.z;
            let yaw = sp.yaw;
            let hipBounce = 0;
            let sideShift = 0;
            let torsoRoll = 0;
            let torsoPitch = 0;
            let torsoTwist = 0;
            let headNod = 0;
            let headTilt = 0;
            let lLegRx = 0;
            let rLegRx = 0;
            let lShRx = -0.12;
            let lShRz = 0.12;
            let lElRx = -0.25;
            let rShRx = -0.12;
            let rShRz = -0.12;
            let rElRx = -0.25;

            if (style === 'couple' && sp.coupleCenterX !== undefined && sp.coupleCenterZ !== undefined) {
              // Romantic / Baila Partner Sway & Gentle Turn on the Dance Floor
              const spinAngle =
                (sp.coupleAngleOffset ?? 0) + Math.sin(t * 0.55 + sp.phase) * 0.95 * (sp.coupleSpinDir ?? 1);
              const rad = sp.coupleRadius ?? 0.31;
              const sway = Math.sin(halfW) * 0.09;
              px = sp.coupleCenterX + Math.cos(spinAngle) * rad;
              pz = sp.coupleCenterZ + Math.sin(spinAngle) * rad;
              yaw = Math.atan2(sp.coupleCenterX - px, sp.coupleCenterZ - pz);
              hipBounce = Math.abs(Math.sin(halfW)) * (0.032 + beat * 0.025);
              torsoRoll = Math.sin(halfW) * 0.11;
              torsoPitch = 0.04;
              torsoTwist = Math.cos(halfW) * 0.12;
              headNod = Math.sin(w) * 0.06;
              headTilt = sway * 1.1;
              lLegRx = Math.sin(halfW) * 0.18;
              rLegRx = -lLegRx;
              // Arms gently extended toward partner
              lShRx = -0.96 + Math.sin(halfW) * 0.1;
              lShRz = -0.16;
              lElRx = -0.45;
              rShRx = -0.96 - Math.sin(halfW) * 0.1;
              rShRz = 0.16;
              rElRx = -0.45;
            } else if (style === 'baila') {
              // Signature Sri Lankan Baila / Party Groove: rhythmic shoulder dip, torso twist, stepping & pumping elbows!
              hipBounce = Math.abs(Math.sin(w)) * (0.055 + beat * 0.04 + excitement * 0.04);
              sideShift = Math.sin(halfW) * 0.11;
              torsoRoll = Math.sin(halfW) * 0.16;
              torsoPitch = 0.06 + Math.abs(Math.sin(w)) * 0.05;
              torsoTwist = Math.sin(halfW) * 0.28;
              headNod = Math.sin(w) * 0.12;
              headTilt = -torsoRoll * 0.65;
              lLegRx = Math.sin(halfW) * 0.28;
              rLegRx = -lLegRx;
              lShRx = -0.58 + Math.sin(w) * 0.42;
              lShRz = 0.34 + Math.cos(halfW) * 0.2;
              lElRx = -1.28 + Math.sin(w + 0.5) * 0.28;
              rShRx = -0.58 - Math.sin(w) * 0.42;
              rShRz = -0.34 - Math.cos(halfW) * 0.2;
              rElRx = -1.28 - Math.sin(w + 0.5) * 0.28;
            } else if (style === 'handsUp') {
              // High-Energy Hands-Up Fist Pump & Jump Bounce
              const pump = Math.sin(w);
              hipBounce = Math.abs(pump) * (0.062 + beat * 0.05 + excitement * 0.06);
              torsoRoll = Math.sin(halfW) * 0.09;
              torsoPitch = -0.05 + Math.max(0, pump) * 0.05;
              torsoTwist = Math.sin(halfW) * 0.14;
              headNod = pump * 0.14;
              lLegRx = Math.sin(halfW) * 0.18;
              rLegRx = -lLegRx;
              lShRx = -2.52 + pump * 0.28;
              lShRz = 0.34 + Math.sin(halfW) * 0.12;
              lElRx = -0.32 - Math.max(0, pump) * 0.45;
              rShRx = -2.52 + Math.sin(w + 0.35) * 0.28;
              rShRz = -0.34 + Math.sin(halfW) * 0.12;
              rElRx = -0.32 - Math.max(0, Math.sin(w + 0.35)) * 0.45;
            } else if (style === 'clap') {
              // Rhythmic Side-Step Clap Groove
              const clap = Math.pow(0.5 + 0.5 * Math.sin(w), 2);
              hipBounce = Math.abs(Math.sin(w)) * (0.042 + beat * 0.032);
              sideShift = Math.sin(halfW) * 0.08;
              torsoRoll = Math.sin(halfW) * 0.1;
              torsoTwist = Math.sin(halfW) * 0.16;
              headNod = Math.sin(w) * 0.1;
              lLegRx = Math.sin(halfW) * 0.18;
              rLegRx = -lLegRx;
              lShRx = -0.92;
              lShRz = 0.28 - clap * 0.48;
              lElRx = -1.05 - clap * 0.22;
              rShRx = -0.92;
              rShRz = -0.28 + clap * 0.48;
              rElRx = -1.05 - clap * 0.22;
            } else if (style === 'wave') {
              // One-Arm Overhead Crowd Wave + Natural Hip Sway
              hipBounce = Math.abs(Math.sin(w)) * (0.04 + beat * 0.035);
              torsoRoll = Math.sin(halfW) * 0.11;
              torsoTwist = Math.sin(halfW) * 0.15;
              headNod = Math.sin(w) * 0.09;
              lLegRx = Math.sin(halfW) * 0.14;
              rLegRx = -lLegRx;
              const rightRaised = i % 2 === 0;
              if (rightRaised) {
                rShRx = -2.62;
                rShRz = -0.22 + Math.sin(halfW) * 0.34;
                rElRx = -0.28 + Math.cos(halfW) * 0.16;
                lShRx = -0.38 + Math.sin(w) * 0.18;
                lShRz = 0.22;
                lElRx = -0.95;
              } else {
                lShRx = -2.62;
                lShRz = 0.22 + Math.sin(halfW) * 0.34;
                lElRx = -0.28 + Math.cos(halfW) * 0.16;
                rShRx = -0.38 + Math.sin(w) * 0.18;
                rShRz = -0.22;
                rElRx = -0.95;
              }
            } else {
              // Relaxed Spectator Groove (Outer Audience)
              hipBounce = Math.abs(Math.sin(halfW)) * (0.022 + beat * 0.025 + excitement * 0.05);
              torsoRoll = Math.sin(halfW) * 0.06;
              torsoTwist = Math.sin(halfW * 0.7) * 0.08;
              headNod = Math.sin(w) * 0.08;
              lLegRx = Math.sin(halfW) * 0.08;
              rLegRx = -lLegRx;
              lShRx = -0.22 + Math.sin(halfW) * 0.14 - excitement * 1.9;
              lShRz = 0.14 + excitement * 0.18;
              lElRx = -0.45 - Math.abs(Math.sin(halfW)) * 0.2;
              rShRx = -0.22 - Math.sin(halfW) * 0.14 - excitement * 1.9;
              rShRz = -0.14 - excitement * 0.18;
              rElRx = -0.45 - Math.abs(Math.sin(halfW)) * 0.2;
            }

            // Root transform at floor contact
            const shiftX = Math.cos(yaw) * sideShift;
            const shiftZ = -Math.sin(yaw) * sideShift;
            eTmp.set(0, yaw, 0);
            qTmp.setFromEuler(eTmp);
            vPos.set(px + shiftX, sp.baseY + hipBounce, pz + shiftZ);
            vScl.set(s, s, s);
            matRoot.compose(vPos, qTmp, vScl);

            // Grounded soft contact shadow right under each dancer's feet!
            vPos.set(px + shiftX, sp.baseY + 0.006, pz + shiftZ);
            const shScale = s * Math.max(0.75, 1.0 - hipBounce * 1.4);
            vScl.set(shScale, 1, shScale);
            matPart.compose(vPos, qTmp, vScl);
            shadowDisc.setMatrixAt(i, matPart);

            // Legs + Shoes (or Flowing Skirt + subtle heels)
            if (sp.hasSkirt) {
              eTmp.set(0, torsoTwist * 0.35, torsoRoll * 0.45);
              qTmp.setFromEuler(eTmp);
              vPos.set(0, 0.8, 0);
              vScl.set(b, 1, b);
              matPart.compose(vPos, qTmp, vScl);
              matPart.premultiply(matRoot);
              skirt.setMatrixAt(i, matPart);

              leftLeg.setMatrixAt(i, matZero);
              rightLeg.setMatrixAt(i, matZero);
              leftShoe.setMatrixAt(i, matZero);
              rightShoe.setMatrixAt(i, matZero);
            } else {
              skirt.setMatrixAt(i, matZero);

              eTmp.set(lLegRx, 0, 0.025);
              qTmp.setFromEuler(eTmp);
              vPos.set(0.095 * b, 0.8, 0);
              vScl.set(b, 1, b);
              matPart.compose(vPos, qTmp, vScl);
              matPart.premultiply(matRoot);
              leftLeg.setMatrixAt(i, matPart);
              leftShoe.setMatrixAt(i, matPart);

              eTmp.set(rLegRx, 0, -0.025);
              qTmp.setFromEuler(eTmp);
              vPos.set(-0.095 * b, 0.8, 0);
              vScl.set(b, 1, b);
              matPart.compose(vPos, qTmp, vScl);
              matPart.premultiply(matRoot);
              rightLeg.setMatrixAt(i, matPart);
              rightShoe.setMatrixAt(i, matPart);
            }

            // Torso frame (pivoted at waist y = 0.78)
            eTmp.set(torsoPitch, torsoTwist, torsoRoll, 'YXZ');
            qTmp.setFromEuler(eTmp);
            vPos.set(0, 0.78, 0);
            vScl.set(b, 1, b);
            matTorso.compose(vPos, qTmp, vScl);
            matTorso.premultiply(matRoot);
            torso.setMatrixAt(i, matTorso);

            // Head & Varied Realistic Hairstyles (pivoted at neck base y = 0.545 above waist)
            eTmp.set(headNod, -torsoTwist * 0.45, headTilt, 'YXZ');
            qTmp.setFromEuler(eTmp);
            vPos.set(0, 0.545, 0);
            vScl.set(1 / b, 1, 1 / b);
            matHead.compose(vPos, qTmp, vScl);
            matHead.premultiply(matTorso);
            head.setMatrixAt(i, matHead);

            if (sp.hairKind === 'updo') {
              hairUpdo.setMatrixAt(i, matHead);
              hairLong.setMatrixAt(i, matZero);
              hairShort.setMatrixAt(i, matZero);
            } else if (sp.hairKind === 'long') {
              hairLong.setMatrixAt(i, matHead);
              hairUpdo.setMatrixAt(i, matZero);
              hairShort.setMatrixAt(i, matZero);
            } else {
              hairShort.setMatrixAt(i, matHead);
              hairLong.setMatrixAt(i, matZero);
              hairUpdo.setMatrixAt(i, matZero);
            }

            // Seamless Left Arm (Shoulder tucked smoothly inside torso yoke at x = +0.184)
            eTmp.set(lShRx, 0, lShRz, 'XYZ');
            qTmp.setFromEuler(eTmp);
            vPos.set(0.184, 0.468, 0);
            vScl.set(0.96, 1, 0.96);
            matUpper.compose(vPos, qTmp, vScl);
            matUpper.premultiply(matTorso);
            leftUpperArm.setMatrixAt(i, matUpper);

            eTmp.set(lElRx, 0, 0);
            qTmp.setFromEuler(eTmp);
            vPos.set(0, -0.272, 0);
            vScl.set(1, 1, 1);
            matFore.compose(vPos, qTmp, vScl);
            matFore.premultiply(matUpper);
            leftForearm.setMatrixAt(i, matFore);

            // Seamless Right Arm (Shoulder tucked smoothly inside torso yoke at x = -0.184)
            eTmp.set(rShRx, 0, rShRz, 'XYZ');
            qTmp.setFromEuler(eTmp);
            vPos.set(-0.184, 0.468, 0);
            vScl.set(0.96, 1, 0.96);
            matUpper.compose(vPos, qTmp, vScl);
            matUpper.premultiply(matTorso);
            rightUpperArm.setMatrixAt(i, matUpper);

            eTmp.set(rElRx, 0, 0);
            qTmp.setFromEuler(eTmp);
            vPos.set(0, -0.272, 0);
            vScl.set(1, 1, 1);
            matFore.compose(vPos, qTmp, vScl);
            matFore.premultiply(matUpper);
            rightForearm.setMatrixAt(i, matFore);
          }

          shadowDisc.instanceMatrix.needsUpdate = true;
          leftLeg.instanceMatrix.needsUpdate = true;
          rightLeg.instanceMatrix.needsUpdate = true;
          leftShoe.instanceMatrix.needsUpdate = true;
          rightShoe.instanceMatrix.needsUpdate = true;
          skirt.instanceMatrix.needsUpdate = true;
          torso.instanceMatrix.needsUpdate = true;
          head.instanceMatrix.needsUpdate = true;
          hairShort.instanceMatrix.needsUpdate = true;
          hairLong.instanceMatrix.needsUpdate = true;
          hairUpdo.instanceMatrix.needsUpdate = true;
          leftUpperArm.instanceMatrix.needsUpdate = true;
          rightUpperArm.instanceMatrix.needsUpdate = true;
          leftForearm.instanceMatrix.needsUpdate = true;
          rightForearm.instanceMatrix.needsUpdate = true;
        }

        if (camAnim) {
          camAnim.elapsed += dt;
          const p = Math.min(1, camAnim.elapsed / camAnim.duration);
          const ease = 1 - Math.pow(1 - p, 3);
          camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
          controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
          if (p >= 1) camAnim = null;
        }

        controls.update();
        composer.render();
      };

      animate();

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        onWebGLUnavailable?.();
      };
      canvas.addEventListener('webglcontextlost', handleContextLost);

      return () => {
        stopTour();
        cancelAnimationFrame(rafId);
        ro.disconnect();
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        runtimeRef.current = null;
        controls.dispose();
        disposeObjectTree(venueGroup);
        disposeObjectTree(stageGroup);
        disposeObjectTree(danceFloorGroup);
        disposeObjectTree(planDecorGroup);
        disposeObjectTree(ledSupportGroup);
        disposeObjectTree(boothGroup);
        disposeObjectTree(speakersGroup);
        disposeObjectTree(trussLightsGroup);
        disposeObjectTree(fxGroup);
        disposeObjectTree(crowdGroup);
        skyDome.geometry.dispose();
        skyMat.dispose();
        ledScreenMesh.geometry.dispose();
        ledGlassMesh.geometry.dispose();
        ledBezelMesh.geometry.dispose();
        ledHaloMesh.geometry.dispose();
        ledDeckSpillMesh.geometry.dispose();
        ledScreenMat.dispose();
        ledGlassGlazeMat.dispose();
        ledBezelMat.dispose();
        ledHaloMat.dispose();
        stageSpillMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
        reflectorGeo.dispose();
        mirrorFloor.dispose();
        floorOverlay.geometry.dispose();
        floorOverlayMat.dispose();
        floorGridTex.dispose();
        stageContactShadow.geometry.dispose();
        shadowPadMat.dispose();
        grilleTex.dispose();
        rearCabTex.dispose();
        stageNeonMat.dispose();
        dfNeonMat.dispose();
        archFinGlowMat.dispose();
        boothFacadeMat.dispose();
        boothProScreenMat.dispose();
        boothStdFrontMat.dispose();
        poolTex.dispose();
        bokehTex.dispose();
        flareTex.dispose();
        ledTex.dispose();
        boothLedTex.dispose();
        danceFloorTex.dispose();
        humanFabricTex.dispose();
        humanHairTex.dispose();
        humanHeadTex.dispose();
        pmremCache.forEach((rt) => rt.dispose());
        composer.dispose();
        renderer.dispose();
      };
    }, [onWebGLUnavailable]);

    useEffect(() => {
      runtimeRef.current?.syncScene();
      runtimeRef.current?.markLedDirty();
    }, [config, tier, uploadedMedia, showDj]);

    return (
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Luxury Real-Time 3D Stage Preview"
      />
    );
  },
);

Stage3DCanvas.displayName = 'Stage3DCanvas';
