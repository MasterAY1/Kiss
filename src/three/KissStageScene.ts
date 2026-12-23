import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { PRODUCTS, type ProductVariety, type VarietyId } from '../data/products';
import {
  clampRotationX,
  computeCameraTarget,
  computeDualPackOffsets,
  computeSlotTransforms,
  dampValue,
  getVarietyIndex,
  type PackSize,
  type StageLayoutMode,
} from '../utils/carouselLogic';
import {
  createGoldRubyParticles,
  stepParticleField,
  type ParticleSeed,
} from '../utils/particlePhysics';
import { createProductTextureBundle, type ProductTextureBundle } from './packagingTextures';

export interface StageStateSnapshot {
  activeVariety: VarietyId;
  activePackSize: PackSize;
  layoutMode: StageLayoutMode;
  exploded: boolean;
  zoomed: boolean;
  resetCounter: number;
}

export interface KissStageCallbacks {
  onSelectVariety: (id: VarietyId) => void;
  onSelectPackSize?: (packSize: PackSize) => void;
  onRotationChange?: (deg: number) => void;
}

interface PackRig {
  product: ProductVariety;
  root: THREE.Group;
  orbitGroup: THREE.Group;
  // 3-Pack articulated assembly
  pack3Group: THREE.Group;
  lidPivot: THREE.Group;
  lidTab: THREE.Mesh;
  cavityMesh: THREE.Mesh;
  dustFlapLeft: THREE.Mesh;
  dustFlapRight: THREE.Mesh;
  innerFoils3: THREE.Mesh[];
  condomInside3: THREE.Group;
  hitProxy3: THREE.Mesh;
  // 12-Pack tall upright retail box assembly
  pack12Group: THREE.Group;
  lid12Pivot: THREE.Group;
  lid12Tab: THREE.Mesh;
  cavity12Mesh: THREE.Mesh;
  dust12FlapLeft: THREE.Mesh;
  dust12FlapRight: THREE.Mesh;
  innerFoils12: THREE.Mesh[];
  leaflet12Mesh: THREE.Mesh;
  condomInside12: THREE.Group;
  hitProxy12: THREE.Mesh;
  // Floating hero foil pouches & unwrapped translucent condom showcase
  foilTop: THREE.Mesh;
  foilBottom: THREE.Mesh;
  heroCondom: THREE.Group;
  textures: ProductTextureBundle;
  currentLid3Angle: number;
  currentLid12Angle: number;
  currentFoilSpread: number;
}

interface AnimatedRibbon {
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  basePositions: Float32Array;
  uCoords: Float32Array;
  phaseOffset: number;
  amp: number;
}

// Reusable scratch math objects (Zero GC inside render loop)
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _targetBgColor = new THREE.Color();
const _dummyObj = new THREE.Object3D();
const _unprojectVec = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Builds a smooth 3D satin silk ribbon mesh along a CatmullRomCurve3 with controllable width & twist.
 */
function buildSilkRibbon(
  points: THREE.Vector3[],
  ribbonWidth: number,
  lengthSegments: number,
  widthSegments: number,
  colorHex: string,
  metalness: number,
  roughness: number,
  sheenColorHex: string,
  phaseOffset: number,
  amp: number,
): AnimatedRibbon {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(lengthSegments, false);

  const vertCount = (lengthSegments + 1) * (widthSegments + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const uCoords = new Float32Array(vertCount);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const normal = new THREE.Vector3();

  let vi = 0;
  for (let i = 0; i <= lengthSegments; i++) {
    const u = i / lengthSegments;
    curve.getPointAt(u, pt);
    // Smooth editorial twist along the ribbon length
    const twist = Math.sin(u * Math.PI * 2.2 + phaseOffset) * 0.95 + u * 1.1;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    normal.copy(frames.normals[i]);
    binormal.copy(frames.binormals[i]);

    // Taper width softly at both far ends
    const taper = Math.sin(Math.min(1, Math.max(0.06, u)) * Math.PI) * 0.72 + 0.35;
    const halfW = ribbonWidth * 0.5 * taper;

    for (let j = 0; j <= widthSegments; j++) {
      const v = j / widthSegments;
      const offset = (v - 0.5) * 2 * halfW;
      // Lush multi-pleat silk drape folds so studio lights catch rich sculptural ridges
      const pleat1 = Math.sin(v * Math.PI * 2.6 + u * 9.0 + phaseOffset) * 0.14;
      const pleat2 = Math.cos(v * Math.PI * 4.2 - u * 5.0) * 0.05;
      const cup = Math.sin(v * Math.PI) * 0.12 + pleat1 + pleat2;

      const rx = (binormal.x * cosT - normal.x * sinT) * offset + normal.x * cup;
      const ry = (binormal.y * cosT - normal.y * sinT) * offset + normal.y * cup;
      const rz = (binormal.z * cosT - normal.z * sinT) * offset + normal.z * cup;

      positions[vi * 3] = pt.x + rx;
      positions[vi * 3 + 1] = pt.y + ry;
      positions[vi * 3 + 2] = pt.z + rz;

      uvs[vi * 2] = u * 3;
      uvs[vi * 2 + 1] = v;
      uCoords[vi] = u;
      vi++;
    }
  }

  const stride = widthSegments + 1;
  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < widthSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const basePositions = new Float32Array(positions);

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    roughness,
    metalness,
    sheen: 1.0,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color(sheenColorHex),
    clearcoat: 0.42,
    clearcoatRoughness: 0.25,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return { mesh, material, basePositions, uCoords, phaseOffset, amp };
}

/**
 * Builds a physical beveled folded-paperboard carton geometry that preserves all 6 BoxGeometry
 * material groups (front/back/left/right/top/bottom) and exact [0,1] face UVs while giving every
 * folded edge and corner a realistic light-catching radius.
 */
function buildBeveledCartonGeometry(
  width: number,
  height: number,
  depth: number,
  bevelRadius = 0.022,
): THREE.BufferGeometry {
  const geom = new THREE.BoxGeometry(width, height, depth, 14, 16, 6);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(bevelRadius, hw * 0.25, hh * 0.25, hd * 0.35);
  const iw = hw - r;
  const ih = hh - r;
  const id = hd - r;

  // Cluster boundary edge loops tightly around the bevel zone so the interior 96% of every face
  // stays strictly planar (preventing vertex normal bleed / milky top-edge washout) while the
  // outer 0.022 folded paperboard edges catch crisp studio rim highlights.
  const clusterAxis = (val: number, half: number, inner: number): number => {
    const absV = Math.abs(val);
    if (absV < 1e-6) return 0;
    const u = Math.min(1, absV / half);
    const s = Math.sign(val);
    if (u >= 0.999) return s * half;
    if (u >= 0.85) {
      // Map the penultimate ring tightly onto the bevel shoulder
      const localT = (u - 0.85) / 0.15;
      return s * (inner + localT * r * 0.45);
    }
    return s * (u / 0.85) * (inner - r * 0.08);
  };

  const uv = geom.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const origX = pos.getX(i);
    const origY = pos.getY(i);
    const origZ = pos.getZ(i);

    const x = clusterAxis(origX, hw, iw);
    const y = clusterAxis(origY, hh, ih);
    const z = clusterAxis(origZ, hd, id);

    const cx = Math.max(-iw, Math.min(iw, x));
    const cy = Math.max(-ih, Math.min(ih, y));
    const cz = Math.max(-id, Math.min(id, z));

    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const len = Math.hypot(dx, dy, dz);

    let fx = x;
    let fy = y;
    let fz = z;
    if (len > 1e-6) {
      const scale = r / len;
      fx = cx + dx * scale;
      fy = cy + dy * scale;
      fz = cz + dz * scale;
    }
    pos.setXYZ(i, fx, fy, fz);

    // Keep UVs locked to actual planar projection so clustered edge loops never crop print margins
    const absOX = Math.abs(origX) / hw;
    const absOY = Math.abs(origY) / hh;
    const absOZ = Math.abs(origZ) / hd;
    if (absOZ >= absOX && absOZ >= absOY) {
      const u = origZ >= 0 ? fx / width + 0.5 : 0.5 - fx / width;
      const v = fy / height + 0.5;
      uv.setXY(i, u, v);
    } else if (absOX >= absOY) {
      const u = origX >= 0 ? 0.5 - fz / depth : fz / depth + 0.5;
      const v = fy / height + 0.5;
      uv.setXY(i, u, v);
    } else {
      const u = fx / width + 0.5;
      const v = origY >= 0 ? 0.5 - fz / depth : fz / depth + 0.5;
      uv.setXY(i, u, v);
    }
  }

  uv.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a photorealistic thin, crisp laminated aluminum foil packet with fine pharmaceutical
 * micro-serrated (pinked) tear edges, flat heat-sealed borders, side V tear notches, subtle
 * circular rolled-condom contour, and sharp metallic tension crinkles.
 */
function buildFoilPouchGeometry(size: number): THREE.BufferGeometry {
  const seg = 56;
  const geom = new THREE.BoxGeometry(size, size, 0.004, seg, seg, 1);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const half = size * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / half;
    const ny = y / half;
    const maxAxis = Math.max(Math.abs(nx), Math.abs(ny));
    const radial = Math.sqrt(nx * nx + ny * ny);
    const signZ = z >= 0 ? 1 : -1;

    // Flat crisp crimped margins outside 0.78; thin taut laminated aluminum pocket inside
    const borderMask = Math.max(0, Math.min(1, (0.81 - maxAxis) / 0.18));
    const smoothMask = borderMask * borderMask * (3 - 2 * borderMask);

    // Subtle flat air cushion + restrained circular rolled-condom rim contour + crisp foil creases
    const dome = Math.max(0, 1 - radial * 0.92);
    const ringBulge = Math.exp(-Math.pow((radial - 0.48) / 0.11, 2)) * 0.0062;
    const crinkle =
      (Math.sin(nx * 11.0 + ny * 7.5) * 0.0022 +
        Math.cos(nx * 17.5 - ny * 13.0) * 0.0014 +
        Math.sin((nx * nx - ny * ny) * 9.0) * 0.0011) *
      smoothMask;
    const puffHeight = (dome * dome * 0.0125 + ringBulge) * smoothMask + crinkle;

    // Fine realistic pharmaceutical micro-serrated (pinked) tear teeth along top & bottom edges
    const colIndex = Math.round(((nx + 1) * 0.5) * seg);
    const toothSign = colIndex % 2 === 0 ? 1 : -1;
    const edgeSerration = Math.abs(ny) > 0.97 ? toothSign * 0.0052 : 0;

    // Authentic V-shaped easy-tear notch cut into upper left & right crimped margins
    const notchDist = Math.abs(ny - 0.52);
    const notchDepth =
      Math.abs(nx) > 0.95 && notchDist < 0.065 ? (1 - notchDist / 0.065) * 0.018 : 0;

    pos.setX(i, x - Math.sign(nx) * notchDepth);
    pos.setZ(i, z + signZ * puffHeight);
    pos.setY(i, y + Math.sign(ny) * edgeSerration);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds an anatomically accurate, sleek tightly-wound natural rubber latex rolled rim
 * (~5.5mm rolled bead cross-section on a ~37mm rolled ring) with micro-spiral rubber layers.
 */
function buildRolledLatexRingGeometry(): THREE.BufferGeometry {
  const majorR = 0.275;
  const minorR = 0.039;
  const geom = new THREE.TorusGeometry(majorR, minorR, 32, 72);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const radial = Math.hypot(x, y);
    if (radial < 1e-5) continue;
    const nx = x / radial;
    const ny = y / radial;
    const theta = Math.atan2(y, x);
    const dx = radial - majorR;
    const tubeAngle = Math.atan2(z, dx);
    // Fine multi-layer rolled rubber spiral grooves + subtle organic hand-rolled roundness
    const layerRidge = Math.sin(tubeAngle * 11.0 + theta * 2.0) * 0.0014;
    const organicWave = Math.sin(theta * 3.0 + 0.7) * 0.0022;
    const newRadial = majorR + organicWave + dx + Math.cos(tubeAngle) * layerRidge;
    const newZ = (z + Math.sin(tubeAngle) * layerRidge) * 0.84;
    pos.setXYZ(i, nx * newRadial, ny * newRadial, newZ);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the ultra-thin wet translucent inner latex film & compact, softly rounded reservoir
 * (nipple) tip with subtle organic radial silicone-tension micro-ripples.
 */
function buildCondomMembraneGeometry(withRibs = false): THREE.LatheGeometry {
  const rawPts: [number, number][] = [
    [0.0, 0.122],
    [0.014, 0.12],
    [0.028, 0.114],
    [0.039, 0.102],
    [0.044, 0.084],
    [0.044, 0.064],
    [0.048, 0.044],
    [0.062, 0.024],
    [0.088, 0.004],
    [0.122, -0.01],
    [0.158, -0.016],
    [0.194, -0.015],
    [0.228, -0.009],
    [0.256, -0.002],
    [0.273, 0.003],
  ];

  const pts = rawPts.map(([r, y]) => {
    const ribBoost =
      withRibs && r >= 0.088 && r <= 0.23
        ? Math.sin(((r - 0.088) / 0.142) * Math.PI * 6.0) * 0.0055
        : 0;
    return new THREE.Vector2(r, y + ribBoost);
  });

  const geom = new THREE.LatheGeometry(pts, 56);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  // Add subtle organic radial silicone-tension micro-ripples across the stretched thin film
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.065 && r < 0.25) {
      const theta = Math.atan2(z, x);
      const mask = Math.sin(((r - 0.065) / 0.185) * Math.PI);
      const ripple =
        (Math.sin(theta * 5.0 + r * 16.0) * 0.0038 +
          Math.cos(theta * 9.0 - r * 11.0) * 0.0018) *
        mask;
      pos.setY(i, y + ripple);
    }
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Enhances a MeshPhysicalMaterial with physically inspired Fresnel optical edge thickening,
 * warm natural rubber subsurface scattering, and razor-sharp dual-lobe wet silicone specular
 * highlights so thin stretched latex looks genuinely sheer, elastic, and lubricated.
 */
function enhanceTranslucentLatexMaterial(
  mat: THREE.MeshPhysicalMaterial,
  opts: {
    cacheKey: string;
    isRim: boolean;
    sssColorHex: string;
    baseAlphaMin: number;
    fresnelAlphaBoost: number;
    specStrength: number;
  },
): void {
  const sssCol = new THREE.Color(opts.sssColorHex);
  mat.customProgramCacheKey = () => opts.cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLatexSssColor = { value: sssCol };
    shader.uniforms.uLatexBaseMin = { value: opts.baseAlphaMin };
    shader.uniforms.uLatexFresnelBoost = { value: opts.fresnelAlphaBoost };
    shader.uniforms.uLatexSpecStrength = { value: opts.specStrength };
    shader.uniforms.uLatexIsRim = { value: opts.isRim ? 1.0 : 0.0 };

    shader.fragmentShader =
      `
      uniform vec3 uLatexSssColor;
      uniform float uLatexBaseMin;
      uniform float uLatexFresnelBoost;
      uniform float uLatexSpecStrength;
      uniform float uLatexIsRim;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 latexN = normalize( normal );
      vec3 latexV = normalize( vViewPosition );
      float latexNdv = clamp( abs( dot( latexN, latexV ) ), 0.0, 1.0 );
      float latexFresnel = pow( 1.0 - latexNdv, uLatexIsRim > 0.5 ? 1.85 : 2.1 );

      // Dual-lobe studio softbox wet-silicone lubricant specular highlights (razor-sharp liquid glint + soft streak)
      vec3 keyL = normalize( vec3( -0.44, 0.68, 0.59 ) );
      vec3 rimL = normalize( vec3( 0.62, 0.54, -0.57 ) );
      vec3 hKey = normalize( keyL + latexV );
      vec3 hRim = normalize( rimL + latexV );
      float wetPinpoint = pow( max( abs( dot( latexN, hKey ) ), 0.0 ), 210.0 ) * 1.18;
      float wetStreak = pow( max( abs( dot( latexN, hKey ) ), 0.0 ), 46.0 ) * 0.36;
      float wetSpecRim = pow( max( abs( dot( latexN, hRim ) ), 0.0 ), 54.0 ) * 0.56;
      float wetGlint = ( wetPinpoint + wetStreak + wetSpecRim ) * uLatexSpecStrength;

      // Natural rubber optical depth: dense rolled bead absorbs subtle warm honey-amber tone inside,
      // while curved grazing silhouettes glow with warm subsurface translucency
      float coreWeight = uLatexIsRim * ( 1.0 - latexFresnel ) * 0.24;
      outgoingLight = mix( outgoingLight, outgoingLight * ( uLatexSssColor * 1.08 ), coreWeight );
      vec3 sssGlow = uLatexSssColor * latexFresnel * ( uLatexIsRim > 0.5 ? 0.32 : 0.26 );
      outgoingLight += sssGlow + vec3( 1.0, 0.995, 0.98 ) * wetGlint;

      // View-dependent translucency: sheer crystal-wet face-on, creamy pearlescent latex at grazing curves
      float opticalAlpha = clamp(
        max( uLatexBaseMin, diffuseColor.a ) + latexFresnel * uLatexFresnelBoost + wetPinpoint * 0.62,
        0.08,
        uLatexIsRim > 0.5 ? 0.94 : 0.91
      );
      diffuseColor.a = opticalAlpha;

      #include <opaque_fragment>
      `,
    );
  };
}

/**
 * Generates a soft fibrous uncoated recycled paperboard texture for inner carton flaps & fold creases.
 */
function createUncoatedPaperboardTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#DDD4C6');
  grad.addColorStop(0.14, '#EAE3D7');
  grad.addColorStop(0.74, '#E5DDD0');
  grad.addColorStop(0.92, '#CFC4B3');
  grad.addColorStop(1.0, '#B5A894');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal die-cut fold score crease near the lid hinge
  ctx.strokeStyle = 'rgba(72, 58, 42, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  ctx.lineTo(w, h * 0.86);
  ctx.stroke();

  // Micro recycled paper pulp fiber flecks
  for (let i = 0; i < 650; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 43758.5453;
    const x = (s1 - Math.floor(s1)) * w;
    const y = (s2 - Math.floor(s2)) * h;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(95, 80, 62, 0.08)' : 'rgba(255, 252, 246, 0.1)';
    ctx.fillRect(x, y, 2.2, 1.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft dark contact-shadow disc texture placed behind unwrapped condoms so they ground
 * physically against the metallic foil wrapper behind them.
 */
function createCondomContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.48,
  );
  g.addColorStop(0.0, 'rgba(6, 2, 4, 0.24)');
  g.addColorStop(0.55, 'rgba(6, 2, 4, 0.36)');
  g.addColorStop(0.82, 'rgba(6, 2, 4, 0.14)');
  g.addColorStop(1.0, 'rgba(6, 2, 4, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a photorealistic sculpted translucent 3D rolled natural latex condom:
 * plump spiral-rolled latex bead + glistening wet silicone inner meniscus + sheer stretched
 * latex dome + rounded reservoir (nipple) tip + soft studio contact shadow + tactile micro-beads.
 */
function buildSculptedCondom(
  rimGeom: THREE.BufferGeometry,
  membraneGeom: THREE.BufferGeometry,
  meniscusGeom: THREE.BufferGeometry,
  dotGeom: THREE.BufferGeometry,
  shadowGeom: THREE.BufferGeometry,
  rimMat: THREE.Material,
  membraneMat: THREE.Material,
  meniscusMat: THREE.Material,
  shadowMat: THREE.Material,
  hasTactileDots: boolean,
): THREE.Group {
  const group = new THREE.Group();

  // Soft studio contact shadow grounding the unwrapped condom against the foil behind it
  const contactShadow = new THREE.Mesh(shadowGeom, shadowMat);
  contactShadow.rotation.x = -Math.PI * 0.5;
  contactShadow.position.set(0.02, -0.048, 0.02);
  group.add(contactShadow);

  // Plump rolled outer latex rim (lying in XZ plane so Y points cleanly up through reservoir tip)
  const rim = new THREE.Mesh(rimGeom, rimMat);
  rim.rotation.x = Math.PI * 0.5;
  group.add(rim);

  // Thin wet silicone meniscus pooling softly in the inner crease of the rolled ring
  const meniscus = new THREE.Mesh(meniscusGeom, meniscusMat);
  meniscus.rotation.x = Math.PI * 0.5;
  meniscus.position.y = 0.004;
  group.add(meniscus);

  // Sheer glistening latex dome + rounded cylindrical reservoir tip
  const membrane = new THREE.Mesh(membraneGeom, membraneMat);
  group.add(membrane);

  // Delicate translucent molded silicone micro-beads for Ribbed & Dotted (never chunky opaque balls)
  if (hasTactileDots) {
    const rings: { radius: number; y: number; count: number }[] = [
      { radius: 0.185, y: -0.018, count: 18 },
      { radius: 0.128, y: -0.006, count: 14 },
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const a = (i / ring.count) * Math.PI * 2;
        const dot = new THREE.Mesh(dotGeom, meniscusMat);
        dot.position.set(Math.cos(a) * ring.radius, ring.y, Math.sin(a) * ring.radius);
        dot.scale.set(1.0, 0.65, 1.0);
        group.add(dot);
      }
    }
  }

  return group;
}

/**
 * Builds an organic frosted liquid-glass droplet/pebble matching the reference campaign composition.
 */
function buildOrganicGlassDroplet(
  variant: 'peanut' | 'teardrop' | 'crescent' | 'corner',
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();

  if (variant === 'peanut') {
    shape.moveTo(-0.32, 0.62);
    shape.bezierCurveTo(0.18, 0.88, 0.56, 0.42, 0.38, -0.02);
    shape.bezierCurveTo(0.24, -0.34, 0.52, -0.68, 0.14, -0.84);
    shape.bezierCurveTo(-0.28, -0.98, -0.62, -0.58, -0.42, -0.14);
    shape.bezierCurveTo(-0.26, 0.18, -0.64, 0.4, -0.32, 0.62);
  } else if (variant === 'teardrop') {
    shape.moveTo(-0.55, 0.52);
    shape.bezierCurveTo(-0.1, 0.72, 0.68, 0.2, 0.78, -0.24);
    shape.bezierCurveTo(0.86, -0.62, 0.34, -0.82, -0.08, -0.54);
    shape.bezierCurveTo(-0.52, -0.26, -0.88, 0.32, -0.55, 0.52);
  } else if (variant === 'crescent') {
    shape.moveTo(-0.92, -0.25);
    shape.bezierCurveTo(-0.78, -0.82, 0.25, -0.88, 0.84, -0.22);
    shape.bezierCurveTo(1.25, 0.26, 1.02, 0.92, 0.48, 0.84);
    shape.bezierCurveTo(0.05, 0.78, 0.08, 0.24, -0.26, 0.06);
    shape.bezierCurveTo(-0.62, -0.12, -1.02, 0.18, -0.92, -0.25);
  } else {
    // Large sculptural bottom-left frosted corner droplet
    shape.moveTo(-1.15, 0.92);
    shape.bezierCurveTo(-0.52, 1.18, 0.06, 0.54, 0.48, 0.08);
    shape.bezierCurveTo(0.96, -0.42, 1.18, -1.02, 0.42, -1.16);
    shape.bezierCurveTo(-0.38, -1.28, -1.28, -0.98, -1.32, -0.18);
    shape.bezierCurveTo(-1.36, 0.34, -1.48, 0.78, -1.15, 0.92);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.07,
    bevelThickness: 0.075,
    curveSegments: 24,
  });
  geom.center();

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E8EEF8'),
    roughness: 0.16,
    metalness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.78,
    ior: 1.46,
    thickness: 0.22,
    transparent: true,
    opacity: isSoftwareGl ? 0.17 : 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.renderOrder = 6;
  group.add(mesh);

  // Soft luminous frosted-glass rim outline around the organic silhouette
  const pts = shape.getPoints(48);
  const rimPts = pts.map((p) => new THREE.Vector3(p.x, p.y, 0.095));
  rimPts.push(rimPts[0].clone());
  const rimGeom = new THREE.BufferGeometry().setFromPoints(rimPts);
  rimGeom.center();
  const rimMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#FFF4EA'),
    transparent: true,
    opacity: 0.34,
  });
  const rim = new THREE.Line(rimGeom, rimMat);
  rim.renderOrder = 7;
  group.add(rim);

  return group;
}

export class KissStageScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private callbacks: KissStageCallbacks;
  private state: StageStateSnapshot;

  private packs: PackRig[] = [];
  private interactables: THREE.Object3D[] = [];
  private sharedTextures: THREE.Texture[] = [];
  private ribbons: AnimatedRibbon[] = [];
  private glassArcs: THREE.Group[] = [];
  private pearlsMesh!: THREE.InstancedMesh;
  private pearlSeeds: { x: number; y: number; z: number; scale: number; speed: number; phase: number }[] = [];

  // Interactive gold & ruby particle dust field
  private dustSeeds: ParticleSeed[] = [];
  private dustPoints: THREE.Points | null = null;
  private dustPositions!: Float32Array;
  private dustGlows!: Float32Array;
  private dustMaterial: THREE.ShaderMaterial | null = null;
  private pointerFieldActive = false;
  private pointerFieldTimeout = 0;
  private pointerWorldX = 0;
  private pointerWorldY = 0;
  private prevPointerWorldX = 0;
  private prevPointerWorldY = 0;
  private pointerWorldVelX = 0;
  private pointerWorldVelY = 0;

  private bgColor = new THREE.Color('#140307');
  private hemiLight!: THREE.HemisphereLight;
  private accentFillLeft!: THREE.PointLight;
  private accentFillRight!: THREE.PointLight;
  private rimLight!: THREE.DirectionalLight;
  private targetLightLeft = new THREE.Color('#b8162a');
  private targetLightRight = new THREE.Color('#e6c88b');
  private targetHemiGround = new THREE.Color('#24050c');
  private lastTickMs = 0;
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;
  private prefersReducedMotion = false;
  private isCompactViewport = false;
  private currentLookX = 0.25;
  private currentLookY = 0.02;

  // Interactive orbit state for the active hero pack
  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private userRotY = 0;
  private userRotX = 0;
  private targetUserRotY = 0;
  private targetUserRotX = 0;
  private remoteTiltX = 0;
  private remoteTiltY = 0;
  private remoteTiltZ = 0;
  private pointerParallaxX = 0;
  private pointerParallaxY = 0;
  private lastResetCounter = 0;
  private lastReportedDeg = 0;

  // Bound event listeners
  private resizeObserver: ResizeObserver | null = null;
  private handleResizeBound: () => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleTouchMoveBound: (e: TouchEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  // Shared geometries for disposal
  private sharedGeometries: THREE.BufferGeometry[] = [];
  private sharedMaterials: THREE.Material[] = [];

  constructor(
    container: HTMLElement,
    initialState: StageStateSnapshot,
    callbacks: KissStageCallbacks,
  ) {
    this.container = container;
    this.state = { ...initialState };
    this.lastResetCounter = initialState.resetCounter;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    this.isCompactViewport = width < 900 || width / height < 0.95;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'pan-y';
    this.renderer.domElement.style.cursor = 'grab';
    container.appendChild(this.renderer.domElement);

    // Scene & Environment
    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.scene.fog = new THREE.FogExp2(0x160307, 0.046);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.58;
    pmrem.dispose();

    // Camera
    const camInit = computeCameraTarget(
      initialState.zoomed,
      initialState.exploded,
      initialState.layoutMode,
      this.isCompactViewport,
    );
    this.currentLookX = camInit.lookX;
    this.currentLookY = camInit.lookY;
    this.camera = new THREE.PerspectiveCamera(camInit.fov, width / height, 0.1, 60);
    this.camera.position.set(camInit.x, camInit.y, camInit.z);
    this.camera.lookAt(camInit.lookX, camInit.lookY, 0);

    // Studio Lighting Rig (warm key + cool hemi + golden rim + optional GPU softboxes)
    this.setupLighting();

    // Flowing 3D Crimson & Champagne-Gold Silk Ribbons
    this.setupSilkRibbons();

    // Composite Multi-Part 3D KISS Product Packs
    this.setupProductPacks();

    // Iridescent Champagne Pearls & Interactive Gold/Ruby Particle Dust
    this.setupGlassAndPearls();
    this.setupGoldRubyDust();

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.handleResizeBound = this.onResize.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleTouchMoveBound = this.onTouchMove.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.handleContextRestoredBound = () => {
      if (!this.disposed) this.startLoop();
    };

    window.addEventListener('resize', this.handleResizeBound);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(container);
    }
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    dom.addEventListener('touchmove', this.handleTouchMoveBound, { passive: true });
    dom.addEventListener('webglcontextlost', this.handleContextLostBound);
    dom.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    // Snap initial slot transforms so first paint is immediate & crisp
    this.applyInitialTransforms();
    this.renderer.render(this.scene, this.camera);
    this.startLoop();
  }

  private setupLighting(): void {
    // Rich studio hemisphere fill that subtly shifts ground bounce color with each variety
    this.hemiLight = new THREE.HemisphereLight(0xfff1e4, 0x24050c, 0.56);
    this.scene.add(this.hemiLight);

    // Sculpted commercial studio key light angled to catch beveled paperboard edges & foil emboss
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.65);
    keyLight.position.set(-4.2, 5.2, 6.4);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    // Crisp grazing rim backlight from top-right to sculpt folded carton bevels & metallic foils
    this.rimLight = new THREE.DirectionalLight(0xffe1a8, 2.05);
    this.rimLight.position.set(5.4, 4.6, -2.8);
    this.scene.add(this.rimLight);

    // Subtle front-lower studio bounce so artwork typography & couple portraits stay crystal-clear
    const frontBounce = new THREE.DirectionalLight(0xfff8f0, 0.42);
    frontBounce.position.set(1.2, -2.4, 7.2);
    this.scene.add(frontBounce);

    // Dynamic per-variety jewel-toned studio fill lights (lerp smoothly when switching varieties)
    this.accentFillLeft = new THREE.PointLight(0xb8162a, 2.1, 18, 1.6);
    this.accentFillLeft.position.set(-4.2, -1.6, 4.0);
    this.scene.add(this.accentFillLeft);

    this.accentFillRight = new THREE.PointLight(0xd8b46a, 1.75, 18, 1.6);
    this.accentFillRight.position.set(5.0, 1.1, 3.6);
    this.scene.add(this.accentFillRight);

    // Studio softbox RectAreaLights on GPU only for long specular streaks across glossy packaging
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xfff7ea, 1.9, 6.8, 2.2);
      softboxTop.position.set(0.6, 4.8, 4.6);
      softboxTop.lookAt(0.6, 0, 0);
      this.scene.add(softboxTop);

      const softboxRight = new THREE.RectAreaLight(0xffe5b0, 1.45, 3.8, 4.6);
      softboxRight.position.set(5.6, 0.9, 3.0);
      softboxRight.lookAt(0.6, 0, 0);
      this.scene.add(softboxRight);
    }
  }

  private setupSilkRibbons(): void {
    // 1) Upper-left crimson velvet silk sweeping down from top-left toward Classic Red
    const crimsonTopPoints = [
      new THREE.Vector3(-4.8, 3.7, -0.65),
      new THREE.Vector3(-3.3, 2.55, -0.85),
      new THREE.Vector3(-2.15, 1.45, -1.05),
      new THREE.Vector3(-0.75, 0.48, -1.3),
    ];
    const crimsonTop = buildSilkRibbon(
      crimsonTopPoints,
      1.18,
      78,
      16,
      '#9E1122',
      0.16,
      0.28,
      '#FF9BA8',
      0.2,
      0.13,
    );
    this.scene.add(crimsonTop.mesh);
    this.ribbons.push(crimsonTop);

    // 2) Lower-left crimson velvet drape sweeping from bottom-left behind the crimson foil
    const crimsonBottomPoints = [
      new THREE.Vector3(-5.2, -3.15, -0.35),
      new THREE.Vector3(-3.2, -2.15, -0.62),
      new THREE.Vector3(-1.65, -1.25, -0.92),
      new THREE.Vector3(-0.15, -0.55, -1.35),
    ];
    const crimsonBottom = buildSilkRibbon(
      crimsonBottomPoints,
      1.12,
      76,
      16,
      '#A61425',
      0.18,
      0.3,
      '#FFA4B0',
      1.4,
      0.12,
    );
    this.scene.add(crimsonBottom.mesh);
    this.ribbons.push(crimsonBottom);

    // 3) Liquid champagne-gold silk draping from top-right down behind Ultra Thin
    const goldPoints = [
      new THREE.Vector3(3.1, 3.9, -0.65),
      new THREE.Vector3(2.35, 2.15, -0.95),
      new THREE.Vector3(1.55, 0.78, -1.2),
      new THREE.Vector3(0.45, -0.85, -1.25),
    ];
    const goldRibbon = buildSilkRibbon(
      goldPoints,
      0.92,
      82,
      14,
      '#D8B774',
      0.78,
      0.2,
      '#FFF6DC',
      2.2,
      0.12,
    );
    this.scene.add(goldRibbon.mesh);
    this.ribbons.push(goldRibbon);

    // 4) Deep royal sapphire silk sweeping across the far-right behind Ribbed & Scented
    const sapphirePoints = [
      new THREE.Vector3(1.9, 0.35, -1.45),
      new THREE.Vector3(3.35, 1.05, -1.15),
      new THREE.Vector3(4.8, 1.52, -0.85),
      new THREE.Vector3(6.6, 2.15, -0.45),
    ];
    const sapphireRibbon = buildSilkRibbon(
      sapphirePoints,
      0.94,
      76,
      14,
      '#1C3E7A',
      0.24,
      0.28,
      '#8AB4FF',
      3.5,
      0.11,
    );
    this.scene.add(sapphireRibbon.mesh);
    this.ribbons.push(sapphireRibbon);
  }

  private setupProductPacks(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Authentic sleek 3-Pack carton proportions matching the reference campaign boxes
    const boxW = 1.66;
    const boxH = 2.12;
    const boxD = 0.42;

    // Authentic tall, deep upright retail 12-Pack carton (~2x deeper & noticeably taller)
    const box12W = 1.74;
    const box12H = 2.52;
    const box12D = 0.86;

    const bodyGeom = buildBeveledCartonGeometry(boxW, boxH, boxD, 0.02);
    const cavityGeom = new THREE.BoxGeometry(boxW * 0.93, 0.09, boxD * 0.84);
    const lidMainGeom = new THREE.BoxGeometry(boxW * 0.985, 0.012, boxD);
    const lidTabGeom = new THREE.BoxGeometry(boxW * 0.94, 0.12, 0.012);
    const dustFlapGeom = new THREE.BoxGeometry(0.012, 0.16, boxD * 0.78);
    const hitProxy3Geom = new THREE.BoxGeometry(boxW * 1.08, boxH * 1.08, boxD * 1.9);

    const body12Geom = buildBeveledCartonGeometry(box12W, box12H, box12D, 0.024);
    const cavity12Geom = new THREE.BoxGeometry(box12W * 0.93, 0.11, box12D * 0.86);
    const lid12MainGeom = new THREE.BoxGeometry(box12W * 0.985, 0.014, box12D);
    const lid12TabGeom = new THREE.BoxGeometry(box12W * 0.94, 0.16, 0.014);
    const dust12FlapGeom = new THREE.BoxGeometry(0.014, 0.2, box12D * 0.8);
    const leaflet12Geom = new THREE.BoxGeometry(box12W * 0.8, 0.74, 0.018);
    const hitProxy12Geom = new THREE.BoxGeometry(box12W * 1.08, box12H * 1.08, box12D * 1.35);

    const foilGeom = buildFoilPouchGeometry(0.84);
    const innerFoil3Geom = buildFoilPouchGeometry(0.86);
    const innerFoil12Geom = buildFoilPouchGeometry(0.64);
    const condomRimGeom = buildRolledLatexRingGeometry();
    const condomMembraneSmoothGeom = buildCondomMembraneGeometry(false);
    const condomMembraneRibbedGeom = buildCondomMembraneGeometry(true);
    const condomMeniscusGeom = new THREE.TorusGeometry(0.224, 0.012, 16, 48);
    const condomDotGeom = new THREE.SphereGeometry(0.007, 10, 10);
    const condomShadowGeom = new THREE.PlaneGeometry(0.68, 0.68);

    this.sharedGeometries.push(
      bodyGeom,
      cavityGeom,
      lidMainGeom,
      lidTabGeom,
      dustFlapGeom,
      hitProxy3Geom,
      body12Geom,
      cavity12Geom,
      lid12MainGeom,
      lid12TabGeom,
      dust12FlapGeom,
      leaflet12Geom,
      hitProxy12Geom,
      foilGeom,
      innerFoil3Geom,
      innerFoil12Geom,
      condomRimGeom,
      condomMembraneSmoothGeom,
      condomMembraneRibbedGeom,
      condomMeniscusGeom,
      condomDotGeom,
      condomShadowGeom,
    );

    const innerPaperTex = createUncoatedPaperboardTexture();
    const condomShadowTex = createCondomContactShadowTexture();
    this.sharedTextures.push(innerPaperTex, condomShadowTex);

    const creamPaperMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: innerPaperTex,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.14,
    });
    const condomShadowMat = new THREE.MeshBasicMaterial({
      map: condomShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const leafletPaperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#EBE4D6'),
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.18,
    });
    const darkInteriorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#100607'),
      roughness: 0.97,
      metalness: 0.0,
      envMapIntensity: 0.05,
    });
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.sharedMaterials.push(
      creamPaperMat,
      condomShadowMat,
      leafletPaperMat,
      darkInteriorMat,
      proxyMat,
    );

    PRODUCTS.forEach((product) => {
      const textures = createProductTextureBundle(product, maxAniso);
      const isGold = product.id === 'ultra-thin';

      const makeFrontMat = (
        map: THREE.CanvasTexture,
        roughnessMap: THREE.CanvasTexture,
        metalnessMap: THREE.CanvasTexture,
        bumpMap: THREE.CanvasTexture,
      ) =>
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map,
          roughnessMap,
          metalnessMap,
          bumpMap,
          bumpScale: product.hasTactileDots ? 0.036 : isGold ? 0.028 : 0.018,
          roughness: 1.0,
          metalness: 1.0,
          clearcoat: isGold ? 0.22 : 0.12,
          clearcoatRoughness: isGold ? 0.26 : 0.42,
          envMapIntensity: isGold ? 0.86 : 0.38,
        });

      const frontMat3 = makeFrontMat(
        textures.frontMap,
        textures.frontRoughnessMap,
        textures.frontMetalnessMap,
        textures.frontBumpMap,
      );
      const frontMat12 = makeFrontMat(
        textures.frontMap12,
        textures.frontRoughnessMap12,
        textures.frontMetalnessMap12,
        textures.frontBumpMap12,
      );

      const backMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.backMap,
        roughness: isGold ? 0.34 : 0.48,
        metalness: isGold ? 0.46 : 0.06,
        clearcoat: 0.14,
        clearcoatRoughness: 0.38,
        envMapIntensity: isGold ? 0.82 : 0.38,
      });

      const sideMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.sideMap,
        roughness: isGold ? 0.34 : 0.46,
        metalness: isGold ? 0.48 : 0.06,
        clearcoat: 0.14,
        clearcoatRoughness: 0.36,
        envMapIntensity: isGold ? 0.84 : 0.4,
      });

      const sideMat12 = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.sideMap12,
        roughness: isGold ? 0.34 : 0.46,
        metalness: isGold ? 0.48 : 0.06,
        clearcoat: 0.14,
        clearcoatRoughness: 0.36,
        envMapIntensity: isGold ? 0.84 : 0.4,
      });

      const topMat3 = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.topMap,
        roughness: isGold ? 0.38 : 0.54,
        metalness: isGold ? 0.42 : 0.05,
        clearcoat: 0.08,
        clearcoatRoughness: 0.45,
        envMapIntensity: isGold ? 0.65 : 0.28,
      });

      const topMat12 = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.topMap12,
        roughness: isGold ? 0.38 : 0.54,
        metalness: isGold ? 0.42 : 0.05,
        clearcoat: 0.08,
        clearcoatRoughness: 0.45,
        envMapIntensity: isGold ? 0.65 : 0.28,
      });

      const foilMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.foilMap,
        bumpMap: textures.foilBumpMap,
        bumpScale: 0.015,
        roughnessMap: textures.foilRoughnessMap,
        roughness: 1.0,
        metalness: 0.88,
        clearcoat: 0.08,
        clearcoatRoughness: 0.28,
        envMapIntensity: 1.16,
      });

      // Photorealistic sheer honey-ivory natural rubber latex materials enhanced with our custom
      // Fresnel optical thickness + amber core absorption + pinpoint wet silicone specular GLSL shader
      const latexSubsurface =
        product.id === 'scented' ? '#C45B84' : '#B98A4E';

      const condomRimMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.latexRimColorMap,
        bumpMap: textures.latexBumpMap,
        bumpScale: 0.01,
        roughnessMap: textures.latexRoughnessMap,
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: product.id === 'ultra-thin' ? 0.62 : 0.68,
        clearcoat: 1.0,
        clearcoatRoughness: 0.018,
        sheen: 0.16,
        sheenRoughness: 0.3,
        sheenColor: new THREE.Color('#FFFBF5'),
        envMapIntensity: 0.92,
      });
      enhanceTranslucentLatexMaterial(condomRimMat, {
        cacheKey: `kiss-latex-rim-${product.id}`,
        isRim: true,
        sssColorHex: latexSubsurface,
        baseAlphaMin: product.id === 'ultra-thin' ? 0.56 : 0.62,
        fresnelAlphaBoost: 0.34,
        specStrength: 1.25,
      });

      const condomMembraneMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.latexMembraneColorMap,
        alphaMap: textures.latexMembraneAlphaMap,
        bumpMap: textures.latexBumpMap,
        bumpScale: product.hasTactileDots ? 0.012 : 0.005,
        roughnessMap: textures.latexRoughnessMap,
        roughness: 1.0,
        metalness: 0.0,
        transmission: this.isSoftwareGl ? 0 : product.id === 'ultra-thin' ? 0.42 : 0.32,
        ior: 1.47,
        thickness: 0.08,
        transparent: true,
        opacity: 0.85,
        clearcoat: 1.0,
        clearcoatRoughness: 0.015,
        sheen: 0.14,
        sheenColor: new THREE.Color('#FFFFFF'),
        side: THREE.DoubleSide,
        depthWrite: false,
        envMapIntensity: 0.96,
      });
      enhanceTranslucentLatexMaterial(condomMembraneMat, {
        cacheKey: `kiss-latex-mem-${product.id}`,
        isRim: false,
        sssColorHex: latexSubsurface,
        baseAlphaMin: product.id === 'ultra-thin' ? 0.13 : 0.17,
        fresnelAlphaBoost: 0.72,
        specStrength: 1.35,
      });

      const condomMeniscusMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(product.id === 'scented' ? '#FCE4EE' : '#FFFBF3'),
        roughness: 0.03,
        metalness: 0.02,
        transparent: true,
        opacity: 0.36,
        clearcoat: 1.0,
        clearcoatRoughness: 0.01,
        depthWrite: false,
        envMapIntensity: 1.5,
      });

      const leafletPrintedMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.leafletMap,
        roughness: 0.9,
        metalness: 0.0,
        envMapIntensity: 0.16,
      });

      const activeMembraneGeom = product.hasTactileDots
        ? condomMembraneRibbedGeom
        : condomMembraneSmoothGeom;

      this.sharedMaterials.push(
        frontMat3,
        frontMat12,
        backMat,
        sideMat,
        sideMat12,
        topMat3,
        topMat12,
        foilMat,
        condomRimMat,
        condomMembraneMat,
        condomMeniscusMat,
        leafletPrintedMat,
      );

      const root = new THREE.Group();
      const orbitGroup = new THREE.Group();
      root.add(orbitGroup);

      // ================================================================
      // 1) 3-PACK ARTICULATED CARTON + 3 INDIVIDUAL FOIL POUCHES + CONDOM
      // ================================================================
      const pack3Group = new THREE.Group();
      orbitGroup.add(pack3Group);

      const body3Mesh = new THREE.Mesh(bodyGeom, [
        sideMat,
        sideMat,
        darkInteriorMat,
        topMat3,
        frontMat3,
        backMat,
      ]);
      body3Mesh.castShadow = !this.isSoftwareGl;
      body3Mesh.receiveShadow = !this.isSoftwareGl;
      pack3Group.add(body3Mesh);

      const cavityMesh = new THREE.Mesh(cavityGeom, darkInteriorMat);
      cavityMesh.position.set(0, boxH * 0.5 - 0.045, 0);
      pack3Group.add(cavityMesh);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, boxH * 0.5, -boxD * 0.5);
      const lidPanel = new THREE.Mesh(lidMainGeom, [
        creamPaperMat,
        creamPaperMat,
        topMat3,
        creamPaperMat,
        creamPaperMat,
        creamPaperMat,
      ]);
      lidPanel.position.set(0, 0.006, boxD * 0.5);
      lidPivot.add(lidPanel);

      const lidTab = new THREE.Mesh(lidTabGeom, creamPaperMat);
      lidTab.position.set(0, -0.045, boxD + 0.01);
      lidTab.rotation.x = 0.72;
      lidPivot.add(lidTab);
      pack3Group.add(lidPivot);

      const dustFlapLeft = new THREE.Mesh(dustFlapGeom, creamPaperMat);
      dustFlapLeft.position.set(-boxW * 0.48, boxH * 0.5 + 0.04, 0);
      dustFlapLeft.rotation.z = 0.45;
      pack3Group.add(dustFlapLeft);

      const dustFlapRight = new THREE.Mesh(dustFlapGeom, creamPaperMat);
      dustFlapRight.position.set(boxW * 0.48, boxH * 0.5 + 0.04, 0);
      dustFlapRight.rotation.z = -0.45;
      pack3Group.add(dustFlapRight);

      // 3 distinct square foil pouches stacked front-to-back in a single slim 1x3 pocket stack
      const innerFoils3: THREE.Mesh[] = [];
      for (let f = 0; f < 3; f++) {
        const pouch = new THREE.Mesh(innerFoil3Geom, foilMat);
        pouch.position.set((f - 1) * 0.055, boxH * 0.38 + f * 0.08, (1 - f) * 0.072);
        pouch.rotation.set(0.03, 0, (1 - f) * 0.045);
        pack3Group.add(pouch);
        innerFoils3.push(pouch);
      }

      // Sculpted translucent rolled condom rising gently out of the slim 3-pack pocket mouth
      const condomInside3 = buildSculptedCondom(
        condomRimGeom,
        activeMembraneGeom,
        condomMeniscusGeom,
        condomDotGeom,
        condomShadowGeom,
        condomRimMat,
        condomMembraneMat,
        condomMeniscusMat,
        condomShadowMat,
        product.hasTactileDots,
      );
      condomInside3.scale.setScalar(0.84);
      condomInside3.position.set(-0.22, boxH * 0.64, 0.22);
      condomInside3.rotation.set(0.76, 0.24, 0.16);
      pack3Group.add(condomInside3);

      const hitProxy3 = new THREE.Mesh(hitProxy3Geom, proxyMat);
      hitProxy3.userData.varietyId = product.id;
      hitProxy3.userData.packSize = '3-pack';
      pack3Group.add(hitProxy3);
      this.interactables.push(hitProxy3);

      // ================================================================
      // 2) 12-PACK TALL UPRIGHT RETAIL BOX + 2x3 MULTI-ROW FOILS + LEAFLET
      // ================================================================
      const pack12Group = new THREE.Group();
      orbitGroup.add(pack12Group);

      const body12Mesh = new THREE.Mesh(body12Geom, [
        sideMat12,
        sideMat12,
        darkInteriorMat,
        topMat12,
        frontMat12,
        backMat,
      ]);
      body12Mesh.castShadow = !this.isSoftwareGl;
      body12Mesh.receiveShadow = !this.isSoftwareGl;
      pack12Group.add(body12Mesh);

      const cavity12Mesh = new THREE.Mesh(cavity12Geom, darkInteriorMat);
      cavity12Mesh.position.set(0, box12H * 0.5 - 0.05, 0);
      pack12Group.add(cavity12Mesh);

      const lid12Pivot = new THREE.Group();
      lid12Pivot.position.set(0, box12H * 0.5, -box12D * 0.5);
      const lid12Panel = new THREE.Mesh(lid12MainGeom, [
        creamPaperMat,
        creamPaperMat,
        topMat12,
        creamPaperMat,
        creamPaperMat,
        creamPaperMat,
      ]);
      lid12Panel.position.set(0, 0.007, box12D * 0.5);
      lid12Pivot.add(lid12Panel);

      const lid12Tab = new THREE.Mesh(lid12TabGeom, creamPaperMat);
      lid12Tab.position.set(0, -0.055, box12D + 0.01);
      lid12Tab.rotation.x = 0.72;
      lid12Pivot.add(lid12Tab);
      pack12Group.add(lid12Pivot);

      const dust12FlapLeft = new THREE.Mesh(dust12FlapGeom, creamPaperMat);
      dust12FlapLeft.position.set(-box12W * 0.48, box12H * 0.5 + 0.04, 0);
      dust12FlapLeft.rotation.z = 0.45;
      pack12Group.add(dust12FlapLeft);

      const dust12FlapRight = new THREE.Mesh(dust12FlapGeom, creamPaperMat);
      dust12FlapRight.position.set(box12W * 0.48, box12H * 0.5 + 0.04, 0);
      dust12FlapRight.rotation.z = -0.45;
      pack12Group.add(dust12FlapRight);

      // 2 side-by-side columns x 3 deep rows of foil pouches filling the deep 12-pack cavity
      const innerFoils12: THREE.Mesh[] = [];
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          const pouch = new THREE.Mesh(innerFoil12Geom, foilMat);
          pouch.position.set(
            (col - 0.5) * 0.68,
            box12H * 0.46 + row * 0.12,
            0.22 - row * 0.22,
          );
          pouch.rotation.set(0.03, 0, (0.5 - col) * 0.06);
          pack12Group.add(pouch);
          innerFoils12.push(pouch);
        }
      }

      // Folded printed medical instruction leaflet tucked neatly behind the back foil row (real 12-pack detail)
      const leaflet12Mesh = new THREE.Mesh(leaflet12Geom, [
        leafletPaperMat,
        leafletPaperMat,
        leafletPaperMat,
        leafletPaperMat,
        leafletPrintedMat,
        leafletPrintedMat,
      ]);
      leaflet12Mesh.position.set(0, box12H * 0.54, -0.35);
      leaflet12Mesh.rotation.x = -0.06;
      pack12Group.add(leaflet12Mesh);

      // Sculpted rolled condom emerging from the front of the deep 12-pack box
      const condomInside12 = buildSculptedCondom(
        condomRimGeom,
        activeMembraneGeom,
        condomMeniscusGeom,
        condomDotGeom,
        condomShadowGeom,
        condomRimMat,
        condomMembraneMat,
        condomMeniscusMat,
        condomShadowMat,
        product.hasTactileDots,
      );
      condomInside12.scale.setScalar(0.92);
      condomInside12.position.set(0.28, box12H * 0.62, 0.38);
      condomInside12.rotation.set(0.74, -0.22, -0.14);
      pack12Group.add(condomInside12);

      const hitProxy12 = new THREE.Mesh(hitProxy12Geom, proxyMat);
      hitProxy12.userData.varietyId = product.id;
      hitProxy12.userData.packSize = '12-pack';
      pack12Group.add(hitProxy12);
      this.interactables.push(hitProxy12);

      // ================================================================
      // 3) FLOATING FOIL WRAPPERS & FOREGROUND UNWRAPPED CONDOM SHOWCASE
      // ================================================================
      const foilTop = new THREE.Mesh(foilGeom, foilMat);
      foilTop.position.set(-1.12, 1.04, 0.12);
      foilTop.rotation.set(0.18, 0.24, 0.34);
      foilTop.castShadow = !this.isSoftwareGl;
      orbitGroup.add(foilTop);

      const foilBottom = new THREE.Mesh(foilGeom, foilMat);
      foilBottom.position.set(-0.96, -0.88, 0.56);
      foilBottom.rotation.set(-0.14, 0.26, -0.32);
      foilBottom.castShadow = !this.isSoftwareGl;
      orbitGroup.add(foilBottom);

      // Actual unwrapped silky translucent 3D condom emerging gracefully in front of foil pouch
      const heroCondom = buildSculptedCondom(
        condomRimGeom,
        activeMembraneGeom,
        condomMeniscusGeom,
        condomDotGeom,
        condomShadowGeom,
        condomRimMat,
        condomMembraneMat,
        condomMeniscusMat,
        condomShadowMat,
        product.hasTactileDots,
      );
      heroCondom.position.set(-0.56, -0.96, 0.88);
      heroCondom.rotation.set(1.06, -0.18, 0.24);
      heroCondom.scale.setScalar(1.12);
      orbitGroup.add(heroCondom);

      this.scene.add(root);
      this.packs.push({
        product,
        root,
        orbitGroup,
        pack3Group,
        lidPivot,
        lidTab,
        cavityMesh,
        dustFlapLeft,
        dustFlapRight,
        innerFoils3,
        condomInside3,
        hitProxy3,
        pack12Group,
        lid12Pivot,
        lid12Tab,
        cavity12Mesh,
        dust12FlapLeft,
        dust12FlapRight,
        innerFoils12,
        leaflet12Mesh,
        condomInside12,
        hitProxy12,
        foilTop,
        foilBottom,
        heroCondom,
        textures,
        currentLid3Angle: 0,
        currentLid12Angle: 0,
        currentFoilSpread: 0,
      });
    });
  }

  private setupGlassAndPearls(): void {
    // 4 Organic frosted liquid-glass droplets matching the campaign reference corners
    const dropletConfigs: {
      variant: 'peanut' | 'teardrop' | 'crescent' | 'corner';
      pos: [number, number, number];
      rot: [number, number, number];
      scale: number;
    }[] = [
      { variant: 'peanut', pos: [-2.08, 1.42, 0.62], rot: [0.08, 0.14, -0.35], scale: 0.72 },
      { variant: 'teardrop', pos: [2.42, 1.85, -0.35], rot: [0.06, -0.18, -0.22], scale: 0.84 },
      { variant: 'crescent', pos: [3.15, -0.92, -0.45], rot: [-0.08, -0.15, 0.12], scale: 1.08 },
      { variant: 'corner', pos: [-4.55, -2.18, 1.25], rot: [0.04, 0.1, 0.08], scale: 1.18 },
    ];

    dropletConfigs.forEach((cfg) => {
      const droplet = buildOrganicGlassDroplet(cfg.variant, this.isSoftwareGl);
      droplet.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      droplet.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
      droplet.scale.setScalar(cfg.scale);
      droplet.userData.baseX = cfg.pos[0];
      droplet.userData.baseY = cfg.pos[1];
      this.scene.add(droplet);
      this.glassArcs.push(droplet);
    });

    // Luminous floating champagne pearls matching the reference highlights
    const pearlGeom = new THREE.SphereGeometry(0.085, 18, 18);
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F5E6C8'),
      roughness: 0.1,
      metalness: 0.58,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    this.sharedGeometries.push(pearlGeom);
    this.sharedMaterials.push(pearlMat);

    const seeds = [
      [-0.65, 1.56, 0.52, 0.96],
      [3.65, 1.72, 0.35, 1.15],
      [-3.55, -1.28, 0.95, 1.02],
      [1.45, -1.68, 0.78, 0.68],
      [-2.42, 0.44, -0.45, 0.56],
      [0.45, 2.05, -0.35, 0.62],
      [2.65, -1.55, 0.55, 0.54],
      [-1.35, -1.82, 0.82, 0.52],
    ];

    const count = seeds.length;
    this.pearlsMesh = new THREE.InstancedMesh(pearlGeom, pearlMat, count);
    this.pearlsMesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const [x, y, z, scale] = seeds[i];
      this.pearlSeeds.push({
        x,
        y,
        z,
        scale,
        speed: 0.52 + (i % 4) * 0.16,
        phase: i * 1.1,
      });
      _dummyObj.position.set(x, y, z);
      _dummyObj.scale.setScalar(scale);
      _dummyObj.updateMatrix();
      this.pearlsMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    this.pearlsMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.pearlsMesh);
  }

  private setupGoldRubyDust(): void {
    const count = this.isSoftwareGl ? 150 : 240;
    this.dustSeeds = createGoldRubyParticles(count, this.isCompactViewport);

    this.dustPositions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    this.dustGlows = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const p = this.dustSeeds[i];
      this.dustPositions[i * 3] = p.x;
      this.dustPositions[i * 3 + 1] = p.y;
      this.dustPositions[i * 3 + 2] = p.z;
      colors[i * 3] = p.colorR;
      colors[i * 3 + 1] = p.colorG;
      colors[i * 3 + 2] = p.colorB;
      sizes[i] = p.size;
      phases[i] = p.phase;
      this.dustGlows[i] = 0;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aGlow', new THREE.BufferAttribute(this.dustGlows, 1));
    this.sharedGeometries.push(geometry);

    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    this.dustMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        attribute float aGlow;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float twinkle = 0.62 + 0.38 * sin(uTime * 1.9 + aPhase * 3.0);
          float boost = 1.0 + aGlow * 0.95;
          gl_PointSize = clamp((aSize * boost * 210.0 * uPixelRatio) / max(-mvPosition.z, 1.5), 2.5, 42.0);
          vColor = mix(aColor, vec3(1.0, 0.95, 0.82), aGlow * 0.55);
          vAlpha = clamp((0.46 + 0.38 * twinkle) + aGlow * 0.45, 0.0, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float core = exp(-d * d * 24.0);
          float halo = smoothstep(0.5, 0.05, d) * 0.55;
          float alpha = (core + halo) * vAlpha;
          gl_FragColor = vec4(vColor * (1.0 + core * 0.65), alpha);
        }
      `,
    });
    this.sharedMaterials.push(this.dustMaterial);

    this.dustPoints = new THREE.Points(geometry, this.dustMaterial);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.renderOrder = 4;
    this.scene.add(this.dustPoints);
  }

  private updatePointerWorldPosition(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerParallaxX = Math.max(-1, Math.min(1, ndcX));
    this.pointerParallaxY = Math.max(-1, Math.min(1, ndcY));

    // Intersect camera ray with hero plane (z = 0.25) for responsive 3D dust swirl
    _unprojectVec.set(ndcX, ndcY, 0.5).unproject(this.camera);
    _rayDir.copy(_unprojectVec).sub(this.camera.position).normalize();
    if (Math.abs(_rayDir.z) > 0.0001) {
      const dist = (0.25 - this.camera.position.z) / _rayDir.z;
      const wx = this.camera.position.x + _rayDir.x * dist;
      const wy = this.camera.position.y + _rayDir.y * dist;

      if (this.pointerFieldActive) {
        this.pointerWorldVelX = Math.max(-12, Math.min(12, (wx - this.prevPointerWorldX) * 42));
        this.pointerWorldVelY = Math.max(-12, Math.min(12, (wy - this.prevPointerWorldY) * 42));
      }
      this.prevPointerWorldX = wx;
      this.prevPointerWorldY = wy;
      this.pointerWorldX = wx;
      this.pointerWorldY = wy;
      this.pointerFieldActive = true;
      this.pointerFieldTimeout = 0.45;
    }
  }

  private applyInitialTransforms(): void {
    const activeIdx = getVarietyIndex(this.state.activeVariety);
    const slots = computeSlotTransforms(
      activeIdx,
      this.state.layoutMode,
      this.state.exploded,
      this.isCompactViewport,
    );
    const dual = computeDualPackOffsets(
      this.state.activePackSize,
      this.state.exploded,
      this.isCompactViewport,
    );

    this.packs.forEach((rig, idx) => {
      const slot = slots[idx];
      rig.root.position.set(slot.x, slot.y, slot.z);
      rig.root.rotation.set(slot.rotX, slot.rotY, slot.rotZ);
      rig.root.scale.setScalar(slot.scale);

      const p3 = dual.pack3;
      const p12 = dual.pack12;

      rig.pack3Group.visible = p3.scale > 0.05;
      rig.pack3Group.position.set(p3.x, p3.y, p3.z);
      rig.pack3Group.rotation.set(p3.rotX, p3.rotY, p3.rotZ);
      rig.pack3Group.scale.setScalar(p3.scale);

      rig.pack12Group.visible = p12.scale > 0.05;
      rig.pack12Group.position.set(p12.x, p12.y, p12.z);
      rig.pack12Group.rotation.set(p12.rotX, p12.rotY, p12.rotZ);
      rig.pack12Group.scale.setScalar(p12.scale);

      rig.currentLid3Angle = slot.isHero ? p3.lidOpenAngle : 0;
      rig.currentLid12Angle = slot.isHero ? p12.lidOpenAngle : 0;
      rig.currentFoilSpread = slot.foilSpread;
      this.applyRigArticulation(rig, idx, slot.isHero, 0);
    });
  }

  public updateState(next: StageStateSnapshot): void {
    const varietyChanged = next.activeVariety !== this.state.activeVariety;
    const resetTriggered = next.resetCounter !== this.lastResetCounter;

    this.state = { ...next };

    if (varietyChanged || resetTriggered) {
      this.targetUserRotY = 0;
      this.targetUserRotX = 0;
      this.lastResetCounter = next.resetCounter;
    }
  }

  public applyRemoteTilt(
    pitchRad: number,
    rollRad: number,
    normX: number,
    normY: number,
  ): void {
    this.remoteTiltX = clampRotationX(pitchRad);
    this.remoteTiltY = Math.max(-1.1, Math.min(1.1, rollRad));
    this.remoteTiltZ = Math.max(-0.28, Math.min(0.28, -normX * 0.24));
    this.pointerParallaxX = Math.max(-1, Math.min(1, normX));
    this.pointerParallaxY = Math.max(-1, Math.min(1, -normY));

    // Gently stir the 3D gold & ruby dust field with phone motion
    const wx = normX * 2.4;
    const wy = -normY * 1.5;
    this.pointerWorldVelX = Math.max(-10, Math.min(10, (wx - this.pointerWorldX) * 18));
    this.pointerWorldVelY = Math.max(-10, Math.min(10, (wy - this.pointerWorldY) * 18));
    this.pointerWorldX = wx;
    this.pointerWorldY = wy;
    this.pointerFieldActive = true;
    this.pointerFieldTimeout = 0.6;
  }

  public applyRemoteDrag(dx: number, dy: number): void {
    this.targetUserRotY += dx * 0.011;
    this.targetUserRotX = clampRotationX(this.targetUserRotX + dy * 0.007);

    // Stir gold & ruby particle dust softly as the phone trackpad is dragged
    const wx = Math.max(-3.2, Math.min(3.2, this.pointerWorldX + dx * 0.018));
    const wy = Math.max(-2.0, Math.min(2.0, this.pointerWorldY - dy * 0.018));
    this.pointerWorldVelX = Math.max(-12, Math.min(12, dx * 0.35));
    this.pointerWorldVelY = Math.max(-12, Math.min(12, -dy * 0.35));
    this.pointerWorldX = wx;
    this.pointerWorldY = wy;
    this.pointerFieldActive = true;
    this.pointerFieldTimeout = 0.5;
  }

  public recenterRemote(): void {
    this.remoteTiltX = 0;
    this.remoteTiltY = 0;
    this.remoteTiltZ = 0;
    this.targetUserRotY = 0;
    this.targetUserRotX = 0;
    this.pointerParallaxX = 0;
    this.pointerParallaxY = 0;
  }

  private applyRigArticulation(rig: PackRig, rigIdx: number, isHero: boolean, t: number): void {
    const box3H = 2.12;
    const box12H = 2.52;
    const explodeLift = this.state.exploded && isHero ? 0.34 : 0;

    // 1) Sleek 3-Pack hinged lid (cleanly closed by default; opens smoothly when exploded)
    rig.lidPivot.rotation.x = -rig.currentLid3Angle;
    const open3 = Math.min(1, rig.currentLid3Angle / 1.45);
    rig.lidTab.visible = isHero && open3 > 0.14;
    rig.cavityMesh.visible = isHero && open3 > 0.1;
    rig.dustFlapLeft.visible = isHero && open3 > 0.12;
    rig.dustFlapRight.visible = isHero && open3 > 0.12;
    rig.dustFlapLeft.rotation.z = 0.32 + open3 * 0.72;
    rig.dustFlapRight.rotation.z = -(0.32 + open3 * 0.72);

    const showInner3 = isHero && rig.pack3Group.visible && open3 > 0.14;
    rig.innerFoils3.forEach((pouch, i) => {
      pouch.visible = showInner3;
      if (showInner3) {
        const fanX = (i - 1) * (0.2 + explodeLift * 0.28);
        const stackStepY = (2 - i) * 0.06 + (i === 1 ? 0.09 : 0);
        pouch.position.set(
          fanX,
          box3H * 0.34 + open3 * (0.38 + stackStepY) + explodeLift * 0.34,
          (1 - i) * 0.065 + 0.02,
        );
        pouch.rotation.set(0.08, 0, (1 - i) * 0.14);
      }
    });

    rig.condomInside3.visible = showInner3;
    if (showInner3) {
      const float3 = this.prefersReducedMotion ? 0 : Math.sin(t * 1.4) * 0.022;
      rig.condomInside3.scale.setScalar(0.95);
      rig.condomInside3.position.set(
        -0.32 - explodeLift * 0.1,
        box3H * 0.44 + open3 * 0.44 + explodeLift * 0.34 + float3,
        0.34,
      );
      rig.condomInside3.rotation.set(0.56, -0.26 + Math.sin(t * 0.7) * 0.08, 0.16);
    }

    // 2) Tall, deep 12-Pack hinged lid + 2x3 multi-row foils + printed medical leaflet
    rig.lid12Pivot.rotation.x = -rig.currentLid12Angle;
    const open12 = Math.min(1, rig.currentLid12Angle / 1.45);
    rig.lid12Tab.visible = isHero && open12 > 0.14;
    rig.cavity12Mesh.visible = isHero && open12 > 0.1;
    rig.dust12FlapLeft.visible = isHero && open12 > 0.12;
    rig.dust12FlapRight.visible = isHero && open12 > 0.12;
    rig.dust12FlapLeft.rotation.z = 0.32 + open12 * 0.72;
    rig.dust12FlapRight.rotation.z = -(0.32 + open12 * 0.72);

    const showInner12 = isHero && rig.pack12Group.visible && open12 > 0.14;
    rig.innerFoils12.forEach((pouch, idx) => {
      pouch.visible = showInner12;
      if (showInner12) {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        const spreadX = (col - 0.5) * (0.76 + explodeLift * 0.2);
        const rowLift = row * 0.12;
        pouch.position.set(
          spreadX,
          box12H * 0.38 + open12 * (0.34 + rowLift) + explodeLift * 0.32,
          0.26 - row * 0.2,
        );
        pouch.rotation.set(0.08, 0, (0.5 - col) * 0.1);
      }
    });

    rig.leaflet12Mesh.visible = showInner12;
    if (showInner12) {
      rig.leaflet12Mesh.position.set(
        -0.1,
        box12H * 0.36 + open12 * 0.42 + explodeLift * 0.22,
        -0.3,
      );
      rig.leaflet12Mesh.rotation.set(-0.04, 0.04, 0.05);
    }

    rig.condomInside12.visible = showInner12;
    if (showInner12) {
      const float12 = this.prefersReducedMotion ? 0 : Math.cos(t * 1.3 + 0.8) * 0.024;
      rig.condomInside12.scale.setScalar(1.0);
      rig.condomInside12.position.set(
        0.34 + explodeLift * 0.12,
        box12H * 0.46 + open12 * 0.44 + explodeLift * 0.36 + float12,
        0.46,
      );
      rig.condomInside12.rotation.set(0.56, -0.28 + Math.cos(t * 0.7) * 0.08, -0.14);
    }

    // 3) Authentic floating metallic foil pouches tucked below the cascading cartons
    const bob2 = this.prefersReducedMotion ? 0 : Math.cos(t * 1.2 + rigIdx * 1.4) * 0.045;

    // Keep upper-left foil hidden so the opened carton mouth and its inner foils take clean focus
    rig.foilTop.visible = false;

    const showCascadeFoil = this.isCompactViewport
      ? isHero
      : rigIdx === 0 || rigIdx === 1 || rigIdx === 3 || isHero;
    rig.foilBottom.visible = showCascadeFoil;

    if (showCascadeFoil) {
      if (this.isCompactViewport) {
        rig.foilBottom.scale.setScalar(0.86);
        rig.foilBottom.position.set(-0.88, -1.04 + bob2, 0.38);
        rig.foilBottom.rotation.set(-0.08, 0.16, 0.24);
      } else if (isHero && this.state.exploded) {
        // Consistent lower-left macro foil framing for whichever variety is opened in center spotlight
        rig.foilBottom.scale.setScalar(0.9);
        rig.foilBottom.position.set(-1.04, -0.78 + bob2, 0.44);
        rig.foilBottom.rotation.set(-0.08, 0.16, 0.18);
      } else if (rigIdx === 0) {
        // Crimson foil pouch tucked cleanly below-left of Classic Red
        rig.foilBottom.scale.setScalar(0.94);
        rig.foilBottom.position.set(-1.02, -0.92 + bob2, 0.26);
        rig.foilBottom.rotation.set(-0.08, 0.14, 0.18);
      } else if (rigIdx === 1) {
        // Champagne gold foil pouch floating cleanly in the lower-center gap clear of Classic Red
        rig.foilBottom.scale.setScalar(0.92);
        rig.foilBottom.position.set(0.06, -1.78 + bob2, isHero ? 0.86 : 0.34);
        rig.foilBottom.rotation.set(-0.06, 0.16, 0.2);
      } else if (rigIdx === 3) {
        // Plum-magenta foil pouch floating cleanly below Scented
        rig.foilBottom.scale.setScalar(0.94);
        rig.foilBottom.position.set(0.24, -1.38 + bob2, isHero ? 0.74 : 0.48);
        rig.foilBottom.rotation.set(-0.08, 0.12, -0.22);
      } else {
        // Sapphire foil pouch when Ribbed & Dotted is active
        rig.foilBottom.scale.setScalar(0.88);
        rig.foilBottom.position.set(-0.14, -1.28 + bob2, 0.56);
        rig.foilBottom.rotation.set(-0.06, 0.14, 0.18);
      }
    }

    // Photorealistic rolled natural latex condom beside active foil pouch (hidden when pack is open
    // so only the single unwrapped condom emerging from the open carton is shown)
    rig.heroCondom.visible = isHero && !this.state.exploded;
    if (rig.heroCondom.visible) {
      const condomBob = this.prefersReducedMotion ? 0 : Math.sin(t * 1.3 + 1.5) * 0.032;
      rig.heroCondom.scale.setScalar(this.isCompactViewport ? 0.8 : 0.78);
      const cx = rig.foilBottom.position.x + (rigIdx === 0 ? -0.46 : 0.5);
      const cy = rig.foilBottom.position.y + (rigIdx === 1 ? -0.02 : -0.08) + condomBob;
      const cz = rig.foilBottom.position.z + 0.4;
      rig.heroCondom.position.set(cx, cy, cz);
      rig.heroCondom.rotation.set(
        0.58 + Math.sin(t * 0.7) * 0.05,
        -0.28 + Math.cos(t * 0.6) * 0.1,
        0.16,
      );
    }
  }

  private animateRibbons(t: number): void {
    // Keep the authentic tri-color luxury campaign ribbons (crimson, champagne gold, sapphire)
    // while giving them gentle fluid satin wave motion
    if (this.prefersReducedMotion) return;

    this.ribbons.forEach((ribbon) => {
      const posAttr = ribbon.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = ribbon.basePositions;
      const uArr = ribbon.uCoords;
      const count = uArr.length;

      for (let i = 0; i < count; i++) {
        const u = uArr[i];
        const wave1 = Math.sin(u * 4.8 - t * 0.95 + ribbon.phaseOffset) * ribbon.amp;
        const wave2 = Math.cos(u * 7.8 + t * 0.68 + ribbon.phaseOffset) * (ribbon.amp * 0.32);
        arr[i * 3] = base[i * 3] + wave2 * 0.42;
        arr[i * 3 + 1] = base[i * 3 + 1] + wave1;
        arr[i * 3 + 2] = base[i * 3 + 2] + wave2;
      }
      posAttr.needsUpdate = true;
      ribbon.mesh.geometry.computeVertexNormals();
    });
  }

  private step(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    if (!this.prefersReducedMotion) {
      this.elapsed += clampedDt;
    }
    const t = this.elapsed;

    const activeIdx = getVarietyIndex(this.state.activeVariety);
    const activeProduct = PRODUCTS[activeIdx];
    const slots = computeSlotTransforms(
      activeIdx,
      this.state.layoutMode,
      this.state.exploded,
      this.isCompactViewport,
    );

    // Smooth background fog, studio bounce lighting & silk ribbon atmosphere shift per variety
    const colorLerp = 1 - Math.exp(-4.5 * clampedDt);
    _targetBgColor.set(activeProduct.palette.bgTopHex);
    this.bgColor.lerp(_targetBgColor, colorLerp);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.bgColor);
    }

    this.targetLightLeft.set(activeProduct.palette.ribbonPrimaryHex);
    this.targetLightRight.set(activeProduct.palette.accentHex);
    this.targetHemiGround.set(activeProduct.palette.bgRadialHex);
    this.accentFillLeft.color.lerp(this.targetLightLeft, colorLerp);
    this.accentFillRight.color.lerp(this.targetLightRight, colorLerp);
    this.hemiLight.groundColor.lerp(this.targetHemiGround, colorLerp);

    // Harmonize the two main sweeping silk ribbons subtly with the active variety's color story
    if (this.ribbons.length >= 2) {
      this.ribbons[0].material.color.lerp(this.targetLightLeft, colorLerp * 0.55);
      this.ribbons[1].material.color.lerp(this.targetLightLeft, colorLerp * 0.55);
    }

    // Smooth user 360° orbit damping
    this.userRotY = dampValue(this.userRotY, this.targetUserRotY, 8, clampedDt);
    this.userRotX = dampValue(this.userRotX, this.targetUserRotX, 8, clampedDt);

    if (this.callbacks.onRotationChange) {
      const deg = Math.round((((this.userRotY * 180) / Math.PI) % 360 + 360) % 360);
      if (Math.abs(deg - this.lastReportedDeg) >= 2) {
        this.lastReportedDeg = deg;
        this.callbacks.onRotationChange(deg);
      }
    }

    // Smoothly interpolate all 4 composite product packs + dual 3-pack/12-pack hero composition
    const dual = computeDualPackOffsets(
      this.state.activePackSize,
      this.state.exploded,
      this.isCompactViewport,
    );
    const lambda = this.state.exploded ? 8.4 : 6.2;
    this.packs.forEach((rig, idx) => {
      const slot = slots[idx];
      const hoverFloat = this.prefersReducedMotion
        ? 0
        : Math.sin(t * 1.15 + idx * 1.35) * (slot.isHero ? 0.055 : 0.04);

      rig.root.position.x = dampValue(rig.root.position.x, slot.x, lambda, clampedDt);
      rig.root.position.y = dampValue(rig.root.position.y, slot.y + hoverFloat, lambda, clampedDt);
      rig.root.position.z = dampValue(rig.root.position.z, slot.z, lambda, clampedDt);

      rig.root.rotation.x = dampValue(rig.root.rotation.x, slot.rotX, lambda, clampedDt);
      rig.root.rotation.y = dampValue(rig.root.rotation.y, slot.rotY, lambda, clampedDt);
      rig.root.rotation.z = dampValue(rig.root.rotation.z, slot.rotZ, lambda, clampedDt);

      const nextScale = dampValue(rig.root.scale.x, slot.scale, lambda, clampedDt);
      rig.root.scale.setScalar(nextScale);

      // Apply user 360° drag rotation and paired phone tilt exclusively to active hero pack
      const targetOrbitY = slot.isHero ? this.userRotY + this.remoteTiltY : 0;
      const targetOrbitX = slot.isHero
        ? clampRotationX(this.userRotX + this.remoteTiltX)
        : 0;
      const targetOrbitZ = slot.isHero ? this.remoteTiltZ : 0;
      rig.orbitGroup.rotation.y = dampValue(rig.orbitGroup.rotation.y, targetOrbitY, 10, clampedDt);
      rig.orbitGroup.rotation.x = dampValue(rig.orbitGroup.rotation.x, targetOrbitX, 10, clampedDt);
      rig.orbitGroup.rotation.z = dampValue(rig.orbitGroup.rotation.z, targetOrbitZ, 10, clampedDt);

      // Smoothly morph all 4 cascading varieties between sleek 3-Pack and tall retail 12-Pack cartons
      const p3 = dual.pack3;
      const p12 = dual.pack12;

      const s3 = dampValue(rig.pack3Group.scale.x, p3.scale, 14.0, clampedDt);
      rig.pack3Group.scale.setScalar(Math.max(0.001, s3));
      rig.pack3Group.visible = s3 > 0.03;
      rig.pack3Group.position.x = dampValue(rig.pack3Group.position.x, p3.x, 10.5, clampedDt);
      rig.pack3Group.position.y = dampValue(rig.pack3Group.position.y, p3.y, 10.5, clampedDt);
      rig.pack3Group.position.z = dampValue(rig.pack3Group.position.z, p3.z, 10.5, clampedDt);
      rig.pack3Group.rotation.x = dampValue(rig.pack3Group.rotation.x, p3.rotX, 10.5, clampedDt);
      rig.pack3Group.rotation.y = dampValue(rig.pack3Group.rotation.y, p3.rotY, 10.5, clampedDt);
      rig.pack3Group.rotation.z = dampValue(rig.pack3Group.rotation.z, p3.rotZ, 10.5, clampedDt);

      const s12 = dampValue(rig.pack12Group.scale.x, p12.scale, 14.0, clampedDt);
      rig.pack12Group.scale.setScalar(Math.max(0.001, s12));
      rig.pack12Group.visible = s12 > 0.03;
      rig.pack12Group.position.x = dampValue(rig.pack12Group.position.x, p12.x, 10.5, clampedDt);
      rig.pack12Group.position.y = dampValue(rig.pack12Group.position.y, p12.y, 10.5, clampedDt);
      rig.pack12Group.position.z = dampValue(rig.pack12Group.position.z, p12.z, 10.5, clampedDt);
      rig.pack12Group.rotation.x = dampValue(rig.pack12Group.rotation.x, p12.rotX, 10.5, clampedDt);
      rig.pack12Group.rotation.y = dampValue(rig.pack12Group.rotation.y, p12.rotY, 10.5, clampedDt);
      rig.pack12Group.rotation.z = dampValue(rig.pack12Group.rotation.z, p12.rotZ, 10.5, clampedDt);

      const lidLambda = slot.isHero ? 12.5 : 24.0;
      rig.currentLid3Angle = dampValue(
        rig.currentLid3Angle,
        slot.isHero ? p3.lidOpenAngle : 0,
        lidLambda,
        clampedDt,
      );
      if (!slot.isHero && rig.currentLid3Angle < 0.025) rig.currentLid3Angle = 0;

      rig.currentLid12Angle = dampValue(
        rig.currentLid12Angle,
        slot.isHero ? p12.lidOpenAngle : 0,
        lidLambda,
        clampedDt,
      );
      if (!slot.isHero && rig.currentLid12Angle < 0.025) rig.currentLid12Angle = 0;

      rig.currentFoilSpread = dampValue(rig.currentFoilSpread, slot.foilSpread, 5.8, clampedDt);
      this.applyRigArticulation(rig, idx, slot.isHero, t);
    });

    // Camera zoom, layout framing, and gentle parallax
    const camTarget = computeCameraTarget(
      this.state.zoomed,
      this.state.exploded,
      this.state.layoutMode,
      this.isCompactViewport,
    );
    const parallaxScale = this.isCompactViewport ? 0.08 : 0.24;
    const targetCamX = camTarget.x + this.pointerParallaxX * parallaxScale;
    const targetCamY = camTarget.y + this.pointerParallaxY * (parallaxScale * 0.65);

    this.camera.position.x = dampValue(this.camera.position.x, targetCamX, 4.5, clampedDt);
    this.camera.position.y = dampValue(this.camera.position.y, targetCamY, 4.5, clampedDt);
    this.camera.position.z = dampValue(this.camera.position.z, camTarget.z, 5.0, clampedDt);

    const nextFov = dampValue(this.camera.fov, camTarget.fov, 5.0, clampedDt);
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    this.currentLookX = dampValue(this.currentLookX, camTarget.lookX, 5.0, clampedDt);
    this.currentLookY = dampValue(this.currentLookY, camTarget.lookY, 5.0, clampedDt);
    this.camera.lookAt(this.currentLookX, this.currentLookY, 0);

    // Hide foreground glass droplets on compact mobile so the center pack is 100% crisp
    this.glassArcs.forEach((arc) => {
      arc.visible = !this.isCompactViewport;
    });

    // Animate silk ribbons
    this.animateRibbons(t);

    // Animate organic frosted glass droplets with subtle breath & cursor parallax
    this.glassArcs.forEach((droplet, idx) => {
      const baseX = (droplet.userData.baseX as number | undefined) ?? droplet.position.x;
      const baseY = (droplet.userData.baseY as number | undefined) ?? droplet.position.y;
      const floatY = this.prefersReducedMotion ? 0 : Math.sin(t * 0.72 + idx * 1.4) * 0.09;
      droplet.position.x = dampValue(
        droplet.position.x,
        baseX + this.pointerParallaxX * (idx === 3 ? 0.2 : 0.12),
        4.2,
        clampedDt,
      );
      droplet.position.y = dampValue(
        droplet.position.y,
        baseY + floatY + this.pointerParallaxY * 0.08,
        4.2,
        clampedDt,
      );
    });

    // Animate floating iridescent champagne pearls
    for (let i = 0; i < this.pearlSeeds.length; i++) {
      const seed = this.pearlSeeds[i];
      const dy = this.prefersReducedMotion
        ? 0
        : Math.sin(t * seed.speed + seed.phase) * 0.14;
      const dx = this.prefersReducedMotion
        ? 0
        : Math.cos(t * seed.speed * 0.7 + seed.phase) * 0.07;
      _dummyObj.position.set(seed.x + dx, seed.y + dy, seed.z);
      _dummyObj.scale.setScalar(seed.scale);
      _dummyObj.updateMatrix();
      this.pearlsMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    this.pearlsMesh.instanceMatrix.needsUpdate = true;

    // Step interactive gold & ruby particle dust field
    if (this.dustPoints && this.dustMaterial) {
      if (this.pointerFieldTimeout > 0) {
        this.pointerFieldTimeout = Math.max(0, this.pointerFieldTimeout - clampedDt);
        if (this.pointerFieldTimeout === 0) {
          this.pointerFieldActive = false;
        }
      }
      this.pointerWorldVelX *= Math.exp(-8 * clampedDt);
      this.pointerWorldVelY *= Math.exp(-8 * clampedDt);

      stepParticleField(
        this.dustSeeds,
        {
          active: this.pointerFieldActive,
          worldX: this.pointerWorldX,
          worldY: this.pointerWorldY,
          velX: this.pointerWorldVelX,
          velY: this.pointerWorldVelY,
        },
        t,
        clampedDt,
        this.prefersReducedMotion,
      );

      for (let i = 0; i < this.dustSeeds.length; i++) {
        const p = this.dustSeeds[i];
        this.dustPositions[i * 3] = p.x;
        this.dustPositions[i * 3 + 1] = p.y;
        this.dustPositions[i * 3 + 2] = p.z;
        this.dustGlows[i] = p.glow;
      }
      (this.dustPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.dustPoints.geometry.attributes.aGlow as THREE.BufferAttribute).needsUpdate = true;
      this.dustMaterial.uniforms.uTime.value = t;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 85);
        }
      };
      this.frameId = window.setTimeout(poll, 8);
    } else {
      this.frameId = window.setTimeout(cb, 95);
    }
  }

  private startLoop(): void {
    this.lastTickMs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;
      this.step(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  }

  private onPointerDown(e: PointerEvent): void {
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
    this.updatePointerWorldPosition(e.clientX, e.clientY);
  }

  private onPointerMove(e: PointerEvent): void {
    this.updatePointerWorldPosition(e.clientX, e.clientY);

    if (!this.isDragging) return;

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (
      Math.abs(e.clientX - this.dragStartX) > 6 ||
      Math.abs(e.clientY - this.dragStartY) > 6
    ) {
      this.dragMoved = true;
    }

    this.targetUserRotY += dx * 0.0085;
    this.targetUserRotX = clampRotationX(this.targetUserRotX + dy * 0.0055);
  }

  private onTouchMove(e: TouchEvent): void {
    const touch = e.touches[0];
    if (!touch) return;
    this.updatePointerWorldPosition(touch.clientX, touch.clientY);
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.renderer.domElement.style.cursor = 'grab';

    // If user clicked cleanly without dragging, raycast to allow selecting any 3D pack directly
    if (!this.dragMoved) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointerNdc, this.camera);
        const hits = _raycaster.intersectObjects(this.interactables, false);
        const visibleHit = hits.find((h) => h.object.parent?.visible !== false);
        if (visibleHit) {
          const hitId = visibleHit.object.userData.varietyId as VarietyId | undefined;
          const hitPackSize = visibleHit.object.userData.packSize as PackSize | undefined;
          if (hitId && hitId !== this.state.activeVariety) {
            this.callbacks.onSelectVariety(hitId);
          } else if (
            hitId === this.state.activeVariety &&
            hitPackSize &&
            hitPackSize !== this.state.activePackSize
          ) {
            this.callbacks.onSelectPackSize?.(hitPackSize);
          }
        }
      }
    }
  }

  private onResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.isCompactViewport = width < 900 || width / height < 0.95;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    const pr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(pr);
    if (this.dustMaterial) {
      this.dustMaterial.uniforms.uPixelRatio.value = pr;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResizeBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    dom.removeEventListener('touchmove', this.handleTouchMoveBound);
    dom.removeEventListener('webglcontextlost', this.handleContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.packs.forEach((p) => p.textures.dispose());
    this.ribbons.forEach((r) => {
      r.mesh.geometry.dispose();
      r.material.dispose();
    });
    this.glassArcs.forEach((group) => {
      group.traverse((child) => {
        if (
          child instanceof THREE.Mesh ||
          child instanceof THREE.LineSegments ||
          child instanceof THREE.Line
        ) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      });
    });
    this.sharedGeometries.forEach((g) => g.dispose());
    this.sharedMaterials.forEach((m) => m.dispose());
    this.sharedTextures.forEach((t) => t.dispose());
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
