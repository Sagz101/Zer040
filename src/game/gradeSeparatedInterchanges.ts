import * as THREE from 'three';
import type { StaticCollider } from './models';
import { hillsLoopX, roadCenterX, lakeshoreLoopX } from './worldData';
import { eastbankRouteX, railwayTrackX, westernFreightX } from './cityNetwork';

interface RampPath {
  name: string;
  points: THREE.Vector3[];
  width: number;
  deck: boolean;
}

function makeRoadRibbon(curve: THREE.Curve<THREE.Vector3>, width: number, segments = 96): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    positions.push(point.x - side.x * width * 0.5, point.y, point.z - side.z * width * 0.5);
    positions.push(point.x + side.x * width * 0.5, point.y, point.z + side.z * width * 0.5);
    uvs.push(0, t * 18, 1, t * 18);
    if (i < segments) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function isCrossingGroundCorridor(x: number, z: number): boolean {
  return (
    Math.abs(x - roadCenterX(z)) < 14.5 ||
    Math.abs(x - hillsLoopX(z)) < 10.5 ||
    Math.abs(x - westernFreightX(z)) < 11.5 ||
    Math.abs(x - eastbankRouteX(z)) < 11.0 ||
    Math.abs(x - lakeshoreLoopX(z)) < 10.0 ||
    Math.abs(x - railwayTrackX(z)) < 6.0
  );
}

function addCurveRails(parent: THREE.Group, curve: THREE.Curve<THREE.Vector3>, width: number, material: THREE.Material): void {
  const samples = 72;
  const railGeo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const indices: number[] = [];
  for (const sideSign of [-1, 1]) {
    const offsetStart = positions.length / 3;
    const isOpen: boolean[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
      const x = p.x + side.x * width * 0.5 * sideSign;
      const z = p.z + side.z * width * 0.5 * sideSign;
      positions.push(x, p.y + 0.95, z, x, p.y + 1.12, z);
      isOpen.push(p.y < 1.2 && isCrossingGroundCorridor(x, z));
    }
    for (let i = 0; i < samples; i++) {
      if (isOpen[i] || isOpen[i + 1]) continue;
      const b = offsetStart + i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  railGeo.setIndex(indices);
  railGeo.computeVertexNormals();
  const rails = new THREE.Mesh(railGeo, material);
  rails.castShadow = true;
  rails.receiveShadow = true;
  parent.add(rails);

  const posts: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const postGeo = new THREE.BoxGeometry(0.18, 1.08, 0.18);
  for (const sideSign of [-1, 1]) {
    for (let i = 0; i <= samples; i += 6) {
      const t = i / samples;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
      const px = p.x + side.x * (width * 0.5 - 0.18) * sideSign;
      const pz = p.z + side.z * (width * 0.5 - 0.18) * sideSign;
      if (p.y < 1.2 && isCrossingGroundCorridor(px, pz)) continue;
      dummy.position.set(px, p.y + 0.55, pz);
      dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
      dummy.updateMatrix();
      posts.push(dummy.matrix.clone());
    }
  }
  const postInst = new THREE.InstancedMesh(postGeo, material, posts.length);
  posts.forEach((matrix, index) => postInst.setMatrixAt(index, matrix));
  postInst.instanceMatrix.needsUpdate = true;
  postInst.castShadow = true;
  parent.add(postInst);
}

function addLaneDashes(parent: THREE.Group, curve: THREE.Curve<THREE.Vector3>, material: THREE.Material): void {
  const dashGeo = new THREE.BoxGeometry(0.14, 0.035, 3.2);
  const dummy = new THREE.Object3D();
  const dashes: THREE.Matrix4[] = [];
  for (let t = 0.055; t < 0.96; t += 0.075) {
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    dummy.position.set(p.x, p.y + 0.055, p.z);
    dummy.rotation.y = Math.atan2(tangent.x, tangent.z);
    dummy.updateMatrix();
    dashes.push(dummy.matrix.clone());
  }
  const inst = new THREE.InstancedMesh(dashGeo, material, dashes.length);
  dashes.forEach((matrix, index) => inst.setMatrixAt(index, matrix));
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
}

/**
 * Grade-separated flyovers at the Northern Gateway and Capital Centre.
 * The ramps are continuous Bezier-like Catmull-Rom road ribbons with guardrails,
 * piers, lane dashes and approach lighting. They are kept clear of existing
 * junction islands and do not alter the established ground-road graph.
 */
export function addLilongweGradeSeparatedInterchanges(
  parent: THREE.Group,
  roadMaterial: THREE.Material,
  staticColliders: StaticCollider[],
): void {
  const group = new THREE.Group();
  group.name = 'lilongwe-grade-separated-interchanges';
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x707b82, roughness: 0.86, side: THREE.DoubleSide });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x354650, roughness: 0.42, metalness: 0.74 });
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x9aa3a5, roughness: 0.9 });
  const markingMat = new THREE.MeshBasicMaterial({ color: 0xf5f2e8 });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf3c35f });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe2ad, emissive: 0xffb85a, emissiveIntensity: 1.8 });

  const flyovers: RampPath[] = [
    {
      name: 'northern-gateway-flyover',
      width: 15.5,
      deck: true,
      points: [
        new THREE.Vector3(-102, 0.12, 45),
        new THREE.Vector3(-84, 0.72, 45),
        new THREE.Vector3(-68, 3.65, 45),
        new THREE.Vector3(-56, 4.75, 45),
        new THREE.Vector3(-32, 5.15, 45),
        new THREE.Vector3(0, 5.35, 45),
        new THREE.Vector3(32, 5.0, 45),
        new THREE.Vector3(58, 2.35, 45),
        new THREE.Vector3(82, 0.55, 45),
        new THREE.Vector3(102, 0.12, 45),
      ],
    },
    {
      name: 'capital-centre-flyover',
      width: 14.5,
      deck: true,
      points: [
        new THREE.Vector3(-96, 0.12, 185),
        new THREE.Vector3(-74, 0.5, 185),
        new THREE.Vector3(-50, 2.25, 185),
        new THREE.Vector3(-24, 4.65, 185),
        new THREE.Vector3(0, 4.95, 185),
        new THREE.Vector3(22, 4.65, 185),
        new THREE.Vector3(46, 2.25, 185),
        new THREE.Vector3(68, 0.5, 185),
        new THREE.Vector3(88, 0.12, 185),
      ],
    },
  ];

  for (const flyover of flyovers) {
    const curve = new THREE.CatmullRomCurve3(flyover.points, false, 'catmullrom', 0.12);
    const deck = new THREE.Mesh(makeRoadRibbon(curve, flyover.width, 120), roadMaterial);
    deck.name = flyover.name;
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    const soffit = new THREE.Mesh(makeRoadRibbon(curve, flyover.width + 0.8, 120), deckMat);
    soffit.position.y -= 0.42;
    soffit.castShadow = true;
    group.add(soffit);

    addCurveRails(group, curve, flyover.width, steelMat);
    addLaneDashes(group, curve, markingMat);

    // Guardrail collision volumes follow the deck's vertical profile. Where the
    // ramp slopes upward as an embankment (0.65m <= deck < 3.1m), concrete side
    // retaining walls prevent ground vehicles from passing sideways through the ramp.
    for (const sideSign of [-1, 1]) {
      for (let i = 0; i < 28; i++) {
        const t0 = i / 28;
        const t1 = (i + 1) / 28;
        const p0 = curve.getPointAt(t0);
        const p1 = curve.getPointAt(t1);
        const tangent = curve.getTangentAt((t0 + t1) * 0.5).normalize();
        const lateral = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
        const x = (p0.x + p1.x) * 0.5 + lateral.x * (flyover.width * 0.5) * sideSign;
        const z = (p0.z + p1.z) * 0.5 + lateral.z * (flyover.width * 0.5) * sideSign;
        const segmentLength = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        const deckY = Math.min(p0.y, p1.y);
        const avgDeckY = (p0.y + p1.y) * 0.5;
        const segMidX = (p0.x + p1.x) * 0.5;
        const segMidZ = (p0.z + p1.z) * 0.5;
        const crossesGroundCorridor = isCrossingGroundCorridor(segMidX, segMidZ);
        const isRampEmbankment = avgDeckY >= 0.65 && avgDeckY < 3.1 && !crossesGroundCorridor;
        if (isRampEmbankment) {
          const wallHeight = Math.max(0.5, avgDeckY - 0.12);
          const wall = new THREE.Mesh(
            new THREE.BoxGeometry(segmentLength + 0.25, wallHeight, 0.34),
            pierMat,
          );
          wall.position.set(x, wallHeight * 0.5, z);
          wall.castShadow = true;
          wall.receiveShadow = true;
          group.add(wall);
        }
        // Leave level crossings open where surface avenues or the railway cross low flyover approaches.
        if (crossesGroundCorridor && avgDeckY < 1.2) continue;
        staticColliders.push({
          minX: x - segmentLength * 0.5 - 0.12,
          maxX: x + segmentLength * 0.5 + 0.12,
          minZ: z - 0.28,
          maxZ: z + 0.28,
          minY: isRampEmbankment ? 0 : deckY + 0.78,
          maxY: Math.max(p0.y, p1.y) + 1.2,
          label: flyover.name + '-guardrail',
        });
      }
    }

    // Continuous amber edge line makes the ramp profile legible at night and in rain.
    for (const side of [-1, 1]) {
      const edgePoints: THREE.Vector3[] = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const p = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        const lateral = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
        edgePoints.push(new THREE.Vector3(p.x + lateral.x * (flyover.width * 0.44) * side, p.y + 0.07, p.z + lateral.z * (flyover.width * 0.44) * side));
      }
      const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgePoints), amberMat);
      group.add(edge);
    }

    // Straddle portal bents place vertical columns on roadside gravel outside the
    // ground cross-connectors and outside the north-south M1 highway.
    const bentXs = flyover.name === 'northern-gateway-flyover' ? [-16, 16] : [-26, 24];
    const centerZ = flyover.name === 'northern-gateway-flyover' ? 45 : 185;
    for (const bx of bentXs) {
      const sample = getGradeSeparatedRoadSample(bx, centerZ);
      const deckY = sample ? sample.elevation : 4.65;
      const colHeight = Math.max(2.6, deckY - 0.45);
      for (const sideSign of [-1, 1]) {
        const colZ = centerZ + sideSign * (flyover.width * 0.5 + 1.85);
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.65, colHeight, 1.7), pierMat);
        col.position.set(bx, colHeight * 0.5, colZ);
        col.castShadow = true;
        col.receiveShadow = true;
        group.add(col);
        staticColliders.push({
          minX: bx - 0.85,
          maxX: bx + 0.85,
          minZ: colZ - 0.88,
          maxZ: colZ + 0.88,
          minY: 0,
          maxY: colHeight,
          label: flyover.name + '-support-pier',
        });
      }
      const crossBeam = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.72, flyover.width + 5.6),
        deckMat,
      );
      crossBeam.position.set(bx, deckY - 0.48, centerZ);
      crossBeam.castShadow = true;
      group.add(crossBeam);
    }

    // Approach lamps on both sides at the transition to the elevated deck.
    for (const t of [0.18, 0.28, 0.72, 0.82]) {
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const side = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
      for (const sign of [-1, 1]) {
        const x = p.x + side.x * (flyover.width * 0.5 + 1.2) * sign;
        const z = p.z + side.z * (flyover.width * 0.5 + 1.2) * sign;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5.6, 7), steelMat);
        pole.position.set(x, p.y + 2.8, z);
        group.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.1), steelMat);
        arm.position.set(x + 0.55, p.y + 5.45, z);
        group.add(arm);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.28), lampMat);
        lamp.position.set(x + 1.05, p.y + 5.35, z);
        group.add(lamp);
      }
    }
  }

  // Large advance direction gantries centered on M1 with posts strictly off tarmac.
  for (const [x, z, halfSpan, label] of [
    [27.91, 66, 15.2, 'Northern Gateway Flyover'],
    [0, 198, 15.2, 'Capital Centre Flyover'],
  ] as const) {
    const gantry = new THREE.Group();
    const gantryName = label.replace(/\s+/g, '-').toLowerCase() + '-gantry';
    gantry.name = gantryName;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.6, 0.32), steelMat);
    postL.position.set(-halfSpan, 3.3, 0);
    const postR = postL.clone();
    postR.position.x = halfSpan;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 0.8, 0.32, 0.32), steelMat);
    beam.position.y = 6.3;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.7, 0.14), new THREE.MeshStandardMaterial({ color: 0x14533d, roughness: 0.58 }));
    sign.position.set(0, 5.15, 0.22);
    gantry.add(postL, postR, beam, sign);
    gantry.position.set(x, 0, z);
    group.add(gantry);

    for (const px of [x - halfSpan, x + halfSpan]) {
      staticColliders.push({
        minX: px - 0.32,
        maxX: px + 0.32,
        minZ: z - 0.32,
        maxZ: z + 0.32,
        minY: 0,
        maxY: 6.6,
        label: gantryName + '-post',
      });
    }
  }

  parent.add(group);
}


export interface ElevatedRoadSample {
  roadId: 'northern-gateway-flyover' | 'capital-centre-flyover';
  elevation: number;
  width: number;
  minX: number;
  maxX: number;
  centerZ: number;
}

const ELEVATED_ROAD_PROFILES: readonly ElevatedRoadSample[] = [
  { roadId: 'northern-gateway-flyover', centerZ: 45, width: 15.5, minX: -102, maxX: 102, elevation: 0 },
  { roadId: 'capital-centre-flyover', centerZ: 185, width: 14.5, minX: -96, maxX: 88, elevation: 0 },
];

const ELEVATED_ROAD_HEIGHTS: Record<ElevatedRoadSample['roadId'], readonly (readonly [number, number])[]> = {
  'northern-gateway-flyover': [
    [-102, 0.12], [-84, 0.72], [-68, 3.65], [-56, 4.75], [-32, 5.15], [0, 5.35],
    [32, 5.0], [58, 2.35], [82, 0.55], [102, 0.12],
  ],
  'capital-centre-flyover': [
    [-96, 0.12], [-74, 0.5], [-50, 2.25], [-24, 4.65], [0, 4.95],
    [22, 4.65], [46, 2.25], [68, 0.5], [88, 0.12],
  ],
};

/** Returns the designed road-deck elevation when a point lies on a flyover. */
export function getGradeSeparatedRoadSample(x: number, z: number): ElevatedRoadSample | null {
  for (const profile of ELEVATED_ROAD_PROFILES) {
    if (x < profile.minX || x > profile.maxX || Math.abs(z - profile.centerZ) > profile.width * 0.5 + 0.8) continue;
    const points = ELEVATED_ROAD_HEIGHTS[profile.roadId];
    let segment = 0;
    while (segment < points.length - 2 && x > points[segment + 1][0]) segment++;
    const [x0, y0] = points[segment];
    const [x1, y1] = points[segment + 1];
    const t = THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1);
    const prev = points[Math.max(0, segment - 1)];
    const next = points[Math.min(points.length - 1, segment + 2)];
    const m0 = segment === 0 ? (y1 - y0) / (x1 - x0) : (y1 - prev[1]) / (x1 - prev[0]);
    const m1 = segment + 1 === points.length - 1 ? (y1 - y0) / (x1 - x0) : (next[1] - y0) / (next[0] - x0);
    const dx = x1 - x0;
    const t2 = t * t;
    const t3 = t2 * t;
    const elevation = (2 * t3 - 3 * t2 + 1) * y0
      + (t3 - 2 * t2 + t) * dx * m0
      + (-2 * t3 + 3 * t2) * y1
      + (t3 - t2) * dx * m1;
    return { ...profile, elevation };
  }
  return null;
}

/**
 * Resolves surface elevation continuously between ground roadways and flyover decks.
 * Prevents ground vehicles driving underneath an elevated span from snapping +5m up onto the deck.
 */
export function resolveGradeSeparatedSurfaceElevation(
  x: number,
  z: number,
  currentElevation: number,
  groundElevation: number,
): { elevation: number; onFlyover: boolean } {
  const sample = getGradeSeparatedRoadSample(x, z);
  if (!sample) {
    return { elevation: groundElevation, onFlyover: false };
  }
  if (sample.elevation <= 0.65 || Math.abs(currentElevation - sample.elevation) <= 1.45) {
    return { elevation: sample.elevation, onFlyover: true };
  }
  return { elevation: groundElevation, onFlyover: false };
}

/** True when a vehicle is on a deck high enough to clear ground-level objects. */
export function isAboveGroundRoadLevel(elevation: number): boolean {
  return elevation > 2.15;
}
