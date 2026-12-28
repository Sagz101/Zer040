import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';
import {
  SCORCHERS_STADIUM_CENTER,
  SCORCHERS_STADIUM_HALF_L,
  SCORCHERS_STADIUM_HALF_W,
  type StadiumMatchScore,
} from './stadiumState';

export interface ScorchersStadiumRig {
  root: THREE.Group;
  update: (dt: number, elapsedSec: number, match: StadiumMatchScore) => void;
  dispose: () => void;
}

interface PitchActor {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  team: 'malawi' | 'argentina' | 'ref';
  phase: number;
  roamRadius: number;
}

function createPitchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Alternating mowed grass stripes
  const stripes = 12;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f7a38' : '#258c42';
    ctx.fillRect(i * sw, 0, sw + 1, canvas.height);
  }

  // Outer pitch apron border
  ctx.fillStyle = '#185e2b';
  ctx.fillRect(0, 0, canvas.width, 28);
  ctx.fillRect(0, canvas.height - 28, canvas.width, 28);
  ctx.fillRect(0, 0, 32, canvas.height);
  ctx.fillRect(canvas.width - 32, 0, 32, canvas.height);

  // Crisp white FIFA pitch markings
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 6;

  const px = 48;
  const py = 44;
  const pw = canvas.width - px * 2;
  const ph = canvas.height - py * 2;
  const midX = canvas.width * 0.5;
  const midY = canvas.height * 0.5;

  // Touchlines
  ctx.strokeRect(px, py, pw, ph);
  // Halfway line
  ctx.beginPath();
  ctx.moveTo(midX, py);
  ctx.lineTo(midX, py + ph);
  ctx.stroke();
  // Center circle & spot
  ctx.beginPath();
  ctx.arc(midX, midY, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes (left & right)
  const boxW = 148;
  const boxH = 320;
  const sixW = 54;
  const sixH = 152;
  ctx.strokeRect(px, midY - boxH * 0.5, boxW, boxH);
  ctx.strokeRect(px, midY - sixH * 0.5, sixW, sixH);
  ctx.strokeRect(px + pw - boxW, midY - boxH * 0.5, boxW, boxH);
  ctx.strokeRect(px + pw - sixW, midY - sixH * 0.5, sixW, sixH);

  // Penalty arcs & spots
  ctx.beginPath();
  ctx.arc(px + 98, midY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + pw - 98, midY, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(px + 98, midY, 72, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + pw - 98, midY, 72, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  // Subtle center watermark rings
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillText('SCORCHERS  vs  ARGENTINA', midX, py + 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function drawScoreboard(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  match: StadiumMatchScore,
): void {
  ctx.fillStyle = '#071117';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Accent header strip
  ctx.fillStyle = '#ce1126';
  ctx.fillRect(0, 0, canvas.width * 0.5, 16);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(canvas.width * 0.5, 0, canvas.width * 0.5, 16);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('BINGU NATIONAL STADIUM · LILONGWE', canvas.width * 0.5, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('MW SCORCHERS', canvas.width * 0.25, 126);
  ctx.fillText('ARGENTINA', canvas.width * 0.75, 126);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 74px monospace';
  ctx.fillText(`${match.malawiGoals} - ${match.argentinaGoals}`, canvas.width * 0.5, 136);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 30px monospace';
  const minDisplay = Math.min(90, Math.floor(match.minute));
  ctx.fillText(
    match.lastGoalTimerSec > 0
      ? `GOAL! ${match.lastGoalTeam === 'malawi' ? 'MALAWI SCORCHERS!' : 'ARGENTINA!'}`
      : `LIVE  ${minDisplay}'`,
    canvas.width * 0.5,
    194,
  );
}

function createGateSignTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#09151d';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 256, 54);
  ctx.fillStyle = '#86efac';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('ENTER TO WATCH · HIDE FROM POLICE', 256, 98);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFootballer(team: 'malawi' | 'argentina' | 'ref'): THREE.Group {
  const g = new THREE.Group();
  const shirtHex =
    team === 'malawi' ? 0xce1126 : team === 'argentina' ? 0x57b8ff : 0xfacc15;
  const shortsHex =
    team === 'malawi' ? 0x111827 : team === 'argentina' ? 0xf8fafc : 0x0f172a;
  const skinHex =
    team === 'malawi' ? 0x5b3721 : team === 'argentina' ? 0xd7a882 : 0x6b4226;

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.72, 0.26),
    new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65 }),
  );
  torso.position.y = 1.05;

  const shorts = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.36, 0.25),
    new THREE.MeshStandardMaterial({ color: shortsHex, roughness: 0.75 }),
  );
  shorts.position.y = 0.62;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.7 }),
  );
  head.position.y = 1.62;

  const legGeo = new THREE.BoxGeometry(0.16, 0.56, 0.16);
  const legMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.75 });
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.12, 0.28, 0);
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.12, 0.28, 0);

  g.add(torso, shorts, head, leftLeg, rightLeg);
  return g;
}

/**
 * Builds Bingu National Stadium at (745, 465) hosting Malawi Scorchers vs Argentina.
 * Leaves wide open West & South gates so drivers can sneak inside on foot or by car.
 */
export function buildScorchersStadium(
  parent: THREE.Object3D,
  staticColliders: StaticCollider[],
): ScorchersStadiumRig {
  const root = new THREE.Group();
  root.name = 'scorchers-national-stadium';
  const cx = SCORCHERS_STADIUM_CENTER.x;
  const cz = SCORCHERS_STADIUM_CENTER.z;
  root.position.set(cx, 0, cz);

  const pitchTex = createPitchTexture();
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pitchMesh = new THREE.Mesh(new THREE.PlaneGeometry(98, 62), pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.08;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);

  // Outer concrete concourse floor
  const concourse = new THREE.Mesh(
    new THREE.PlaneGeometry(SCORCHERS_STADIUM_HALF_W * 2, SCORCHERS_STADIUM_HALF_L * 2),
    new THREE.MeshStandardMaterial({ color: 0x3f474e, roughness: 0.95 }),
  );
  concourse.rotation.x = -Math.PI / 2;
  concourse.position.y = 0.02;
  concourse.receiveShadow = true;
  root.add(concourse);

  // Goal frames & nets (East & West ends)
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const gx = side * 44.5;
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.8, 8), postMat);
    postL.position.set(gx, 1.48, -4.1);
    const postR = postL.clone();
    postR.position.z = 4.1;
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 8.4, 8), postMat);
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(gx, 2.82, 0);
    const netBack = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.75), netMat);
    netBack.rotation.y = Math.PI / 2;
    netBack.position.set(gx + side * 1.45, 1.42, 0);
    root.add(postL, postR, crossbar, netBack);
  }

  // Grandstands (4 sides with generous gaps at West Main Gate z=[-7..7] and South Gate x=[-8..8])
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x525d66, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.52, metalness: 0.22 });
  const malawiStripeMat = new THREE.MeshStandardMaterial({ color: 0xce1126, roughness: 0.72 });
  const argStripeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.72 });
  const trimGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.68 });

  const addStand = (
    lx: number,
    lz: number,
    w: number,
    d: number,
    h: number,
    seatMat: THREE.Material,
  ) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), concreteMat);
    base.position.set(lx, h * 0.5, lz);
    base.castShadow = true;
    base.receiveShadow = true;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.9, d * 0.92), seatMat);
    tier.position.set(lx, h + 0.45, lz);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 2.2, 0.65, d + 2.2), roofMat);
    canopy.position.set(lx, h + 4.8, lz);
    canopy.castShadow = true;
    root.add(base, tier, canopy);

    staticColliders.push({
      minX: cx + lx - w * 0.5,
      maxX: cx + lx + w * 0.5,
      minZ: cz + lz - d * 0.5,
      maxZ: cz + lz + d * 0.5,
      maxY: h + 5.2,
      label: 'scorchers-stadium-stand',
    });
  };

  // North full stand (Malawi Scorchers home banner)
  addStand(0, -45, 118, 12, 10.5, malawiStripeMat);
  // East full stand (Argentina away supporters)
  addStand(59, 0, 12, 78, 10.5, argStripeMat);
  // West stand split into two wings leaving 18m open Main Gate at z in [-9..9]
  addStand(-59, -24.5, 12, 31, 9.5, trimGreenMat);
  addStand(-59, 24.5, 12, 31, 9.5, malawiStripeMat);
  // South stand split into two wings leaving 18m open South Gate at x in [-9..9]
  addStand(-34, 45, 48, 12, 9.5, argStripeMat);
  addStand(34, 45, 48, 12, 9.5, malawiStripeMat);

  // Welcome arches over BOTH walkable/drivable gates
  const westGateTex = createGateSignTexture('WEST GATE · SCORCHERS STADIUM');
  const westSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 3.2),
    new THREE.MeshBasicMaterial({ map: westGateTex, side: THREE.DoubleSide }),
  );
  westSign.rotation.y = -Math.PI / 2;
  westSign.position.set(-60.5, 8.2, 0);
  const westArchL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.2, 1.1), trimGreenMat);
  westArchL.position.set(-60, 4.1, -8.5);
  const westArchR = westArchL.clone();
  westArchR.position.z = 8.5;
  root.add(westSign, westArchL, westArchR);

  const southGateTex = createGateSignTexture('SOUTH GATE · GETAWAY EXIT');
  const southSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 3.2),
    new THREE.MeshBasicMaterial({ map: southGateTex, side: THREE.DoubleSide }),
  );
  southSign.position.set(0, 8.2, 46.5);
  const southArchL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.2, 1.1), malawiStripeMat);
  southArchL.position.set(-8.5, 4.1, 46);
  const southArchR = southArchL.clone();
  southArchR.position.x = 8.5;
  root.add(southSign, southArchL, southArchR);

  // 4 Floodlight Towers (tall stadium landmarks visible across Lilongwe!)
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.35 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7d6,
    emissiveIntensity: 1.8,
  });
  for (const sx of [-62, 62]) {
    for (const sz of [-48, 48]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.05, 32, 8), towerMat);
      mast.position.set(sx, 16, sz);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.8, 1.4), lampMat);
      bank.position.set(sx, 32.5, sz);
      bank.lookAt(cx, 0, cz);
      root.add(mast, bank);
    }
  }

  // Live updating Scoreboard Gantry above North Stand
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 768;
  boardCanvas.height = 224;
  const boardCtx = boardCanvas.getContext('2d')!;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.needsUpdate = true;
  const initialScore: StadiumMatchScore = {
    malawiGoals: 2,
    argentinaGoals: 1,
    minute: 62,
    lastGoalTeam: null,
    lastGoalTimerSec: 0,
  };
  drawScoreboard(boardCtx, boardCanvas, initialScore);
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 10),
    new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide }),
  );
  boardMesh.position.set(0, 22, -45);
  const boardSupportL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8, 1.1), towerMat);
  boardSupportL.position.set(-14, 14.5, -45);
  const boardSupportR = boardSupportL.clone();
  boardSupportR.position.x = 14;
  root.add(boardMesh, boardSupportL, boardSupportR);

  // Cheering crowd InstancedMesh across all 4 grandstands (Malawi vs Argentina colors)
  const crowdGeo = new THREE.BoxGeometry(0.75, 1.15, 0.75);
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const crowdCount = 260;
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  crowd.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const palette = [0xce1126, 0x15803d, 0x111827, 0x38bdf8, 0xf8fafc, 0xf59e0b];
  const color = new THREE.Color();
  for (let i = 0; i < crowdCount; i++) {
    const side = i % 4;
    let x = 0;
    let z = 0;
    if (side === 0) {
      x = -54 + ((i * 19) % 108);
      z = -43 - (i % 3) * 2.2;
    } else if (side === 1) {
      x = 57 + (i % 3) * 2.2;
      z = -34 + ((i * 17) % 68);
    } else if (side === 2) {
      x = -57 - (i % 3) * 2.2;
      z = i % 8 < 4 ? -36 + ((i * 11) % 24) : 13 + ((i * 11) % 24);
    } else {
      x = i % 8 < 4 ? -52 + ((i * 13) % 38) : 14 + ((i * 13) % 38);
      z = 43 + (i % 3) * 2.2;
    }
    dummy.position.set(x, side < 2 ? 12.1 : 11.1, z);
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    color.setHex(side === 1 ? (i % 2 === 0 ? 0x38bdf8 : 0xf8fafc) : palette[i % palette.length]);
    crowd.setColorAt(i, color);
  }
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  crowd.computeBoundingSphere();
  root.add(crowd);

  // 11 vs 11 Footballers + Referee
  const pitchActors: PitchActor[] = [];
  const malawiFormation: Array<[number, number]> = [
    [-40, 0],
    [-28, -16], [-28, -6], [-28, 6], [-28, 16],
    [-12, -14], [-12, -4], [-12, 8],
    [8, -12], [18, 0], [8, 12],
  ];
  const argFormation: Array<[number, number]> = [
    [40, 0],
    [28, -16], [28, -6], [28, 6], [28, 16],
    [12, -14], [12, -4], [12, 8],
    [-6, -12], [-16, 2], [-6, 12],
  ];
  malawiFormation.forEach(([fx, fz], i) => {
    const group = createFootballer('malawi');
    group.position.set(fx, 0.08, fz);
    root.add(group);
    pitchActors.push({ group, baseX: fx, baseZ: fz, team: 'malawi', phase: i * 0.7, roamRadius: i === 0 ? 2.5 : 8.5 });
  });
  argFormation.forEach(([fx, fz], i) => {
    const group = createFootballer('argentina');
    group.position.set(fx, 0.08, fz);
    root.add(group);
    pitchActors.push({ group, baseX: fx, baseZ: fz, team: 'argentina', phase: i * 0.9 + 1.3, roamRadius: i === 0 ? 2.5 : 8.5 });
  });
  const refGroup = createFootballer('ref');
  refGroup.position.set(0, 0.08, -4);
  root.add(refGroup);
  pitchActors.push({ group: refGroup, baseX: 0, baseZ: 0, team: 'ref', phase: 0.4, roamRadius: 14 });

  // Match Football
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
  );
  ball.position.set(0, 0.5, 0);
  root.add(ball);

  parent.add(root);

  let lastBoardKey = '';

  return {
    root,
    update(dt: number, elapsedSec: number, match: StadiumMatchScore) {
      // Animate football weaving smoothly up and down the pitch
      const ballX = Math.sin(elapsedSec * 0.62) * 34;
      const ballZ = Math.sin(elapsedSec * 1.15) * 18;
      const bounce = Math.abs(Math.sin(elapsedSec * 4.2)) * 1.1;
      ball.position.set(ballX, 0.48 + bounce, ballZ);
      ball.rotation.x += dt * 4.0;
      ball.rotation.z += dt * 3.1;

      // Animate players drifting toward ball with formation discipline
      for (let i = 0; i < pitchActors.length; i++) {
        const a = pitchActors[i];
        const pull = a.team === 'ref' ? 0.52 : a.roamRadius <= 3 ? 0.08 : 0.24;
        const tx = a.baseX * (1 - pull) + ballX * pull + Math.sin(elapsedSec * 1.4 + a.phase) * (a.roamRadius * 0.35);
        const tz = a.baseZ * (1 - pull) + ballZ * pull + Math.cos(elapsedSec * 1.2 + a.phase) * (a.roamRadius * 0.35);
        const dx = tx - a.group.position.x;
        const dz = tz - a.group.position.z;
        a.group.position.x = THREE.MathUtils.clamp(tx, -42.5, 42.5);
        a.group.position.z = THREE.MathUtils.clamp(tz, -27.5, 27.5);
        if (Math.hypot(dx, dz) > 0.02) {
          a.group.rotation.y = Math.atan2(dx, dz);
        }
        // Subtle hop during goal celebrations!
        a.group.position.y = match.lastGoalTimerSec > 0 && a.team === match.lastGoalTeam
          ? 0.08 + Math.abs(Math.sin(elapsedSec * 9.5 + a.phase)) * 0.9
          : 0.08 + Math.abs(Math.sin(elapsedSec * 6.0 + a.phase)) * 0.08;
      }

      // Crowd cheer bounce on goal
      if (match.lastGoalTimerSec > 0) {
        crowd.position.y = Math.abs(Math.sin(elapsedSec * 8.5)) * 0.7;
      } else {
        crowd.position.y = Math.sin(elapsedSec * 1.8) * 0.06;
      }

      // Update live scoreboard texture only when minute/score/goal flag changes
      const key = `${match.malawiGoals}-${match.argentinaGoals}-${Math.floor(match.minute)}-${match.lastGoalTimerSec > 0 ? 1 : 0}`;
      if (key !== lastBoardKey) {
        lastBoardKey = key;
        drawScoreboard(boardCtx, boardCanvas, match);
        boardTex.needsUpdate = true;
      }
    },
    dispose() {
      pitchTex.dispose();
      boardTex.dispose();
      westGateTex.dispose();
      southGateTex.dispose();
      crowdGeo.dispose();
      crowdMat.dispose();
      root.parent?.remove(root);
    },
  };
}
