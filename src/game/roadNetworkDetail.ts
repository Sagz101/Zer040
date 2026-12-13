import * as THREE from 'three';
import { RIVER_BRIDGES } from './cityNetwork';
import type { StaticCollider } from './collisionPhysics';

type Mark = { x: number; y: number; z: number; yaw?: number; sx?: number; sy?: number; sz?: number };

function addInstances(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, items: Mark[]): void {
  if (!items.length) return;
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const dummy = new THREE.Object3D();
  items.forEach((item, index) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(0, item.yaw ?? 0, 0);
    dummy.scale.set(item.sx ?? 1, item.sy ?? 1, item.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function addRoundabout(
  parent: THREE.Group,
  x: number,
  z: number,
  radius: number,
  label: string,
  staticColliders: StaticCollider[],
): void {
  const group = new THREE.Group();
  group.name = label;
  const asphalt = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.48, radius, 64),
    new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: 0.88, metalness: 0.02 }),
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(x, 0.064, z);
  asphalt.receiveShadow = true;
  group.add(asphalt);

  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.47, radius * 0.5, 0.34, 48),
    new THREE.MeshStandardMaterial({ color: 0x87917c, roughness: 0.94 }),
  );
  island.position.set(x, 0.19, z);
  island.receiveShadow = true;
  group.add(island);

  const kerb = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.48, 0.28, 8, 64),
    new THREE.MeshStandardMaterial({ color: 0xd5d0c2, roughness: 0.82 }),
  );
  kerb.rotation.x = Math.PI / 2;
  kerb.position.set(x, 0.39, z);
  group.add(kerb);

  const planting = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.25, radius * 0.3, 0.12, 32),
    new THREE.MeshStandardMaterial({ color: 0x456b43, roughness: 0.96 }),
  );
  planting.position.set(x, 0.43, z);
  group.add(planting);

  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.8, 8), new THREE.MeshStandardMaterial({ color: 0x69513b }));
  trunk.position.y = 1.85;
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 9), new THREE.MeshStandardMaterial({ color: 0x47744a, roughness: 0.96 }));
  crown.position.y = 3.65;
  tree.add(trunk, crown);
  tree.position.set(x, 0.48, z);
  group.add(tree);

  // Solid raised central island collider so vehicles must circulate around the roundabout.
  const islandHalf = radius * 0.44;
  staticColliders.push({
    minX: x - islandHalf,
    maxX: x + islandHalf,
    minZ: z - islandHalf,
    maxZ: z + islandHalf,
    minY: 0,
    maxY: 3.5,
    label: 'capital-roundabout-island',
  });

  // Broken white circulatory lane dashes, tangent-aligned around the ring.
  const dashes: Mark[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = radius * 0.76;
    dashes.push({
      x: x + Math.cos(a) * r,
      y: 0.105,
      z: z + Math.sin(a) * r,
      yaw: -a,
      sx: 1.55,
      sy: 1,
      sz: 0.16,
    });
  }
  addInstances(group, new THREE.BoxGeometry(1, 0.025, 1), new THREE.MeshBasicMaterial({ color: 0xf4f1e8 }), dashes);

  // Four compact yield bars and arrows make each entry read as a junction.
  const yieldBars: Mark[] = [];
  const arrows: Mark[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const r = radius + 5.6;
    yieldBars.push({
      x: x + Math.cos(a) * r,
      y: 0.105,
      z: z + Math.sin(a) * r,
      yaw: -a,
      sx: 4.1,
      sy: 1,
      sz: 0.18,
    });
    arrows.push({
      x: x + Math.cos(a) * (radius + 9.2),
      y: 0.11,
      z: z + Math.sin(a) * (radius + 9.2),
      yaw: -a,
      sx: 1.8,
      sy: 1,
      sz: 0.28,
    });
  }
  addInstances(group, new THREE.BoxGeometry(1, 0.025, 1), new THREE.MeshBasicMaterial({ color: 0xf7f5ed }), yieldBars);
  addInstances(group, new THREE.ConeGeometry(0.55, 1.7, 3), new THREE.MeshBasicMaterial({ color: 0xe8e4d8 }), arrows);
  parent.add(group);
}

/**
 * Adds pedestrian-scale junction markings around existing roundabouts.
 */
function addRoundaboutCrossings(parent: THREE.Group, x: number, z: number, radius: number, label: string): void {
  const group = new THREE.Group();
  group.name = `${label}-zebra-crossings`;
  const white = new THREE.MeshBasicMaterial({ color: 0xf5f2e8 });
  const stop = new THREE.MeshBasicMaterial({ color: 0xf4c75e });
  const stripes: Mark[] = [];
  const stopBars: Mark[] = [];
  const tactilePads: Mark[] = [];
  for (let arm = 0; arm < 4; arm++) {
    const angle = arm * Math.PI / 2;
    const yaw = -angle;
    for (let stripe = -3; stripe <= 3; stripe++) {
      const distance = radius + 5.2 + stripe * 0.82;
      stripes.push({
        x: x + Math.cos(angle) * distance,
        y: 0.125,
        z: z + Math.sin(angle) * distance,
        yaw,
        sx: 0.58,
        sy: 1,
        sz: 8.8,
      });
    }
    const barDistance = radius + 1.65;
    stopBars.push({
      x: x + Math.cos(angle) * barDistance,
      y: 0.126,
      z: z + Math.sin(angle) * barDistance,
      yaw,
      sx: 0.28,
      sy: 1,
      sz: 8.8,
    });
    const padDistance = radius + 9.8;
    tactilePads.push({
      x: x + Math.cos(angle) * padDistance,
      y: 0.12,
      z: z + Math.sin(angle) * padDistance,
      yaw,
      sx: 1.1,
      sy: 1,
      sz: 8.8,
    });
  }
  addInstances(group, new THREE.BoxGeometry(1, 0.025, 1), white, stripes);
  addInstances(group, new THREE.BoxGeometry(1, 0.025, 1), stop, stopBars);
  addInstances(
    group,
    new THREE.BoxGeometry(1, 0.018, 1),
    new THREE.MeshStandardMaterial({ color: 0xb6a994, roughness: 0.96 }),
    tactilePads,
  );
  parent.add(group);
}

/** Raised radial splitter islands divide approach lanes cleanly along the arm centerlines. */
function addSplitterIslands(
  parent: THREE.Group,
  x: number,
  z: number,
  radius: number,
  label: string,
  staticColliders: StaticCollider[],
): void {
  const group = new THREE.Group();
  group.name = `${label}-splitter-islands`;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9b9a8d, roughness: 0.9 });
  const kerb = new THREE.MeshStandardMaterial({ color: 0xe3ded0, roughness: 0.86 });
  const planting = new THREE.MeshStandardMaterial({ color: 0x526f4a, roughness: 0.96 });
  for (let arm = 0; arm < 4; arm++) {
    const angle = arm * Math.PI / 2;
    const dist = radius + 9.2;
    const cx = x + Math.cos(angle) * dist;
    const cz = z + Math.sin(angle) * dist;
    const island = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 3.8, 3, 8), concrete);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.22, 0);
    island.add(body);
    const top = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 3.4, 3, 8), planting);
    top.rotation.x = Math.PI / 2;
    top.position.set(0, 0.39, 0);
    island.add(top);
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.82, 10), kerb);
    bollard.position.set(0, 0.78, 0);
    island.add(bollard);
    island.position.set(cx, 0, cz);
    // Align the capsule length radially along the arm axis rather than broadside across lanes.
    island.rotation.y = -angle + Math.PI / 2;
    group.add(island);

    const isEastWest = arm % 2 === 0;
    const halfX = isEastWest ? 2.45 : 0.55;
    const halfZ = isEastWest ? 0.55 : 2.45;
    staticColliders.push({
      minX: cx - halfX,
      maxX: cx + halfX,
      minZ: cz - halfZ,
      maxZ: cz + halfZ,
      minY: 0,
      maxY: 1.4,
      label: 'capital-roundabout-splitter',
    });
  }
  parent.add(group);
}

function addDirectionalSign(
  parent: THREE.Group,
  x: number,
  z: number,
  yaw: number,
  title: string,
  subtitle: string,
  staticColliders: StaticCollider[],
): void {
  const sign = new THREE.Group();
  const signName = `road-sign-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  sign.name = signName;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x66727a, metalness: 0.72, roughness: 0.42 });
  let signTexture: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 1024;
    signCanvas.height = 300;
    const context = signCanvas.getContext('2d');
    if (context) {
      context.fillStyle = '#14533d';
      context.fillRect(0, 0, signCanvas.width, signCanvas.height);
      context.strokeStyle = '#f4f1e8';
      context.lineWidth = 14;
      context.strokeRect(10, 10, signCanvas.width - 20, signCanvas.height - 20);
      context.fillStyle = '#ffffff';
      context.font = 'bold 92px Arial';
      context.textAlign = 'center';
      context.fillText(title, 500, 126, 900);
      context.font = 'bold 52px Arial';
      context.fillText(subtitle, 500, 218, 900);
      context.textAlign = 'right';
      context.font = 'bold 110px Arial';
      context.fillText('→', 950, 190);
    }
    signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.colorSpace = THREE.SRGBColorSpace;
  }
  const boardMat = new THREE.MeshStandardMaterial({
    color: signTexture ? 0xffffff : 0x14533d,
    map: signTexture,
    roughness: 0.68,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe9eee7, roughness: 0.72 });
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  for (const offset of [-3.3, 3.3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.6, 0.18), postMat);
    post.position.set(offset, 2.8, 0);
    sign.add(post);

    const wx = x + offset * cos;
    const wz = z - offset * sin;
    staticColliders.push({
      minX: wx - 0.25,
      maxX: wx + 0.25,
      minZ: wz - 0.25,
      maxZ: wz + 0.25,
      minY: 0,
      maxY: 5.6,
      label: `${signName}-post`,
    });
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.35, 0.24), boardMat);
  board.position.set(0, 5.0, 0);
  sign.add(board);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.09, 0.04), trimMat);
  upper.position.set(0, 5.98, 0.15);
  sign.add(upper);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 3), trimMat);
  arrow.rotation.z = -Math.PI / 2;
  arrow.position.set(2.75, 4.95, 0.18);
  sign.add(arrow);
  sign.position.set(x, 0, z);
  sign.rotation.y = yaw;
  parent.add(sign);
}

function addBridgeEngineering(parent: THREE.Group, staticColliders: StaticCollider[] = []): void {
  const railMat = new THREE.MeshStandardMaterial({ color: 0x66747b, roughness: 0.46, metalness: 0.72 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x87939a, roughness: 0.86 });
  const railSegments: Mark[] = [];
  const posts: Mark[] = [];
  const piers: Mark[] = [];
  for (const bridge of RIVER_BRIDGES) {
    const minZ = bridge.z - bridge.halfSpanZ;
    // Stop river bridge side rails south of Capital Boulevard (z = 248..272) so rails never block E-W traffic.
    const maxZ = bridge.z > 200 ? Math.min(bridge.z + bridge.halfSpanZ, 247.5) : bridge.z + bridge.halfSpanZ;
    const spanLen = Math.max(4, maxZ - minZ);
    const centerZ = (minZ + maxZ) * 0.5;
    for (const side of [-1, 1]) {
      const x = bridge.x + side * (bridge.halfWidthX - 0.65);
      railSegments.push({ x, y: 1.18, z: centerZ, sx: 0.18, sy: 1, sz: Math.max(2, spanLen * 0.91) });
      for (let z = minZ + 2; z <= maxZ - 2; z += 4) {
        posts.push({ x, y: 0.72, z, sx: 0.18, sy: 1.1, sz: 0.18 });
      }
      staticColliders.push({
        minX: x - 0.35,
        maxX: x + 0.35,
        minZ: minZ + 1.0,
        maxZ: maxZ - 1.0,
        minY: 0,
        maxY: 2.2,
        label: 'bridge-guardrail',
      });
    }
    const supportCount = Math.max(1, Math.floor(bridge.halfSpanZ / 8));
    for (let i = 0; i <= supportCount; i++) {
      const z = bridge.z - bridge.halfSpanZ * 0.72 + (i / supportCount) * bridge.halfSpanZ * 1.44;
      piers.push({ x: bridge.x, y: -0.58, z, sx: bridge.halfWidthX * 0.42, sy: 1.55, sz: 0.9 });
    }
  }
  addInstances(parent, new THREE.BoxGeometry(1, 0.16, 1), railMat, railSegments);
  addInstances(parent, new THREE.BoxGeometry(1, 1, 1), railMat, posts);
  addInstances(parent, new THREE.BoxGeometry(1, 1, 1), concreteMat, piers);
}

function addHighwayLaneGuidance(parent: THREE.Group): void {
  const white = new THREE.MeshBasicMaterial({ color: 0xf2f0e8 });
  const yellow = new THREE.MeshBasicMaterial({ color: 0xf0bd4d });
  const dashes: Mark[] = [];
  const edgeLines: Mark[] = [];
  const median: Mark[] = [];
  for (let z = 98; z >= -330; z -= 13) {
    const x = 0; // northern motorway is straight on this section
    for (const offset of [-7.1, -2.35, 2.35, 7.1]) {
      dashes.push({ x: x + offset, y: 0.112, z, sx: 0.16, sy: 1, sz: 5.4 });
    }
    for (const offset of [-10.2, 10.2]) {
      edgeLines.push({ x: x + offset, y: 0.11, z, sx: 0.18, sy: 1, sz: 12.2 });
    }
    median.push({ x: -0.55, y: 0.112, z, sx: 0.14, sy: 1, sz: 8.0 });
    median.push({ x: 0.55, y: 0.112, z, sx: 0.14, sy: 1, sz: 8.0 });
  }
  addInstances(parent, new THREE.BoxGeometry(1, 0.025, 1), white, dashes);
  addInstances(parent, new THREE.BoxGeometry(1, 0.025, 1), white, edgeLines);
  addInstances(parent, new THREE.BoxGeometry(1, 0.025, 1), yellow, median);
}

function addCivicLandmark(parent: THREE.Group, staticColliders: StaticCollider[] = []): void {
  // A distinctive stepped civic tower and public forecourt, placed beside the Capital Centre boulevard.
  const landmark = new THREE.Group();
  landmark.name = 'Lilongwe-Civic-Tower-Landmark';
  const stone = new THREE.MeshStandardMaterial({ color: 0xc5c0b2, roughness: 0.76 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x5d8da0, roughness: 0.22, metalness: 0.42, clearcoat: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x344b58, roughness: 0.4, metalness: 0.5 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(34, 3.2, 25), stone);
  base.position.y = 1.6;
  landmark.add(base);
  const podium = new THREE.Mesh(new THREE.BoxGeometry(23, 12, 18), glass);
  podium.position.set(0, 9, 0);
  landmark.add(podium);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(12, 42, 12), glass);
  tower.position.set(0, 33, -1.5);
  landmark.add(tower);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(15, 2.2, 15), dark);
  crown.position.set(0, 55, -1.5);
  landmark.add(crown);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 8, 8), dark);
  mast.position.set(0, 60, -1.5);
  landmark.add(mast);
  const fins: Mark[] = [];
  for (let i = -4; i <= 4; i++) {
    fins.push({ x: i * 1.28, y: 33, z: 4.65, sx: 0.12, sy: 36, sz: 0.12 });
  }
  addInstances(landmark, new THREE.BoxGeometry(1, 1, 1), dark, fins);
  landmark.position.set(-44, 0, 210);
  parent.add(landmark);

  const plaza = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0xaaa99f, roughness: 0.92 }));
  plaza.position.set(-33, 0.09, 237);
  parent.add(plaza);
  const planters: Mark[] = [];
  for (let i = 3; i < 7; i++) {
    const px = -62 + i * 6;
    planters.push({ x: px, y: 0.6, z: 237, sx: 1.8, sy: 1.2, sz: 1.8 });
    staticColliders.push({
      minX: px - 0.95,
      maxX: px + 0.95,
      minZ: 237 - 0.95,
      maxZ: 237 + 0.95,
      minY: 0,
      maxY: 1.4,
      label: 'road-civic-planter',
    });
  }
  addInstances(parent, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x617b59 }), planters);
}

/** Adds road-scale geometry, Capital roundabout physics and directional signage. */
export function addLilongweRoadNetworkDetail(
  parent: THREE.Group,
  staticColliders: StaticCollider[] = [],
): void {
  const group = new THREE.Group();
  group.name = 'lilongwe-road-network-experience';

  addRoundabout(group, 0, 260, 17, 'Capital-Centre-Roundabout', staticColliders);
  addRoundaboutCrossings(group, 0, 260, 17, 'Capital-Centre-Roundabout');
  addSplitterIslands(group, 0, 260, 17, 'Capital-Centre-Roundabout', staticColliders);

  addBridgeEngineering(group, staticColliders);
  addHighwayLaneGuidance(group);

  addDirectionalSign(group, -18, 76, Math.PI, 'M1 NORTH', 'CHISAMBA', staticColliders);
  addDirectionalSign(group, 36, 88, 0, 'CAPITAL', 'OLD TOWN', staticColliders);
  addDirectionalSign(group, -22, 285, Math.PI / 2, 'CIVIC CENTRE', 'MARKET', staticColliders);
  addDirectionalSign(group, 106, 62, Math.PI / 2, 'EASTBANK', 'RIVER ROUTE', staticColliders);

  addCivicLandmark(group, staticColliders);
  parent.add(group);
}
