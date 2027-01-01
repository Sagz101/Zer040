import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  marketRoad: THREE.CanvasTexture;
  gravel: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  runwayChisamba: THREE.CanvasTexture;
  runwayLakeshore: THREE.CanvasTexture;
  runwayHighland: THREE.CanvasTexture;
  blastPad: THREE.CanvasTexture;
  apronConcrete: THREE.CanvasTexture;
  airfieldSign: THREE.CanvasTexture;
  terrain: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  helipadMain: THREE.CanvasTexture;
  helipadElz: THREE.CanvasTexture;
  platePlayer: THREE.CanvasTexture;
  platePolice: THREE.CanvasTexture;
  plate040MG001: THREE.CanvasTexture;
  plate040MG002: THREE.CanvasTexture;
  plate040MG003: THREE.CanvasTexture;
  policeSideLivery: THREE.CanvasTexture;
  policeCanopy990: THREE.CanvasTexture;
  directorateSideLivery: THREE.CanvasTexture;
  directorate040Badge: THREE.CanvasTexture;
  sign50: THREE.CanvasTexture;
  sign60: THREE.CanvasTexture;
  sign80: THREE.CanvasTexture;
  dirSignMarket: THREE.CanvasTexture;
  dirSignHillside: THREE.CanvasTexture;
  dirSignBonusBranch: THREE.CanvasTexture;
  dirSignAirstrip: THREE.CanvasTexture;
  dirSignRunway: THREE.CanvasTexture;
  buildingFacade: THREE.CanvasTexture;
  teaField: THREE.CanvasTexture;
  corrugatedRoof: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  pavementConcrete: THREE.CanvasTexture;
  redEarthShoulder: THREE.CanvasTexture;
  loadingBayMarking: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  vehicleRoughness: THREE.CanvasTexture;
  corrugatedRoughness: THREE.CanvasTexture;
  shopSigns: THREE.CanvasTexture[];
  tripleBoulevard: THREE.CanvasTexture;
  motorwayAsphalt: THREE.CanvasTexture;
  railBallast: THREE.CanvasTexture;
  gantryCapital: THREE.CanvasTexture;
  gantryWestRail: THREE.CanvasTexture;
  gantryEastbank: THREE.CanvasTexture;
  gantryChisamba: THREE.CanvasTexture;
  evCanopySign: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  brakeRotorBump: THREE.CanvasTexture;
  headlightOptic: THREE.CanvasTexture;
  brickFacade: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  glassCurtainFacade: THREE.CanvasTexture;
  glassCurtainRoughness: THREE.CanvasTexture;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Linear / NoColorSpace for bump & roughness data textures
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeAsphaltTexture(anisotropy: number, withCrossPatches: boolean, resolutionScale = 1): THREE.CanvasTexture {
  const rand = seededRand(withCrossPatches ? 4019 : 1337);
  const c = document.createElement('canvas');
  const scale = Math.max(1, Math.min(2, Math.floor(resolutionScale)));
  c.width = 512 * scale;
  c.height = 512 * scale;
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 512, 512);

  // Fine high-contrast mineral aggregate grain for sharp daylight grazing read
  for (let i = 0; i < 12000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 36 + Math.floor(rand() * 52);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    ctx.fillRect(x, y, rand() > 0.72 ? 2.2 : 1.4, rand() > 0.72 ? 2.2 : 1.4);
  }

  // Darker repaired bitumen patches
  const patchCount = withCrossPatches ? 10 : 7;
  for (let i = 0; i < patchCount; i++) {
    const px = 48 + rand() * 360;
    const py = rand() * 440;
    const pw = 34 + rand() * 78;
    const ph = 28 + rand() * 76;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(24, 27, 30, 0.56)' : 'rgba(66, 68, 72, 0.42)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(14, 16, 18, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
  }

  // Worn tyre-polished wheel tracks in both left-hand lanes
  for (const laneX of [118, 184, 324, 390]) {
    const grad = ctx.createLinearGradient(laneX - 20, 0, laneX + 20, 0);
    grad.addColorStop(0, 'rgba(18, 20, 22, 0)');
    grad.addColorStop(0.5, 'rgba(18, 20, 22, 0.24)');
    grad.addColorStop(1, 'rgba(18, 20, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(laneX - 20, 0, 40, 512);
  }

  // Hot-pour tar crack lines
  ctx.strokeStyle = 'rgba(15, 16, 18, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    let cx = 56 + rand() * 400;
    let cy = rand() * 512;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 32;
      cy += 18 + rand() * 28;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Subtle red laterite dust bleed along shoulders
  const leftGrad = ctx.createLinearGradient(0, 0, 46, 0);
  leftGrad.addColorStop(0, 'rgba(158, 84, 48, 0.78)');
  leftGrad.addColorStop(1, 'rgba(158, 84, 48, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 46, 512);

  const rightGrad = ctx.createLinearGradient(512, 0, 466, 0);
  rightGrad.addColorStop(0, 'rgba(158, 84, 48, 0.78)');
  rightGrad.addColorStop(1, 'rgba(158, 84, 48, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(466, 0, 46, 512);

  // Crisp weathered white edge lines
  ctx.fillStyle = 'rgba(244, 242, 236, 0.92)';
  ctx.fillRect(34, 0, 9, 512);
  ctx.fillRect(469, 0, 9, 512);
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = 'rgba(54, 59, 66, 0.42)';
    ctx.fillRect(34, rand() * 512, 9, 4 + rand() * 8);
    ctx.fillRect(469, rand() * 512, 9, 4 + rand() * 8);
  }

  // Crisp double-yellow / golden centre broken line
  ctx.fillStyle = '#f5b818';
  for (let y = 12; y < 512; y += 64) {
    ctx.fillRect(249, y, 14, 36);
  }

  return finalizeColorTexture(c, anisotropy, 1, 1);
}

function makeAsphaltBumpTexture(anisotropy: number, resolutionScale = 1): THREE.CanvasTexture {
  const rand = seededRand(8821);
  const c = document.createElement('canvas');
  const scale = Math.max(1, Math.min(2, Math.floor(resolutionScale)));
  c.width = 256 * scale;
  c.height = 256 * scale;
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6000; i++) {
    const v = 90 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    let x = rand() * 256;
    let y = rand() * 256;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rand() - 0.5) * 28;
      y += 16 + rand() * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return finalizeDataTexture(c, anisotropy, 1, 1);
}

function makeRoadRoughnessTexture(anisotropy: number, resolutionScale = 1): THREE.CanvasTexture {
  const rand = seededRand(4117);
  const c = document.createElement('canvas');
  const scale = Math.max(1, Math.min(2, Math.floor(resolutionScale)));
  c.width = 256 * scale;
  c.height = 256 * scale;
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  // Base mid-high asphalt roughness (~0.82 -> 210)
  ctx.fillStyle = 'rgb(210,210,210)';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle polished tyre tracks (~0.56 -> 144)
  for (const laneX of [59, 92, 162, 195]) {
    const g = ctx.createLinearGradient(laneX - 12, 0, laneX + 12, 0);
    g.addColorStop(0, 'rgba(144,144,144,0)');
    g.addColorStop(0.5, 'rgba(144,144,144,0.85)');
    g.addColorStop(1, 'rgba(144,144,144,0)');
    ctx.fillStyle = g;
    ctx.fillRect(laneX - 12, 0, 24, 256);
  }
  for (let i = 0; i < 2400; i++) {
    const v = 160 + Math.floor(rand() * 82);
    ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return finalizeDataTexture(c, anisotropy, 1, 1);
}

function makeVehicleRoughnessTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(6412);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  // Clean glossy paint upper body (~0.24 -> 62) with subtle lower-rocker dust (~0.58 -> 148)
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgb(58,58,58)');
  g.addColorStop(0.75, 'rgb(76,76,76)');
  g.addColorStop(1, 'rgb(148,148,148)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 450; i++) {
    const v = 80 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(rand() * 128, 86 + rand() * 42, 3, 2);
  }
  return finalizeDataTexture(c, anisotropy, 1, 1);
}

function makeCorrugatedRoughnessTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(9317);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgb(125,125,125)';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const v = rand() > 0.35 ? 185 : 95;
    ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
    ctx.fillRect(rand() * 128, rand() * 128, 4 + rand() * 8, 2 + rand() * 4);
  }
  return finalizeDataTexture(c, anisotropy, 2, 2);
}

function makeGravelTexture(anisotropy: number, resolutionScale = 1): THREE.CanvasTexture {
  const rand = seededRand(5051);
  const c = document.createElement('canvas');
  const scale = Math.max(1, Math.min(2, Math.floor(resolutionScale)));
  c.width = 512 * scale;
  c.height = 512 * scale;
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#a4643f';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(72,42,24,0.35)' : 'rgba(220,175,130,0.28)';
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.fillStyle = 'rgba(84, 48, 28, 0.32)';
  ctx.fillRect(110, 0, 58, 512);
  ctx.fillRect(344, 0, 58, 512);

  return finalizeColorTexture(c, anisotropy, 1, 1);
}

function makeRunwayTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(6123);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#25292e';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 32 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(22, 0, 12, 512);
  ctx.fillRect(478, 0, 12, 512);

  for (let y = 24; y < 512; y += 96) {
    ctx.fillRect(248, y, 16, 52);
  }

  return finalizeColorTexture(c, anisotropy, 1, 8);
}

function makeIcaoRunwayTexture(
  northNumeral: string,
  southNumeral: string,
  seed: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const rand = seededRand(seed);
  const w = 512;
  const h = 2048;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Weathered asphalt runway base with longitudinal paving strips
  ctx.fillStyle = '#24292e';
  ctx.fillRect(0, 0, w, h);
  for (let lane = 0; lane < 4; lane++) {
    ctx.fillStyle = lane % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(24 + lane * 116, 0, 116, h);
  }

  // Asphalt aggregate speckle
  for (let i = 0; i < 16000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 28 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Sun-faded laterite red dust encroaching gently on outer runway shoulders
  const dustL = ctx.createLinearGradient(0, 0, 34, 0);
  dustL.addColorStop(0, 'rgba(148, 84, 52, 0.36)');
  dustL.addColorStop(1, 'rgba(148, 84, 52, 0)');
  ctx.fillStyle = dustL;
  ctx.fillRect(0, 0, 34, h);
  const dustR = ctx.createLinearGradient(w, 0, w - 34, 0);
  dustR.addColorStop(0, 'rgba(148, 84, 52, 0.36)');
  dustR.addColorStop(1, 'rgba(148, 84, 52, 0)');
  ctx.fillStyle = dustR;
  ctx.fillRect(w - 34, 0, 34, h);

  // Tyre-rubber touchdown skid deposits around both touchdown zones
  const drawSkids = (cy: number, dir: number) => {
    for (let i = 0; i < 42; i++) {
      const sx = 175 + rand() * 162;
      const sy = cy + dir * (rand() * 220);
      const len = 36 + rand() * 90;
      const alpha = 0.08 + rand() * 0.14;
      ctx.fillStyle = `rgba(10, 12, 14, ${alpha.toFixed(3)})`;
      ctx.fillRect(sx - 2, sy, 3 + rand() * 3, len);
    }
  };
  drawSkids(360, 1);
  drawSkids(h - 560, 1);

  // Crisp aviation markings paint
  ctx.fillStyle = '#f2f0e8';

  // Continuous side edge stripes
  ctx.fillRect(18, 0, 11, h);
  ctx.fillRect(w - 29, 0, 11, h);

  // Transverse threshold stop bars & 8-stripe piano keys at both ends
  const drawThresholdEnd = (isNorthEnd: boolean) => {
    ctx.save();
    if (isNorthEnd) {
      // Northbound view vs Southbound approach: rotate 180 deg so Southbound approach sees upright numerals
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
    }
    const baseY = h;
    // End transverse threshold line
    ctx.fillRect(18, baseY - 22, w - 36, 12);

    // 8 crisp piano-key stripes (4 left, 4 right of centerline)
    const keys = [56, 102, 148, 194, w - 218, w - 172, w - 126, w - 80];
    for (const kx of keys) {
      ctx.fillRect(kx, baseY - 156, 24, 116);
    }

    // Bold runway designator numerals (e.g., 18 / 36 / 05 / 23)
    const label = isNorthEnd ? northNumeral : southNumeral;
    ctx.fillStyle = '#f5f4ee';
    ctx.font = '900 108px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, baseY - 246);

    // Twin 1000ft aiming-point blocks
    ctx.fillRect(108, baseY - 452, 40, 118);
    ctx.fillRect(w - 148, baseY - 452, 40, 118);

    // Touchdown-zone pairs
    for (const dx of [136, 154, 172]) {
      ctx.fillRect(dx, baseY - 620, 11, 56);
      ctx.fillRect(w - dx - 11, baseY - 620, 11, 56);
    }
    for (const dx of [144, 162]) {
      ctx.fillRect(dx, baseY - 760, 11, 56);
      ctx.fillRect(w - dx - 11, baseY - 760, 11, 56);
    }
    ctx.restore();
  };

  drawThresholdEnd(true);
  drawThresholdEnd(false);

  // Dashed white runway centerline between designator zones
  ctx.fillStyle = '#f2f0e8';
  for (let y = 370; y < h - 380; y += 84) {
    ctx.fillRect(w / 2 - 7, y, 14, 48);
  }

  return finalizeColorTexture(c, anisotropy, 1, 1);
}

function makeBlastPadTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(8802);
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Light weathered concrete blast pad slab
  ctx.fillStyle = '#c8c4bc';
  ctx.fillRect(0, 0, w, h);

  // Concrete aggregate & subtle oil weathering
  for (let i = 0; i < 4800; i++) {
    const v = 172 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 2 + rand() * 3);
  }

  // Expansion joint grid lines
  ctx.strokeStyle = 'rgba(72, 74, 76, 0.35)';
  ctx.lineWidth = 3;
  for (let gx = 64; gx < w; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 64; gy < h; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Crisp concrete edge lines
  ctx.fillStyle = '#e7e4dc';
  ctx.fillRect(16, 0, 10, h);
  ctx.fillRect(w - 26, 0, 10, h);

  // Bold yellow ICAO overrun chevrons pointing toward runway end
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 20;
  ctx.lineCap = 'butt';
  for (let cy = 110; cy < h - 30; cy += 128) {
    ctx.beginPath();
    ctx.moveTo(48, cy + 96);
    ctx.lineTo(w / 2, cy);
    ctx.lineTo(w - 48, cy + 96);
    ctx.stroke();
  }

  return finalizeColorTexture(c, anisotropy, 1, 1);
}

function makeApronConcreteTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(8804);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9b9890';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const v = 132 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${v},${v - 1},${v - 3})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 2, 2 + rand() * 2);
  }
  ctx.strokeStyle = 'rgba(54, 56, 60, 0.35)';
  ctx.lineWidth = 2;
  for (let p = 64; p < 512; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }
  return finalizeColorTexture(c, anisotropy, 4, 6);
}

function makeTerrainTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(9102);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#73824c';
  ctx.fillRect(0, 0, 512, 512);

  // Soft natural olive-grass, dry scrub, and warm mineral earth washes (no harsh circles)
  for (let i = 0; i < 320; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 14 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const pick = rand();
    const col =
      pick > 0.58
        ? '94, 124, 58'
        : pick > 0.28
          ? '148, 126, 78'
          : '138, 92, 60';
    g.addColorStop(0, `rgba(${col}, 0.28)`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine organic turf/soil micro-speckle for crisp foreground ground texture
  for (let i = 0; i < 11000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = rand();
    ctx.fillStyle =
      v > 0.6
        ? 'rgba(130, 152, 76, 0.24)'
        : v > 0.25
          ? 'rgba(84, 96, 48, 0.24)'
          : 'rgba(168, 146, 108, 0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeColorTexture(c, anisotropy, 26, 38);
}

function makeTeaFieldTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d5a27';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#407a32';
    ctx.fillRect(0, y, 256, 9);
  }
  return finalizeColorTexture(c, anisotropy, 6, 8);
}

function makeCorrugatedRoofTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(2424);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#8b929a';
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated ribs along X
  for (let x = 0; x < 256; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#626971');
    grad.addColorStop(0.5, '#b8bfc7');
    grad.addColorStop(1, '#5d646b');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 256);
  }

  // Subtle sheet seam & zinc/rust weathering
  ctx.fillStyle = 'rgba(65, 42, 26, 0.22)';
  ctx.fillRect(0, 124, 256, 6);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(130, 70, 38, 0.22)' : 'rgba(230, 235, 240, 0.14)';
    ctx.fillRect(rand() * 256, rand() * 256, 4 + rand() * 8, 2 + rand() * 4);
  }

  return finalizeColorTexture(c, anisotropy, 2, 2);
}

function makeCorrugatedBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 256; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#303030');
    grad.addColorStop(0.5, '#f2f2f2');
    grad.addColorStop(1, '#303030');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 64);
  }
  return finalizeDataTexture(c, anisotropy, 2, 2);
}

function makePlasterWallTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(7741);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#ece6dc';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle render/stucco blotches
  for (let i = 0; i < 700; i++) {
    const v = 212 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v - 6},${v - 14},0.28)`;
    ctx.fillRect(rand() * 256, rand() * 256, 4 + rand() * 10, 4 + rand() * 10);
  }

  // Red-earth dust splash near base of wall (bottom edge in UV)
  const dustGrad = ctx.createLinearGradient(0, 212, 0, 256);
  dustGrad.addColorStop(0, 'rgba(148, 78, 44, 0)');
  dustGrad.addColorStop(1, 'rgba(142, 72, 40, 0.55)');
  ctx.fillStyle = dustGrad;
  ctx.fillRect(0, 212, 256, 44);

  return finalizeColorTexture(c, anisotropy, 1, 1);
}

function makePlasterBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(3318);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 100 + Math.floor(rand() * 60);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 3);
  }
  return finalizeDataTexture(c, anisotropy, 1, 1);
}

function makePavementConcreteTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(4492);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#c4bfb4';
  ctx.fillRect(0, 0, 256, 256);

  // Slab joints
  ctx.strokeStyle = 'rgba(72, 66, 58, 0.45)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  // Grime & red dust corners
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(138, 86, 54, 0.16)' : 'rgba(80, 76, 72, 0.14)';
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }

  return finalizeColorTexture(c, anisotropy, 1, 8);
}

function makeRedEarthShoulderTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(9931);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#a45b39';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(78, 40, 22, 0.34)' : 'rgba(204, 146, 102, 0.28)';
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 3);
  }
  return finalizeColorTexture(c, anisotropy, 2, 16);
}

function makeLoadingBayTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2d3136';
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 484);

  ctx.save();
  ctx.translate(128, 256);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 40px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LOADING BAY', 0, 0);
  ctx.restore();

  return finalizeColorTexture(c, anisotropy);
}

function makeHandPaintedShopSign(
  title: string,
  subtitle: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 38px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);

  ctx.fillStyle = borderColor;
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 256, 92);

  return finalizeColorTexture(c, anisotropy);
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(8, 10, 12, 0.68)');
  grad.addColorStop(0.55, 'rgba(8, 10, 12, 0.3)');
  grad.addColorStop(1, 'rgba(8, 10, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeHelipadTexture(
  label: string,
  ringColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2d3338';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([24, 16]);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.arc(256, 256, 176, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = ringColor;
  ctx.font = 'bold 165px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 266);

  return finalizeColorTexture(c, anisotropy);
}

function makePlateTexture(
  text: string,
  bgColor: string,
  textColor: string,
  borderColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#111111';
  ctx.fillRect(20, 22, 22, 38);
  ctx.fillStyle = '#CE1126';
  ctx.fillRect(20, 60, 22, 38);
  ctx.fillStyle = '#339E35';
  ctx.fillRect(20, 98, 22, 38);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 72px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 276, 84);

  return finalizeColorTexture(c, anisotropy);
}

function drawMalawiSunShield(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const half = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);

  // Shield border
  ctx.beginPath();
  ctx.moveTo(-half, -half * 0.85);
  ctx.lineTo(half, -half * 0.85);
  ctx.lineTo(half, half * 0.15);
  ctx.quadraticCurveTo(half * 0.72, half * 0.85, 0, half);
  ctx.quadraticCurveTo(-half * 0.72, half * 0.85, -half, half * 0.15);
  ctx.closePath();
  ctx.fillStyle = '#0e2954';
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.strokeStyle = '#facc15';
  ctx.stroke();
  ctx.clip();

  // Black / Red / Green Malawi tricolor bands
  ctx.fillStyle = '#111111';
  ctx.fillRect(-half, -half, size, size * 0.36);
  ctx.fillStyle = '#CE1126';
  ctx.fillRect(-half, -half + size * 0.36, size, size * 0.34);
  ctx.fillStyle = '#1d7a36';
  ctx.fillRect(-half, -half + size * 0.7, size, size * 0.35);

  // Rising golden sun with rays
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, -half * 0.18, half * 0.38, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = Math.max(1.5, size * 0.05);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI + (i / 6) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * half * 0.45, -half * 0.18 + Math.sin(a) * half * 0.45);
    ctx.lineTo(Math.cos(a) * half * 0.72, -half * 0.18 + Math.sin(a) * half * 0.72);
    ctx.stroke();
  }
  ctx.restore();
}

function makePoliceSideLivery(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f6f7f9';
  ctx.fillRect(0, 0, 512, 160);

  // Authentic Malawi Police dark navy beltline band + sky-blue pinstripe
  ctx.fillStyle = '#10285a';
  ctx.fillRect(0, 54, 512, 48);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 102, 512, 8);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 50, 512, 4);

  // Front-door Malawi Police emblem square with rising sun crest
  ctx.fillStyle = '#0f2757';
  ctx.fillRect(108, 28, 72, 86);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.strokeRect(108, 28, 72, 86);
  drawMalawiSunShield(ctx, 144, 71, 52);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 31px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MALAWI POLICE · 990', 338, 78);

  ctx.fillStyle = '#10285a';
  ctx.font = 'bold 17px "Chakra Petch", sans-serif';
  ctx.fillText('RAPID RESPONSE UNIT', 338, 130);

  return finalizeColorTexture(c, anisotropy);
}

function makePoliceCanopy990(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // White canopy frame with crisp upper "990 RAPID RESPONSE" header & roll-up dark canvas bay
  ctx.fillStyle = '#f6f7f9';
  ctx.fillRect(0, 0, 512, 256);

  // Top header fascia
  ctx.fillStyle = '#10285a';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillStyle = '#10285a';
  ctx.font = 'bold 42px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('990 RAPID RESPONSE', 256, 44);

  ctx.fillStyle = '#d11d27';
  ctx.fillRect(22, 72, 468, 6);

  // Rolled-up dark charcoal tactical canvas window / mesh screen with vertical straps
  const bayGrad = ctx.createLinearGradient(0, 86, 0, 232);
  bayGrad.addColorStop(0, '#1f262e');
  bayGrad.addColorStop(0.5, '#333d47');
  bayGrad.addColorStop(1, '#161b22');
  ctx.fillStyle = bayGrad;
  ctx.fillRect(28, 86, 456, 144);

  // Subtle horizontal canvas fold highlights & strap buckles
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  for (let y = 112; y <= 208; y += 30) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(480, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#0f1318';
  for (const sx of [108, 256, 404]) {
    ctx.fillRect(sx - 8, 82, 16, 152);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(sx - 6, 164, 12, 10);
    ctx.fillStyle = '#0f1318';
  }

  // Crisp centered 990 callsign on rear/side badge strip
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.fillText('MPS 990', 256, 154);

  return finalizeColorTexture(c, anisotropy);
}

function makeDirectorate040BadgeTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Royal navy tactical shield background with hi-vis lime-yellow safety border
  ctx.fillStyle = '#0e2954';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#e5f527';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  // Top & bottom battenburg warning bars
  const segs = 6;
  const segW = 220 / segs;
  for (let i = 0; i < segs; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e5f527' : '#1d4ed8';
    ctx.fillRect(18 + i * segW, 20, segW + 1, 22);
    ctx.fillStyle = i % 2 === 0 ? '#1d4ed8' : '#e5f527';
    ctx.fillRect(18 + i * segW, 214, segW + 1, 22);
  }

  // Prominent 040 callsign
  ctx.fillStyle = '#e5f527';
  ctx.font = 'bold 104px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('040', 128, 122);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px "Chakra Petch", sans-serif';
  ctx.fillText('ROAD TRAFFIC', 128, 186);

  return finalizeColorTexture(c, anisotropy);
}

function makeDirectorateSideLivery(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(0, 0, 512, 192);

  // Authentic upper royal-blue & hi-vis lime-yellow battenburg checkerboard strip along the beltline
  const cols = 14;
  const cellW = 512 / cols;
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#144291' : '#e5f527';
    ctx.fillRect(i * cellW, 22, cellW + 1, 28);
    ctx.fillStyle = i % 2 === 0 ? '#e5f527' : '#144291';
    ctx.fillRect(i * cellW, 50, cellW + 1, 28);
  }

  // Front-door circular / shield crest overlaying battenburg like real Road Traffic Patrol car
  ctx.fillStyle = '#0e2954';
  ctx.beginPath();
  ctx.arc(82, 52, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e5f527';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#e5f527';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('040', 82, 54);

  // Crisp royal-blue "ROAD TRAFFIC PATROL" lettering along lower white doors
  ctx.fillStyle = '#144291';
  ctx.font = 'bold 40px "Chakra Petch", sans-serif';
  ctx.fillText('ROAD TRAFFIC PATROL', 268, 128);

  ctx.fillStyle = '#0e2954';
  ctx.font = 'bold 18px "Chakra Petch", sans-serif';
  ctx.fillText('DIRECTORATE · 040 MG', 268, 166);

  return finalizeColorTexture(c, anisotropy);
}

function makeSpeedSignTexture(limit: number, anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f6f4ef';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#d11d27';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#14171a';
  ctx.font = 'bold 104px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(limit), 128, 134);

  return finalizeColorTexture(c, anisotropy);
}

function makeDirectionSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  accentColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#f4f1ea';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = accentColor;
  ctx.fillRect(16, 16, 480, 22);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 108);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 256, 182);

  return finalizeColorTexture(c, anisotropy);
}

function makeTripleBoulevardTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(6301);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2d3238';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const v = 38 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Outer kerbs / cycle buffer
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(14, 0, 6, 512);
  ctx.fillRect(492, 0, 6, 512);

  // 3 lanes per direction: dashed dividers at x = 86, 160 | median strip 234..278 | 352, 426
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  for (const lx of [86, 160, 352, 426]) {
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(lx - 3, y, 6, 30);
    }
  }

  // Central planted median base shadow & yellow edge lines
  ctx.fillStyle = '#facc15';
  ctx.fillRect(228, 0, 6, 512);
  ctx.fillRect(278, 0, 6, 512);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(234, 0, 44, 512);

  // Subtle cyan transit lane arrow on outer left-hand inner shuttle lane
  ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
  for (const ay of [120, 376]) {
    ctx.fillRect(194, ay, 8, 34);
    ctx.beginPath();
    ctx.moveTo(198, ay - 14);
    ctx.lineTo(186, ay + 4);
    ctx.lineTo(210, ay + 4);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeColorTexture(c, anisotropy, 1, 1);
}

function makeMotorwayTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(6399);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#252a30';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 32 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Hard shoulder yellow stripes
  ctx.fillStyle = '#facc15';
  ctx.fillRect(20, 0, 8, 512);
  ctx.fillRect(484, 0, 8, 512);

  // Twin carriageways separated by centre double yellow + barrier zone
  ctx.fillStyle = '#eab308';
  ctx.fillRect(242, 0, 7, 512);
  ctx.fillRect(263, 0, 7, 512);

  // Crisp lane dashes + reflective cat-eye dots
  ctx.fillStyle = '#f8fafc';
  for (const lx of [100, 174, 338, 412]) {
    for (let y = 12; y < 512; y += 72) {
      ctx.fillRect(lx - 3, y, 6, 36);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(lx - 2, y + 48, 4, 4);
      ctx.fillStyle = '#f8fafc';
    }
  }

  return finalizeColorTexture(c, anisotropy, 1, 1);
}

function makeRailBallastTexture(anisotropy: number): THREE.CanvasTexture {
  const rand = seededRand(7104);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#57534e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 64 + Math.floor(rand() * 58);
    ctx.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  // Concrete sleepers
  ctx.fillStyle = '#3f3b38';
  for (let y = 8; y < 256; y += 32) {
    ctx.fillRect(36, y, 184, 12);
  }
  // Steel rails
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(72, 0, 10, 256);
  ctx.fillRect(174, 0, 10, 256);
  return finalizeColorTexture(c, anisotropy, 1, 6);
}

function makeBilingualGantryTexture(
  titleEn: string,
  subtitleNy: string,
  exitBadge: string,
  bgColor: string,
  accentColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 752, 176);

  // Left exit badge
  ctx.fillStyle = accentColor;
  ctx.fillRect(20, 22, 150, 148);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(exitBadge, 95, 96);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(titleEn, 194, 72);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(subtitleNy, 194, 134);

  return finalizeColorTexture(c, anisotropy);
}

function makeBuildingFacadeTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#d8cbb8';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 2);
  }

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 20 + col * 58;
      const wy = 22 + row * 72;
      ctx.fillStyle = '#22333f';
      ctx.fillRect(wx, wy, 36, 44);
      ctx.strokeStyle = '#ece6db';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, 36, 44);
    }
  }

  return finalizeColorTexture(c, anisotropy);
}

function makeTireTreadBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#484848';
  ctx.fillRect(0, 0, 256, 256);

  // Circumferential drainage grooves
  ctx.fillStyle = '#181818';
  for (const x of [58, 108, 148, 198]) {
    ctx.fillRect(x - 4, 0, 8, 256);
  }

  // Chevron / shoulder tread blocks
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(8, y + 2, 42, 11);
    ctx.fillRect(206, y + 2, 42, 11);
    ctx.fillRect(66, y + 4, 34, 9);
    ctx.fillRect(156, y + 4, 34, 9);
    ctx.fillRect(116, y + 2, 24, 11);
  }

  return finalizeDataTexture(c, anisotropy, 6, 1);
}

function makeBrakeRotorBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(0, 0, 256, 256);

  // Concentric brushed machining grooves
  for (let r = 48; r <= 120; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? '#787878' : '#c8c8c8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled cooling vents in radial spirals
  ctx.fillStyle = '#141414';
  for (let arm = 0; arm < 12; arm++) {
    const baseAngle = (arm / 12) * Math.PI * 2;
    for (let hole = 0; hole < 4; hole++) {
      const r = 64 + hole * 14;
      const a = baseAngle + hole * 0.14;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Inner hat bell
  ctx.fillStyle = '#383838';
  ctx.beginPath();
  ctx.arc(128, 128, 44, 0, Math.PI * 2);
  ctx.fill();

  return finalizeDataTexture(c, anisotropy);
}

function makeHeadlightOpticTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle metallic reflector bezel
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 116);

  // Twin LED projector optics
  for (const cx of [74, 178]) {
    const grad = ctx.createRadialGradient(cx, 54, 4, cx, 54, 34);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.38, '#e0f2fe');
    grad.addColorStop(0.75, '#7dd3fc');
    grad.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, 54, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, 54, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Lower sweeping LED daytime running light bar
  const drlGrad = ctx.createLinearGradient(18, 98, 238, 98);
  drlGrad.addColorStop(0, '#bae6fd');
  drlGrad.addColorStop(0.5, '#ffffff');
  drlGrad.addColorStop(1, '#fbbf24');
  ctx.fillStyle = drlGrad;
  ctx.fillRect(20, 96, 216, 10);

  return finalizeColorTexture(c, anisotropy);
}

function makeBrickFacadeTextures(anisotropy: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const rand = seededRand(8812);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bCtx = b.getContext('2d')!;

  // Mortar base
  ctx.fillStyle = '#cfc5b4';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, 256, 256);

  const rows = 16;
  const cols = 8;
  const bh = 256 / rows;
  const bw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset;
      const y = r * bh;
      const tone = rand();
      const red = Math.floor(146 + tone * 46);
      const green = Math.floor(68 + tone * 28);
      const blue = Math.floor(46 + tone * 20);
      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);

      // Kiln firing scorch speckle
      if (rand() > 0.65) {
        ctx.fillStyle = 'rgba(42, 22, 14, 0.22)';
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }

      const bumpLum = Math.floor(185 + rand() * 50);
      bCtx.fillStyle = `rgb(${bumpLum},${bumpLum},${bumpLum})`;
      bCtx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  }

  return {
    color: finalizeColorTexture(c, anisotropy, 2, 2),
    bump: finalizeDataTexture(b, anisotropy, 2, 2),
  };
}

function makeGlassCurtainTextures(anisotropy: number): {
  color: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const rand = seededRand(9144);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = 256;
  r.height = 256;
  const rCtx = r.getContext('2d')!;

  // Matte architectural aluminum curtain frame
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#707070'; // ~0.44 roughness on mullions/spandrels
  rCtx.fillRect(0, 0, 256, 256);

  const cols = 4;
  const rows = 4;
  const cellW = 256 / cols;
  const cellH = 256 / rows;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const gx = col * cellW + 4;
      const gy = row * cellH + 5;
      const gw = cellW - 8;
      const gh = cellH - 13;

      // Sky/warm interior reflection gradient per pane
      const litOffice = rand() > 0.42;
      const gGrad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
      if (litOffice) {
        gGrad.addColorStop(0, '#1e3a5f');
        gGrad.addColorStop(0.55, '#3b6988');
        gGrad.addColorStop(1, '#c9935b');
      } else {
        gGrad.addColorStop(0, '#0f2238');
        gGrad.addColorStop(0.55, '#1e4260');
        gGrad.addColorStop(1, '#335c7d');
      }
      ctx.fillStyle = gGrad;
      ctx.fillRect(gx, gy, gw, gh);

      // Diagonal reflection sheen
      ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + gw * 0.55, gy);
      ctx.lineTo(gx, gy + gh * 0.72);
      ctx.closePath();
      ctx.fill();

      // Low roughness (glossy glass ~0.09)
      rCtx.fillStyle = '#181818';
      rCtx.fillRect(gx, gy, gw, gh);
    }
    // Horizontal anodized spandrel band
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, (row + 1) * cellH - 8, 256, 8);
  }

  return {
    color: finalizeColorTexture(c, anisotropy, 1, 2),
    roughness: finalizeDataTexture(r, anisotropy, 1, 2),
  };
}

export type RoadMaterialTextureSet = Pick<
  ProceduralTextureSet,
  'asphalt' | 'asphaltBump' | 'marketRoad' | 'gravel' | 'roadRoughness'
>;

/** Builds replaceable road-material maps when the player changes graphics quality. */
export function createRoadMaterialTextures(
  renderer: THREE.WebGLRenderer,
  roadTextureScale = 1,
): RoadMaterialTextureSet {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const roadScale = Math.max(1, Math.min(2, Math.floor(roadTextureScale)));
  return {
    asphalt: makeAsphaltTexture(anisotropy, false, roadScale),
    asphaltBump: makeAsphaltBumpTexture(anisotropy, roadScale),
    marketRoad: makeAsphaltTexture(anisotropy, true, roadScale),
    gravel: makeGravelTexture(anisotropy, roadScale),
    roadRoughness: makeRoadRoughnessTexture(anisotropy, roadScale),
  };
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer, roadTextureScale = 1): ProceduralTextureSet {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const roadTextures = createRoadMaterialTextures(renderer, roadTextureScale);
  const brick = makeBrickFacadeTextures(anisotropy);
  const glassCurtain = makeGlassCurtainTextures(anisotropy);
  return {
    ...roadTextures,
    runway: makeRunwayTexture(anisotropy),
    runwayChisamba: makeIcaoRunwayTexture('18', '36', 6124, anisotropy),
    runwayLakeshore: makeIcaoRunwayTexture('05', '23', 6125, anisotropy),
    runwayHighland: makeIcaoRunwayTexture('09', '27', 6126, anisotropy),
    blastPad: makeBlastPadTexture(anisotropy),
    apronConcrete: makeApronConcreteTexture(anisotropy),
    airfieldSign: makeHandPaintedShopSign(
      'CHISAMBA AIRFIELD',
      'RWY 18 / 36 · ELEV 1,142M',
      '#0f2942',
      '#facc15',
      '#f8fafc',
      anisotropy,
    ),
    terrain: makeTerrainTexture(anisotropy),
    teaField: makeTeaFieldTexture(anisotropy),
    contactShadow: makeContactShadowTexture(),
    helipadMain: makeHelipadTexture('H', '#F2B705', anisotropy),
    helipadElz: makeHelipadTexture('ELZ', '#22C55E', anisotropy),
    platePlayer: makePlateTexture('LL 402 MW', '#f6f2e4', '#14171a', '#14171a', anisotropy),
    platePolice: makePlateTexture('MPS 990', '#122b5e', '#f6f2e4', '#38bdf8', anisotropy),
    plate040MG001: makePlateTexture('040 MG 001', '#facc15', '#14171a', '#144291', anisotropy),
    plate040MG002: makePlateTexture('040 MG 002', '#facc15', '#14171a', '#144291', anisotropy),
    plate040MG003: makePlateTexture('040 MG 003', '#facc15', '#14171a', '#144291', anisotropy),
    policeSideLivery: makePoliceSideLivery(anisotropy),
    policeCanopy990: makePoliceCanopy990(anisotropy),
    directorateSideLivery: makeDirectorateSideLivery(anisotropy),
    directorate040Badge: makeDirectorate040BadgeTexture(anisotropy),
    sign50: makeSpeedSignTexture(50, anisotropy),
    sign60: makeSpeedSignTexture(60, anisotropy),
    sign80: makeSpeedSignTexture(80, anisotropy),
    dirSignMarket: makeDirectionSignTexture('M1 NORTH ->', 'CHISAMBA & HILLSIDE', '#14532d', '#facc15', anisotropy),
    dirSignHillside: makeDirectionSignTexture('<- HILLSIDE ROAD', 'ALTERNATE: LAKESHORE ->', '#14532d', '#facc15', anisotropy),
    dirSignBonusBranch: makeDirectionSignTexture('BONUS BRANCH ->', '5x COMBO · PURPLE RINGS', '#4c1d95', '#facc15', anisotropy),
    dirSignAirstrip: makeDirectionSignTexture('CHISAMBA AIRSTRIP ->', 'HANGAR & DORNIER 228', '#1e3a8a', '#facc15', anisotropy),
    dirSignRunway: makeDirectionSignTexture('DORNIER 228 APRON', 'EXIT CAR [E] -> BOARD', '#78350f', '#fef08a', anisotropy),
    buildingFacade: makeBuildingFacadeTexture(anisotropy),
    corrugatedRoof: makeCorrugatedRoofTexture(anisotropy),
    corrugatedBump: makeCorrugatedBumpTexture(anisotropy),
    plasterWall: makePlasterWallTexture(anisotropy),
    plasterBump: makePlasterBumpTexture(anisotropy),
    pavementConcrete: makePavementConcreteTexture(anisotropy),
    redEarthShoulder: makeRedEarthShoulderTexture(anisotropy),
    loadingBayMarking: makeLoadingBayTexture(anisotropy),
    vehicleRoughness: makeVehicleRoughnessTexture(anisotropy),
    corrugatedRoughness: makeCorrugatedRoughnessTexture(anisotropy),
    shopSigns: [
      makeHandPaintedShopSign('KABU HARDWARE', 'SPARES · TOOLS · CEMENT', '#14532d', '#facc15', '#ffffff', anisotropy),
      makeHandPaintedShopSign('LILONGWE GROCERS', 'MAIZE · SUGAR · COLD DRINKS', '#1e3a8a', '#fbbf24', '#ffffff', anisotropy),
      makeHandPaintedShopSign('M1 AUTO WORKSHOP', 'TYRES · WELDING · SERVICE', '#7c2d12', '#fef08a', '#ffffff', anisotropy),
      makeHandPaintedShopSign('MKAKA TEA & FOODS', 'FRESH MANDAZI · CHAI', '#854d0e', '#fef9c3', '#ffffff', anisotropy),
      makeHandPaintedShopSign('KAMUZU PHARMACY', 'CLINIC & MEDICAL SUPPLIES', '#0f766e', '#e0f2fe', '#ffffff', anisotropy),
      makeHandPaintedShopSign('CHITUKUKO TAILORS', 'CHITENJE · UNIFORMS', '#701a75', '#fde047', '#ffffff', anisotropy),
    ],
    tripleBoulevard: makeTripleBoulevardTexture(anisotropy),
    motorwayAsphalt: makeMotorwayTexture(anisotropy),
    railBallast: makeRailBallastTexture(anisotropy),
    gantryCapital: makeBilingualGantryTexture('CAPITAL CENTRE · AREAS 14–20', 'LIKULU LA MZINDA · 60 KM/H', 'EXIT 1', '#0f3d2e', '#38bdf8', anisotropy),
    gantryWestRail: makeBilingualGantryTexture('← WEST RAIL · EASTBANK →', 'NJANJI & MLATHO WA EASTBANK', 'EXIT 2', '#14532d', '#facc15', anisotropy),
    gantryEastbank: makeBilingualGantryTexture('EASTBANK RIVER BRIDGE · 40', 'MLATHO WA EASTBANK · CHENJERA', 'BRIDGE', '#0c4a6e', '#5eead4', anisotropy),
    gantryChisamba: makeBilingualGantryTexture('CHISAMBA AIRSTRIP ↑ · 90 KM/H', 'BWALO LA NDEGE · M1 KUMPOTO', 'EXIT 4', '#1e3a8a', '#facc15', anisotropy),
    evCanopySign: makeHandPaintedShopSign('2063 EV & SOLAR HUB', 'FAST CHARGE · WEIGHBRIDGE', '#0c4a6e', '#2dd4bf', '#f8fafc', anisotropy),
    tireTreadBump: makeTireTreadBumpTexture(anisotropy),
    brakeRotorBump: makeBrakeRotorBumpTexture(anisotropy),
    headlightOptic: makeHeadlightOpticTexture(anisotropy),
    brickFacade: brick.color,
    brickBump: brick.bump,
    glassCurtainFacade: glassCurtain.color,
    glassCurtainRoughness: glassCurtain.roughness,
  };
}

export function disposeProceduralTextures(textures: ProceduralTextureSet): void {
  for (const val of Object.values(textures)) {
    if (Array.isArray(val)) {
      for (const tex of val) tex?.dispose();
    } else if (val && typeof (val as THREE.Texture).dispose === 'function') {
      (val as THREE.Texture).dispose();
    }
  }
}
