import * as THREE from 'three';
import { PlayerCarRig } from './models';

export interface VehicleInteriorRig {
  dashGroup: THREE.Group;
  gaugeMat: THREE.MeshStandardMaterial;
  cabinGlowLight: THREE.PointLight;
  dirtOverlayGroup: THREE.Group;
  dirtMat: THREE.MeshStandardMaterial;
}

export interface VehicleWearState {
  dirtLevel: number; // 0 = showroom clean, 1 = heavily mud/dust coated
  fuelLevel: number; // 0..100
  isRefuelling: boolean;
  isWashing: boolean;
}

export function createVehicleWearState(): VehicleWearState {
  return {
    dirtLevel: 0,
    fuelLevel: 100,
    isRefuelling: false,
    isWashing: false,
  };
}

/**
 * Generates a crisp procedural glowing instrument cluster texture (tach, speedo, fuel, temp).
 */
function createDashboardClusterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 128);

    // Subtle bezel border
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 120);

    // Draw tachometer (left) & speedometer (right)
    const drawDial = (cx: number, cy: number, r: number, label: string, accent: string, needleDeg: number) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
        const x1 = cx + Math.cos(a) * (r - 12);
        const y1 = cy + Math.sin(a) * (r - 12);
        const x2 = cx + Math.cos(a) * (r - 4);
        const y2 = cy + Math.sin(a) * (r - 4);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = i >= 8 ? '#ef4444' : '#e2e8f0';
        ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + 24);

      const na = (needleDeg * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10));
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3;
      ctx.stroke();
    };

    drawDial(118, 64, 46, 'RPM x1000', '#38bdf8', -135);
    drawDial(394, 64, 46, 'KM/H', '#22c55e', -110);

    // Center digital infotainment / ZERO40 readout
    ctx.fillStyle = '#0c192c';
    ctx.fillRect(184, 24, 144, 80);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.strokeRect(184, 24, 144, 80);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ZERO40 · MW', 256, 54);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('F █████  T ▓▓', 256, 84);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Attaches glowing night dashboard gauges, rearview mirror, seat headrests, and
 * non-destructive lower-body mud/dust overlay bands to the player's car rig.
 */
export function attachVehicleInteriorAndWear(carRig: PlayerCarRig): VehicleInteriorRig {
  const dashGroup = new THREE.Group();
  dashGroup.name = 'player-car-interior-detail';

  const clusterTex = createDashboardClusterTexture();
  const gaugeMat = new THREE.MeshStandardMaterial({
    map: clusterTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: clusterTex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.1,
  });

  // Glowing instrument binnacle behind steering wheel (RHD side x = +0.44)
  const clusterPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.135), gaugeMat);
  clusterPanel.position.set(0.44, 1.07, -0.50);
  dashGroup.add(clusterPanel);

  // Dark dash cowling hood over gauges
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78, metalness: 0.1 });
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.18), trimMat);
  hood.position.set(0.44, 1.155, -0.45);
  dashGroup.add(hood);

  // Central infotainment strip
  const consoleGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const navScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.13), consoleGlowMat);
  navScreen.position.set(0.0, 1.01, -0.50);
  dashGroup.add(navScreen);

  // Rearview mirror + stalk
  const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.03), trimMat);
  mirrorHousing.position.set(0, 1.38, -0.26);
  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.042),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.05, metalness: 0.95 }),
  );
  mirrorGlass.position.set(0, 1.38, -0.242);
  dashGroup.add(mirrorHousing, mirrorGlass);

  // Front seat headrests (driver + passenger)
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85, metalness: 0.05 });
  const headrestGeo = new THREE.BoxGeometry(0.26, 0.18, 0.11);
  const hrL = new THREE.Mesh(headrestGeo, seatMat);
  hrL.position.set(-0.44, 1.24, 0.24);
  const hrR = new THREE.Mesh(headrestGeo, seatMat);
  hrR.position.set(0.44, 1.24, 0.24);
  dashGroup.add(hrL, hrR);

  // Subtle warm interior dash bounce light (active mostly at night/dusk)
  const cabinGlowLight = new THREE.PointLight(0x60a5fa, 0, 2.4, 2);
  cabinGlowLight.position.set(0.18, 1.12, -0.22);
  dashGroup.add(cabinGlowLight);

  carRig.root.add(dashGroup);

  // Non-destructive lower-sill mud & dust overlay bands (laterite red-brown Malawi earth)
  const dirtOverlayGroup = new THREE.Group();
  dirtOverlayGroup.name = 'player-car-mud-wear';
  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0x6b4226,
    roughness: 0.98,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const sideSplatterGeo = new THREE.PlaneGeometry(3.45, 0.34);
  const leftDirt = new THREE.Mesh(sideSplatterGeo, dirtMat);
  leftDirt.position.set(-0.96, 0.44, 0);
  leftDirt.rotation.y = -Math.PI / 2;
  const rightDirt = new THREE.Mesh(sideSplatterGeo, dirtMat);
  rightDirt.position.set(0.96, 0.44, 0);
  rightDirt.rotation.y = Math.PI / 2;

  const rearDirt = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.38), dirtMat);
  rearDirt.position.set(0, 0.46, 2.26);
  const frontDirt = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.28), dirtMat);
  frontDirt.position.set(0, 0.42, -2.26);
  frontDirt.rotation.y = Math.PI;

  dirtOverlayGroup.add(leftDirt, rightDirt, rearDirt, frontDirt);
  dirtOverlayGroup.visible = false;
  carRig.root.add(dirtOverlayGroup);

  return {
    dashGroup,
    gaugeMat,
    cabinGlowLight,
    dirtOverlayGroup,
    dirtMat,
  };
}

/**
 * Pure simulation step for mud/dust accumulation & fuel burn.
 */
export function stepVehicleWear(
  state: VehicleWearState,
  opts: {
    dt: number;
    speedMs: number;
    surface: 'tarmac' | 'mountainGravel' | 'gravel';
    isRaining: boolean;
    drivingCar: boolean;
    boosting: boolean;
    nearFuelStation: boolean;
  },
): { fuelCostKw: number; completedWash: boolean; completedRefuel: boolean } {
  const dt = Math.min(0.1, Math.max(0, opts.dt));
  let fuelCostKw = 0;
  let completedWash = false;
  let completedRefuel = false;
  state.isRefuelling = false;
  state.isWashing = false;

  if (opts.drivingCar) {
    const absSpeed = Math.abs(opts.speedMs);
    // Mud/dust builds up on gravel / laterite mountain passes and washes off in rain
    if (opts.surface === 'mountainGravel' || opts.surface === 'gravel') {
      const rate = opts.surface === 'mountainGravel' ? 0.042 : 0.028;
      const gain = Math.min(1, absSpeed / 16) * rate * dt;
      state.dirtLevel = Math.min(1, state.dirtLevel + gain);
    } else if (opts.isRaining && absSpeed > 1.5) {
      state.dirtLevel = Math.max(0, state.dirtLevel - 0.065 * dt);
    }

    // Gentle, non-frustrating fuel economy (only drains noticeably while driving fast or boosting)
    if (absSpeed > 0.8) {
      const burnRate = (0.045 + (absSpeed / 40) * 0.14) * (opts.boosting ? 2.1 : 1.0);
      state.fuelLevel = Math.max(8, state.fuelLevel - burnRate * dt);
    }

    // Pull into Fuel & Car Wash bay slowly to top up & wash
    if (opts.nearFuelStation && absSpeed < 8.5) {
      if (state.fuelLevel < 99.6) {
        const added = Math.min(100 - state.fuelLevel, 28 * dt);
        state.fuelLevel += added;
        fuelCostKw = Math.round(added * 18); // ~MK 1,800 for a full tank
        state.isRefuelling = true;
        if (state.fuelLevel >= 99.6) {
          state.fuelLevel = 100;
          completedRefuel = true;
        }
      }
      if (state.dirtLevel > 0.01) {
        state.dirtLevel = Math.max(0, state.dirtLevel - 0.42 * dt);
        state.isWashing = true;
        if (state.dirtLevel <= 0.01) {
          state.dirtLevel = 0;
          completedWash = true;
        }
      }
    }
  }

  return { fuelCostKw, completedWash, completedRefuel };
}

/** Applies live interior glow (night/dawn/golden hour) and dirt opacity to the car rig. */
export function applyVehicleInteriorAndWearVisuals(
  rig: VehicleInteriorRig,
  state: VehicleWearState,
  opts: {
    nightFactor: number; // 0 = bright day, 1 = full night
    goldenFactor: number;
    playerSpeedMs: number;
  },
): void {
  const glow = THREE.MathUtils.clamp(0.28 + opts.nightFactor * 1.45 + opts.goldenFactor * 0.45, 0.2, 1.9);
  rig.gaugeMat.emissiveIntensity = glow;
  rig.cabinGlowLight.intensity = opts.nightFactor * 0.55 + opts.goldenFactor * 0.14;

  if (state.dirtLevel > 0.02) {
    rig.dirtOverlayGroup.visible = true;
    rig.dirtMat.opacity = THREE.MathUtils.clamp(state.dirtLevel * 0.68, 0, 0.68);
  } else {
    rig.dirtOverlayGroup.visible = false;
    rig.dirtMat.opacity = 0;
  }
}

export function disposeVehicleInteriorAndWear(rig: VehicleInteriorRig): void {
  rig.gaugeMat.map?.dispose();
  rig.gaugeMat.dispose();
  rig.dirtMat.dispose();
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  for (const grp of [rig.dashGroup, rig.dirtOverlayGroup]) {
    grp.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !seenGeo.has(obj.geometry)) {
          seenGeo.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !seenMat.has(m)) {
            seenMat.add(m);
            m.dispose();
          }
        }
      }
    });
    grp.parent?.remove(grp);
  }
}

