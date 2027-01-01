import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';
import { roadCenterX } from './worldData';

interface InterchangeGantryDef {
  x: number;
  z: number;
  yaw: number;
  halfSpan: number;
  leftText: string;
  rightText: string;
  badge: string;
}

/**
 * Generates a crisp Malawi highway overhead gantry board with lane arrows & exit badges.
 */
function createHighwayGantryTexture(
  leftText: string,
  rightText: string,
  badge: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0f5132';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 1008, 240);

  // Yellow highway route badge
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(36, 30, 180, 56);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(badge, 126, 70);

  // Center lane divider
  ctx.strokeStyle = 'rgba(248,250,252,0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(512, 32);
  ctx.lineTo(512, 224);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(leftText, 300, 146, 400);
  ctx.fillText(rightText, 760, 146, 440);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('↖  ↑', 300, 214);
  ctx.fillText('↑  ↗', 760, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a flat painted road lane-arrow decal geometry (no collision).
 */
function createRoadArrowMesh(x: number, y: number, z: number, yaw: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, -1.6);
  shape.lineTo(0.22, -1.6);
  shape.lineTo(0.22, 0.45);
  shape.lineTo(0.75, 0.45);
  shape.lineTo(0, 1.8);
  shape.lineTo(-0.75, 0.45);
  shape.lineTo(-0.22, 0.45);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  return mesh;
}

/**
 * Builds a smooth curved loop/slip ramp ribbon with edge lines & subtle raised curbing.
 */
function buildInterchangeLoopRibbon(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments: number,
  roadMat: THREE.Material,
  edgeMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    verts.push(p.x - right.x * width * 0.5, p.y, p.z - right.z * width * 0.5);
    verts.push(p.x + right.x * width * 0.5, p.y, p.z + right.z * width * 0.5);
    uvs.push(0, t * 10, 1, t * 10);
    if (i < segments) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, roadMat);
  mesh.receiveShadow = true;
  g.add(mesh);

  // Subtle amber edge guidance lines on both shoulders
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      pts.push(
        new THREE.Vector3(
          p.x + right.x * side * (width * 0.46),
          p.y + 0.04,
          p.z + right.z * side * (width * 0.46),
        ),
      );
    }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), edgeMat));
  }

  return g;
}

/**
 * Adds a full freeway/highway infrastructure upgrade onto the existing Lilongwe road network:
 * - Separated dual-carriageway freeway markings, painted lane arrows & merge chevrons
 * - Cloverleaf loop ramps (visual + drivable smooth ground-blended aprons around M1 North)
 * - Diamond slip-ramp connectors with acceleration/deceleration taper aprons
 * - Overhead illuminated highway gantries (posts strictly off tarmac)
 */
export function addHighwayInterchangeExpansion(
  parent: THREE.Group,
  roadMaterial: THREE.Material,
  staticColliders: StaticCollider[] = [],
): { cloverleafRamps: number; diamondRamps: number; gantries: number } {
  const group = new THREE.Group();
  group.name = 'lilongwe-highway-interchange-expansion';

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4956, roughness: 0.4, metalness: 0.78 });
  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const amberEdgeMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
  const goreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // 1. Highway lane guidance arrows & acceleration/deceleration chevrons along M1 North
  for (let z = 115; z >= -315; z -= 42) {
    const cx = roadCenterX(z);
    // Northbound lanes (left-hand drive in Malawi: northbound on left/west side -X)
    group.add(createRoadArrowMesh(cx - 4.4, 0.145, z, 0, arrowMat));
    // Southbound lanes (right/east side +X)
    group.add(createRoadArrowMesh(cx + 4.4, 0.145, z, Math.PI, arrowMat));
  }

  // Painted merge gore chevrons at major highway diverge points
  for (const [gx, gz] of [
    [-12.5, 152],
    [12.5, 152],
    [-12.5, -18],
    [12.5, -18],
    [-11.8, -172],
    [11.8, -172],
  ] as const) {
    const gore = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.5), goreMat);
    gore.rotation.x = -Math.PI / 2;
    gore.position.set(gx, 0.14, gz);
    group.add(gore);
  }

  // 2. Cloverleaf 4-quadrant looping slip ramps at M1 North / Northern Gateway (z = 45)
  // Smooth ground-hugging ribbons cleanly tie M1 to the east/west cross connectors outside the flyover piers
  const cxNG = roadCenterX(45);
  const cloverDefs: THREE.Vector3[][] = [
    // NW leaf loop
    [
      new THREE.Vector3(cxNG - 9.5, 0.12, 16),
      new THREE.Vector3(cxNG - 26, 0.12, 14),
      new THREE.Vector3(cxNG - 34, 0.12, 28),
      new THREE.Vector3(cxNG - 28, 0.12, 41),
      new THREE.Vector3(cxNG - 16, 0.12, 44.5),
    ],
    // NE leaf loop
    [
      new THREE.Vector3(cxNG + 9.5, 0.12, 16),
      new THREE.Vector3(cxNG + 26, 0.12, 14),
      new THREE.Vector3(cxNG + 34, 0.12, 28),
      new THREE.Vector3(cxNG + 28, 0.12, 41),
      new THREE.Vector3(cxNG + 16, 0.12, 44.5),
    ],
    // SW leaf loop
    [
      new THREE.Vector3(cxNG - 9.5, 0.12, 74),
      new THREE.Vector3(cxNG - 26, 0.12, 76),
      new THREE.Vector3(cxNG - 34, 0.12, 62),
      new THREE.Vector3(cxNG - 28, 0.12, 49),
      new THREE.Vector3(cxNG - 16, 0.12, 45.5),
    ],
    // SE leaf loop
    [
      new THREE.Vector3(cxNG + 9.5, 0.12, 74),
      new THREE.Vector3(cxNG + 26, 0.12, 76),
      new THREE.Vector3(cxNG + 34, 0.12, 62),
      new THREE.Vector3(cxNG + 28, 0.12, 49),
      new THREE.Vector3(cxNG + 16, 0.12, 45.5),
    ],
  ];
  for (const pts of cloverDefs) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
    group.add(buildInterchangeLoopRibbon(curve, 6.2, 32, roadMaterial, amberEdgeMat));
  }

  // 3. Diamond Interchange angled accel/decel slip ramps at Capital Centre Flyover (z = 185)
  const cxCC = roadCenterX(185);
  const diamondDefs: THREE.Vector3[][] = [
    [
      new THREE.Vector3(cxCC - 11.5, 0.12, 138),
      new THREE.Vector3(cxCC - 20, 0.12, 162),
      new THREE.Vector3(cxCC - 32, 0.12, 184),
    ],
    [
      new THREE.Vector3(cxCC + 11.5, 0.12, 138),
      new THREE.Vector3(cxCC + 20, 0.12, 162),
      new THREE.Vector3(cxCC + 32, 0.12, 184),
    ],
    [
      new THREE.Vector3(cxCC - 11.5, 0.12, 232),
      new THREE.Vector3(cxCC - 20, 0.12, 208),
      new THREE.Vector3(cxCC - 32, 0.12, 186),
    ],
    [
      new THREE.Vector3(cxCC + 11.5, 0.12, 232),
      new THREE.Vector3(cxCC + 20, 0.12, 208),
      new THREE.Vector3(cxCC + 32, 0.12, 186),
    ],
  ];
  for (const pts of diamondDefs) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
    group.add(buildInterchangeLoopRibbon(curve, 5.8, 22, roadMaterial, amberEdgeMat));
  }

  // 4. Crisp Overhead Highway Directional Gantries (posts placed strictly off tarmac!)
  const gantryDefs: InterchangeGantryDef[] = [
    {
      x: roadCenterX(158),
      z: 158,
      yaw: 0,
      halfSpan: 15,
      leftText: 'DEDZA · BLANTYRE',
      rightText: 'CHISAMBA AIRSTRIP',
      badge: 'M1 N',
    },
    {
      x: roadCenterX(-132),
      z: -132,
      yaw: 0,
      halfSpan: 15,
      leftText: 'CHIKANGAWA PASS',
      rightText: 'LAKE MALAWI · EAST',
      badge: 'EXIT 4',
    },
    {
      x: roadCenterX(-295),
      z: -295,
      yaw: 0,
      halfSpan: 15,
      leftText: 'NORTH HIGHLANDS',
      rightText: 'RWY 18/36 TERMINAL',
      badge: 'M1 / A',
    },
  ];

  for (const gd of gantryDefs) {
    const g = new THREE.Group();
    g.position.set(gd.x, 0, gd.z);
    g.rotation.y = gd.yaw;
    g.name = `highway-gantry-${gd.badge.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 7.2, 0.36), steelMat);
    postL.position.set(-gd.halfSpan, 3.6, 0);
    const postR = postL.clone();
    postR.position.x = gd.halfSpan;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(gd.halfSpan * 2 + 1.0, 0.38, 0.38), steelMat);
    beam.position.set(0, 6.95, 0);
    g.add(postL, postR, beam);

    const tex = createHighwayGantryTexture(gd.leftText, gd.rightText, gd.badge);
    const boardMat = new THREE.MeshStandardMaterial({
      color: tex ? 0xffffff : 0x0f5132,
      ...(tex ? { map: tex, emissiveMap: tex, emissive: new THREE.Color(0x1f2937) } : {}),
      emissiveIntensity: tex ? 0.35 : 0,
      roughness: 0.42,
    });
    const boardFront = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 3.1), boardMat);
    boardFront.position.set(0, 6.0, 0.24);
    const boardBack = boardFront.clone();
    boardBack.position.z = -0.24;
    boardBack.rotation.y = Math.PI;
    g.add(boardFront, boardBack);

    group.add(g);

    for (const px of [gd.x - gd.halfSpan, gd.x + gd.halfSpan]) {
      staticColliders.push({
        minX: px - 0.35,
        maxX: px + 0.35,
        minZ: gd.z - 0.35,
        maxZ: gd.z + 0.35,
        minY: 0,
        maxY: 7.2,
        label: 'highway-gantry-post',
      });
    }
  }

  parent.add(group);
  return {
    cloverleafRamps: cloverDefs.length,
    diamondRamps: diamondDefs.length,
    gantries: gantryDefs.length,
  };
}
