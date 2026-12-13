import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Polyfill FileReader for GLTFExporter binary export in Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReaderShim {
    onloadend = null;
    onload = null;
    onerror = null;
    result = null;
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (this.onloadend) this.onloadend({ target: this });
          if (this.onload) this.onload({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
          if (this.onloadend) this.onloadend({ target: this });
          if (this.onload) this.onload({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
  };
}

const OUT_DIR = path.resolve(process.cwd(), 'public/models');
fs.mkdirSync(OUT_DIR, { recursive: true });

function extrudeBody(pointsXZ, width, material, bevel = 0.045) {
  const shape = new THREE.Shape();
  shape.moveTo(pointsXZ[0][0], pointsXZ[0][1]);
  for (let i = 1; i < pointsXZ.length; i++) {
    shape.lineTo(pointsXZ[i][0], pointsXZ[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, width - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  // Rotate so X-contour maps to Z length, Y maps to height, depth maps to X width
  geo.rotateY(Math.PI / 2);
  geo.computeBoundingBox();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeDetailedWheel(radius, width, tyreMat, rimMat) {
  const group = new THREE.Group();
  const tyreGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tyreGeo.rotateZ(Math.PI / 2);
  const tyre = new THREE.Mesh(tyreGeo, tyreMat);
  tyre.castShadow = true;
  group.add(tyre);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  group.add(rim);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.04, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, tyreMat);
  group.add(hub);

  return group;
}

function buildPlayerCarGlb() {
  const root = new THREE.Group();
  root.name = 'player_car_root';

  const paintMat = new THREE.MeshStandardMaterial({
    name: 'player_paint',
    color: 0xd94e28,
    roughness: 0.24,
    metalness: 0.38,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    name: 'trim_dark',
    color: 0x1a1e22,
    roughness: 0.78,
    metalness: 0.12,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    name: 'chrome_metal',
    color: 0xd4dbe2,
    roughness: 0.18,
    metalness: 0.9,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    name: 'interior_cabin',
    color: 0x1d2228,
    roughness: 0.88,
    metalness: 0.06,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    name: 'seat_fabric',
    color: 0x2b323b,
    roughness: 0.76,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    name: 'cabin_glass',
    color: 0x8fb8cc,
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: 0.3,
  });
  const tyreMat = new THREE.MeshStandardMaterial({ name: 'rubber_tyre', color: 0x16181c, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ name: 'alloy_rim', color: 0xbac4ce, roughness: 0.28, metalness: 0.82 });

  const frontClip = extrudeBody(
    [
      [-2.14, 0.36],
      [-2.18, 0.74],
      [-2.02, 0.88],
      [-0.64, 1.02],
      [-0.58, 0.36],
    ],
    1.94,
    paintMat,
    0.05,
  );
  frontClip.name = 'bodyMesh';
  frontClip.position.set(0, 0.69, -1.38);
  root.add(frontClip);

  const rearClip = extrudeBody(
    [
      [0.62, 0.36],
      [0.62, 1.04],
      [1.82, 1.01],
      [2.16, 0.84],
      [2.16, 0.38],
    ],
    1.94,
    paintMat,
    0.05,
  );
  rearClip.name = 'rearBody';
  rearClip.position.set(0, 0.7, 1.39);
  root.add(rearClip);

  const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.65), trimMat);
  hoodScoop.position.set(0, 0.99, -1.38);
  const sills = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.19, 1.32), trimMat);
  sills.position.set(0, 0.42, 0.02);
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 1.85), interiorMat);
  floorPan.position.set(0, 0.48, 0.1);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.32, 0.44), interiorMat);
  dash.position.set(0, 0.96, -0.58);
  root.add(hoodScoop, sills, floorPan, dash);

  for (const sx of [-0.44, 0.44]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.5), seatMat);
    cushion.position.set(sx, 0.64, 0.15);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.12), seatMat);
    backrest.position.set(sx, 0.98, 0.4);
    backrest.rotation.x = 0.14;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), seatMat);
    headrest.position.set(sx, 1.32, 0.44);
    root.add(cushion, backrest, headrest);
  }

  const steeringWheel = new THREE.Group();
  steeringWheel.name = 'steeringWheel';
  steeringWheel.position.set(0.44, 1.06, -0.35);
  steeringWheel.rotation.x = -0.45;
  steeringWheel.add(
    new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.024, 8, 18), trimMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.02), trimMat),
  );
  root.add(steeringWheel);

  const passengerSeatMount = new THREE.Group();
  passengerSeatMount.name = 'passengerSeatMount';
  passengerSeatMount.position.set(-0.44, 0.52, 0.12);
  const seatMount = new THREE.Group();
  seatMount.name = 'seatMount';
  seatMount.position.set(0.44, 0.52, 0.12);
  root.add(passengerSeatMount, seatMount);

  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.name = 'driverDoorPivot';
  driverDoorPivot.position.set(0.95, 0.84, -0.56);
  const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 1.18), paintMat);
  doorSkin.position.set(-0.04, 0, 0.58);
  const doorRub = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 1.14), trimMat);
  doorRub.position.set(0.02, -0.1, 0.58);
  const mirrorR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), paintMat);
  mirrorR.position.set(0.08, 0.25, 0.12);
  driverDoorPivot.add(doorSkin, doorRub, mirrorR);
  root.add(driverDoorPivot);

  const passengerDoorPivot = new THREE.Group();
  passengerDoorPivot.name = 'passengerDoorPivot';
  passengerDoorPivot.position.set(-0.95, 0.84, -0.56);
  const pDoorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 1.18), paintMat);
  pDoorSkin.position.set(0.04, 0, 0.58);
  const pDoorRub = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 1.14), trimMat);
  pDoorRub.position.set(-0.02, -0.1, 0.58);
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), paintMat);
  mirrorL.position.set(-0.08, 0.25, 0.12);
  passengerDoorPivot.add(pDoorSkin, pDoorRub, mirrorL);
  root.add(passengerDoorPivot);

  const roof = extrudeBody(
    [
      [-0.36, 1.54],
      [-0.24, 1.63],
      [0.82, 1.63],
      [0.92, 1.54],
    ],
    1.64,
    paintMat,
    0.03,
  );
  roof.position.set(0, 1.585, 0.28);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.06, 1.08), trimMat);
  rack.position.set(0, 1.67, 0.28);
  root.add(roof, rack);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 0.035), glassMat);
  windshield.position.set(0, 1.28, -0.52);
  windshield.rotation.x = 0.42;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.62, 0.035), glassMat);
  rearGlass.position.set(0, 1.28, 1.04);
  rearGlass.rotation.x = -0.45;
  root.add(windshield, rearGlass);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.22, 0.22), trimMat);
  frontBumper.position.set(0, 0.42, -2.14);
  const grilleSlats = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.09), chromeMat);
  grilleSlats.position.set(0, 0.69, -2.185);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 0.22), trimMat);
  rearBumper.position.set(0, 0.42, 2.15);
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.14), trimMat);
  rearDiffuser.position.set(0, 0.31, 2.21);
  root.add(frontBumper, grilleSlats, rearBumper, rearDiffuser);

  // Production-style exterior surfacing: continuous side door skins, glazed side
  // windows, wheel-arch lips, mirrors, handles and lower aero trim replace the
  // exposed blocky gaps between the front/rear body sections.
  const sidePaint = new THREE.MeshStandardMaterial({
    name: 'side_body_paint',
    color: 0xd94e28,
    roughness: 0.23,
    metalness: 0.42,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
  });
  const windowSeal = new THREE.MeshStandardMaterial({ name: 'window_seal', color: 0x101519, roughness: 0.82 });
  const windowGlass = new THREE.MeshPhysicalMaterial({
    name: 'side_window_glass',
    color: 0x9bbdce,
    roughness: 0.12,
    metalness: 0.16,
    transparent: true,
    opacity: 0.34,
    transmission: 0.12,
    thickness: 0.08,
    clearcoat: 1.0,
  });
  const handleMat = new THREE.MeshStandardMaterial({ name: 'door_handle_chrome', color: 0xb8c3ca, roughness: 0.22, metalness: 0.88 });
  const sideTrim = new THREE.MeshStandardMaterial({ name: 'lower_side_trim', color: 0x171c20, roughness: 0.56, metalness: 0.22 });

  for (const side of [-1, 1]) {
    const doorSkinSide = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.43, 1.24), sidePaint);
    doorSkinSide.position.set(side * 0.965, 0.83, 0.16);
    doorSkinSide.castShadow = true;
    root.add(doorSkinSide);

    const frontSideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.48, 0.66), windowGlass);
    frontSideGlass.position.set(side * 0.842, 1.29, -0.14);
    frontSideGlass.rotation.x = -0.05;
    const rearSideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.43, 0.55), windowGlass);
    rearSideGlass.position.set(side * 0.842, 1.29, 0.56);
    rearSideGlass.rotation.x = 0.04;
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.56, 0.075), windowSeal);
    bPillar.position.set(side * 0.865, 1.29, 0.25);
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.18), sideTrim);
    mirrorStem.position.set(side * 0.99, 1.25, -0.62);
    const mirrorShell = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.24), sidePaint);
    mirrorShell.position.set(side * 1.055, 1.32, -0.66);
    const mirrorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.095, 0.16), chromeMat);
    mirrorGlass.position.set(side * 1.16, 1.33, -0.66);
    const handleFront = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.18), handleMat);
    handleFront.position.set(side * 1.01, 0.91, -0.18);
    const handleRear = handleFront.clone();
    handleRear.position.z = 0.69;
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 1.68), sideTrim);
    rocker.position.set(side * 0.985, 0.49, 0.06);
    root.add(frontSideGlass, rearSideGlass, bPillar, mirrorStem, mirrorShell, mirrorGlass, handleFront, handleRear, rocker);

    // Sculpted wheel-arch lips sit just outside each tyre and visually connect
    // the wheel wells to the body panels.
    for (const wz of [-1.35, 1.35]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.51, 0.045, 8, 28, Math.PI),
        sidePaint,
      );
      arch.position.set(side * 0.99, 0.43, wz);
      arch.rotation.set(0, Math.PI / 2, Math.PI);
      arch.scale.set(1, 1.12, 1);
      root.add(arch);
    }
  }

  // Hood shut-lines, lower front splitter, rear diffuser fins and exhaust finishers.
  const hoodSeamMat = new THREE.MeshStandardMaterial({ name: 'panel_gap', color: 0x272b2e, roughness: 0.9 });
  for (const side of [-1, 1]) {
    const hoodSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 1.12), hoodSeamMat);
    hoodSeam.position.set(side * 0.76, 0.91, -1.34);
    const diffuserFin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.34), trimMat);
    diffuserFin.position.set(side * 0.48, 0.29, 2.17);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 12), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(side * 0.62, 0.36, 2.25);
    root.add(hoodSeam, diffuserFin, exhaust);
  }

  const headMat = new THREE.MeshStandardMaterial({ name: 'headlights', color: 0xfff5d6, emissive: 0xffe49e, emissiveIntensity: 1.5 });
  const brakeMat = new THREE.MeshStandardMaterial({ name: 'brakeLights', color: 0xb91c1c, emissive: 0xff1e1e, emissiveIntensity: 0.65 });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.08), headMat);
  hlL.position.set(-0.7, 0.72, -2.15);
  const hlR = hlL.clone();
  hlR.position.x = 0.7;
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), brakeMat);
  tlL.position.set(-0.68, 0.8, 2.18);
  const tlR = tlL.clone();
  tlR.position.x = 0.68;
  root.add(hlL, hlR, tlL, tlR);

  const wheelDefs = [
    [-0.98, 0.42, -1.35, true, 'wheel_FL', 'frontSteerPivot_0'],
    [0.98, 0.42, -1.35, true, 'wheel_FR', 'frontSteerPivot_1'],
    [-0.98, 0.42, 1.35, false, 'wheel_RL', ''],
    [0.98, 0.42, 1.35, false, 'wheel_RR', ''],
  ];
  for (const [wx, wy, wz, isFront, wName, pivName] of wheelDefs) {
    const w = makeDetailedWheel(0.42, 0.28, tyreMat, rimMat);
    w.name = wName;
    if (isFront) {
      const piv = new THREE.Group();
      piv.name = pivName;
      piv.position.set(wx, wy, wz);
      piv.add(w);
      root.add(piv);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }

  return root;
}

function buildPolice990Glb() {
  const root = new THREE.Group();
  root.name = 'police_990_root';

  const whiteMat = new THREE.MeshStandardMaterial({ name: 'police_white', color: 0xf4f5f7, roughness: 0.28, metalness: 0.14 });
  const navyMat = new THREE.MeshStandardMaterial({ name: 'police_navy', color: 0x122b5e, roughness: 0.42 });
  const blackMat = new THREE.MeshStandardMaterial({ name: 'police_trim', color: 0x16191d, roughness: 0.74, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ name: 'cab_glass', color: 0x8db3c9, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.3 });
  const tyreMat = new THREE.MeshStandardMaterial({ name: 'rubber_tyre', color: 0x16181c, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ name: 'steel_rim', color: 0x9aa4af, roughness: 0.38, metalness: 0.75 });

  // Tall 4x4 double-cab pickup silhouette with heavy bullbar & rear box canopy
  const frontBonnet = extrudeBody(
    [
      [-2.42, 0.5],
      [-2.46, 0.98],
      [-2.25, 1.18],
      [-1.08, 1.24],
      [-1.05, 0.5],
    ],
    2.04,
    whiteMat,
    0.04,
  );
  frontBonnet.position.set(0, 0.87, -1.75);
  const bedBody = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.72, 2.02), whiteMat);
  bedBody.position.set(0, 0.88, 1.46);
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.36, 1.72), whiteMat);
  cabFloor.position.set(0, 0.68, -0.26);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.1, 1.48), whiteMat);
  cabRoof.position.set(0, 1.88, -0.24);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.78, 1.96), whiteMat);
  canopy.position.set(0, 1.62, 1.48);
  const canopyBand = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.22, 1.98), navyMat);
  canopyBand.position.set(0, 1.58, 1.48);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.64, 0.04), glassMat);
  windshield.position.set(0, 1.52, -0.9);
  windshield.rotation.x = 0.34;
  root.add(frontBonnet, bedBody, cabFloor, cabRoof, canopy, canopyBand, windshield);

  // Glazed double-cab side windows, mirrors, door hardware and a deeper front grille.
  for (const side of [-1, 1]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 1.18), glassMat);
    sideGlass.position.set(side * 0.99, 1.52, -0.26);
    root.add(sideGlass);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), blackMat);
    mirror.position.set(side * 1.12, 1.55, -0.78);
    root.add(mirror);
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 1.38), blackMat);
    step.position.set(side * 1.06, 0.48, 0.25);
    root.add(step);
    for (const z of [-0.25, 0.82]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.18), rimMat);
      handle.position.set(side * 1.035, 1.02, z);
      root.add(handle);
    }
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.34, 0.08), blackMat);
  grille.position.set(0, 0.9, -2.57);
  root.add(grille);
  for (let i = 0; i < 5; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.025, 0.035), rimMat);
    bar.position.set(0, 0.78 + i * 0.06, -2.62);
    root.add(bar);
  }
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), glassMat);
    lamp.position.set(side * 0.78, 1.05, -2.5);
    root.add(lamp);
  }

  // Heavy 4x4 bullbar & side steps
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.32, 0.3), blackMat);
  frontBumper.position.set(0, 0.58, -2.52);
  const bullbarBase = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.09, 0.12), blackMat);
  bullbarBase.position.set(0, 1.12, -2.62);
  const bullbarPostL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.12), blackMat);
  bullbarPostL.position.set(-0.54, 0.88, -2.62);
  const bullbarPostR = bullbarPostL.clone();
  bullbarPostR.position.x = 0.54;
  const rollBar = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.055, 8, 14, Math.PI), blackMat);
  rollBar.position.set(0, 1.24, 0.52);
  root.add(frontBumper, bullbarBase, bullbarPostL, bullbarPostR, rollBar);

  // Dual Left/Right strobe beacons
  const blueBeaconL = new THREE.MeshStandardMaterial({ name: 'blueBeaconL', color: 0x2563eb, emissive: 0x1d8cff, emissiveIntensity: 1.5 });
  const blueBeaconR = new THREE.MeshStandardMaterial({ name: 'blueBeaconR', color: 0x2563eb, emissive: 0x1d8cff, emissiveIntensity: 1.5 });
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 0.28), blackMat);
  barBase.position.set(0, 1.96, -0.45);
  const podL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.26), blueBeaconL);
  podL.position.set(-0.38, 2.04, -0.45);
  const podR = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.26), blueBeaconR);
  podR.position.set(0.38, 2.04, -0.45);
  // Animated blue beacon domes are attached by the runtime rig so their flash state stays synchronised.

  const seatMount = new THREE.Group();
  seatMount.name = 'seatMount';
  seatMount.position.set(0.46, 0.72, -0.35);
  const steeringWheel = new THREE.Group();
  steeringWheel.name = 'steeringWheel';
  steeringWheel.position.set(0.46, 1.24, -0.82);
  steeringWheel.rotation.x = -0.45;
  steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 16), blackMat));
  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.name = 'driverDoorPivot';
  driverDoorPivot.position.set(1.01, 0.96, -0.98);
  const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.92), whiteMat);
  doorSkin.position.set(-0.04, 0, 0.46);
  driverDoorPivot.add(doorSkin);
  root.add(seatMount, steeringWheel, driverDoorPivot);

  const wheelDefs = [
    [-1.02, 0.48, -1.55, true, 'wheel_FL', 'frontSteerPivot_0'],
    [1.02, 0.48, -1.55, true, 'wheel_FR', 'frontSteerPivot_1'],
    [-1.02, 0.48, 1.52, false, 'wheel_RL', ''],
    [1.02, 0.48, 1.52, false, 'wheel_RR', ''],
  ];
  for (const [wx, wy, wz, isFront, wName, pivName] of wheelDefs) {
    const w = makeDetailedWheel(0.48, 0.32, tyreMat, rimMat);
    w.name = wName;
    if (isFront) {
      const piv = new THREE.Group();
      piv.name = pivName;
      piv.position.set(wx, wy, wz);
      piv.add(w);
      root.add(piv);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }

  return root;
}

function buildDirectorate040Glb() {
  const root = new THREE.Group();
  root.name = 'directorate_040_root';

  const whiteMat = new THREE.MeshStandardMaterial({ name: 'dir_white', color: 0xf6f6f3, roughness: 0.25, metalness: 0.2 });
  const blueMat = new THREE.MeshStandardMaterial({ name: 'dir_blue', color: 0x144291, roughness: 0.38 });
  const yellowMat = new THREE.MeshStandardMaterial({ name: 'dir_yellow', color: 0xfacc15, roughness: 0.34, emissive: 0x443300, emissiveIntensity: 0.2 });
  const blackMat = new THREE.MeshStandardMaterial({ name: 'dir_trim', color: 0x1a1e24, roughness: 0.75, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ name: 'sedan_glass', color: 0x8bb6cc, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.3 });
  const tyreMat = new THREE.MeshStandardMaterial({ name: 'rubber_tyre', color: 0x16181c, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ name: 'alloy_rim', color: 0xc2cbd4, roughness: 0.25, metalness: 0.85 });

  // Sleek low-profile 4-door patrol sedan + roof ANPR camera pod & rear lip spoiler
  const frontClip = extrudeBody(
    [
      [-2.26, 0.34],
      [-2.3, 0.68],
      [-2.12, 0.84],
      [-0.7, 0.96],
      [-0.64, 0.34],
    ],
    1.9,
    whiteMat,
    0.04,
  );
  frontClip.position.set(0, 0.65, -1.47);
  const rearClip = extrudeBody(
    [
      [0.64, 0.34],
      [0.64, 0.96],
      [1.26, 0.96],
      [2.2, 0.92],
      [2.26, 0.68],
      [2.22, 0.34],
    ],
    1.9,
    whiteMat,
    0.04,
  );
  rearClip.position.set(0, 0.65, 1.45);
  const lowerFloor = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.45), whiteMat);
  lowerFloor.position.set(0, 0.44, 0);
  const roof = extrudeBody(
    [
      [-0.3, 1.44],
      [-0.2, 1.52],
      [0.7, 1.52],
      [0.8, 1.44],
    ],
    1.58,
    whiteMat,
    0.03,
  );
  roof.position.set(0, 1.48, 0.25);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 0.035), glassMat);
  windshield.position.set(0, 1.2, -0.52);
  windshield.rotation.x = 0.46;
  const lipSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.16), blueMat);
  lipSpoiler.position.set(0, 0.99, 2.16);
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.025, 0.5), yellowMat);
  hoodStripe.position.set(0, 0.89, -1.8);
  const trunkBand = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 0.1), blueMat);
  trunkBand.position.set(0, 0.84, 2.24);
  root.add(frontClip, rearClip, lowerFloor, roof, windshield, lipSpoiler, hoodStripe, trunkBand);

  // Sedan side glazing, flush handles, mirror housings and a layered front fascia.
  for (const side of [-1, 1]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 1.24), glassMat);
    sideGlass.position.set(side * 0.94, 1.23, 0.22);
    root.add(sideGlass);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.2), blackMat);
    mirror.position.set(side * 1.04, 1.28, -0.62);
    root.add(mirror);
    for (const z of [-0.15, 0.72]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.15), rimMat);
      handle.position.set(side * 0.96, 0.95, z);
      root.add(handle);
    }
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.08), blackMat);
  grille.position.set(0, 0.7, -2.36);
  root.add(grille);
  for (const side of [-1, 1]) {
    const headlamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.07), glassMat);
    headlamp.position.set(side * 0.67, 0.78, -2.34);
    root.add(headlamp);
  }

  // Slim low-profile blue lightbar + distinct ANPR camera gantry pod
  const blueBeacon = new THREE.MeshStandardMaterial({ name: 'blueBeacon', color: 0x1d8cff, emissive: 0x0ea5e9, emissiveIntensity: 1.5 });
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.2), blueBeacon);
  lowBar.position.set(0, 1.6, 0.12);
  const anprPod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.28), blackMat);
  anprPod.position.set(0, 1.62, -0.18);
  const anprLens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 10), yellowMat);
  anprLens.rotation.x = Math.PI / 2;
  anprLens.position.set(0.11, 1.62, -0.33);
  // The runtime rig adds animated blue/amber beacon elements; retain only the ANPR camera hardware.
  root.add(anprPod, anprLens);

  const seatMount = new THREE.Group();
  seatMount.name = 'seatMount';
  seatMount.position.set(0.42, 0.54, 0.05);
  const steeringWheel = new THREE.Group();
  steeringWheel.name = 'steeringWheel';
  steeringWheel.position.set(0.42, 1.0, -0.45);
  steeringWheel.rotation.x = -0.45;
  steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 16), blackMat));
  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.name = 'driverDoorPivot';
  driverDoorPivot.position.set(0.92, 0.78, -0.58);
  const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.96), whiteMat);
  doorSkin.position.set(-0.04, 0, 0.48);
  driverDoorPivot.add(doorSkin);
  root.add(seatMount, steeringWheel, driverDoorPivot);

  const wheelDefs = [
    [-0.95, 0.4, -1.42, true, 'wheel_FL', 'frontSteerPivot_0'],
    [0.95, 0.4, -1.42, true, 'wheel_FR', 'frontSteerPivot_1'],
    [-0.95, 0.4, 1.42, false, 'wheel_RL', ''],
    [0.95, 0.4, 1.42, false, 'wheel_RR', ''],
  ];
  for (const [wx, wy, wz, isFront, wName, pivName] of wheelDefs) {
    const w = makeDetailedWheel(0.4, 0.26, tyreMat, rimMat);
    w.name = wName;
    if (isFront) {
      const piv = new THREE.Group();
      piv.name = pivName;
      piv.position.set(wx, wy, wz);
      piv.add(w);
      root.add(piv);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }

  return root;
}

function buildDornier228Glb() {
  const root = new THREE.Group();
  root.name = 'dornier_228_root';
  const bodyTilt = new THREE.Group();
  bodyTilt.name = 'bodyTilt';
  root.add(bodyTilt);

  const whiteMat = new THREE.MeshPhysicalMaterial({
    name: 'dornier_white',
    color: 0xf4f5f0,
    roughness: 0.22,
    metalness: 0.18,
    clearcoat: 0.68,
    clearcoatRoughness: 0.14,
  });
  const navyMat = new THREE.MeshPhysicalMaterial({
    name: 'dornier_navy',
    color: 0x0f2544,
    roughness: 0.28,
    metalness: 0.28,
    clearcoat: 0.56,
    clearcoatRoughness: 0.16,
  });
  const greenMat = new THREE.MeshPhysicalMaterial({
    name: 'dornier_green',
    color: 0x166534,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.38,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    name: 'dornier_gold',
    color: 0xfacc15,
    roughness: 0.32,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({ name: 'dornier_dark', color: 0x1d242a, roughness: 0.38, metalness: 0.76 });
  const chromeMat = new THREE.MeshStandardMaterial({ name: 'dornier_chrome', color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    name: 'cockpit_glass',
    color: 0x7ab8d9,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 0.95,
    transparent: true,
    opacity: 0.36,
  });
  const cabinWinMat = new THREE.MeshStandardMaterial({ name: 'dornier_cabin_glass', color: 0x0f2230, roughness: 0.08, metalness: 0.85 });

  // Exact Z-Y contour extrude helper (shape X -> +Z, shape Y -> +Y, centered on X = 0)
  const extrudeSideZY = (pts, width, mat, bevel = 0.06) => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const innerW = Math.max(0.06, width - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: innerW,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 8,
    });
    geo.translate(0, 0, -innerW * 0.5);
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Sculpted twin-turboprop fuselage (streamlined nose -> cabin -> upswept rear tailcone)
  const fuselage = extrudeSideZY(
    [
      [-6.35, 1.18],
      [-6.0, 1.42],
      [-5.18, 1.58],
      [-4.6, 2.28],
      [-3.95, 2.48],
      [2.15, 2.48],
      [4.55, 2.24],
      [5.55, 2.12],
      [5.42, 1.72],
      [2.55, 0.96],
      [-4.95, 0.90],
      [-6.12, 1.06],
    ],
    1.86,
    whiteMat,
    0.18,
  );
  bodyTilt.add(fuselage);

  // Contoured Atlantic-navy underbelly shell & smooth wing-root saddle fairing
  const belly = extrudeSideZY(
    [
      [-5.45, 1.02],
      [-4.7, 1.28],
      [2.3, 1.28],
      [4.95, 1.78],
      [2.5, 0.92],
      [-4.85, 0.87],
    ],
    1.80,
    navyMat,
    0.12,
  );
  const noseRadome = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 14), darkMat);
  noseRadome.scale.set(0.98, 0.8, 1.72);
  noseRadome.position.set(0, 1.18, -6.02);
  const wingFairing = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 3.6, 8, 14), whiteMat);
  wingFairing.rotation.x = Math.PI / 2;
  wingFairing.scale.set(1.65, 1.0, 0.52);
  wingFairing.position.set(0, 2.45, -0.35);
  bodyTilt.add(belly, noseRadome, wingFairing);

  // Sweeping emerald-green & gold livery cheatlines + framed cabin passenger windows
  for (const sx of [-0.95, 0.95]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.21, 8.95), greenMat);
    stripe.position.set(sx, 1.4, -0.2);
    const goldPin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 8.85), goldMat);
    goldPin.position.set(sx, 1.54, -0.2);
    bodyTilt.add(stripe, goldPin);

    for (let wz = -2.85; wz <= 1.95; wz += 0.78) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.40, 0.52), chromeMat);
      bezel.position.set(sx, 1.84, wz);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.32, 0.44), cabinWinMat);
      win.position.set(sx, 1.84, wz);
      bodyTilt.add(bezel, win);
    }
  }

  // Twin pitots & raked flight-deck glazing with mullions
  for (const px of [-0.34, 0.34]) {
    const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.45, 6), chromeMat);
    pitot.rotation.x = Math.PI / 2;
    pitot.position.set(px, 1.14, -6.28);
    bodyTilt.add(pitot);
  }
  const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.64, 1.24), glassMat);
  cockpitGlass.position.set(0, 1.98, -4.38);
  cockpitGlass.rotation.x = 0.50;
  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.08), darkMat);
  centerMullion.position.set(0, 2.02, -4.82);
  centerMullion.rotation.x = 0.55;
  for (const sx of [-0.76, 0.76]) {
    const sideMullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.08), darkMat);
    sideMullion.position.set(sx, 2.0, -4.58);
    sideMullion.rotation.x = 0.52;
    bodyTilt.add(sideMullion);
  }
  bodyTilt.add(cockpitGlass, centerMullion);

  const pilotSeatMount = new THREE.Group();
  pilotSeatMount.name = 'pilotSeatMount';
  pilotSeatMount.position.set(0.32, 1.25, -4.25);
  const copilotSeatMount = new THREE.Group();
  copilotSeatMount.name = 'copilotSeatMount';
  copilotSeatMount.position.set(-0.32, 1.25, -4.25);
  bodyTilt.add(pilotSeatMount, copilotSeatMount);

  const seatMat = new THREE.MeshStandardMaterial({ name: 'dornier_seat_fabric', color: 0x26333a, roughness: 0.88 });
  const panelMat = new THREE.MeshStandardMaterial({ name: 'dornier_instrument_panel', color: 0x151d23, roughness: 0.72, metalness: 0.18 });
  const displayMat = new THREE.MeshStandardMaterial({ name: 'dornier_avionics_display', color: 0x173b43, emissive: 0x0b6670, emissiveIntensity: 0.55, roughness: 0.28 });
  for (const mount of [pilotSeatMount, copilotSeatMount]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.44), seatMat);
    seatBase.position.set(0, -0.22, 0.22);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.14), seatMat);
    seatBack.position.set(0, 0.08, 0.42);
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.16), seatMat);
    headrest.position.set(0, 0.43, 0.43);
    mount.add(seatBase, seatBack, headrest);
  }
  const instrumentPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 0.18), panelMat);
  instrumentPanel.position.set(0, 1.67, -3.63);
  instrumentPanel.rotation.x = -0.18;
  bodyTilt.add(instrumentPanel);
  for (const x of [-0.46, -0.15, 0.15, 0.46]) {
    const display = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.025), displayMat);
    display.position.set(x, 1.72, -3.73);
    bodyTilt.add(display);
  }
  for (const x of [-0.32, 0.32]) {
    const yoke = new THREE.Group();
    yoke.position.set(x, 1.5, -3.92);
    const grip = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 14), darkMat);
    grip.rotation.x = Math.PI / 2;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.24, 7), darkMat);
    stem.position.y = -0.13;
    yoke.add(grip, stem);
    bodyTilt.add(yoke);
  }

  const cabinDoorPivot = new THREE.Group();
  cabinDoorPivot.name = 'cabinDoorPivot';
  cabinDoorPivot.position.set(-0.92, 1.45, -3.5);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.88), greenMat);
  doorPanel.position.set(0, 0, 0.44);
  cabinDoorPivot.add(doorPanel);
  bodyTilt.add(cabinDoorPivot);

  // Tapered high supercritical wings (ExtrudeGeometry planform) + blended upturned winglets
  const wingPlan = new THREE.Shape();
  wingPlan.moveTo(-7.35, -0.35);
  wingPlan.lineTo(-2.75, -1.25);
  wingPlan.lineTo(2.75, -1.25);
  wingPlan.lineTo(7.35, -0.35);
  wingPlan.lineTo(7.35, 0.55);
  wingPlan.lineTo(2.75, 0.85);
  wingPlan.lineTo(-2.75, 0.85);
  wingPlan.lineTo(-7.35, 0.55);
  wingPlan.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingPlan, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.055,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.computeVertexNormals();
  const mainWing = new THREE.Mesh(wingGeo, whiteMat);
  mainWing.position.set(0, 2.58, -0.2);
  mainWing.castShadow = true;
  mainWing.receiveShadow = true;
  bodyTilt.add(mainWing);

  for (const side of [-1, 1]) {
    // Blended swept upturned winglet + leading-edge de-ice boot + flap track canoes
    const winglet = extrudeSideZY(
      [
        [-0.38, 0.0],
        [0.02, 0.82],
        [0.52, 0.82],
        [0.48, 0.0],
      ],
      0.10,
      navyMat,
      0.02,
    );
    winglet.position.set(side * 7.45, 2.56, 0.12);
    winglet.rotation.z = side * -0.28;
    bodyTilt.add(winglet);

    for (const fx of [1.8, 3.9]) {
      const canoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.65, 5, 8), navyMat);
      canoe.rotation.x = Math.PI / 2;
      canoe.position.set(side * fx, 2.40, 0.65);
      bodyTilt.add(canoe);
    }
  }

  const aileronL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.38), greenMat);
  aileronL.name = 'aileron-l';
  aileronL.position.set(-5.25, 2.50, 0.62);
  const aileronR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.38), greenMat);
  aileronR.name = 'aileron-r';
  aileronR.position.set(5.25, 2.50, 0.62);

  const flapL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.42), navyMat);
  flapL.name = 'flap-l';
  flapL.position.set(-2.2, 2.48, 0.72);
  const flapR = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.42), navyMat);
  flapR.name = 'flap-r';
  flapR.position.set(2.2, 2.48, 0.72);
  bodyTilt.add(aileronL, aileronR, flapL, flapR);

  // Swept horizontal tailplane & tall swept dorsal vertical fin with dynamic livery curve
  const hTailPlan = new THREE.Shape();
  hTailPlan.moveTo(-2.55, 0.25);
  hTailPlan.lineTo(-0.45, -0.45);
  hTailPlan.lineTo(0.45, -0.45);
  hTailPlan.lineTo(2.55, 0.25);
  hTailPlan.lineTo(2.55, 0.72);
  hTailPlan.lineTo(-2.55, 0.72);
  hTailPlan.closePath();
  const hTailGeo = new THREE.ExtrudeGeometry(hTailPlan, {
    depth: 0.10,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hTailGeo.rotateX(Math.PI / 2);
  const hTail = new THREE.Mesh(hTailGeo, whiteMat);
  hTail.position.set(0, 2.08, 4.45);
  hTail.castShadow = true;

  const elevator = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 0.36), navyMat);
  elevator.name = 'elevator';
  elevator.position.set(0, 2.04, 5.18);

  const vTail = extrudeSideZY(
    [
      [2.65, 2.38],
      [4.28, 4.55],
      [5.35, 4.55],
      [5.18, 2.08],
    ],
    0.20,
    navyMat,
    0.035,
  );
  const vTailStripe = extrudeSideZY(
    [
      [3.35, 2.42],
      [4.45, 4.20],
      [4.92, 4.20],
      [4.12, 2.35],
    ],
    0.22,
    greenMat,
    0.02,
  );
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.48), whiteMat);
  rudder.name = 'rudder';
  rudder.position.set(0, 3.35, 5.42);
  bodyTilt.add(hTail, elevator, vTail, vTailStripe, rudder);

  // Contoured Garrett TPE331 nacelles, chrome intake lip rings, chin scoops & 4-blade props
  for (const [px, pName] of [[-2.92, 'prop-left'], [2.92, 'prop-right']]) {
    const nac = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 2.25, 8, 14), whiteMat);
    nac.rotation.x = Math.PI / 2;
    nac.scale.set(0.95, 1, 1.08);
    nac.position.set(px, 2.24, -0.95);
    nac.castShadow = true;

    const nacStripe = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 2.1), navyMat);
    nacStripe.position.set(px, 2.18, -0.95);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 18), chromeMat);
    lip.position.set(px, 2.24, -2.18);
    const chinScoop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.44), darkMat);
    chinScoop.position.set(px, 1.96, -1.96);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.48, 10), darkMat);
    exhaust.rotation.x = Math.PI / 2 + 0.15;
    exhaust.position.set(px, 2.10, 0.36);
    bodyTilt.add(nac, nacStripe, lip, chinScoop, exhaust);

    const prop = new THREE.Group();
    prop.name = pName;
    prop.position.set(px, 2.26, -2.35);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.50, 14), chromeMat);
    spinner.rotation.x = -Math.PI / 2;
    spinner.position.z = -0.20;
    prop.add(spinner);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 0.032), darkMat);
      blade.rotation.z = (i * Math.PI) / 2;
      blade.rotation.y = 0.24;
      prop.add(blade);
    }
    bodyTilt.add(prop);
  }

  // Retractable tricycle landing gear named for discoverAircraftAnimNodes animation + rolling wheels
  const gearGroup = new THREE.Group();
  gearGroup.name = 'gearGroup';
  const tyreMat = new THREE.MeshStandardMaterial({ name: 'gear_tyre', color: 0x16181c, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ name: 'gear_rim', color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });

  const gearConfigs = [
    { name: 'gear-nose', wheelName: 'wheel-nose', x: 0, pivotY: 0.94, z: -4.2, r: 0.26, w: 0.15, twin: true },
    { name: 'gear-main-l', wheelName: 'wheel-main-l', x: -1.24, pivotY: 0.98, z: 0.42, r: 0.35, w: 0.22, twin: false },
    { name: 'gear-main-r', wheelName: 'wheel-main-r', x: 1.24, pivotY: 0.98, z: 0.42, r: 0.35, w: 0.22, twin: false },
  ];

  for (const cfg of gearConfigs) {
    const pivot = new THREE.Group();
    pivot.name = cfg.name;
    pivot.position.set(cfg.x, cfg.pivotY, cfg.z);
    const dropLen = cfg.pivotY - cfg.r;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, dropLen * 0.62, 10), darkMat);
    upper.position.y = -dropLen * 0.31;
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, dropLen * 0.56, 10), chromeMat);
    piston.position.y = -dropLen + dropLen * 0.28;
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, dropLen * 0.68, 8), darkMat);
    brace.position.set(0, -dropLen * 0.36, cfg.name === 'gear-nose' ? 0.14 : -0.14);
    brace.rotation.x = cfg.name === 'gear-nose' ? 0.36 : -0.36;

    const wheelGroup = new THREE.Group();
    wheelGroup.name = cfg.wheelName;
    wheelGroup.position.set(0, -dropLen, 0);
    const offsets = cfg.twin ? [-cfg.w * 0.66, cfg.w * 0.66] : [0];
    for (const ox of offsets) {
      const w = makeDetailedWheel(cfg.r, cfg.w, tyreMat, rimMat);
      w.position.x = ox;
      wheelGroup.add(w);
    }
    pivot.add(upper, piston, brace, wheelGroup);
    gearGroup.add(pivot);
  }

  for (const sx of [-1.14, 1.14]) {
    const sponson = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.18, 6, 10), navyMat);
    sponson.rotation.x = Math.PI / 2;
    sponson.position.set(sx, 0.95, 0.42);
    gearGroup.add(sponson);
  }
  bodyTilt.add(gearGroup);

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 22, 16),
    new THREE.MeshBasicMaterial({ name: 'shield_bubble', color: 0x38bdf8, transparent: true, opacity: 0.2, wireframe: true }),
  );
  shieldBubble.name = 'shieldBubble';
  shieldBubble.position.set(0, 1.7, 0);
  shieldBubble.visible = false;
  bodyTilt.add(shieldBubble);

  return root;
}

function buildMarketBuildingsGlb() {
  const root = new THREE.Group();
  root.name = 'market_buildings_root';

  const wallMat = new THREE.MeshStandardMaterial({ name: 'market_plaster', color: 0xeadfce, roughness: 0.86, metalness: 0.03 });
  const accentMat = new THREE.MeshStandardMaterial({ name: 'market_dado', color: 0x166534, roughness: 0.72, metalness: 0.06 });
  const roofMat = new THREE.MeshStandardMaterial({ name: 'market_corrugated', color: 0xc2c8cf, roughness: 0.52, metalness: 0.58 });
  const steelMat = new THREE.MeshStandardMaterial({ name: 'market_steel', color: 0x3b4754, roughness: 0.55, metalness: 0.55 });
  const plinthMat = new THREE.MeshStandardMaterial({ name: 'market_concrete', color: 0xa29a8e, roughness: 0.88 });

  // Reusable 1x1 normalized Malawi Shopfront module (scalable per building spec)
  const shopModule = new THREE.Group();
  shopModule.name = 'shopfront_module';
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.26, 8.2), plinthMat);
  plinth.position.set(0, 0.13, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(10.0, 4.2, 7.8), wallMat);
  body.position.set(0, 2.26, -0.08);
  const dado = new THREE.Mesh(new THREE.BoxGeometry(10.04, 0.92, 7.84), accentMat);
  dado.position.set(0, 0.62, -0.08);
  const veranda = new THREE.Mesh(new THREE.BoxGeometry(10.12, 0.18, 2.2), plinthMat);
  veranda.position.set(0, 0.09, 4.85);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(10.55, 0.1, 2.65), roofMat);
  awning.position.set(0, 2.82, 4.92);
  awning.rotation.x = 0.16;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.16, 8.4), roofMat);
  roof.position.set(0, 4.5, -0.08);
  roof.rotation.x = 0.08;
  shopModule.add(plinth, body, dado, veranda, awning, roof);
  for (const px of [-4.6, -1.5, 1.5, 4.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 0.16), steelMat);
    post.position.set(px, 1.48, 5.82);
    shopModule.add(post);
  }
  root.add(shopModule);

  // Market Canopy Stall module
  const stallModule = new THREE.Group();
  stallModule.name = 'stall_module';
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.12, 2.85), accentMat);
  canopy.position.set(0, 2.55, 0.05);
  canopy.rotation.x = 0.16;
  const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 1.05), plinthMat);
  table.position.set(0, 0.45, 0.18);
  stallModule.add(canopy, table);
  root.add(stallModule);

  return root;
}

/** Authored, material-merged Lilongwe 2063 landmark GLB pack. */
function buildLilongweLandmarksGlb() {
  const root = new THREE.Group();
  root.name = 'lilongwe_landmarks_root';
  const mats = {
    concrete: new THREE.MeshStandardMaterial({ name: 'landmark_concrete', color: 0xb9b2a5, roughness: 0.86 }),
    limestone: new THREE.MeshStandardMaterial({ name: 'landmark_limestone', color: 0xd8d0c0, roughness: 0.78 }),
    glass: new THREE.MeshPhysicalMaterial({ name: 'landmark_blue_glass', color: 0x527f91, roughness: 0.16, metalness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.1 }),
    greenGlass: new THREE.MeshPhysicalMaterial({ name: 'landmark_green_glass', color: 0x2f7967, roughness: 0.18, metalness: 0.34, clearcoat: 0.82 }),
    metal: new THREE.MeshStandardMaterial({ name: 'landmark_dark_metal', color: 0x26343b, roughness: 0.42, metalness: 0.68 }),
    bronze: new THREE.MeshStandardMaterial({ name: 'landmark_bronze', color: 0x9a7042, roughness: 0.38, metalness: 0.58 }),
    roof: new THREE.MeshStandardMaterial({ name: 'landmark_roof_membrane', color: 0x38464b, roughness: 0.68, metalness: 0.24 }),
    apron: new THREE.MeshStandardMaterial({ name: 'hangar_apron', color: 0x3b4143, roughness: 0.94 }),
    marking: new THREE.MeshStandardMaterial({ name: 'apron_marking', color: 0xe9e6dc, roughness: 0.8 }),
  };
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const makeBuilding = (name, buildParts) => {
    const group = new THREE.Group();
    group.name = name;
    const buckets = new Map();
    const addBox = (material, x, y, z, sx, sy, sz, rz = 0) => {
      const geometry = unitBox.clone();
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)),
        new THREE.Vector3(sx, sy, sz),
      );
      geometry.applyMatrix4(matrix);
      if (!buckets.has(material)) buckets.set(material, []);
      buckets.get(material).push(geometry);
    };
    buildParts(addBox);
    for (const [material, geometries] of buckets) {
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((geometry) => geometry.dispose());
      if (!merged) continue;
      merged.computeVertexNormals();
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  };

  const civicTower = makeBuilding('civic_tower', (b) => {
    b(mats.limestone, 0, 1, 0, 27, 2, 23);
    b(mats.concrete, 0, 19, 0, 20, 34, 17);
    b(mats.metal, 0, 37, 0, 21, 1, 18);
    b(mats.roof, 0, 38, 0, 18, 0.5, 15);
    for (const y of [7, 15, 23, 31]) {
      for (const z of [-8.62, 8.62]) b(mats.glass, 0, y, z, 16, 2.55, 0.12);
      for (const x of [-10.12, 10.12]) b(mats.glass, x, y, 0, 0.12, 2.55, 13);
    }
    for (const x of [-9, -6, -3, 0, 3, 6, 9]) {
      b(mats.metal, x, 19, -8.78, 0.22, 34, 0.18);
      b(mats.metal, x, 19, 8.78, 0.22, 34, 0.18);
    }
    for (const y of [3, 11, 19, 27, 35]) {
      b(mats.bronze, 0, y, -8.78, 20.5, 0.18, 0.22);
      b(mats.bronze, 0, y, 8.78, 20.5, 0.18, 0.22);
    }
    b(mats.metal, 0, 40, 0, 2, 4, 2);
    b(mats.bronze, 0, 43, 0, 0.32, 2.4, 0.32);
    b(mats.limestone, 0, 2.2, -12.1, 12, 1.8, 1.2);
  });
  const ministry = makeBuilding('ministry_complex', (b) => {
    b(mats.limestone, 0, 0.6, 0, 38, 1.2, 30);
    b(mats.concrete, -11, 7, 0, 15, 12, 25);
    b(mats.concrete, 11, 7, 0, 15, 12, 25);
    b(mats.glass, 0, 7, -1, 8, 12, 24);
    b(mats.roof, 0, 13.2, 0, 39, 0.8, 31);
    b(mats.metal, 0, 2.5, -15.2, 30, 0.5, 0.35);
    for (const x of [-13, -7, 7, 13]) b(mats.limestone, x, 4.7, -12.8, 0.7, 8.8, 0.7);
    for (const y of [3.2, 7, 10.8]) {
      for (const x of [-11, 11]) {
        b(mats.greenGlass, x, y, -12.66, 10.8, 2.1, 0.12);
        b(mats.greenGlass, x, y, 12.66, 10.8, 0.12);
      }
    }
    b(mats.metal, 0, 1.9, -15.5, 8, 3.6, 0.3);
    b(mats.bronze, 0, 14.1, 0, 5, 0.4, 4);
    for (const x of [-2.6, 0, 2.6]) b(mats.metal, x, 17, 0, 0.12, 5.5, 0.12);
    b(mats.limestone, 0, 2.2, 15.6, 18, 0.45, 1.0);
  });
  const hangar = makeBuilding('chisamba_hangar', (b) => {
    // Concrete apron pad spanning hangar doorway onto aircraft bay (shifted -6m X so warbird at -34 clears doorway at -39)
    b(mats.apron, -3, 0.11, 0, 26, 0.22, 34);
    b(mats.concrete, -14.8, 4.5, 0, 0.5, 9, 27.6);
    b(mats.concrete, -6, 4.5, -13.6, 17.8, 9, 0.5);
    b(mats.concrete, -6, 4.5, 13.6, 17.8, 9, 0.5);
    // Bay roof & structural trusses
    b(mats.roof, -6, 9.5, 0, 19.6, 1.0, 29.2);
    for (const z of [-10, -3.3, 3.3, 10]) {
      b(mats.metal, -6, 8.6, z, 17.4, 0.45, 0.35);
      b(mats.metal, -6, 10.25, z, 19.8, 0.24, 0.28);
    }
    // Open sliding doors & fascia girder on east face (x = +2.8 local -> -39.2 world)
    b(mats.metal, 2.8, 8.3, 0, 0.65, 1.4, 27.8);
    for (const dz of [-10.4, 10.4]) b(mats.metal, 2.85, 3.8, dz, 0.42, 7.6, 6.8);
    for (const dz of [-10.4, 10.4]) b(mats.bronze, 2.9, 1.4, dz, 0.46, 0.36, 6.6);
    // Clerestory glazing band & side annex
    for (const z of [-9, -6, -3, 0, 3, 6, 9]) b(mats.glass, 2.95, 7.2, z, 0.12, 1.1, 2.5);
    b(mats.limestone, -7.5, 2.1, 16.8, 10.5, 4.2, 6.4);
    b(mats.roof, -7.5, 4.35, 16.8, 11.2, 0.3, 7.0);
    // Apron yellow taxi stand guide lines
    for (const bz of [-11, -5.5, 0, 5.5, 11]) b(mats.marking, 7.5, 0.24, bz, 6.5, 0.03, 0.2);
  });
  const waterfront = makeBuilding('waterfront_terminal', (b) => {
    b(mats.limestone, 0, 0.5, 0, 34, 1, 24);
    b(mats.concrete, 0, 5.1, 0, 30, 9, 18);
    b(mats.greenGlass, 0, 5, -9.15, 26, 7.4, 0.16);
    b(mats.greenGlass, 0, 5, 9.15, 26, 7.4, 0.16);
    b(mats.roof, 0, 10, 0, 38, 0.8, 26, -0.035);
    b(mats.bronze, 0, 9.35, -12, 36, 0.18, 0.35);
    for (const x of [-13, -8, -3, 3, 8, 13]) b(mats.metal, x, 5, 0, 0.22, 8.6, 18);
  });
  root.add(civicTower, ministry, hangar, waterfront);
  return root;
}


/**
 * Blender-independent Malawi Police SA 341 Gazelle fallback.
 * Keeps the helicopter available on developer machines without Blender.
 * All animated rotor assemblies have stable names consumed by gltfAssets.ts.
 */
function buildGazelleHelicopterGlb() {
  const root = new THREE.Group();
  root.name = 'gazelle_helicopter_root';
  const body = new THREE.Group();
  body.name = 'bodyTilt';
  root.add(body);

  const ivory = new THREE.MeshPhysicalMaterial({ name: 'gazelle_ivory_composite', color: 0xe5e7df, roughness: 0.34, metalness: 0.16, clearcoat: 0.42 });
  const blue = new THREE.MeshStandardMaterial({ name: 'gazelle_malawi_police_blue', color: 0x102d5b, roughness: 0.38, metalness: 0.2 });
  const glass = new THREE.MeshPhysicalMaterial({ name: 'gazelle_tinted_cockpit_glass', color: 0x173b50, roughness: 0.12, metalness: 0.38, transmission: 0.12, transparent: true, opacity: 0.88, clearcoat: 1 });
  const dark = new THREE.MeshStandardMaterial({ name: 'gazelle_rotor_graphite', color: 0x202a32, roughness: 0.42, metalness: 0.62 });
  const alloy = new THREE.MeshStandardMaterial({ name: 'gazelle_hub_alloy', color: 0x9aa8b3, roughness: 0.28, metalness: 0.82 });
  const rubber = new THREE.MeshStandardMaterial({ name: 'gazelle_skid_coating', color: 0x171b20, roughness: 0.78 });
  const seat = new THREE.MeshStandardMaterial({ name: 'gazelle_seat_fabric', color: 0x29313a, roughness: 0.9 });
  const screen = new THREE.MeshStandardMaterial({ name: 'gazelle_avionics', color: 0x0b5663, emissive: 0x087e8b, emissiveIntensity: 0.65, roughness: 0.25 });

  const ellipsoid = (name, position, scale, material, parent = body) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), material);
    mesh.name = name; mesh.position.set(...position); mesh.scale.set(...scale);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const box = (name, position, size, material, parent = body, bevel = 0.025) => {
    const geometry = new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name;
    mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true;
    if (bevel > 0) { const edge = new THREE.EdgesGeometry(geometry); edge.dispose(); }
    parent.add(mesh); return mesh;
  };
  const tube = (name, points, radius, material, parent = body) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8, false), material);
    mesh.name = name; mesh.castShadow = true; parent.add(mesh); return mesh;
  };

  // Fuselage, cabin and aerodynamic nose.
  ellipsoid('Gazelle monocoque fuselage', [0, 1.55, 0.35], [0.78, 0.78, 2.45], ivory);
  ellipsoid('Aerodynamic cockpit nose', [0, 1.48, -1.72], [0.72, 0.62, 1.18], ivory);
  ellipsoid('Tail transition fairing', [0, 1.65, 2.05], [0.48, 0.48, 0.82], ivory);
  ellipsoid('Wraparound cockpit glazing', [0, 1.83, -2.05], [0.66, 0.46, 0.79], glass);
  for (const side of [-1, 1]) {
    box('Cabin sliding door', [side * 0.755, 1.52, 0.24], [0.055, 0.83, 1.48], blue);
    box('Cabin side window', [side * 0.79, 1.96, -0.03], [0.035, 0.38, 0.92], glass);
    box('Rear cabin window', [side * 0.55, 1.93, 1.05], [0.035, 0.34, 0.48], glass);
    box('Police livery stripe', [side * 0.77, 1.03, 0.26], [0.045, 0.15, 1.95], blue);
    box('Door handle', [side * 0.79, 1.45, 0.64], [0.045, 0.055, 0.22], alloy);
    box('Landing light', [side * 0.48, 1.12, -2.25], [0.18, 0.12, 0.12], alloy);
  }
  // Cabin floor, instrument panel and visible pilot seats.
  box('Flight deck floor', [0, 1.03, -0.92], [1.18, 0.12, 1.85], dark);
  box('Instrument coaming', [0, 1.52, -1.35], [1.12, 0.2, 0.22], dark);
  for (const x of [-0.38, -0.13, 0.13, 0.38]) box('Illuminated avionics display', [x, 1.62, -1.43], [0.16, 0.025, 0.12], screen);
  for (const x of [-0.28, 0.28]) {
    box('Pilot seat cushion', [x, 1.15, -0.72], [0.38, 0.14, 0.42], seat);
    box('Pilot seat back', [x, 1.48, -0.43], [0.38, 0.54, 0.14], seat);
    const cyclic = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.36, 8), dark);
    cyclic.name = 'Flight cyclic'; cyclic.position.set(x, 1.28, -1.0); body.add(cyclic);
  }
  // Tail boom, vertical fin and stabiliser.
  tube('Tapered tail boom', [[0,1.65,2.2],[0,1.72,3.2],[0,1.82,4.35],[0,1.9,5.15]], 0.16, ivory);
  box('Vertical tail fin', [0, 2.23, 4.92], [0.12, 0.72, 0.68], ivory);
  box('Horizontal tailplane', [0, 1.82, 4.32], [1.65, 0.11, 0.34], ivory);
  // Skids with cross tubes.
  for (const side of [-1, 1]) {
    tube('Landing skid', [[side*0.72,0.48,-1.55],[side*0.82,0.42,-1.2],[side*0.82,0.42,1.72],[side*0.72,0.5,2.02]], 0.055, rubber);
    tube('Skid forward support', [[side*0.48,0.92,-0.88],[side*0.82,0.44,-0.78]], 0.045, alloy);
    tube('Skid rear support', [[side*0.48,0.92,1.05],[side*0.82,0.44,1.15]], 0.045, alloy);
  }
  tube('Skid cross brace front', [[-0.8,0.46,-0.78],[0,0.52,-0.78],[0.8,0.46,-0.78]], 0.04, alloy);
  tube('Skid cross brace rear', [[-0.8,0.46,1.15],[0,0.52,1.15],[0.8,0.46,1.15]], 0.04, alloy);

  // Main rotor hub and four independently animated blades.
  const mainRotor = new THREE.Group(); mainRotor.name = 'rotor-main'; mainRotor.position.set(0, 2.38, 0.12); body.add(mainRotor);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.54, 12), dark); mast.position.y = 0.22; mainRotor.add(mast);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 16), alloy); hub.position.y = 0.5; mainRotor.add(hub);
  for (let i=0;i<4;i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 5.15), dark);
    blade.name = 'Main rotor blade ' + (i+1); blade.position.set(0,0.59,0); blade.rotation.y = i*Math.PI/2;
    blade.castShadow = true; mainRotor.add(blade);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.17,0.05,0.28), alloy);
    tip.position.set(0,0.59,-2.48); tip.rotation.y = i*Math.PI/2; mainRotor.add(tip);
  }
  // Tail rotor is mounted on the port side and retains its own spin pivot.
  const tailRotor = new THREE.Group(); tailRotor.name = 'rotor-tail'; tailRotor.position.set(-0.2,1.98,5.12); body.add(tailRotor);
  const tailHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,0.24,12), alloy);
  tailHub.rotation.z = Math.PI/2; tailRotor.add(tailHub);
  for(let i=0;i<4;i++){
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055,0.78,0.11), dark);
    blade.name = 'Tail rotor blade ' + (i+1); blade.rotation.z=i*Math.PI/2; tailRotor.add(blade);
  }
  // Recognition details and police identity.
  box('Roof antenna', [0,2.34,0.98], [0.035,0.22,0.035], dark);
  box('Police roof beacon', [0,2.29,-0.25], [0.52,0.09,0.16], blue);
  box('Nose lower intake', [0,1.05,-2.5], [0.38,0.12,0.08], dark);
  return root;
}

function measureObjectStats(obj) {
  let vertices = 0;
  let triangles = 0;
  let meshes = 0;
  obj.traverse((child) => {
    if (child.isMesh && child.geometry) {
      meshes++;
      const geo = child.geometry;
      const pos = geo.attributes.position;
      if (pos) vertices += pos.count;
      triangles += geo.index ? geo.index.count / 3 : pos ? pos.count / 3 : 0;
    }
  });
  return { meshes, vertices, triangles: Math.round(triangles) };
}

function optimizeMeshes(obj) {
  obj.traverse((child) => {
    if (child.isMesh && child.geometry) {
      // Weld shared vertices where beneficial to cut index/vertex buffer footprint
      try {
        const merged = mergeVertices(child.geometry, 1e-4);
        child.geometry.dispose();
        child.geometry = merged;
      } catch {
        // Ignore non-position/incompatible geometries
      }
    }
  });
}

async function exportGlb(name, buildFn) {
  const exporter = new GLTFExporter();
  const group = buildFn();
  const rawStats = measureObjectStats(group);
  optimizeMeshes(group);
  const optStats = measureObjectStats(group);

  const arrayBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      group,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true },
    );
  });

  const buf = Buffer.from(arrayBuffer);
  const gz = zlib.gzipSync(buf, { level: 9 });
  const outPath = path.join(OUT_DIR, `${name}.glb`);
  fs.writeFileSync(outPath, buf);

  return {
    file: `${name}.glb`,
    bytes: buf.length,
    gzipBytes: gz.length,
    rawVerts: rawStats.vertices,
    optVerts: optStats.vertices,
    triangles: optStats.triangles,
    meshes: optStats.meshes,
  };
}

const results = [];
results.push(await exportGlb('player_car', buildPlayerCarGlb));
results.push(await exportGlb('police_990', buildPolice990Glb));
results.push(await exportGlb('directorate_040', buildDirectorate040Glb));
results.push(await exportGlb('dornier_228', buildDornier228Glb));
results.push(await exportGlb('heli_light', buildGazelleHelicopterGlb));
results.push(await exportGlb('market_buildings', buildMarketBuildingsGlb));
results.push(await exportGlb('lilongwe_landmarks', buildLilongweLandmarksGlb));

const totalBytes = results.reduce((s, r) => s + r.bytes, 0);
const totalGzip = results.reduce((s, r) => s + r.gzipBytes, 0);
console.table(results);
console.log(`Total GLB: ${(totalBytes / 1024).toFixed(1)} KB raw | ${(totalGzip / 1024).toFixed(1)} KB gzipped`);
