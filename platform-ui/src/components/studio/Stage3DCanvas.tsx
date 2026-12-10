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
  DemoTier,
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

interface CrowdPersonSpec {
  x: number;
  z: number;
  heightScale: number;
  yaw: number;
  phase: number;
  hasRaisedHand: boolean;
  hasPhone: boolean;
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
        ? 0x2a3550
        : 0x090e1c
      : isBallroom
        ? isDay
          ? 0x2c2119
          : 0x150e0a
        : 0x070a12,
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
    // Cinematic Golden-Hour Sunset Reflections
    addCard(0xffb56b, 2.6, 26, 10, 10, 6, -16, 0.2, -0.4);
    addCard(0xffe0b2, 1.8, 22, 12, -10, 8, -14, 0.25, 0.4);
    addCard(0x5274b5, 1.3, 30, 30, 0, 18, 0, Math.PI / 2, 0);
  } else if (isBallroom) {
    // Warm Champagne Chandelier Specular Highlights
    addCard(0xffd28a, 2.6, 16, 16, 0, 14, 2, Math.PI / 2, 0);
    addCard(0xf2b566, 1.6, 18, 8, -15, 6, 0, 0, Math.PI / 2);
    addCard(0xf2b566, 1.6, 18, 8, 15, 6, 0, 0, -Math.PI / 2);
  } else {
    // Sleek Dark Studio / Arena Architectural Rim Reflections
    addCard(0x88b0ff, 1.8, 24, 8, 0, 15, 0, Math.PI / 2, 0);
    addCard(0x22d3ee, 1.5, 10, 12, -16, 5, 2, 0, Math.PI / 2);
    addCard(0xe5b96f, 1.5, 10, 12, 16, 5, 2, 0, -Math.PI / 2);
    addCard(0xff3d57, 1.2, 16, 8, 0, 5, -16, 0, 0);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  disposeObjectTree(envScene);
  pmrem.dispose();
  return rt;
}

/** Custom 360° Atmospheric Gradient Sky Dome (seamless horizon, zero pasted-photo seams) */
function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#050814') },
      midColor: { value: new THREE.Color('#0B1328') },
      horizonColor: { value: new THREE.Color('#182442') },
      groundColor: { value: new THREE.Color('#05070D') },
      sunDir: { value: new THREE.Vector3(0.38, 0.16, -0.91).normalize() },
      sunColor: { value: new THREE.Color('#FFB26B') },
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
          col = mix(horizonColor * 0.45, groundColor, smoothstep(0.0, -0.22, h));
        }
        if (sunIntensity > 0.01) {
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * pow(s, 9.0) * 0.42 * sunIntensity;
          col += vec3(1.0, 0.94, 0.82) * pow(s, 180.0) * 1.15 * sunIntensity;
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

/** Subtle architectural studio floor grid + luxury radial glow texture */
function createStudioFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070a11';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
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
  ctx.fillStyle = '#171c26';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#05070b';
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
  ctx.fillStyle = '#0b0f18';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#252f42';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.fillStyle = '#151b28';
  ctx.fillRect(72, 72, 112, 112);
  ctx.fillStyle = '#22d3ee';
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
    g.fillStyle = 'rgba(0,0,0,0.26)';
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

/** Deterministic PRNG for organic crowd placement & stars */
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
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !isMobile;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x05070d);
      scene.fog = new THREE.FogExp2(0x060912, 0.018);

      const pmremCache = new Map<string, THREE.WebGLRenderTarget>();

      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 240);
      camera.position.set(0, 3.25, 16.8);

      const controls = new OrbitControls(camera, canvas);
      controls.target.set(0, 2.5, -0.4);
      controls.maxPolarAngle = Math.PI / 2.04;
      controls.minPolarAngle = 0.14;
      controls.minAzimuthAngle = -Math.PI * 0.48;
      controls.maxAzimuthAngle = Math.PI * 0.48;
      controls.minDistance = 5.5;
      controls.maxDistance = 30;
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;

      // 360° Seamless Atmospheric Sky Dome (Zero Flat-Photo Collages!)
      const skyMat = createSkyDomeMaterial();
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(110, 36, 24), skyMat);
      scene.add(skyDome);

      // Physically Motivated Key, Rim, & Stage Bounce Lights
      const hemiLight = new THREE.HemisphereLight(0x9fb8ff, 0x07090f, 0.5);
      const keySun = new THREE.DirectionalLight(0xfff1de, 0.72);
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
      const rimBack = new THREE.DirectionalLight(0x7ca8ff, 0.65);
      rimBack.position.set(-8, 10, -12);

      const ledBounceLight = new THREE.PointLight(0xff3d57, 20, 34, 1.45);
      ledBounceLight.position.set(0, 3.6, -0.2);
      const stageWashL = new THREE.PointLight(0xff3d57, 12, 24, 1.55);
      stageWashL.position.set(-5.2, 4.2, 2.8);
      const stageWashR = new THREE.PointLight(0xff3d57, 12, 24, 1.55);
      stageWashR.position.set(5.2, 4.2, 2.8);
      const crowdRimLight = new THREE.PointLight(0xff3d57, 14, 26, 1.5);
      crowdRimLight.position.set(0, 2.8, 3.2);
      const strobeFlashLight = new THREE.PointLight(0xffffff, 0, 40, 1.2);
      strobeFlashLight.position.set(0, 6.5, 2.8);

      scene.add(
        hemiLight,
        keySun,
        rimBack,
        ledBounceLight,
        stageWashL,
        stageWashR,
        crowdRimLight,
        strobeFlashLight,
      );

      // Glossy Real-Time Reflective Architectural Venue Floor
      const floorGridTex = createStudioFloorTexture();
      const reflectorGeo = new THREE.PlaneGeometry(54, 48);
      const mirrorFloor = new Reflector(reflectorGeo, {
        clipBias: 0.004,
        textureWidth: isMobile ? 256 : 512,
        textureHeight: isMobile ? 256 : 512,
        color: 0x3b4458,
      });
      mirrorFloor.rotation.x = -Math.PI / 2;
      mirrorFloor.position.set(0, -0.005, 4.0);
      scene.add(mirrorFloor);

      const floorOverlayMat = new THREE.MeshStandardMaterial({
        color: 0x070a11,
        map: floorGridTex,
        roughness: 0.18,
        metalness: 0.45,
        transparent: true,
        opacity: 0.72,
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
        opacity: 0.85,
        depthWrite: false,
      });
      const stageContactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowPadMat);
      stageContactShadow.rotation.x = -Math.PI / 2;
      stageContactShadow.position.set(0, 0.008, 0.3);
      scene.add(stageContactShadow);

      // Post-Processing Composer (Tuned Cinema Bloom)
      const composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.48, 0.62, 0.84);
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);

      // Dynamic LED Wall Canvas (shared by Main LED Wall AND Pro DJ Booth Front Screen!)
      const ledCanvas = document.createElement('canvas');
      ledCanvas.width = 896;
      ledCanvas.height = 448;
      const ledCtx = ledCanvas.getContext('2d')!;
      const cachedGridPattern = createLedMeshPattern(ledCtx);
      const ledTex = new THREE.CanvasTexture(ledCanvas);
      ledTex.colorSpace = THREE.SRGBColorSpace;
      ledTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      // Persistent Sub-Groups
      const venueGroup = new THREE.Group();
      const stageGroup = new THREE.Group();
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
        ledGroup,
        ledSupportGroup,
        boothGroup,
        speakersGroup,
        trussLightsGroup,
        fxGroup,
        crowdGroup,
        ambientDustGroup,
      );

      // Subtle Floating Atmospheric Bokeh Motes
      const dustCount = isMobile ? 60 : 120;
      const dustPos = new Float32Array(dustCount * 3);
      const dustPhases = new Float32Array(dustCount);
      for (let i = 0; i < dustCount; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 24;
        dustPos[i * 3 + 1] = 1.0 + Math.random() * 8.5;
        dustPos[i * 3 + 2] = -4 + Math.random() * 16;
        dustPhases[i] = Math.random() * Math.PI * 2;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      const dustMat = new THREE.PointsMaterial({
        color: 0xffffff,
        map: bokehTex,
        size: 0.14,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      ambientDustGroup.add(new THREE.Points(dustGeo, dustMat));

      // Shared In-Place Accent Materials
      const stageNeonMat = new THREE.MeshBasicMaterial({ color: '#FF3D57', toneMapped: false });
      const archFinGlowMat = new THREE.MeshBasicMaterial({
        color: '#FF3D57',
        transparent: true,
        opacity: 0.35,
        toneMapped: false,
      });
      const boothProScreenMat = new THREE.MeshBasicMaterial({
        map: ledTex,
        toneMapped: false,
        color: new THREE.Color(0.95, 0.95, 0.95),
      });
      const boothStdFrontMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b0f18,
        emissive: new THREE.Color('#FF3D57'),
        emissiveIntensity: 0.26,
        roughness: 0.16,
        metalness: 0.45,
        clearcoat: 0.9,
      });
      const ledHaloMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#FF3D57',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const stageSpillMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#FF3D57',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });

      const keys = {
        venue: '',
        stage: '',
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
      let djGroup: THREE.Group | null = null;
      let sparkSystem: {
        points: THREE.Points;
        positions: Float32Array;
        particles: SparkParticle[];
        emitters: number[];
        alwaysOn: boolean;
      } | null = null;

      // Sculpted 3D Instanced Crowd State (Restored & Elevated!)
      let crowdData: {
        specs: CrowdPersonSpec[];
        torsoMesh: THREE.InstancedMesh;
        headMesh: THREE.InstancedMesh;
        shoulderMesh: THREE.InstancedMesh;
        armMesh: THREE.InstancedMesh | null;
        phoneMesh: THREE.InstancedMesh | null;
        armIndices: number[];
        phoneIndices: number[];
      } | null = null;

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
        opacity: 0.14,
        depthWrite: false,
      });
      const ledBezelMat = new THREE.MeshStandardMaterial({
        color: 0x090c13,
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

      // Smooth Cubic-Eased Inertial Camera Transition State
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
        const heroDist = Math.max(14.2, span * 1.18 + 3.6);

        const map: Record<CameraPreset, [[number, number, number], [number, number, number]]> = {
          front: [
            [0, STAGE_HEIGHT + 2.55, heroDist],
            [0, STAGE_HEIGHT + 2.05, -0.4],
          ],
          crowd: [
            [2.4, 2.05, heroDist - 1.2],
            [0, STAGE_HEIGHT + 2.35, -1.0],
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
          { cam: 'front', label: 'Hero Architectural Stage' },
          { cam: 'side', label: 'Line-Array & Concert Rigging' },
          { cam: 'dj', label: 'DJ Monolith POV' },
          { cam: 'crowd', label: 'VIP Audience Floor View' },
          { cam: 'top', label: '360° Venue Layout' },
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
        opacity = 0.68,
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
       * Builds true 360° Luxury Architectural 3D Venues tailored to Tier & Venue!
       * Zero pasted-photo horizon seams — orbits smoothly from every camera preset.
       */
      const buildArchitecturalVenue = (venue: VenueId, night: boolean, activeTier: DemoTier) => {
        disposeObjectTree(venueGroup);

        if (venue === 'hotel') {
          // === 5-STAR LUXURY HOTEL BALLROOM (Tier 3) ===
          skyMat.uniforms.topColor.value.set(night ? '#120a07' : '#261a12');
          skyMat.uniforms.midColor.value.set(night ? '#1b110b' : '#3a281c');
          skyMat.uniforms.horizonColor.value.set(night ? '#28180f' : '#4d3625');
          skyMat.uniforms.groundColor.value.set('#0a0705');
          skyMat.uniforms.sunIntensity.value = 0;

          const walnutWall = new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.55, metalness: 0.18 });
          const marbleCol = new THREE.MeshPhysicalMaterial({
            color: 0x241a14,
            roughness: 0.25,
            metalness: 0.12,
            clearcoat: 0.65,
          });
          const champagneGold = new THREE.MeshStandardMaterial({
            color: 0xe5b96f,
            metalness: 0.88,
            roughness: 0.24,
          });
          const warmSconce = new THREE.MeshBasicMaterial({ color: 0xffd796, toneMapped: false });

          // Architectural Perimeter Walls & Coffered Ceiling Beams
          addBox(36, 13, 0.6, walnutWall, 0, 6.5, -10.5, venueGroup);
          for (const side of [-1, 1]) {
            addBox(0.6, 13, 36, walnutWall, side * 17.5, 6.5, 4, venueGroup);
            // Fluted Luxury Columns + Warm Champagne Sconce Washers
            for (let z = -8; z <= 14; z += 5.5) {
              const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 12.2, 16), marbleCol);
              col.position.set(side * 16.8, 6.1, z);
              venueGroup.add(col);
              // Gold capital & base rings
              addBox(1.05, 0.25, 1.05, champagneGold, side * 16.8, 0.15, z, venueGroup);
              addBox(1.05, 0.22, 1.05, champagneGold, side * 16.8, 11.8, z, venueGroup);
              // Vertical champagne architectural wall light fin
              addBox(0.08, 6.5, 0.08, warmSconce, side * 16.3, 5.2, z + 2.75, venueGroup);
            }
          }
          // Overhead Gilded Coffered Ceiling Ribs
          for (let z = -7; z <= 14; z += 5.2) {
            addBox(35, 0.45, 0.55, walnutWall, 0, 12.1, z, venueGroup);
            addBox(34, 0.06, 0.1, champagneGold, 0, 11.86, z, venueGroup);
          }

          // 3 Grand Suspended Multi-Tier Crystal-Gold Chandeliers!
          for (const cx of [-8.5, 0, 8.5]) {
            const ch = new THREE.Group();
            ch.position.set(cx, 10.6, cx === 0 ? 5.8 : 4.2);
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), champagneGold);
            rod.position.y = 0.9;
            ch.add(rod);
            const radii = [1.55, 1.05, 0.55];
            radii.forEach((rad, rIdx) => {
              const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.045, 10, 32), champagneGold);
              ring.rotation.x = Math.PI / 2;
              ring.position.y = -rIdx * 0.48;
              ch.add(ring);
              const bulbs = 14 - rIdx * 4;
              for (let b = 0; b < bulbs; b++) {
                const ang = (b / bulbs) * Math.PI * 2;
                const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), warmSconce);
                crystal.position.set(Math.cos(ang) * rad, -rIdx * 0.48 - 0.14, Math.sin(ang) * rad);
                ch.add(crystal);
              }
            });
            // Soft golden halo sprite around each chandelier
            const glow = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: bokehTex,
                color: 0xffd185,
                transparent: true,
                opacity: night ? 0.52 : 0.28,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
              }),
            );
            glow.scale.set(5.5, 4.2, 1);
            glow.position.y = -0.35;
            ch.add(glow);
            venueGroup.add(ch);
          }
        } else if (venue === 'outdoor') {
          // === LUXURY COASTAL ESTATE / OPEN-AIR FESTIVAL (Tier 3) ===
          if (night) {
            skyMat.uniforms.topColor.value.set('#040814');
            skyMat.uniforms.midColor.value.set('#0A1530');
            skyMat.uniforms.horizonColor.value.set('#18294A');
            skyMat.uniforms.groundColor.value.set('#050908');
            skyMat.uniforms.sunIntensity.value = 0.0;
          } else {
            // Cinematic Golden-Hour Sunset (NOT washed-out noon!)
            skyMat.uniforms.topColor.value.set('#1A2B52');
            skyMat.uniforms.midColor.value.set('#4D4E75');
            skyMat.uniforms.horizonColor.value.set('#E29463');
            skyMat.uniforms.groundColor.value.set('#141F16');
            skyMat.uniforms.sunDir.value.set(0.36, 0.14, -0.92).normalize();
            skyMat.uniforms.sunColor.value.set('#FFB66E');
            skyMat.uniforms.sunIntensity.value = 1.0;
          }

          // Twinkling 3D Starfield (Night)
          if (night) {
            const rand = seededRandom(42);
            const starCount = 260;
            const sPos = new Float32Array(starCount * 3);
            for (let i = 0; i < starCount; i++) {
              const theta = rand() * Math.PI * 2;
              const phi = 0.12 + rand() * 0.65;
              const R = 82;
              sPos[i * 3] = Math.cos(theta) * Math.cos(phi) * R;
              sPos[i * 3 + 1] = Math.sin(phi) * R;
              sPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * R;
            }
            const sGeo = new THREE.BufferGeometry();
            sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
            const sMat = new THREE.PointsMaterial({
              color: 0xe6f0ff,
              map: bokehTex,
              size: 0.72,
              transparent: true,
              opacity: 0.85,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              toneMapped: false,
            });
            venueGroup.add(new THREE.Points(sGeo, sMat));
          }

          // Architectural Coastal Stone Terrace Curb + Distant Ocean Shimmer Plane
          const stoneMat = new THREE.MeshStandardMaterial({ color: night ? 0x161b24 : 0x353b45, roughness: 0.62, metalness: 0.15 });
          const waterMat = new THREE.MeshPhysicalMaterial({
            color: night ? 0x09162e : 0x2a4569,
            roughness: 0.12,
            metalness: 0.65,
            clearcoat: 1.0,
          });
          addBox(64, 0.35, 1.4, stoneMat, 0, 0.17, -11.5, venueGroup);
          const ocean = new THREE.Mesh(new THREE.PlaneGeometry(180, 60), waterMat);
          ocean.rotation.x = -Math.PI / 2;
          ocean.position.set(0, -0.08, -42);
          venueGroup.add(ocean);

          // Sleek Architectural Festoon Light Poles + Warm Catena Bulbs along Left & Right Lawns
          const poleMat = new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.82, roughness: 0.3 });
          const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd58f, toneMapped: false });
          for (const side of [-1, 1]) {
            const poleXs = [side * 13.8, side * 14.4, side * 15.0];
            const poleZs = [-4.5, 4.5, 13.5];
            for (let i = 0; i < poleXs.length; i++) {
              const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 6.2, 8), poleMat);
              p.position.set(poleXs[i], 3.1, poleZs[i]);
              venueGroup.add(p);
              if (i < poleXs.length - 1) {
                const p0 = new THREE.Vector3(poleXs[i], 5.95, poleZs[i]);
                const p1 = new THREE.Vector3(poleXs[i + 1], 5.95, poleZs[i + 1]);
                for (let b = 1; b < 8; b++) {
                  const u = b / 8;
                  const bx = THREE.MathUtils.lerp(p0.x, p1.x, u);
                  const bz = THREE.MathUtils.lerp(p0.z, p1.z, u);
                  const sag = Math.sin(u * Math.PI) * 0.72;
                  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bulbMat);
                  bulb.position.set(bx, 5.95 - sag, bz);
                  venueGroup.add(bulb);
                }
              }
            }
          }

          // Elegant Distant Silhouetted Tropical Palms Framed WIDE Outside the Stage Wings
          const trunkMat = new THREE.MeshStandardMaterial({ color: night ? 0x0b1016 : 0x26211c, roughness: 0.9 });
          const frondMat = new THREE.MeshStandardMaterial({
            color: night ? 0x0a161a : 0x1c3022,
            roughness: 0.85,
            side: THREE.DoubleSide,
          });
          const palmSpecs = [
            { x: -16.5, z: -9.0, h: 8.8, lean: 0.14 },
            { x: -19.8, z: -6.2, h: 7.4, lean: 0.22 },
            { x: 16.5, z: -9.0, h: 9.2, lean: -0.15 },
            { x: 19.6, z: -6.0, h: 7.6, lean: -0.2 },
          ];
          for (const ps of palmSpecs) {
            const tree = new THREE.Group();
            tree.position.set(ps.x, 0, ps.z);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, ps.h, 8), trunkMat);
            trunk.position.set(ps.lean * ps.h * 0.45, ps.h / 2, 0);
            trunk.rotation.z = -ps.lean;
            tree.add(trunk);
            const crown = new THREE.Group();
            crown.position.set(ps.lean * ps.h * 0.88, ps.h - 0.15, 0);
            for (let f = 0; f < 9; f++) {
              const ang = (f / 9) * Math.PI * 2;
              const frond = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.2, 4), frondMat);
              frond.scale.set(1, 1, 0.18);
              frond.position.set(Math.cos(ang) * 1.35, -0.18, Math.sin(ang) * 1.35);
              frond.rotation.y = -ang + Math.PI / 2;
              frond.rotation.x = Math.PI * 0.42;
              crown.add(frond);
            }
            tree.add(crown);
            venueGroup.add(tree);
          }
        } else {
          // === MODERN ARCHITECTURAL CONCERT ARENA / LUXURY STUDIO HALL (Tier 2 & Tier 3 Hall) ===
          skyMat.uniforms.topColor.value.set(activeTier >= 3 ? '#050812' : '#04060C');
          skyMat.uniforms.midColor.value.set(activeTier >= 3 ? '#0A1020' : '#080C18');
          skyMat.uniforms.horizonColor.value.set(activeTier >= 3 ? '#121C34' : '#0E1528');
          skyMat.uniforms.groundColor.value.set('#05070D');
          skyMat.uniforms.sunIntensity.value = 0;

          const archSteel = new THREE.MeshStandardMaterial({
            color: 0x101521,
            metalness: 0.72,
            roughness: 0.36,
          });
          const acousticPanel = new THREE.MeshStandardMaterial({
            color: 0x0b0f18,
            roughness: 0.78,
            metalness: 0.15,
          });

          // Curved Architectural Arena Ceiling Arches + Subtle Glowing Side Fin Strips
          const archZs = [-8.5, -2.5, 3.5, 9.5, 15.5];
          for (const az of archZs) {
            const arch = new THREE.Mesh(new THREE.TorusGeometry(17.5, 0.24, 8, 40, Math.PI), archSteel);
            arch.position.set(0, 0, az);
            venueGroup.add(arch);

            // Subtle vertical architectural LED accent ribs on far left & right arena walls
            for (const side of [-1, 1]) {
              addBox(0.32, 7.2, 0.9, acousticPanel, side * 16.6, 3.6, az, venueGroup);
              addBox(0.05, 5.4, 0.07, archFinGlowMat, side * 16.35, 3.6, az, venueGroup);
            }
          }

          // Rear Subtle Architectural Acoustic Slatted Wall Behind Stage
          for (let rx = -14; rx <= 14; rx += 1.4) {
            addBox(0.28, 10.5, 0.36, acousticPanel, rx, 5.25, -9.8, venueGroup);
          }

          // Subtle Recessed Floor Perimeter Lighting Ring (Porsche Studio Aesthetic)
          const floorRing = new THREE.Mesh(
            new THREE.RingGeometry(10.8, 10.88, 72),
            new THREE.MeshBasicMaterial({
              color: 0x22d3ee,
              transparent: true,
              opacity: 0.14,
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
       * Sculpted True-3D Instanced Audience Figures (Restored & Upgraded!)
       * Distributed naturally on the floor in front of the elevated stage —
       * 100% unobstructed view of stage deck, subwoofers, DJ monolith, and LED wall!
       */
      const rebuild3DCrowd = (count: number, stageW: number) => {
        disposeObjectTree(crowdGroup);
        crowdData = null;
        if (count <= 0) return;

        const rand = seededRandom(101 + count * 17);
        const specs: CrowdPersonSpec[] = [];
        const spreadX = Math.max(stageW + 4.8, 13.5);
        const rows = count <= 40 ? 3 : count <= 100 ? 5 : 7;

        for (let i = 0; i < count; i++) {
          const row = Math.floor((i / count) * rows);
          const zBase = 5.4 + row * 1.25 + (rand() - 0.5) * 0.62;
          // Organic fan width expanding subtly toward rear rows
          const rowWidth = spreadX * (0.86 + row * 0.065);
          let x = (rand() - 0.5) * rowWidth;
          // Subtle center sightline thinning on very first row so the DJ booth stays crisp
          if (row === 0 && Math.abs(x) < 1.35) {
            x += (x >= 0 ? 1 : -1) * 1.45;
          }
          const heightScale = 0.88 + rand() * 0.18;
          const yaw = Math.atan2(-x, -zBase) + (rand() - 0.5) * 0.25;
          specs.push({
            x,
            z: zBase,
            heightScale,
            yaw,
            phase: rand() * Math.PI * 2,
            hasRaisedHand: rand() < 0.26,
            hasPhone: rand() < 0.11,
          });
        }

        // Dark Evening/Concert Attire Materials that catch real stage rim light!
        const attireMat = new THREE.MeshStandardMaterial({
          color: 0x1a2030,
          roughness: 0.68,
          metalness: 0.15,
        });
        const skinDarkMat = new THREE.MeshStandardMaterial({
          color: 0x26232c,
          roughness: 0.55,
          metalness: 0.08,
        });
        const phoneGlowMat = new THREE.MeshBasicMaterial({
          color: 0xdbeeff,
          toneMapped: false,
        });

        // Sculpted Tapered Torso + Sculpted Shoulders + Proportioned Head
        const torsoGeo = new THREE.CylinderGeometry(0.18, 0.135, 0.88, 10);
        const shoulderGeo = new THREE.SphereGeometry(0.215, 10, 8);
        shoulderGeo.scale(1.18, 0.52, 0.68);
        const headGeo = new THREE.SphereGeometry(0.115, 12, 10);
        headGeo.scale(0.92, 1.08, 0.96);

        const torsoMesh = new THREE.InstancedMesh(torsoGeo, attireMat, specs.length);
        const shoulderMesh = new THREE.InstancedMesh(shoulderGeo, attireMat, specs.length);
        const headMesh = new THREE.InstancedMesh(headGeo, skinDarkMat, specs.length);

        const palette = [
          new THREE.Color('#181e2c'),
          new THREE.Color('#201c2d'),
          new THREE.Color('#16212c'),
          new THREE.Color('#251d24'),
          new THREE.Color('#1c2434'),
        ];
        const headPalette = [
          new THREE.Color('#262228'),
          new THREE.Color('#2e2624'),
          new THREE.Color('#1e1d24'),
          new THREE.Color('#342a26'),
        ];

        const armIndices: number[] = [];
        const phoneIndices: number[] = [];
        specs.forEach((sp, idx) => {
          torsoMesh.setColorAt(idx, palette[idx % palette.length]);
          shoulderMesh.setColorAt(idx, palette[idx % palette.length]);
          headMesh.setColorAt(idx, headPalette[idx % headPalette.length]);
          if (sp.hasRaisedHand) armIndices.push(idx);
          if (sp.hasPhone) phoneIndices.push(idx);
        });
        if (torsoMesh.instanceColor) torsoMesh.instanceColor.needsUpdate = true;
        if (shoulderMesh.instanceColor) shoulderMesh.instanceColor.needsUpdate = true;
        if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;

        crowdGroup.add(torsoMesh, shoulderMesh, headMesh);

        let armMesh: THREE.InstancedMesh | null = null;
        if (armIndices.length > 0) {
          const armGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.44, 7);
          armMesh = new THREE.InstancedMesh(armGeo, attireMat, armIndices.length);
          crowdGroup.add(armMesh);
        }

        let phoneMesh: THREE.InstancedMesh | null = null;
        if (phoneIndices.length > 0) {
          const phoneGeo = new THREE.BoxGeometry(0.075, 0.125, 0.015);
          phoneMesh = new THREE.InstancedMesh(phoneGeo, phoneGlowMat, phoneIndices.length);
          crowdGroup.add(phoneMesh);
        }

        crowdData = {
          specs,
          torsoMesh,
          headMesh,
          shoulderMesh,
          armMesh,
          phoneMesh,
          armIndices,
          phoneIndices,
        };
      };

      // Cinema-Grade LED Wall Drawing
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

        const bgGrad = ledCtx.createRadialGradient(w * 0.5, h * 0.78, w * 0.04, w * 0.5, h * 0.48, w * 0.75);
        bgGrad.addColorStop(0, `rgba(${rgb}, ${0.34 + beat * 0.15})`);
        bgGrad.addColorStop(0.45, '#090e1a');
        bgGrad.addColorStop(1, '#04060b');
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
            wg.addColorStop(0, `rgba(${rgb}, ${0.4 - k * 0.045})`);
            wg.addColorStop(1, `rgba(${rgb}, 0.02)`);
            ledCtx.fillStyle = wg;
            ledCtx.fill();
          }
          for (let i = 0; i < 36; i++) {
            const sx = (i * 151 + timeSec * 12 * (1 + (i % 3) * 0.25)) % w;
            const sy = ((i * 83) % (h * 0.72)) + h * 0.08;
            const alpha = 0.22 + 0.55 * Math.abs(Math.sin(timeSec * 1.7 + i));
            ledCtx.fillStyle = `rgba(255,255,255,${alpha})`;
            ledCtx.beginPath();
            ledCtx.arc(sx, sy, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
            ledCtx.fill();
          }
        } else {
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
            g.addColorStop(0, 'rgba(255,255,255,0.94)');
            g.addColorStop(0.22, `rgba(${rgb}, 0.92)`);
            g.addColorStop(1, `rgba(${rgb}, 0.14)`);
            ledCtx.fillStyle = g;
            ledCtx.beginPath();
            ledCtx.roundRect(x, yTop, barThick, barH, barThick / 2);
            ledCtx.fill();

            ledCtx.fillStyle = `rgba(${rgb}, 0.2)`;
            ledCtx.fillRect(x, baselineY + 2, barThick, barH * 0.18);
          }

          const hl = ledCtx.createLinearGradient(0, 0, w, 0);
          hl.addColorStop(0, 'rgba(255,255,255,0)');
          hl.addColorStop(0.5, `rgba(${rgb}, 0.78)`);
          hl.addColorStop(1, 'rgba(255,255,255,0)');
          ledCtx.fillStyle = hl;
          ledCtx.fillRect(0, baselineY, w, 1.5);
        }

        if (cfg.title.trim()) {
          const scrim = ledCtx.createRadialGradient(w * 0.5, h * 0.34, 12, w * 0.5, h * 0.34, w * 0.46);
          scrim.addColorStop(0, 'rgba(5, 7, 13, 0.72)');
          scrim.addColorStop(1, 'rgba(5, 7, 13, 0)');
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
          ledCtx.shadowColor = `rgba(${rgb}, 0.75)`;
          ledCtx.shadowBlur = 18;
          ledCtx.fillStyle = '#FFFFFF';
          ledCtx.fillText(cfg.title, w / 2, h * 0.34);
          ledCtx.shadowBlur = 0;

          const ruleW = Math.min(w * 0.32, ledCtx.measureText(cfg.title).width * 0.58);
          const rGrad = ledCtx.createLinearGradient(w / 2 - ruleW / 2, 0, w / 2 + ruleW / 2, 0);
          rGrad.addColorStop(0, 'rgba(255,255,255,0)');
          rGrad.addColorStop(0.5, `rgba(${rgb}, 0.95)`);
          rGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ledCtx.fillStyle = rGrad;
          ledCtx.fillRect(w / 2 - ruleW / 2, h * 0.455, ruleW, Math.max(2, h * 0.007));
        }

        if (cachedGridPattern) {
          ledCtx.fillStyle = cachedGridPattern;
          ledCtx.fillRect(0, 0, w, h);
        }

        ledCtx.strokeStyle = `rgba(${rgb}, 0.45)`;
        ledCtx.lineWidth = 2.5;
        ledCtx.strokeRect(2, 2, w - 4, h - 4);
        ledTex.needsUpdate = true;
      };

      const syncScene = () => {
        const cfg = configRef.current;
        const activeTier = tierRef.current;
        const effVenue: VenueId = activeTier >= 3 ? cfg.venue : 'hall';
        const effNight = activeTier >= 3 ? cfg.night : true;
        const djVisible = showDjRef.current;

        // 1. Dynamic Exposure, Accent Materials & Venue-Matched PMREM Sky Reflection
        renderer.toneMappingExposure = effNight ? 1.08 : 1.14;
        stageNeonMat.color.set(cfg.color);
        archFinGlowMat.color.set(cfg.color);
        boothStdFrontMat.emissive.set(cfg.color);
        ledHaloMat.color.set(cfg.color);
        stageSpillMat.color.set(cfg.color);
        stageSpillMat.opacity = effNight ? 0.28 : 0.1;
        ledBounceLight.color.set(cfg.color);
        stageWashL.color.set(cfg.color);
        stageWashR.color.set(cfg.color);
        crowdRimLight.color.set(cfg.color);
        dustMat.color.set(cfg.color).lerp(new THREE.Color('#ffffff'), 0.6);

        // Cohesive Atmospheric Fog per Venue & Time of Day
        const fog = scene.fog as THREE.FogExp2;
        if (effVenue === 'outdoor') {
          fog.color.set(effNight ? 0x0a1326 : 0x3b3545);
          fog.density = effNight ? 0.014 : 0.011;
        } else if (effVenue === 'hotel') {
          fog.color.set(effNight ? 0x160e0a : 0x2a1d14);
          fog.density = 0.015;
        } else {
          fog.color.set(0x060912);
          fog.density = 0.017;
        }

        // Lighting Balance
        keySun.color.set(effNight ? 0xdde8ff : 0xffcfa0);
        hemiLight.color.set(effNight ? 0x8eaaff : 0xffdec2);
        scene.environmentIntensity = effNight ? 0.55 : 0.92;
        hemiLight.intensity = effNight ? 0.52 : 0.95;
        keySun.intensity = effNight ? 0.68 : 1.32;
        bloomPass.strength = effNight ? 0.48 : 0.24;

        // Swap PMREM environment map per (venue, night)
        const envKey = `${effVenue}-${effNight}`;
        let envRT = pmremCache.get(envKey);
        if (!envRT) {
          envRT = buildVenuePmrem(renderer, effVenue, effNight);
          pmremCache.set(envKey, envRT);
        }
        scene.environment = envRT.texture;

        // Reflective Floor Styling per Venue
        if (effVenue === 'outdoor') {
          mirrorFloor.visible = false;
          floorOverlayMat.opacity = 1.0;
          floorOverlayMat.roughness = 0.84;
          floorOverlayMat.metalness = 0.06;
          floorOverlayMat.map = null;
          floorOverlayMat.color.set(effNight ? 0x09130c : 0x1a2b1c);
          floorOverlayMat.needsUpdate = true;
        } else {
          mirrorFloor.visible = true;
          floorOverlayMat.opacity = effNight ? 0.68 : 0.58;
          floorOverlayMat.roughness = 0.16;
          floorOverlayMat.metalness = 0.48;
          floorOverlayMat.map = effVenue === 'hotel' ? null : floorGridTex;
          floorOverlayMat.color.set(effVenue === 'hotel' ? 0x140d09 : 0x070a11);
          floorOverlayMat.needsUpdate = true;
        }

        // 2. Build True 360° Architectural 3D Environment
        const venueKey = `${effVenue}-${effNight}-${activeTier}`;
        if (keys.venue !== venueKey) {
          keys.venue = venueKey;
          buildArchitecturalVenue(effVenue, effNight, activeTier);
        }

        // 3. Multi-Tier Flagship Stage Platform (Obsidian Gloss Deck + Dual Recessed LED Channels + Steps)
        const stageKey = `${cfg.stW}`;
        if (keys.stage !== stageKey) {
          keys.stage = stageKey;
          disposeObjectTree(stageGroup);

          stageContactShadow.scale.set(cfg.stW + 7.5, STAGE_DEPTH + 6.5, 1);

          const deckTopMat = new THREE.MeshPhysicalMaterial({
            color: 0x0c1018,
            roughness: 0.14,
            metalness: 0.42,
            clearcoat: 0.85,
            clearcoatRoughness: 0.16,
          });
          const fasciaDarkMat = new THREE.MeshStandardMaterial({
            color: 0x080a10,
            roughness: 0.55,
            metalness: 0.35,
          });
          const satinChrome = new THREE.MeshStandardMaterial({
            color: 0x768296,
            metalness: 0.9,
            roughness: 0.24,
          });

          // Stepped floating plinth base + main obsidian stage chassis
          addBox(cfg.stW - 0.3, 0.16, STAGE_DEPTH - 0.25, fasciaDarkMat, 0, 0.08, 0, stageGroup, true);
          addBox(cfg.stW, STAGE_HEIGHT - 0.22, STAGE_DEPTH, fasciaDarkMat, 0, 0.16 + (STAGE_HEIGHT - 0.22) / 2, 0, stageGroup, true);
          addBox(cfg.stW + 0.18, 0.09, STAGE_DEPTH + 0.18, deckTopMat, 0, STAGE_HEIGHT - 0.045, 0, stageGroup);

          // Satin metallic front edge bevel + dual recessed glowing LED trim channels
          addBox(cfg.stW + 0.22, 0.032, 0.045, satinChrome, 0, STAGE_HEIGHT - 0.015, STAGE_DEPTH / 2 + 0.085, stageGroup);
          addBox(cfg.stW + 0.1, 0.048, 0.035, stageNeonMat, 0, STAGE_HEIGHT - 0.085, STAGE_DEPTH / 2 + 0.025, stageGroup);
          addBox(cfg.stW - 0.15, 0.03, 0.035, stageNeonMat, 0, 0.15, STAGE_DEPTH / 2 - 0.06, stageGroup);
          addBox(0.035, 0.048, STAGE_DEPTH, stageNeonMat, -cfg.stW / 2 - 0.025, STAGE_HEIGHT - 0.085, 0, stageGroup);
          addBox(0.035, 0.048, STAGE_DEPTH, stageNeonMat, cfg.stW / 2 + 0.025, STAGE_HEIGHT - 0.085, 0, stageGroup);

          // Illuminated architectural side entry stairs
          for (const side of [-1, 1]) {
            const sx = side * (cfg.stW / 2 + 0.52);
            for (let st = 0; st < 3; st++) {
              const stepH = STAGE_HEIGHT * ((3 - st) / 3);
              addBox(0.92, stepH, 0.44, fasciaDarkMat, sx, stepH / 2, -1.2 + st * 0.46, stageGroup);
              addBox(0.94, 0.022, 0.03, stageNeonMat, sx, stepH - 0.015, -1.2 + st * 0.46 + 0.22, stageGroup);
            }
          }
        }

        // 4. Scalable Cinema LED Wall + Satin Glass Glaze + Rear Support Spines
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
            const supportMetal = new THREE.MeshStandardMaterial({ color: 0x1b202c, metalness: 0.86, roughness: 0.3 });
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

        // 5. Monolithic Obsidian & Glass Architectural DJ Booth (Live Synced Front Screen!)
        const boothKey = `${cfg.booth}-${djVisible}`;
        if (keys.booth !== boothKey) {
          keys.booth = boothKey;
          disposeObjectTree(boothGroup);
          djGroup = null;

          if (cfg.booth !== 'none') {
            const isPro = cfg.booth === 'pro';
            const bz = 0.14;
            const obsidianMat = new THREE.MeshPhysicalMaterial({
              color: 0x0a0d14,
              roughness: 0.18,
              metalness: 0.65,
              clearcoat: 0.92,
              clearcoatRoughness: 0.1,
            });
            const darkTitanium = new THREE.MeshStandardMaterial({
              color: 0x2a3242,
              metalness: 0.88,
              roughness: 0.26,
            });
            const cyanLed = new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false });
            const greenCue = new THREE.MeshBasicMaterial({ color: 0x22c55e, toneMapped: false });
            const amberLed = new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false });
            const crimsonLed = new THREE.MeshBasicMaterial({ color: 0xff3d57, toneMapped: false });
            const wedgeGrilleMat = new THREE.MeshStandardMaterial({
              color: 0x1a202c,
              map: grilleTex,
              roughness: 0.48,
              metalness: 0.55,
            });

            addContactAo(4.4, 2.1, 0, STAGE_HEIGHT + 0.008, bz, boothGroup, 0.82);

            // Recessed floating pedestal + glowing perimeter floor cove
            addBox(3.12, 0.14, 0.96, obsidianMat, 0, STAGE_HEIGHT + 0.07, bz, boothGroup, true);
            addBox(3.18, 0.032, 1.02, stageNeonMat, 0, STAGE_HEIGHT + 0.145, bz, boothGroup);

            // Sculpted monolithic dark-glass DJ chassis + angled stealth side wings
            addBox(3.4, 0.94, 1.12, obsidianMat, 0, STAGE_HEIGHT + 0.64, bz, boothGroup, true);
            addBox(3.64, 0.065, 1.28, obsidianMat, 0, STAGE_HEIGHT + 1.12, bz, boothGroup, true);
            for (const side of [-1, 1]) {
              const wing = addBox(0.2, 0.96, 1.18, darkTitanium, side * 1.76, STAGE_HEIGHT + 0.64, bz, boothGroup, true);
              wing.rotation.z = side * 0.11;
              // Vertical edge light accent on booth wing
              addBox(0.025, 0.82, 0.03, stageNeonMat, side * 1.72, STAGE_HEIGHT + 0.64, bz + 0.59, boothGroup);
            }

            // Live Synced LED Front Facade Screen (Pro) OR Smoked Glass Facade (Std)
            const frontScreen = new THREE.Mesh(
              new THREE.PlaneGeometry(3.04, 0.78),
              isPro ? boothProScreenMat : boothStdFrontMat,
            );
            frontScreen.position.set(0, STAGE_HEIGHT + 0.64, bz + 0.575);
            boothGroup.add(frontScreen);
            // Sleek horizontal top & bottom frame hairlines
            addBox(3.26, 0.034, 0.036, stageNeonMat, 0, STAGE_HEIGHT + 1.06, bz + 0.58, boothGroup);
            addBox(3.26, 0.024, 0.036, darkTitanium, 0, STAGE_HEIGHT + 0.22, bz + 0.58, boothGroup);

            // Pioneer CDJ-3000 Decks + 4-Ch Club Mixer + Cue/VU LEDs
            for (const x of [-0.78, 0.78]) {
              addBox(0.56, 0.075, 0.46, obsidianMat, x, STAGE_HEIGHT + 1.18, bz, boothGroup);
              const jog = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.03, 24), darkTitanium);
              jog.position.set(x, STAGE_HEIGHT + 1.23, bz + 0.04);
              const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.012, 8, 24), cyanLed);
              ring.rotation.x = Math.PI / 2;
              ring.position.set(x, STAGE_HEIGHT + 1.245, bz + 0.04);
              boothGroup.add(jog, ring);
              addBox(0.035, 0.014, 0.035, greenCue, x - 0.2, STAGE_HEIGHT + 1.225, bz + 0.15, boothGroup);
              addBox(0.035, 0.014, 0.035, amberLed, x - 0.2, STAGE_HEIGHT + 1.225, bz + 0.09, boothGroup);
            }
            addBox(0.46, 0.085, 0.46, obsidianMat, 0, STAGE_HEIGHT + 1.185, bz, boothGroup);
            addBox(0.025, 0.016, 0.14, greenCue, -0.06, STAGE_HEIGHT + 1.235, bz + 0.04, boothGroup);
            addBox(0.025, 0.016, 0.06, amberLed, -0.06, STAGE_HEIGHT + 1.235, bz - 0.07, boothGroup);
            addBox(0.025, 0.016, 0.04, crimsonLed, -0.06, STAGE_HEIGHT + 1.235, bz - 0.13, boothGroup);
            addBox(0.025, 0.016, 0.14, greenCue, 0.06, STAGE_HEIGHT + 1.235, bz + 0.04, boothGroup);
            addBox(0.025, 0.016, 0.06, amberLed, 0.06, STAGE_HEIGHT + 1.235, bz - 0.07, boothGroup);

            // Sleek Matte-Black Studio Monitors on Angled Stands
            for (const side of [-1, 1]) {
              const monX = side * 1.44;
              addBox(0.055, 0.34, 0.055, darkTitanium, monX, STAGE_HEIGHT + 1.3, bz - 0.06, boothGroup);
              const mon = new THREE.Group();
              mon.position.set(monX, STAGE_HEIGHT + 1.5, bz - 0.06);
              mon.rotation.y = side * -0.45;
              mon.rotation.x = 0.12;
              addBox(0.28, 0.36, 0.26, obsidianMat, 0, 0, 0, mon, true);
              addBox(0.23, 0.3, 0.02, wedgeGrilleMat, 0, 0, 0.13, mon);
              addBox(0.03, 0.015, 0.02, cyanLed, 0, 0.13, 0.14, mon);
              boothGroup.add(mon);
            }

            // Front Stage Floor Wedge Monitors
            for (const mx of [-2.4, 2.4]) {
              addContactAo(0.95, 0.72, mx, STAGE_HEIGHT + 0.008, 1.75, boothGroup, 0.65);
              const wedge = new THREE.Group();
              wedge.position.set(mx, STAGE_HEIGHT + 0.16, 1.75);
              wedge.rotation.x = -0.42;
              wedge.rotation.y = mx < 0 ? 0.18 : -0.18;
              addBox(0.68, 0.3, 0.42, obsidianMat, 0, 0, 0, wedge, true);
              addBox(0.6, 0.24, 0.03, wedgeGrilleMat, 0, 0, -0.21, wedge);
              boothGroup.add(wedge);
            }

            // Toggleable Sculpted Dark DJ Performer Silhouette
            if (djVisible) {
              const dj = new THREE.Group();
              dj.position.set(0, STAGE_HEIGHT + 1.08, bz - 0.56);
              const matteSuit = new THREE.MeshStandardMaterial({ color: 0x111520, roughness: 0.72, metalness: 0.12 });
              const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.62, 12), matteSuit);
              torso.scale.set(1.22, 1, 0.62);
              torso.position.y = 0.38;
              const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matteSuit);
              shoulders.scale.set(1.2, 0.48, 0.65);
              shoulders.position.y = 0.65;
              const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.13, 10), matteSuit);
              neck.position.y = 0.74;
              const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 14), matteSuit);
              head.scale.set(0.92, 1.08, 0.98);
              head.position.y = 0.91;
              const headband = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 20, Math.PI), darkTitanium);
              headband.position.y = 0.93;
              const armL = addBox(0.09, 0.42, 0.09, matteSuit, -0.29, 0.56, 0.18, dj);
              armL.rotation.x = -0.92;
              armL.rotation.z = 0.12;
              const armR = addBox(0.09, 0.42, 0.09, matteSuit, 0.29, 0.56, 0.18, dj);
              armR.rotation.x = -0.92;
              armR.rotation.z = -0.12;
              dj.add(torso, shoulders, neck, head, headband);
              boothGroup.add(dj);
              djGroup = dj;
            }
          }
        }

        // 6. Tour-Grade J-Curve Flown Line Arrays + Black Chain-Hoist Motors + Grounded Dual-18 Subs
        const trussY = STAGE_HEIGHT + Math.max(cfg.ledH, 2.5) + 1.2;
        const speakerKey = `${cfg.sound}-${cfg.stW}-${trussY.toFixed(2)}`;
        if (keys.speakers !== speakerKey) {
          keys.speakers = speakerKey;
          disposeObjectTree(speakersGroup);
          woofers = [];

          const spec = SOUND_OPTIONS[cfg.sound];
          if (spec.stacksPerSide > 0) {
            const cabMat = new THREE.MeshStandardMaterial({ color: 0x0a0d13, roughness: 0.58, metalness: 0.28 });
            const grilleMat = new THREE.MeshStandardMaterial({
              color: 0x1a202c,
              map: grilleTex,
              roughness: 0.46,
              metalness: 0.58,
            });
            const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x5c687c, metalness: 0.88, roughness: 0.26 });
            const hoistBlack = new THREE.MeshStandardMaterial({ color: 0x11151d, metalness: 0.8, roughness: 0.32 });
            const statusLed = new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false });

            for (const side of [-1, 1]) {
              const subCols = spec.stacksPerSide;
              const subRows = cfg.sound === 's' ? 1 : cfg.sound === 'm' ? 2 : 3;
              const bankCenterX = side * (cfg.stW / 2 + 1.25 + ((subCols - 1) * 1.05) / 2);
              addContactAo(subCols * 1.15 + 0.9, 1.7, bankCenterX, 0.01, 1.55, speakersGroup, 0.76);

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

        // 7. Flagship Matte-Black Concert Truss Canopy + Dual-Depth Rigging + Moving Heads
        const hasTruss = cfg.extras.includes('truss');
        const lightSpec = LIGHTING_OPTIONS[cfg.lights];
        const trussKey = `${cfg.lights}-${hasTruss}-${cfg.stW}-${trussY.toFixed(2)}`;
        if (keys.trussLights !== trussKey) {
          keys.trussLights = trussKey;
          disposeObjectTree(trussLightsGroup);
          beams = [];

          const tzFront = 1.38;
          const tzRear = -STAGE_DEPTH / 2 + 0.42;
          // Heavy matte-black powder-coated touring truss (sleek modern concert aesthetic!)
          const blackTrussMat = new THREE.MeshStandardMaterial({
            color: 0x262d3d,
            metalness: 0.86,
            roughness: 0.28,
          });
          const canopyMat = new THREE.MeshPhysicalMaterial({
            color: 0x0b0e15,
            roughness: 0.35,
            metalness: 0.6,
            clearcoat: 0.45,
          });
          const basePlateMat = new THREE.MeshStandardMaterial({
            color: 0x131720,
            metalness: 0.85,
            roughness: 0.32,
          });

          if (hasTruss || lightSpec.fixtureCount > 0) {
            const spanHalf = cfg.stW / 2 + 1.18;
            const towerOffset = cfg.stW / 2 + 0.2;

            // Front & Rear Overhead Truss Bridges + Side Tie-Back Trusses
            buildBoxTrussSpan(-spanHalf, spanHalf, trussY, tzFront, 0.46, blackTrussMat, trussLightsGroup);
            buildBoxTrussSpan(-towerOffset, towerOffset, trussY, tzRear, 0.38, blackTrussMat, trussLightsGroup);
            buildVerticalTrussTower(-towerOffset, 0, trussY + 0.46, tzFront, 0.4, blackTrussMat, trussLightsGroup);
            buildVerticalTrussTower(towerOffset, 0, trussY + 0.46, tzFront, 0.4, blackTrussMat, trussLightsGroup);
            buildVerticalTrussTower(-towerOffset, 0, trussY + 0.38, tzRear, 0.34, blackTrussMat, trussLightsGroup);
            buildVerticalTrussTower(towerOffset, 0, trussY + 0.38, tzRear, 0.34, blackTrussMat, trussLightsGroup);

            // Architectural Slim Touring Roof Fascia Canopy + Illuminated Accent Trim Line
            addBox(spanHalf * 2 + 0.2, 0.14, tzFront - tzRear + 0.85, canopyMat, 0, trussY + 0.54, (tzFront + tzRear) / 2, trussLightsGroup, true);
            addBox(spanHalf * 2 + 0.16, 0.036, 0.04, stageNeonMat, 0, trussY + 0.48, tzFront + 0.42, trussLightsGroup);

            // Machined Corner Junction Cubes + Heavy Baseplates + Side Acoustic Scrim Banners
            for (const side of [-1, 1]) {
              const tx = side * towerOffset;
              addContactAo(1.35, 1.35, tx, 0.01, tzFront, trussLightsGroup, 0.78);
              addBox(0.86, 0.08, 0.86, basePlateMat, tx, 0.04, tzFront, trussLightsGroup);
              addBox(0.5, 0.5, 0.5, blackTrussMat, tx, trussY + 0.23, tzFront, trussLightsGroup);
              addBox(0.44, 0.44, 0.44, blackTrussMat, tx, trussY + 0.19, tzRear, trussLightsGroup);
              // Side cross-brace connecting front and rear towers at top
              addBar(new THREE.Vector3(tx, trussY + 0.22, tzFront), new THREE.Vector3(tx, trussY + 0.22, tzRear), 0.035, blackTrussMat, trussLightsGroup);
            }
          }

          // Flanking Stage-Deck Architectural LED Totem Pillars
          if (cfg.lights === 'moving' || cfg.lights === 'full') {
            for (const side of [-1, 1]) {
              const tx = side * Math.min(cfg.stW / 2 - 0.5, Math.max(cfg.ledW / 2 + 0.72, 2.5));
              addContactAo(0.6, 0.6, tx, STAGE_HEIGHT + 0.008, -1.55, trussLightsGroup, 0.65);
              addBox(0.18, 2.85, 0.18, basePlateMat, tx, STAGE_HEIGHT + 1.425, -1.55, trussLightsGroup, true);
              addBox(0.065, 2.65, 0.04, stageNeonMat, tx, STAGE_HEIGHT + 1.425, -1.44, trussLightsGroup);
            }
          }

          const fixtureBodyMat = new THREE.MeshStandardMaterial({ color: 0x0e121b, metalness: 0.78, roughness: 0.28 });
          const yokeMetal = new THREE.MeshStandardMaterial({ color: 0x262e3e, metalness: 0.84, roughness: 0.3 });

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

        // 8. FX: Lasers, Low-Lying Haze, & Cold-Spark Fountains
        const hasLaser = cfg.extras.includes('laser');
        const hasFog = cfg.extras.includes('fog');
        const alwaysSparks = cfg.extras.includes('laser') || cfg.booth === 'pro' || cfg.lights === 'full';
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
                opacity: 0.09,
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
          const sparkUnitMat = new THREE.MeshStandardMaterial({ color: 0x141822, metalness: 0.78, roughness: 0.28 });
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

        // 9. Sculpted 3D Instanced Audience Figures (Scales Dynamically with Guest Count!)
        const crowdKey = `${cfg.crowd}-${cfg.stW}`;
        if (keys.crowd !== crowdKey) {
          keys.crowd = crowdKey;
          rebuild3DCrowd(cfg.crowd, cfg.stW);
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
      const dummy = new THREE.Object3D();

      runtimeRef.current = {
        renderNow: () => {
          drawLedTexture(clock.getElapsedTime(), 0.25, null, true);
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
        } else {
          ledBounceLight.intensity = 5.5;
          stageWashL.intensity = 3.5;
          stageWashR.intensity = 3.5;
          crowdRimLight.intensity = 4.5;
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
          b.outerMat.uniforms.opacity.value = (effNight ? 0.29 : 0.09) * k;
          b.outerMat.uniforms.time.value = t;

          b.coreMat.uniforms.color.value.copy(scratchCol).lerp(new THREE.Color('#ffffff'), 0.45);
          b.coreMat.uniforms.opacity.value = (effNight ? 0.26 : 0.08) * k;
          b.coreMat.uniforms.time.value = t;

          b.lensMat.color.copy(scratchCol).multiplyScalar(0.85 + 1.2 * k);
          b.flareMat.color.copy(scratchCol).lerp(new THREE.Color('#ffffff'), 0.55);
          b.flareMat.opacity = (effNight ? 0.88 : 0.42) * Math.min(1.2, k);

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
          dAttr.setY(i, ny > 9.5 ? 0.8 : ny);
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
        if (djGroup) {
          djGroup.position.y = STAGE_HEIGHT + 1.08 + beat * 0.024;
          djGroup.rotation.z = Math.sin(t * Math.PI * 2.1) * (0.024 + beat * 0.015);
        }

        // Animate Sculpted 3D Crowd (Natural Groove + Cheering Wave on SFX!)
        if (crowdData) {
          const cheer = fxBursts.cheer > 0 ? 1.0 : 0.0;
          const bounceAmp = 0.022 + beat * 0.032 + cheer * 0.075;
          const { specs, torsoMesh, shoulderMesh, headMesh, armMesh, phoneMesh, armIndices, phoneIndices } = crowdData;

          for (let i = 0; i < specs.length; i++) {
            const sp = specs[i];
            const bob = Math.abs(Math.sin(t * (2.6 + cheer * 2.8) + sp.phase)) * bounceAmp;
            const s = sp.heightScale;

            dummy.position.set(sp.x, 0.72 * s + bob, sp.z);
            dummy.rotation.set(0, sp.yaw, Math.sin(t * 1.9 + sp.phase) * 0.035);
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();
            torsoMesh.setMatrixAt(i, dummy.matrix);

            dummy.position.set(sp.x, 1.15 * s + bob, sp.z);
            dummy.updateMatrix();
            shoulderMesh.setMatrixAt(i, dummy.matrix);

            dummy.position.set(sp.x, 1.36 * s + bob, sp.z);
            dummy.rotation.set(0, sp.yaw, 0);
            dummy.updateMatrix();
            headMesh.setMatrixAt(i, dummy.matrix);
          }
          torsoMesh.instanceMatrix.needsUpdate = true;
          shoulderMesh.instanceMatrix.needsUpdate = true;
          headMesh.instanceMatrix.needsUpdate = true;

          if (armMesh) {
            for (let a = 0; a < armIndices.length; a++) {
              const sp = specs[armIndices[a]];
              const bob = Math.abs(Math.sin(t * (2.6 + cheer * 2.8) + sp.phase)) * bounceAmp;
              const s = sp.heightScale;
              const side = a % 2 === 0 ? 1 : -1;
              const wave = Math.sin(t * (3.2 + cheer * 3.4) + sp.phase) * (0.18 + cheer * 0.16);
              dummy.position.set(sp.x + side * 0.21 * s, 1.38 * s + bob, sp.z - 0.04);
              dummy.rotation.set(-0.22, sp.yaw, side * (-0.28 + wave));
              dummy.scale.set(s, s, s);
              dummy.updateMatrix();
              armMesh.setMatrixAt(a, dummy.matrix);
            }
            armMesh.instanceMatrix.needsUpdate = true;
          }

          if (phoneMesh) {
            for (let p = 0; p < phoneIndices.length; p++) {
              const sp = specs[phoneIndices[p]];
              const bob = Math.abs(Math.sin(t * (2.6 + cheer * 2.8) + sp.phase)) * bounceAmp;
              const s = sp.heightScale;
              dummy.position.set(sp.x + 0.18 * s, 1.56 * s + bob, sp.z - 0.1);
              dummy.rotation.set(-0.12, sp.yaw, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              phoneMesh.setMatrixAt(p, dummy.matrix);
            }
            phoneMesh.instanceMatrix.needsUpdate = true;
          }
        }

        // Smooth Cubic Ease-Out Inertial Camera Transition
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
        archFinGlowMat.dispose();
        boothProScreenMat.dispose();
        boothStdFrontMat.dispose();
        poolTex.dispose();
        bokehTex.dispose();
        flareTex.dispose();
        ledTex.dispose();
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
