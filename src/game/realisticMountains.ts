import * as THREE from 'three';

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += smoothNoise(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.48;
    freq *= 2.08;
  }
  return sum / norm;
}

/**
 * Generates an organic layered ring of Malawi highland mountain ranges inspired by
 * the Mulanje Massif, Nyika Plateau, and Rift Valley escarpments.
 * Zero ConeGeometry / pyramid shapes.
 */
function buildMountainRingMesh(opts: {
  name: string;
  innerRadius: number;
  outerRadius: number;
  centerZ: number;
  radialSegments: number;
  angularSegments: number;
  maxHeight: number;
  seedOffset: number;
  baseColorHex: number;
  rockColorHex: number;
  topColorHex: number;
  roughness: number;
  fog?: boolean;
}): THREE.Mesh {
  const {
    name,
    innerRadius,
    outerRadius,
    centerZ,
    radialSegments,
    angularSegments,
    maxHeight,
    seedOffset,
    baseColorHex,
    rockColorHex,
    topColorHex,
    roughness,
  } = opts;

  const verts: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(baseColorHex);
  const cRock = new THREE.Color(rockColorHex);
  const cTop = new THREE.Color(topColorHex);
  const cTmp = new THREE.Color();

  for (let ia = 0; ia <= angularSegments; ia++) {
    const u = ia / angularSegments;
    const angle = u * Math.PI * 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Broad macro massif envelope (creates sweeping ranges & natural rift valleys, not uniform cones)
    const macroRange =
      0.32 +
      0.34 * (0.5 + 0.5 * Math.sin(angle * 3.0 + seedOffset)) +
      0.22 * (0.5 + 0.5 * Math.cos(angle * 5.0 - seedOffset * 1.4)) +
      0.16 * (0.5 + 0.5 * Math.sin(angle * 9.0 + seedOffset * 2.1));

    // Subtle valley opening toward Lake Malawi bay east side (angle ~ 0..-0.5) so horizon feels coastal & airy
    const eastGap = Math.exp(-Math.pow((Math.sin(angle * 0.5 + 0.14)), 2) * 14) * 0.42;
    const rangeScale = Math.max(0.18, macroRange - eastGap);

    for (let ir = 0; ir <= radialSegments; ir++) {
      const v = ir / radialSegments; // 0 = inner foot, 1 = outer flank
      const rad = innerRadius + (outerRadius - innerRadius) * v;
      const wx = cosA * rad;
      const wz = centerZ + sinA * rad;

      // Cross-section profile: gentle foothill skirt -> steep craggy escarpment -> Mulanje-style rounded/tabletop massif -> gentle backslope
      const bell = Math.sin(v * Math.PI);
      const ridgeProfile = Math.pow(Math.max(0, bell), 0.78);
      // Soft tabletop capping mimics flat-topped granite plateaus like Mulanje & Nyika
      const plateauCap = Math.min(ridgeProfile, 0.76 + (ridgeProfile - 0.76) * 0.32);

      // Multi-octave crags and shoulder spurs
      const nCoarse = fbm(wx * 0.0021 + seedOffset, wz * 0.0021 - seedOffset, 4);
      const nDetail = fbm(wx * 0.0068 - seedOffset * 2, wz * 0.0068 + seedOffset, 3);
      const ridged = 1 - Math.abs(nDetail * 2 - 1);

      // Terraced cliff benching
      const rawH = plateauCap * rangeScale * (0.52 + 0.58 * nCoarse + 0.18 * ridged) * maxHeight;
      const stepped = rawH + Math.sin(rawH * 0.085) * 2.4 * Math.min(1, rawH / 40);
      const wy = v === 0 || v === 1 ? -14 : Math.max(-8, stepped - 10);

      verts.push(wx, wy, wz);
      uvs.push(u * 18, v * 3);

      // Natural elevation + slope color blending (wooded foothills -> warm granite cliffs -> plateau grassland)
      const hNorm = THREE.MathUtils.clamp(wy / maxHeight, 0, 1);
      if (hNorm < 0.34) {
        cTmp.copy(cBase).lerp(cRock, hNorm / 0.34 * 0.55);
      } else if (hNorm < 0.72) {
        cTmp.copy(cRock).lerp(cTop, ((hNorm - 0.34) / 0.38) * 0.45);
      } else {
        cTmp.copy(cRock).lerp(cTop, 0.45 + ((hNorm - 0.72) / 0.28) * 0.55);
      }
      // Subtle sun-side warmth variation across ridges
      const ridgeTint = 0.9 + nDetail * 0.18;
      colors.push(
        Math.min(1, cTmp.r * ridgeTint),
        Math.min(1, cTmp.g * ridgeTint),
        Math.min(1, cTmp.b * ridgeTint),
      );
    }
  }

  const rowLen = radialSegments + 1;
  for (let ia = 0; ia < angularSegments; ia++) {
    for (let ir = 0; ir < radialSegments; ir++) {
      const a = ia * rowLen + ir;
      const b = a + 1;
      const c = (ia + 1) * rowLen + ir;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness: 0.02,
    flatShading: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Adds a realistic two-tier panoramic Malawi highland mountain range around the horizon,
 * replacing the old cone/pyramid InstancedMesh ring.
 */
export function buildRealisticMalawiMountainHorizon(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'malawi-realistic-mountain-horizon';

  // Inner rugged escarpment massif (granite rock faces, wooded miombo bases, plateau tops)
  const nearRange = buildMountainRingMesh({
    name: 'malawi-rift-escarpment-near',
    innerRadius: 1180,
    outerRadius: 1680,
    centerZ: -100,
    radialSegments: 10,
    angularSegments: 112,
    maxHeight: 215,
    seedOffset: 1.7,
    baseColorHex: 0x3b583d, // Dense Miombo highland woodland base
    rockColorHex: 0x6b7278, // Weathered granite cliff
    topColorHex: 0x5c754d,  // Nyika/Mulanje montane plateau grass & cedar scrub
    roughness: 0.94,
  });

  // Instanced distant highland forest canopy belt hugging the lower/mid slopes of the near escarpment (1 draw call)
  const posAttr = nearRange.geometry.attributes.position as THREE.BufferAttribute;
  const treeSpots: Array<{ x: number; y: number; z: number; s: number; tone: number }> = [];
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wy = posAttr.getY(i);
    const wz = posAttr.getZ(i);
    if (wy < 6 || wy > 98) continue;
    // Skip Lake Malawi east gap slightly
    const h = hash2(wx * 0.13, wz * 0.13);
    if (h < 0.18) continue;
    treeSpots.push({
      x: wx + (hash2(wx, wz + 11) - 0.5) * 24,
      y: wy - 2.2,
      z: wz + (hash2(wx + 19, wz) - 0.5) * 24,
      s: 9.5 + hash2(wx + 3, wz + 7) * 14.0,
      tone: Math.floor(h * 4) % 4,
    });
  }
  if (treeSpots.length > 0) {
    const crownGeo = new THREE.IcosahedronGeometry(1.0, 0);
    crownGeo.scale(1.25, 0.72, 1.2);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.01,
    });
    const forestBelt = new THREE.InstancedMesh(crownGeo, crownMat, treeSpots.length);
    forestBelt.name = 'malawi-horizon-mountain-forest';
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const palette = [0x2d4e34, 0x3b603d, 0x486942, 0x566d3e];
    for (let i = 0; i < treeSpots.length; i++) {
      const ts = treeSpots[i];
      dummy.position.set(ts.x, ts.y, ts.z);
      dummy.rotation.set(0, (i * 2.39996) % (Math.PI * 2), 0);
      dummy.scale.set(ts.s, ts.s * (0.72 + (i % 3) * 0.16), ts.s);
      dummy.updateMatrix();
      forestBelt.setMatrixAt(i, dummy.matrix);
      col.setHex(palette[ts.tone]);
      forestBelt.setColorAt(i, col);
    }
    forestBelt.instanceMatrix.needsUpdate = true;
    if (forestBelt.instanceColor) forestBelt.instanceColor.needsUpdate = true;
    forestBelt.computeBoundingSphere();
    forestBelt.frustumCulled = false;
    group.add(forestBelt);
  }

  // Outer distant hazy blue-slate massif silhouette for epic atmospheric depth
  const farRange = buildMountainRingMesh({
    name: 'malawi-rift-escarpment-far',
    innerRadius: 1580,
    outerRadius: 2180,
    centerZ: -100,
    radialSegments: 7,
    angularSegments: 96,
    maxHeight: 285,
    seedOffset: 5.3,
    baseColorHex: 0x4b6a82,
    rockColorHex: 0x5c7d99,
    topColorHex: 0x7694b0,
    roughness: 0.96,
  });

  group.add(nearRange, farRange);
  return group;
}
