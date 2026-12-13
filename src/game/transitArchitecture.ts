import * as THREE from 'three';
import type { ShuttleStopSpec } from './cityNetwork';
import type { StaticCollider } from './collisionPhysics';

interface KerbsideShelterPlacement {
  x: number;
  z: number;
  yaw: number;
}

const KERBSIDE_SHELTER_PLACEMENTS: Record<string, KerbsideShelterPlacement> = {
  shuttle_oldtown: { x: 17.2, z: 298, yaw: Math.PI / 2 },
  shuttle_civic_south: { x: -17.2, z: 222, yaw: -Math.PI / 2 },
  shuttle_civic_tower: { x: -16.8, z: 168, yaw: -Math.PI / 2 },
  shuttle_north_hub: { x: 13.8, z: 64, yaw: -Math.PI / 2 },
  shuttle_eastbank: { x: 95.5, z: 158, yaw: Math.PI / 2 },
};

/**
 * District-scale transit shelters for Lilongwe's shuttle network.
 * Placed cleanly on roadside kerbs off tarmac with solid physical colliders.
 */
export function addLilongweTransitShelters(
  parent: THREE.Group,
  stops: ShuttleStopSpec[],
  staticColliders: StaticCollider[] = [],
): void {
  const steel = new THREE.MeshStandardMaterial({ color: 0x263943, roughness: 0.42, metalness: 0.72 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x344a54, roughness: 0.48, metalness: 0.58 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xa9d4e2, roughness: 0.12, metalness: 0.12,
    transparent: true, opacity: 0.28, depthWrite: false,
    clearcoat: 0.9, clearcoatRoughness: 0.08, side: THREE.DoubleSide,
  });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xaaa99e, roughness: 0.9 });
  const timber = new THREE.MeshStandardMaterial({ color: 0x805b3c, roughness: 0.76 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffe8ad, emissive: 0xffc96a, emissiveIntensity: 1.25, roughness: 0.28,
  });
  const binMat = new THREE.MeshStandardMaterial({ color: 0x3b5550, roughness: 0.72, metalness: 0.28 });

  const platformGeo = new THREE.BoxGeometry(5.6, 0.18, 3.0);
  const roofGeo = new THREE.BoxGeometry(5.9, 0.18, 3.25);
  const postGeo = new THREE.BoxGeometry(0.14, 3.0, 0.14);
  const glassGeo = new THREE.BoxGeometry(5.15, 2.25, 0.055);
  const sideGlassGeo = new THREE.BoxGeometry(0.055, 2.25, 2.35);
  const benchSeatGeo = new THREE.BoxGeometry(3.25, 0.16, 0.48);
  const benchBackGeo = new THREE.BoxGeometry(3.25, 0.72, 0.12);
  const legGeo = new THREE.BoxGeometry(0.12, 0.68, 0.12);
  const stripGeo = new THREE.BoxGeometry(5.45, 0.055, 0.08);
  const binGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.78, 12);
  const postGeoSmall = new THREE.CylinderGeometry(0.045, 0.055, 1.0, 8);

  for (const stop of stops) {
    const shelter = new THREE.Group();
    shelter.name = `transit-shelter-${stop.id}`;
    const placement = KERBSIDE_SHELTER_PLACEMENTS[stop.id] ?? {
      x: stop.x + (stop.x < 0 ? -6.5 : 6.5),
      z: stop.z,
      yaw: stop.x < 0 ? -Math.PI / 2 : Math.PI / 2,
    };
    shelter.position.set(placement.x, 0, placement.z);
    shelter.rotation.y = placement.yaw;

    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      shelter.add(mesh);
    };

    add(platformGeo, concrete, 0, 0.12, 0);
    add(roofGeo, roof, 0, 3.15, 0);
    for (const x of [-2.72, 2.72]) {
      for (const z of [-1.42, 1.42]) add(postGeo, steel, x, 1.62, z);
    }
    add(glassGeo, glass, 0, 1.72, 1.38);
    add(sideGlassGeo, glass, -2.68, 1.72, 0);
    add(sideGlassGeo, glass, 2.68, 1.72, 0);
    // Slatted timber bench with steel legs.
    add(benchSeatGeo, timber, -0.15, 0.92, 0.72);
    add(benchBackGeo, timber, -0.15, 1.28, 1.02);
    for (const x of [-1.55, 1.25]) add(legGeo, steel, x, 0.55, 0.72);
    // Warm underside lighting and a discreet waste bin.
    add(stripGeo, glow, 0, 3.02, -0.72);
    add(binGeo, binMat, 2.15, 0.58, -0.82);
    add(postGeoSmall, steel, -2.95, 0.68, -1.0);

    let signTexture: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 512;
      signCanvas.height = 192;
      const ctx = signCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#12232b';
        ctx.fillRect(0, 0, 512, 192);
        ctx.fillStyle = '#f2ad3e';
        ctx.fillRect(0, 0, 512, 12);
        ctx.fillStyle = '#f4f1e8';
        ctx.font = 'bold 31px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('LILONGWE TRANSIT', 256, 65);
        ctx.fillStyle = '#f2ad3e';
        ctx.font = 'bold 25px Arial';
        ctx.fillText(stop.labelEn.toUpperCase(), 256, 111, 470);
        ctx.fillStyle = '#cbd5d9';
        ctx.font = '20px Arial';
        ctx.fillText('ZERO40 SHUTTLE NETWORK', 256, 157);
      }
      signTexture = new THREE.CanvasTexture(signCanvas);
      signTexture.colorSpace = THREE.SRGBColorSpace;
      signTexture.anisotropy = 4;
    }
    const signMat = new THREE.MeshStandardMaterial({
      color: signTexture ? 0xffffff : 0x12232b,
      map: signTexture,
      roughness: 0.62,
      metalness: 0.08,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.82, 0.09), signMat);
    signBoard.position.set(-2.95, 2.55, -1.0);
    shelter.add(signBoard);
    parent.add(shelter);

    const isRotated90 = Math.abs(Math.sin(placement.yaw)) > 0.7;
    const halfX = isRotated90 ? 1.6 : 2.95;
    const halfZ = isRotated90 ? 2.95 : 1.6;
    staticColliders.push({
      minX: placement.x - halfX,
      maxX: placement.x + halfX,
      minZ: placement.z - halfZ,
      maxZ: placement.z + halfZ,
      minY: 0,
      maxY: 3.3,
      label: `transit-shelter-${stop.id}`,
    });
  }
}
