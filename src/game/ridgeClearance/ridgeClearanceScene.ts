import * as THREE from 'three';
import {
  RIDGE_WORLD_LAYOUT,
  RidgeClearanceState,
  RidgeWaveUnit,
} from './ridgeClearanceMission';

export interface RidgeClearanceRig {
  root: THREE.Group;
  sync: (state: RidgeClearanceState, elapsedSec: number, dt: number) => void;
  dispose: () => void;
}

const _tmpVec = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

function buildTechnicalMesh(isAa: boolean, mats: SharedMats): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 5.1), isAa ? mats.techAa : mats.techSoft);
  body.position.y = 1.05;
  g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 2.0), mats.darkMetal);
  cab.position.set(0, 1.85, 0.85);
  g.add(cab);
  const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.35, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-1.15, 1.55], [1.15, 1.55], [-1.15, -1.55], [1.15, -1.55]]) {
    const w = new THREE.Mesh(wheelGeo, mats.rubber);
    w.position.set(wx, 0.5, wz);
    g.add(w);
  }
  if (isAa) {
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 0.9, 8), mats.darkMetal);
    mount.position.set(0, 1.9, -1.25);
    g.add(mount);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 2.4), mats.aaBarrel);
    barrel.position.set(0, 2.4, -1.85);
    barrel.rotation.x = 0.45;
    g.add(barrel);
  }
  return g;
}

function buildLightAircraftMesh(mats: SharedMats): { group: THREE.Group; prop: THREE.Mesh } {
  const g = new THREE.Group();
  const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 8.6), mats.planeBody);
  fuse.position.y = 1.5;
  g.add(fuse);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.22, 1.9), mats.planeAccent);
  wing.position.set(0, 2.15, 0.6);
  g.add(wing);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.0), mats.planeAccent);
  tailWing.position.set(0, 1.9, -3.7);
  g.add(tailWing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.0, 1.4), mats.planeAccent);
  fin.position.set(0, 2.6, -3.8);
  g.add(fin);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.14), mats.darkMetal);
  prop.position.set(0, 1.55, 4.45);
  g.add(prop);
  return { group: g, prop };
}

function buildBanditHeliMesh(mats: SharedMats): { group: THREE.Group; mainRotor: THREE.Mesh; tailRotor: THREE.Mesh } {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.8, 5.4), mats.banditHeli);
  g.add(hull);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 5.2), mats.banditHeli);
  boom.position.set(0, 0.25, -4.8);
  g.add(boom);
  const mainRotor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 0.36), mats.darkMetal);
  mainRotor.position.y = 1.25;
  g.add(mainRotor);
  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.24), mats.darkMetal);
  tailRotor.position.set(0.38, 0.35, -7.2);
  g.add(tailRotor);
  return { group: g, mainRotor, tailRotor };
}

interface SharedMats {
  hqWall: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  fuelRed: THREE.MeshStandardMaterial;
  crateWood: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  techAa: THREE.MeshStandardMaterial;
  techSoft: THREE.MeshStandardMaterial;
  truckMat: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  aaBarrel: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  planeBody: THREE.MeshStandardMaterial;
  planeAccent: THREE.MeshStandardMaterial;
  banditHeli: THREE.MeshStandardMaterial;
  villageWall: THREE.MeshStandardMaterial;
  villageRoof: THREE.MeshStandardMaterial;
  noFireRing: THREE.MeshBasicMaterial;
  extractRing: THREE.MeshBasicMaterial;
  boxRing: THREE.MeshBasicMaterial;
  lockRing: THREE.MeshBasicMaterial;
  aaRing: THREE.MeshBasicMaterial;
  hellfire: THREE.MeshBasicMaterial;
  playerTracer: THREE.MeshBasicMaterial;
  enemyTracer: THREE.MeshBasicMaterial;
  aaTracer: THREE.MeshBasicMaterial;
  rubble: THREE.MeshStandardMaterial;
  beaconGold: THREE.MeshBasicMaterial;
}

export function buildRidgeClearanceScene(
  heightAt: (x: number, z: number) => number,
): RidgeClearanceRig {
  const root = new THREE.Group();
  root.name = 'ridgeClearanceSetPiece';
  root.visible = false;

  const mats: SharedMats = {
    hqWall: new THREE.MeshStandardMaterial({ color: 0xb8a386, roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.72, metalness: 0.25 }),
    fuelRed: new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.55, metalness: 0.2, emissive: 0x3a0c08, emissiveIntensity: 0.35 }),
    crateWood: new THREE.MeshStandardMaterial({ color: 0x7c5c3a, roughness: 0.92 }),
    sandbag: new THREE.MeshStandardMaterial({ color: 0xa49473, roughness: 0.98 }),
    techAa: new THREE.MeshStandardMaterial({ color: 0x3b4437, roughness: 0.75, metalness: 0.2 }),
    techSoft: new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.8 }),
    truckMat: new THREE.MeshStandardMaterial({ color: 0x8f6b43, roughness: 0.75 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.5, metalness: 0.55 }),
    aaBarrel: new THREE.MeshStandardMaterial({ color: 0xf5b51b, roughness: 0.35, metalness: 0.4, emissive: 0x7c5306, emissiveIntensity: 0.45 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.95 }),
    planeBody: new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.45, metalness: 0.15 }),
    planeAccent: new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.45, metalness: 0.15 }),
    banditHeli: new THREE.MeshStandardMaterial({ color: 0x1f2933, roughness: 0.45, metalness: 0.45, emissive: 0x2b0c0c, emissiveIntensity: 0.35 }),
    villageWall: new THREE.MeshStandardMaterial({ color: 0xe8dfd1, roughness: 0.9 }),
    villageRoof: new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.7 }),
    noFireRing: new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    extractRing: new THREE.MeshBasicMaterial({ color: 0xf5b51b, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    boxRing: new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
    lockRing: new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    aaRing: new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
    hellfire: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    playerTracer: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    enemyTracer: new THREE.MeshBasicMaterial({ color: 0xfb923c }),
    aaTracer: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    rubble: new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 1 }),
    beaconGold: new THREE.MeshBasicMaterial({ color: 0xf5b51b, transparent: true, opacity: 0.65 }),
  };

  // Camp pocket perimeter faint ground ring
  const campY = heightAt(RIDGE_WORLD_LAYOUT.campCenter.x, RIDGE_WORLD_LAYOUT.campCenter.z);
  const campRing = new THREE.Mesh(
    new THREE.RingGeometry(RIDGE_WORLD_LAYOUT.engagementRadius - 3, RIDGE_WORLD_LAYOUT.engagementRadius, 64),
    mats.boxRing,
  );
  campRing.rotation.x = -Math.PI / 2;
  campRing.position.set(RIDGE_WORLD_LAYOUT.campCenter.x, campY + 2.5, RIDGE_WORLD_LAYOUT.campCenter.z);
  root.add(campRing);

  // Extract LZ beacon pad & ring
  const lzX = RIDGE_WORLD_LAYOUT.extractLz.x;
  const lzZ = RIDGE_WORLD_LAYOUT.extractLz.z;
  const lzY = heightAt(lzX, lzZ);
  const lzPad = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 0.45, 24), mats.darkMetal);
  lzPad.position.set(lzX, lzY + 0.15, lzZ);
  root.add(lzPad);
  const lzRing = new THREE.Mesh(
    new THREE.RingGeometry(RIDGE_WORLD_LAYOUT.extractLz.radius - 2.6, RIDGE_WORLD_LAYOUT.extractLz.radius, 48),
    mats.extractRing,
  );
  lzRing.rotation.x = -Math.PI / 2;
  lzRing.position.set(lzX, lzY + 0.85, lzZ);
  root.add(lzRing);
  const lzBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 52, 12, 1, true), mats.beaconGold);
  lzBeam.position.set(lzX, lzY + 26, lzZ);
  root.add(lzBeam);

  // Protected NO-FIRE Civilian Village (green ring + 6 small huts)
  const vx = RIDGE_WORLD_LAYOUT.noFireVillage.x;
  const vz = RIDGE_WORLD_LAYOUT.noFireVillage.z;
  const vy = heightAt(vx, vz);
  const noFireRing = new THREE.Mesh(
    new THREE.RingGeometry(RIDGE_WORLD_LAYOUT.noFireVillage.radius - 3.2, RIDGE_WORLD_LAYOUT.noFireVillage.radius, 48),
    mats.noFireRing,
  );
  noFireRing.rotation.x = -Math.PI / 2;
  noFireRing.position.set(vx, vy + 1.8, vz);
  root.add(noFireRing);

  const hutOffsets = [
    [-18, -12], [12, -16], [22, 6], [-4, 18], [-22, 14], [4, -2],
  ];
  for (const [ox, oz] of hutOffsets) {
    const hx = vx + ox;
    const hz = vz + oz;
    const hy = heightAt(hx, hz);
    const hut = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 5.4), mats.villageWall);
    wall.position.y = 1.6;
    hut.add(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.1, 2.2, 4), mats.villageRoof);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.2;
    hut.add(roof);
    hut.position.set(hx, hy, hz);
    root.add(hut);
  }

  // Unit meshes mapped by unit ID
  const unitNodes = new Map<string, THREE.Object3D>();
  const unitDeadNodes = new Map<string, THREE.Object3D>();
  let padProp: THREE.Mesh | null = null;
  let banditRotors: { main: THREE.Mesh; tail: THREE.Mesh } | null = null;

  // Helper to create rubble marker
  const makeRubble = (scale = 1): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(4.2 * scale, 1.1 * scale, 4.2 * scale), mats.rubble);
    m.position.y = 0.5 * scale;
    m.visible = false;
    return m;
  };

  // A: HQ + Radio Mast
  const hqGroup = new THREE.Group();
  const hqMain = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 10), mats.hqWall);
  hqMain.position.y = 3.1;
  hqGroup.add(hqMain);
  const hqRoof = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.7, 11.2), mats.roof);
  hqRoof.position.y = 6.5;
  hqGroup.add(hqRoof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 19, 6), mats.darkMetal);
  mast.position.set(6.5, 15.5, -2.5);
  hqGroup.add(mast);
  const dish = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.45), mats.aaBarrel);
  dish.position.set(6.5, 24.5, -2.5);
  hqGroup.add(dish);
  const hqRubble = makeRubble(2.4);
  hqGroup.add(hqRubble);
  root.add(hqGroup);
  unitNodes.set('hq', hqGroup);
  unitDeadNodes.set('hq', hqRubble);

  // B: Fuel & Ammo Dump
  const fuelGroup = new THREE.Group();
  for (const [bx, bz] of [[-4, -2], [0, -2], [4, -2], [-2, 2.2], [2.2, 2.2]]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3.6, 12), mats.fuelRed);
    tank.position.set(bx, 1.8, bz);
    fuelGroup.add(tank);
  }
  const crates = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.1, 3.0), mats.crateWood);
  crates.position.set(0, 1.05, 6.2);
  fuelGroup.add(crates);
  const fuelRubble = makeRubble(1.8);
  fuelGroup.add(fuelRubble);
  root.add(fuelGroup);
  unitNodes.set('fuel_dump', fuelGroup);
  unitDeadNodes.set('fuel_dump', fuelRubble);

  // C: Technicals
  for (const id of ['aa_static_a', 'aa_mobile_b', 'tech_soft_c']) {
    const isAa = id !== 'tech_soft_c';
    const g = buildTechnicalMesh(isAa, mats);
    const rb = makeRubble(0.95);
    g.add(rb);
    root.add(g);
    unitNodes.set(id, g);
    unitDeadNodes.set(id, rb);
  }

  // Optional HMG sandbag pit
  const sbGroup = new THREE.Group();
  const sbWall = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.72, 8, 12, Math.PI * 1.4), mats.sandbag);
  sbWall.rotation.x = Math.PI / 2;
  sbWall.position.y = 0.75;
  sbGroup.add(sbWall);
  const sbGun = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 2.4), mats.darkMetal);
  sbGun.position.set(0, 1.5, 0.6);
  sbGroup.add(sbGun);
  root.add(sbGroup);
  unitNodes.set('hmg_sandbag', sbGroup);

  // Infantry tracer cluster (simple silhouettes)
  const infGroup = new THREE.Group();
  for (const [ix, iz] of [[-2, 0], [1.5, -1.8], [3, 2]]) {
    const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 1.8, 6), mats.techSoft);
    fig.position.set(ix, 0.9, iz);
    infGroup.add(fig);
  }
  root.add(infGroup);
  unitNodes.set('inf_tracers', infGroup);

  // D: Pad Light Aircraft
  const planeBuild = buildLightAircraftMesh(mats);
  padProp = planeBuild.prop;
  const planeRubble = makeRubble(1.5);
  planeBuild.group.add(planeRubble);
  root.add(planeBuild.group);
  unitNodes.set('pad_aircraft', planeBuild.group);
  unitDeadNodes.set('pad_aircraft', planeRubble);

  // E: Bonus Escape Truck
  const truckGroup = new THREE.Group();
  const tBed = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.2, 6.2), mats.truckMat);
  tBed.position.y = 1.6;
  truckGroup.add(tBed);
  const tCab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 2.1), mats.darkMetal);
  tCab.position.set(0, 1.4, 3.8);
  truckGroup.add(tCab);
  root.add(truckGroup);
  unitNodes.set('escape_truck', truckGroup);

  // Bandit counter-heli
  const bhBuild = buildBanditHeliMesh(mats);
  banditRotors = { main: bhBuild.mainRotor, tail: bhBuild.tailRotor };
  root.add(bhBuild.group);
  unitNodes.set('bandit_heli', bhBuild.group);

  // Single Lock-On Ring & Priority AA Threat Ring
  const lockRing = new THREE.Mesh(new THREE.RingGeometry(8.5, 10.2, 24), mats.lockRing);
  lockRing.rotation.x = -Math.PI / 2;
  lockRing.visible = false;
  root.add(lockRing);

  const aaThreatRing = new THREE.Mesh(new THREE.RingGeometry(6.2, 7.6, 24), mats.aaRing);
  aaThreatRing.rotation.x = -Math.PI / 2;
  aaThreatRing.visible = false;
  root.add(aaThreatRing);

  // Dirt pad decal beneath light aircraft
  const padX = RIDGE_WORLD_LAYOUT.padAircraft.x;
  const padZ = RIDGE_WORLD_LAYOUT.padAircraft.z;
  const dirtPad = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.3, 46),
    new THREE.MeshStandardMaterial({ color: 0x7a654a, roughness: 0.98 }),
  );
  dirtPad.position.set(padX, heightAt(padX, padZ) + 0.08, padZ - 14);
  dirtPad.rotation.y = -0.25;
  root.add(dirtPad);

  // Projectile pools
  const hellfireGeo = new THREE.ConeGeometry(0.45, 3.2, 6);
  hellfireGeo.rotateX(Math.PI / 2);
  const hellfireMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(hellfireGeo, mats.hellfire);
    m.visible = false;
    root.add(m);
    hellfireMeshes.push(m);
  }

  const tracerGeo = new THREE.BoxGeometry(0.28, 0.28, 4.6);
  const tracerMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 42; i++) {
    const m = new THREE.Mesh(tracerGeo, mats.playerTracer);
    m.visible = false;
    root.add(m);
    tracerMeshes.push(m);
  }

  const sync = (state: RidgeClearanceState, elapsedSec: number, dt: number): void => {
    root.visible = state.active;
    if (!state.active) return;

    // Pulse LZ extract beacon when in extract phase
    const isExtract = state.phase === 'extract';
    lzBeam.visible = isExtract || state.phase === 'takeoff';
    lzRing.scale.setScalar(isExtract ? 1 + Math.sin(elapsedSec * 5) * 0.08 : 1);
    mats.extractRing.opacity = isExtract ? 0.95 : 0.45;
    mats.noFireRing.opacity = state.noFireWarning
      ? 0.65 + Math.sin(elapsedSec * 12) * 0.3
      : 0.52;

    const unitById = new Map<string, RidgeWaveUnit>();
    let topAa: RidgeWaveUnit | null = null;
    for (const u of state.units) {
      unitById.set(u.id, u);
      const node = unitNodes.get(u.id);
      if (!node) continue;

      if (u.escaped) {
        node.visible = false;
        continue;
      }
      node.visible = true;
      node.position.set(u.position.x, u.position.y, u.position.z);
      node.rotation.y = u.heading;

      const rubble = unitDeadNodes.get(u.id);
      if (rubble) {
        // Hide intact child meshes, show rubble on death
        node.children.forEach((child) => {
          if (child === rubble) child.visible = !u.alive;
          else child.visible = u.alive;
        });
      } else {
        node.visible = u.alive;
      }

      if (u.alive && u.active && u.isAaThreat) {
        if (!topAa || u.priority > topAa.priority) topAa = u;
      }

      if (u.id === 'pad_aircraft' && u.alive && padProp) {
        if (u.airborne || u.spoolTimer > 0) {
          padProp.rotation.z += dt * (u.airborne ? 46 : 24);
        }
      }
      if (u.id === 'bandit_heli' && u.alive && banditRotors) {
        banditRotors.main.rotation.y += dt * 28;
        banditRotors.tail.rotation.x += dt * 36;
      }
    }

    // Hide optional nodes not present in current difficulty
    for (const [id, node] of unitNodes.entries()) {
      if (!unitById.has(id)) node.visible = false;
    }

    // Lock-on ring
    const locked = state.lockedTargetId ? unitById.get(state.lockedTargetId) : null;
    if (locked && locked.alive) {
      lockRing.visible = true;
      lockRing.position.set(locked.position.x, locked.position.y + 1.8, locked.position.z);
      lockRing.scale.setScalar(1 + Math.sin(elapsedSec * 9) * 0.1);
    } else {
      lockRing.visible = false;
    }

    // Single priority AA threat spotlight ring
    if (topAa) {
      aaThreatRing.visible = true;
      aaThreatRing.position.set(topAa.position.x, topAa.position.y + 1.2, topAa.position.z);
      aaThreatRing.scale.setScalar(1 + Math.sin(elapsedSec * 7) * 0.12);
    } else {
      aaThreatRing.visible = false;
    }

    // Sync Hellfire rockets
    for (let i = 0; i < hellfireMeshes.length; i++) {
      const m = hellfireMeshes[i];
      const p = state.hellfireProjectiles[i];
      if (!p) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(p.x, p.y, p.z);
      _tmpDir.set(p.vx, p.vy, p.vz).normalize();
      _tmpVec.set(p.x, p.y, p.z).add(_tmpDir);
      m.lookAt(_tmpVec);
    }

    // Sync tracers
    for (let i = 0; i < tracerMeshes.length; i++) {
      const m = tracerMeshes[i];
      const tr = state.tracers[i];
      if (!tr) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.material = tr.fromPlayer ? mats.playerTracer : tr.isAa ? mats.aaTracer : mats.enemyTracer;
      m.position.set(tr.x, tr.y, tr.z);
      _tmpDir.set(tr.vx, tr.vy, tr.vz).normalize();
      _tmpVec.set(tr.x, tr.y, tr.z).add(_tmpDir);
      m.lookAt(_tmpVec);
    }

    void _upVec;
  };

  const dispose = (): void => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (obj.material instanceof THREE.Material && !Object.values(mats).includes(obj.material as never)) {
          obj.material.dispose();
        }
      }
    });
    for (const mat of Object.values(mats)) {
      mat.dispose();
    }
    root.removeFromParent();
  };

  return { root, sync, dispose };
}
