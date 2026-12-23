import * as THREE from 'three';

/**
 * Shared procedural canvas textures for organic animal coats, plumage, and rural garments.
 * Headless-safe: returns null when `document` is unavailable (Node verification scripts).
 */

type CoatPatternKind =
  | 'kudu'
  | 'impala'
  | 'bushbuck'
  | 'guineafowl'
  | 'cattleTan'
  | 'cattleBrown'
  | 'goatCream'
  | 'goatBrown'
  | 'dogBrown'
  | 'dogDark'
  | 'chickenGold'
  | 'chickenCream'
  | 'chitenje'
  | 'fabricWeave'
  | 'furRoughness';

const textureCache = new Map<string, THREE.CanvasTexture | null>();

function hashNoise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function drawFurStrokes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rng: () => number,
  lightColor: string,
  darkColor: string,
  count: number,
  lenMin: number,
  lenMax: number,
  alpha: number,
  horizontal = false,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = lenMin + rng() * (lenMax - lenMin);
    ctx.strokeStyle = rng() > 0.48 ? lightColor : darkColor;
    ctx.lineWidth = 0.8 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (horizontal) {
      ctx.lineTo(x + len, y + (rng() - 0.5) * 2.2);
    } else {
      ctx.lineTo(x + (rng() - 0.5) * 2.2, y + len);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function paintPattern(kind: CoatPatternKind, ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = hashNoise(kind.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 77));

  if (kind === 'furRoughness') {
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 650; i++) {
      const v = Math.floor(175 + rng() * 68);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 4, 2 + rng() * 6);
    }
    return;
  }

  if (kind === 'kudu') {
    // Rich grey-brown coat with darker dorsal ridge, paler belly, and crisp vertical white stripes
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#5a4e42');
    grad.addColorStop(0.22, '#7d6e60');
    grad.addColorStop(0.72, '#8b7b6c');
    grad.addColorStop(1, '#cfc3b0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    drawFurStrokes(ctx, w, h, rng, '#a69684', '#4d4136', 900, 3, 9, 0.28, false);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#efe7d8';
    for (const u of [0.22, 0.31, 0.4, 0.49, 0.58, 0.67, 0.76]) {
      const bx = u * w;
      ctx.lineWidth = 2.2 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.14);
      ctx.quadraticCurveTo(bx + (rng() - 0.5) * 6, h * 0.46, bx + (rng() - 0.5) * 5, h * 0.78);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (kind === 'impala') {
    // Classic three-tone impala coat: chestnut saddle, golden-tan flank, cream belly
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#8f4720');
    grad.addColorStop(0.32, '#ba6d39');
    grad.addColorStop(0.6, '#d39a5d');
    grad.addColorStop(0.74, '#ede2d0');
    grad.addColorStop(1, '#f4ede1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    drawFurStrokes(ctx, w, h, rng, '#e2b580', '#703516', 850, 3, 8, 0.26, true);
    return;
  }

  if (kind === 'bushbuck') {
    // Deep mahogany coat with subtle pale vertical stripes & speckled haunch spots
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#4a2916');
    grad.addColorStop(0.55, '#6e4024');
    grad.addColorStop(1, '#a98562');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    drawFurStrokes(ctx, w, h, rng, '#915c38', '#331b0e', 800, 3, 8, 0.28, false);
    ctx.save();
    ctx.fillStyle = '#efe3cf';
    ctx.globalAlpha = 0.68;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.ellipse(w * (0.2 + rng() * 0.68), h * (0.42 + rng() * 0.42), 2.2 + rng() * 2.0, 1.6 + rng() * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (kind === 'guineafowl') {
    // Slate-charcoal plumage dotted with bright crisp white pearl speckles
    ctx.fillStyle = '#25303d';
    ctx.fillRect(0, 0, w, h);
    drawFurStrokes(ctx, w, h, rng, '#3c4d60', '#161d26', 450, 4, 10, 0.35, true);
    ctx.fillStyle = '#eef2f6';
    for (let y = 6; y < h; y += 10) {
      const offset = (Math.floor(y / 10) % 2) * 5;
      for (let x = offset + 3; x < w; x += 10) {
        const jx = x + (rng() - 0.5) * 2.4;
        const jy = y + (rng() - 0.5) * 2.0;
        const r = 1.6 + rng() * 1.3;
        ctx.beginPath();
        ctx.arc(jx, jy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (kind === 'cattleTan' || kind === 'cattleBrown') {
    const base = kind === 'cattleTan' ? '#cbb08a' : '#8b623f';
    const patch = kind === 'cattleTan' ? '#7a5232' : '#dfd0ba';
    const light = kind === 'cattleTan' ? '#e5d4ba' : '#a87d56';
    const dark = kind === 'cattleTan' ? '#5c3c24' : '#4a321f';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // Natural Nguni/Zebu irregular hide patches
    ctx.save();
    ctx.fillStyle = patch;
    ctx.globalAlpha = 0.78;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 14 + rng() * 24, 10 + rng() * 18, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawFurStrokes(ctx, w, h, rng, light, dark, 1100, 3, 8, 0.24, false);
    return;
  }

  if (kind === 'goatCream' || kind === 'goatBrown') {
    const base = kind === 'goatCream' ? '#dfd3bc' : '#7b6d5c';
    const saddle = kind === 'goatCream' ? '#6e5844' : '#3e352b';
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, saddle);
    grad.addColorStop(0.28, base);
    grad.addColorStop(1, kind === 'goatCream' ? '#ece3d2' : '#9c8e7c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    drawFurStrokes(ctx, w, h, rng, '#f1e9da', '#4c3f34', 950, 3, 10, 0.26, false);
    return;
  }

  if (kind === 'dogBrown' || kind === 'dogDark') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (kind === 'dogBrown') {
      grad.addColorStop(0, '#5a3a24');
      grad.addColorStop(0.45, '#8a5d3b');
      grad.addColorStop(1, '#c8a67d');
    } else {
      grad.addColorStop(0, '#2a221c');
      grad.addColorStop(0.55, '#4b3d32');
      grad.addColorStop(1, '#8c7258');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    drawFurStrokes(ctx, w, h, rng, kind === 'dogBrown' ? '#cfa87a' : '#76614d', '#241c16', 1000, 3, 8, 0.3, true);
    return;
  }

  if (kind === 'chickenGold' || kind === 'chickenCream') {
    const base = kind === 'chickenGold' ? '#b8763e' : '#e0d6c2';
    const accent = kind === 'chickenGold' ? '#6e3717' : '#a8967d';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    for (let y = 0; y < h; y += 9) {
      for (let x = ((y / 9) % 2) * 6; x < w; x += 12) {
        ctx.fillStyle = rng() > 0.38 ? accent : base;
        ctx.globalAlpha = 0.28 + rng() * 0.22;
        ctx.beginPath();
        ctx.ellipse(x, y, 5.5, 4.2, 0, 0, Math.PI);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (kind === 'chitenje') {
    ctx.fillStyle = '#c84b2a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3;
    for (let y = 8; y < h; y += 24) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        ctx.lineTo(x, y + (Math.floor(x / 12) % 2 === 0 ? -5 : 5));
      }
      ctx.stroke();
      ctx.fillStyle = '#1b5e57';
      for (let x = 12; x < w; x += 24) {
        ctx.beginPath();
        ctx.arc(x, y + 12, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(x, y + 12, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b5e57';
      }
    }
    return;
  }

  // Subtle woven cotton fabric normal/albedo breakup
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < w; i += 3) {
    ctx.fillStyle = i % 6 === 0 ? '#000' : '#fff';
    ctx.fillRect(i, 0, 1, h);
    ctx.fillRect(0, i, w, 1);
  }
  ctx.globalAlpha = 1;
}

export function getOrganicCoatTexture(kind: CoatPatternKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (textureCache.has(kind)) return textureCache.get(kind) ?? null;

  const size = kind === 'furRoughness' ? 128 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    textureCache.set(kind, null);
    return null;
  }

  paintPattern(kind, ctx, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 2;
  if (kind !== 'furRoughness') {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  textureCache.set(kind, tex);
  return tex;
}

/** Smoothly tapers a TubeGeometry radially from baseRadius -> tipRadius along its path. */
export function buildTaperedHornGeometry(
  points: THREE.Vector3[],
  tubularSegments: number,
  radialSegments: number,
  baseRadius: number,
  tipRadius: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1.0, radialSegments, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const center = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const ringVerts = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const radius = baseRadius + (tipRadius - baseRadius) * Math.pow(t, 0.82);
    curve.getPointAt(t, center);
    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      offset.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(radius);
      pos.setXYZ(idx, center.x + offset.x, center.y + offset.y, center.z + offset.z);
    }
  }
  void frames;
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted quadruped torso along Z (nose at -Z, rump at +Z) with dorsal/ventral realism. */
export function buildSculptedQuadrupedTorso(profile: Array<{ z: number; rx: number; ryTop: number; ryBottom: number; yOffset?: number }>, radialSegs = 14): THREE.BufferGeometry {
  const rings = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings; i++) {
    const p = profile[i];
    const u = i / Math.max(1, rings - 1);
    const yOff = p.yOffset ?? 0;
    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const angle = v * Math.PI * 2;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      // angle = 0 at top (+Y), PI/2 at +X side, PI at bottom (-Y)
      const ry = cosA >= 0 ? p.ryTop : p.ryBottom;
      const x = sinA * p.rx;
      const y = cosA * ry + yOff;
      positions.push(x, y, p.z);
      uvs.push(u, Math.abs(angle - Math.PI) / Math.PI);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
