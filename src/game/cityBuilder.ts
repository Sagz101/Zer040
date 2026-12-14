import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GraphicsPreset, TimeOfDay } from '../types/game';
import { StaticCollider } from './collisionPhysics';
import {
  CROSS_CONNECTORS,
  CityDistrictId,
  MOTORWAY_EXITS,
  RAILWAY_CROSSINGS,
  RIVER_BRIDGES,
  SHUTTLE_STOPS,
  eastbankRouteX,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
  westernFreightX,
} from './cityNetwork';
import { ProceduralTextureSet } from './textures';
import {
  AIRCRAFT_PARKING_SPOTS,
  DRIVING_RINGS,
  LANDMARKS,
  ROAD_OBSTACLES,
  SPARE_CARS,
  getRoadSurfaceAt,
  roadCenterX,
} from './worldData';
import { CapitalVendorStats, populateCapitalVendors } from './capitalVendors';
import { addLilongweRoadVisuals } from './roadVisuals';
import { addLilongweRoadNetworkDetail } from './roadNetworkDetail';
import { addDistrictWorldLandmarks } from './districtWorldLandmarks';
import { addCapitalCivicArchitecture } from './capitalCivicArchitecture';
import { addEastbankWaterfrontDistrict } from './eastbankWaterfrontDistrict';
import { addLilongweTransitShelters } from './transitArchitecture';
import { addCapitalOfficeFacadeDetail, addEastbankFacadeDetail, addWarehouseFacadeDetail } from './architectureVisuals';
import { addProceduralWorldFacadeDetail } from './worldFacadeDetail';
import { addDistrictSignatureArchitecture } from './districtSignatureArchitecture';
import { addLilongweDistrictSkyline } from './districtSkyline';
import { addLilongweRoadEngineering, addLilongweRoadLighting } from './districtRoadEngineering';
import { addLilongweGradeSeparatedInterchanges } from './gradeSeparatedInterchanges';
import { addLilongweDistrictLandscape } from './districtLandscape';
import { addLilongweStreetLife } from './streetLife';
import { buildMalawiRegionalSettlements, getRegionalStreamingThresholds, RegionalStreamSector } from './regionalWorld';
import { addMountainRoadsAndScenery } from './mountainScenery';
import {
  OUTER_SHOPFRONT_SPECS,
  OUTER_VENDOR_SLOTS,
  populateOuterDistrictVendors,
} from './districtLife';
import {
  ProceduralBuildingSpec,
  attachRoadRainShader,
  buildProceduralCityMeshes,
  generateProceduralBuildings,
  getActiveProceduralRoads,
  getActiveProceduralSeed,
} from './proceduralCity';

export type CitySectorId =
  | 'oldTown'
  | 'capitalCentre'
  | 'westRail'
  | 'eastbank'
  | 'northernGateway'
  | 'airstripConnector';

export interface SectorLandmarkAnchor {
  x: number;
  z: number;
  label: string;
}

export interface CitySectorEntry {
  id: CitySectorId;
  labelEn: string;
  group: THREE.Group;
  landmarks: SectorLandmarkAnchor[];
  centerX: number;
  centerZ: number;
  enterRadius: number;
  exitRadius: number;
  active: boolean;
  blend: number;
  nearestLandmarkDist: number;
}

export interface CityStreamUpdateOptions {
  altitudeM?: number;
  instant?: boolean;
  rainWetness?: number;
}

export interface CityWorldHandle {
  root: THREE.Group;
  infrastructureGroup: THREE.Group;
  sectors: CitySectorEntry[];
  distantLodGroup: THREE.Group;
  regionalSectors: RegionalStreamSector[];
  procBuildings: ProceduralBuildingSpec[];
  getSector: (id: CitySectorId) => THREE.Group;
  getActiveSectorIds: () => CitySectorId[];
  rerollCapitalVendors: (rng?: () => number) => CapitalVendorStats;
  getCapitalVendorStats: () => CapitalVendorStats;
  update: (
    playerX: number,
    playerZ: number,
    elapsed: number,
    dt: number,
    preset: GraphicsPreset,
    timeOfDay: TimeOfDay,
    options?: CityStreamUpdateOptions,
  ) => void;
  dispose: () => void;
}

function makeRoadStripGeometry(
  xFn: (z: number) => number,
  zStart: number,
  zEnd: number,
  halfWidth: number,
  stepZ: number,
  yOffset: number,
  uvRepeatPerMeter = 0.08,
): THREE.BufferGeometry {
  const zs: number[] = [];
  const dir = zEnd >= zStart ? 1 : -1;
  for (let z = zStart; dir > 0 ? z <= zEnd : z >= zEnd; z += dir * stepZ) {
    zs.push(z);
  }
  if (zs[zs.length - 1] !== zEnd) zs.push(zEnd);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < zs.length; i++) {
    const z = zs[i];
    const cx = xFn(z);
    const zNext = zs[Math.min(zs.length - 1, i + 1)];
    const zPrev = zs[Math.max(0, i - 1)];
    const dz = zNext - zPrev || dir;
    const dx = xFn(zNext) - xFn(zPrev);
    const len = Math.hypot(dx, dz) || 1;
    // Perpendicular in XZ plane
    const nx = -dz / len;
    const nz = dx / len;
    const v = Math.abs(z - zStart) * uvRepeatPerMeter;

    positions.push(cx - nx * halfWidth, yOffset, z - nz * halfWidth);
    positions.push(cx + nx * halfWidth, yOffset, z + nz * halfWidth);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, v, 1, v);

    if (i < zs.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function makeHorizontalRiverRibbon(
  zFn: (x: number) => number,
  xStart: number,
  xEnd: number,
  halfWidth: number,
  stepX: number,
  yOffset: number,
): THREE.BufferGeometry {
  const xs: number[] = [];
  for (let x = xStart; x <= xEnd; x += stepX) xs.push(x);
  if (xs[xs.length - 1] !== xEnd) xs.push(xEnd);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const cz = zFn(x);
    positions.push(x, yOffset, cz - halfWidth);
    positions.push(x, yOffset, cz + halfWidth);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push((x - xStart) * 0.05, 0, (x - xStart) * 0.05, 1);
    if (i < xs.length - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildLilongwe2063City(
  textures: ProceduralTextureSet,
  staticColliders: StaticCollider[],
): CityWorldHandle {
  const root = new THREE.Group();
  const infrastructureGroup = new THREE.Group();
  const distantLodGroup = new THREE.Group();
  root.add(infrastructureGroup, distantLodGroup);

  const sectorMap: Record<CitySectorId, CitySectorEntry> = {
    oldTown: {
      id: 'oldTown',
      labelEn: 'Old Town',
      group: new THREE.Group(),
      landmarks: [
        { x: 22, z: 336, label: 'Solar Market Canopy' },
        { x: 0, z: 330, label: 'Old Town Crossroads' },
        { x: 34, z: 350, label: 'Capital Garage' },
        { x: 0, z: 420, label: 'Southgate Hub' },
      ],
      centerX: 0,
      centerZ: 345,
      enterRadius: 235,
      exitRadius: 285,
      active: true,
      blend: 1,
      nearestLandmarkDist: 0,
    },
    capitalCentre: {
      id: 'capitalCentre',
      labelEn: 'Capital Centre',
      group: new THREE.Group(),
      landmarks: [
        { x: -44, z: 210, label: 'Civic Tower' },
        { x: 0, z: 260, label: 'Capital Roundabout' },
        { x: -83, z: 284, label: 'Administrative Ministry' },
        { x: -12, z: 168, label: 'Civic Shuttle Interchange' },
      ],
      centerX: 0,
      centerZ: 195,
      enterRadius: 245,
      exitRadius: 295,
      active: true,
      blend: 1,
      nearestLandmarkDist: 0,
    },
    westRail: {
      id: 'westRail',
      labelEn: 'West Rail',
      group: new THREE.Group(),
      landmarks: [
        { x: -108, z: 122, label: 'Freight Gantry Crane' },
        { x: RAILWAY_CROSSINGS.levelCrossingX, z: RAILWAY_CROSSINGS.levelCrossingZ, label: 'Rail Level Crossing' },
        { x: RAILWAY_CROSSINGS.overpassX, z: RAILWAY_CROSSINGS.overpassZ, label: 'Rail Overpass' },
        { x: -118, z: -42, label: 'Blantyre Industrial Depot' },
        { x: -148, z: -175, label: 'Highland Strip' },
      ],
      centerX: -106,
      centerZ: 95,
      enterRadius: 240,
      exitRadius: 290,
      active: false,
      blend: 0,
      nearestLandmarkDist: 999,
    },
    eastbank: {
      id: 'eastbank',
      labelEn: 'Eastbank',
      group: new THREE.Group(),
      landmarks: [
        { x: 74, z: lilongweRiverZ(74), label: 'Eastbank River Bridge' },
        { x: 88, z: 145, label: 'Eastbank Promenade' },
        { x: 84, z: lingadziStreamZ(84), label: 'Lingadzi Crossing' },
        { x: 158, z: -72, label: 'Waterfront Market Hall' },
        { x: 122, z: -195, label: 'Lakeside Airstrip' },
      ],
      centerX: 96,
      centerZ: 80,
      enterRadius: 240,
      exitRadius: 290,
      active: false,
      blend: 0,
      nearestLandmarkDist: 999,
    },
    northernGateway: {
      id: 'northernGateway',
      labelEn: 'Northern Gateway',
      group: new THREE.Group(),
      landmarks: [
        { x: 0, z: 20, label: 'ANPR Weighbridge' },
        { x: 8, z: 66, label: 'EV Solar Canopy' },
        { x: 36, z: 95, label: 'M1 Fuel Stop' },
        { x: roadCenterX(-32), z: -32, label: 'Motorway Exit 3' },
        { x: roadCenterX(-166), z: -166, label: 'Bonus Branch Junction' },
      ],
      centerX: 0,
      centerZ: 15,
      enterRadius: 255,
      exitRadius: 310,
      active: false,
      blend: 0,
      nearestLandmarkDist: 999,
    },
    airstripConnector: {
      id: 'airstripConnector',
      labelEn: 'Airstrip Connector',
      group: new THREE.Group(),
      landmarks: [
        { x: -15, z: -328, label: 'Chisamba Approach Sign' },
        { x: 0, z: -305, label: 'Highlands Tea Estates' },
        { x: -40, z: -412, label: 'Chisamba Control Tower' },
        { x: -42, z: -455, label: 'Chisamba Hangar' },
        { x: 0, z: -490, label: 'Chisamba Airstrip' },
      ],
      centerX: 0,
      centerZ: -420,
      enterRadius: 280,
      exitRadius: 335,
      active: false,
      blend: 0,
      nearestLandmarkDist: 999,
    },
  };
  const sectors = Object.values(sectorMap);
  for (const s of sectors) root.add(s.group);

  // Shared materials
  const roadRainUniform = { value: 0.0 };
  const arterialMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.04,
    roughnessMap: textures.roadRoughness,
    roughness: 0.88,
  });
  attachRoadRainShader(arterialMat, roadRainUniform, 'arterial');
  const boulevardMat = new THREE.MeshStandardMaterial({
    map: textures.tripleBoulevard,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.03,
    roughness: 0.82,
  });
  attachRoadRainShader(boulevardMat, roadRainUniform, 'boulevard');
  const motorwayMat = new THREE.MeshStandardMaterial({
    map: textures.motorwayAsphalt,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.025,
    roughness: 0.78,
  });
  attachRoadRainShader(motorwayMat, roadRainUniform, 'motorway');
  const railMat = new THREE.MeshStandardMaterial({
    map: textures.railBallast,
    roughness: 0.9,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    roughness: 0.14,
    metalness: 0.35,
    emissive: 0x083344,
    emissiveIntensity: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
  const warmAmberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const coolCyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const railBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
  });

  // -------------------------------------------------------------------------
  // 1. PERMANENT ROAD INFRASTRUCTURE, WATERWAYS & RAILWAY CORRIDOR
  // -------------------------------------------------------------------------
  // Capital Centre Triple-Lane Boulevard overlay (z = 105..248)
  const tripleGeo = makeRoadStripGeometry(roadCenterX, 248, 105, 13.5, 8, 0.036, 0.06);
  const tripleMesh = new THREE.Mesh(tripleGeo, boulevardMat);
  tripleMesh.receiveShadow = true;
  infrastructureGroup.add(tripleMesh);

  // Northern Motorway controlled-access overlay (z = 105..-350)
  const motorwayGeo = makeRoadStripGeometry(roadCenterX, 105, -350, 11.2, 10, 0.034, 0.055);
  const motorwayMesh = new THREE.Mesh(motorwayGeo, motorwayMat);
  motorwayMesh.receiveShadow = true;
  infrastructureGroup.add(motorwayMesh);

  // Western Freight Connector (z = 260..-20)
  const westRoadGeo = makeRoadStripGeometry(westernFreightX, 260, -20, 7.2, 8, 0.032, 0.08);
  const westRoadMesh = new THREE.Mesh(westRoadGeo, arterialMat);
  westRoadMesh.receiveShadow = true;
  infrastructureGroup.add(westRoadMesh);

  // Eastbank Bridge Route & Riverside Promenade (z = 256..-20)
  const eastRoadGeo = makeRoadStripGeometry(eastbankRouteX, 256, -20, 6.8, 8, 0.032, 0.08);
  const eastRoadMesh = new THREE.Mesh(eastRoadGeo, arterialMat);
  eastRoadMesh.receiveShadow = true;
  infrastructureGroup.add(eastRoadMesh);

  // Southgate Outer Loop & Urban Ring N-S tarmac arms (x = +-62, +-104, z = 420 -> 260)
  for (const armX of [-104, -62, 62, 104]) {
    const armGeo = makeRoadStripGeometry(() => armX, 420, 260, 5.2, 16, 0.03, 0.08);
    const armMesh = new THREE.Mesh(armGeo, arterialMat);
    armMesh.receiveShadow = true;
    infrastructureGroup.add(armMesh);
  }

  // East-West Cross Connectors & Motorway Interchanges
  for (const conn of CROSS_CONNECTORS) {
    const width = conn.maxX - conn.minX;
    const cx = (conn.minX + conn.maxX) / 2;
    const halfD = conn.tier === 'motorway' ? 8.0 : conn.tier === 'local' ? 5.2 : 6.8;
    const connMat = conn.tier === 'motorway' ? motorwayMat : arterialMat;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width + 10, halfD * 2), connMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, 0.031, conn.z);
    mesh.receiveShadow = true;
    infrastructureGroup.add(mesh);
  }

  // High-visibility road markings, zebra crossings and capital-centre streetlights.
  addLilongweRoadVisuals(infrastructureGroup);
  addLilongweRoadNetworkDetail(infrastructureGroup, staticColliders);
  addLilongweRoadEngineering(infrastructureGroup);
  addLilongweGradeSeparatedInterchanges(infrastructureGroup, arterialMat, staticColliders);
  const nightRoadGlow = addLilongweRoadLighting(infrastructureGroup);
  addLilongweTransitShelters(infrastructureGroup, SHUTTLE_STOPS, staticColliders);

  // Lilongwe River & Lingadzi Tributary Water Ribbons
  const riverMesh = new THREE.Mesh(
    makeHorizontalRiverRibbon(lilongweRiverZ, -170, 148, 6.6, 8, -0.32),
    waterMat,
  );
  const streamMesh = new THREE.Mesh(
    makeHorizontalRiverRibbon(lingadziStreamZ, 44, 148, 4.6, 8, -0.32),
    waterMat,
  );
  infrastructureGroup.add(riverMesh, streamMesh);

  // River Bridges (flat decks at y = 0.16 matching groundHeightAt)
  for (const b of RIVER_BRIDGES) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(b.halfWidthX * 2, 0.28, b.halfSpanZ * 2),
      concreteMat,
    );
    deck.position.set(b.x, 0.04, b.z);
    deck.receiveShadow = true;
    const roadTop = new THREE.Mesh(
      new THREE.PlaneGeometry(b.halfWidthX * 1.75, b.halfSpanZ * 2),
      b.tier === 'boulevard' ? boulevardMat : arterialMat,
    );
    roadTop.rotation.x = -Math.PI / 2;
    roadTop.position.set(b.x, 0.19, b.z);
    infrastructureGroup.add(deck, roadTop);

    // Side parapet rails
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.9, b.halfSpanZ * 2),
        b.isSignatureEastbank ? coolCyanGlowMat : steelMat,
      );
      rail.position.set(b.x + side * (b.halfWidthX - 0.35), 0.55, b.z);
      infrastructureGroup.add(rail);
    }

    // Signature Eastbank Cable-Arch Bridge twin parabolic arches + illuminated ribs
    if (b.isSignatureEastbank) {
      for (const side of [-1, 1]) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(b.halfSpanZ * 0.85, 0.42, 8, 24, Math.PI),
          steelMat,
        );
        arch.rotation.y = Math.PI / 2;
        arch.position.set(b.x + side * (b.halfWidthX - 0.4), 0.4, b.z);
        arch.castShadow = true;
        const glowStrip = new THREE.Mesh(
          new THREE.TorusGeometry(b.halfSpanZ * 0.85, 0.14, 6, 24, Math.PI),
          coolCyanGlowMat,
        );
        glowStrip.rotation.y = Math.PI / 2;
        glowStrip.position.set(b.x + side * (b.halfWidthX - 0.4), 0.4, b.z);
        sectorMap.eastbank.group.add(arch, glowStrip);
      }
    }
  }

  // Railway Corridor Ballast & Tracks (z = 380 -> -150)
  const railGeo = makeRoadStripGeometry(railwayTrackX, 380, -150, 2.8, 10, 0.045, 0.12);
  const railBed = new THREE.Mesh(railGeo, railMat);
  railBed.receiveShadow = true;
  infrastructureGroup.add(railBed);

  // -------------------------------------------------------------------------
  // 2. DISTRICT HIGH-DETAIL ARCHITECTURE & INFRASTRUCTURE (SECTOR-STREAMED)
  // -------------------------------------------------------------------------

  // A. OLD TOWN MARKET: Vaulted Solar Canopy over central market corridor
  {
    const ot = sectorMap.oldTown.group;
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x0f2942,
      roughness: 0.16,
      metalness: 0.72,
      envMapIntensity: 1.25,
      transparent: true,
      opacity: 0.88,
    });
    for (const canopyZ of [308, 336, 362]) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.24, 16), solarPanelMat);
      roof.position.set(25.75, 6.45, canopyZ);
      roof.castShadow = true;
      ot.add(roof);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(21.7, 0.14, 0.45), warmAmberGlowMat);
      trim.position.set(25.75, 6.22, canopyZ + 7.8);
      ot.add(trim);

      const pzList = canopyZ === 336 ? [323.0, 338.0] : [canopyZ - 6.5, canopyZ + 6.5];
      for (const px of [16.0, 35.5]) {
        for (const pz of pzList) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 6.4, 8), steelMat);
          post.position.set(px, 3.2, pz);
          ot.add(post);
          staticColliders.push({
            minX: px - 0.3,
            maxX: px + 0.3,
            minZ: pz - 0.3,
            maxZ: pz + 0.3,
            maxY: 6.4,
            label: 'oldtown-canopy-post',
          });
        }
      }
    }

    // Capital Garage mechanic awning & tool bay (x=34, z=350) + North Garage Entrance gantry (x=30.3, z=318)
    const bayPadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    const bayStripeMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const bayPad = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 12.0), bayPadMat);
    bayPad.position.set(34, 0.04, 350);
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.05, 3.4), benchMat);
    bench.position.set(36.8, 0.52, 350.5);
    const toolWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 5.2), benchMat);
    toolWall.position.set(37.6, 1.3, 350);
    const garageAwning = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 7.6), solarPanelMat);
    garageAwning.position.set(34.2, 3.85, 350);
    ot.add(bayPad, bench, toolWall, garageAwning);
    staticColliders.push({
      minX: 36.2,
      maxX: 38.0,
      minZ: 347.4,
      maxZ: 352.6,
      maxY: 2.6,
      label: 'capital-garage-toolwall',
    });

    // North Garage Entrance overhead return arch straddling Market Street alley at (30.3, 318)
    const archX = 30.3;
    const archZ = 318;
    const archApron = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.06, 9.2), bayPadMat);
    archApron.position.set(archX, 0.03, archZ);
    const archRing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.07, 0.36), bayStripeMat);
    archRing.position.set(archX, 0.04, archZ - 4.3);
    const archRingBack = archRing.clone();
    archRingBack.position.z = archZ + 4.3;
    const archPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 4.8, 8), steelMat);
    archPostL.position.set(archX - 4.7, 2.4, archZ);
    const archPostR = archPostL.clone();
    archPostR.position.x = archX + 4.7;
    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.55, 0.7), steelMat);
    archBeam.position.set(archX, 4.85, archZ);
    const archSign = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 0.76), coolCyanGlowMat);
    archSign.position.set(archX, 4.85, archZ);
    ot.add(archApron, archRing, archRingBack, archPostL, archPostR, archBeam, archSign);
    for (const px of [archX - 4.7, archX + 4.7]) {
      staticColliders.push({
        minX: px - 0.3,
        maxX: px + 0.3,
        minZ: archZ - 0.3,
        maxZ: archZ + 0.3,
        maxY: 4.8,
        label: 'north-garage-arch-post',
      });
    }
  }

  // B. SOUTHGATE NEIGHBOURHOODS (coupled into Old Town sector for seamless South Lilongwe streaming)
  {
    const sg = sectorMap.oldTown.group;
    const plasterMat = new THREE.MeshStandardMaterial({
      color: 0xeae0cf,
      map: textures.plasterWall,
      bumpMap: textures.plasterBump,
      bumpScale: 0.04,
      roughness: 0.88,
    });
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: 0xb84a27,
      map: textures.corrugatedRoof,
      bumpMap: textures.corrugatedBump,
      bumpScale: 0.05,
      roughnessMap: textures.corrugatedRoughness,
      roughness: 0.72,
      metalness: 0.25,
    });
    const communityHubMat = new THREE.MeshStandardMaterial({
      color: 0x1e40af,
      map: textures.plasterWall,
      bumpMap: textures.plasterBump,
      bumpScale: 0.03,
      roughness: 0.7,
    });

    const houseWindowFrameMat = new THREE.MeshStandardMaterial({
      color: 0xf1e8d8,
      roughness: 0.72,
    });
    const houseWindowGlassMat = new THREE.MeshStandardMaterial({
      color: 0x17394a,
      roughness: 0.16,
      metalness: 0.48,
      emissive: 0x071c2b,
      emissiveIntensity: 0.16,
    });
    const houseDoorMat = new THREE.MeshStandardMaterial({
      color: 0x563923,
      roughness: 0.78,
    });

    const houses: Array<[number, number, number, number, number]> = [
      [-38, 434, 11, 4.2, 8],
      [-22, 436, 11, 4.0, 8],
      [22, 436, 11, 4.4, 8],
      [38, 434, 11, 4.2, 8],
      [-82, 438, 12, 4.4, 9],
      [82, 438, 12, 4.4, 9],
      [-76, 395, 10, 4.4, 12],
      [76, 395, 10, 4.4, 12],
      [-76, 345, 10, 4.0, 12],
      [76, 345, 10, 4.0, 12],
      [-38, 372, 12, 4.8, 10],
      [44, 378, 12, 4.6, 10],
      [-40, 294, 13, 5.2, 11],
      [42, 292, 13, 5.4, 11],
      [-78, 304, 11, 4.6, 12],
      [80, 304, 11, 4.8, 12],
      [-124, 384, 14, 6.2, 14],
      [-124, 326, 14, 5.8, 14],
      [124, 384, 14, 5.4, 14],
      [124, 312, 14, 5.6, 14],
    ];
    for (const [hx, hz, hw, hh, hd] of houses) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), plasterMat);
      box.position.set(hx, hh / 2, hz);
      box.castShadow = true;
      box.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.7, 0.48, hd + 0.7), terracottaMat);
      roof.position.set(hx, hh + 0.24, hz);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.25, 0.55, hd + 0.25), concreteMat);
      plinth.position.set(hx, 0.275, hz);

      // Pitched corrugated roof planes, ridge cap and rain gutters replace the flat slab silhouette.
      const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.62, 0.18, hd + 1.0), terracottaMat);
      roofSlopeL.position.set(hx - hw * 0.24, hh + 0.85, hz);
      roofSlopeL.rotation.z = 0.14;
      const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.62, 0.18, hd + 1.0), terracottaMat);
      roofSlopeR.position.set(hx + hw * 0.24, hh + 0.85, hz);
      roofSlopeR.rotation.z = -0.14;
      const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, hd + 1.05, 8), steelMat);
      ridgeCap.rotation.x = Math.PI / 2;
      ridgeCap.position.set(hx, hh + 1.43, hz);
      const gutterL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, hd + 1.1), steelMat);
      gutterL.position.set(hx - hw * 0.51, hh + 0.32, hz);
      const gutterR = gutterL.clone();
      gutterR.position.x = hx + hw * 0.51;
      sg.add(box, roof, plinth, roofSlopeL, roofSlopeR, ridgeCap, gutterL, gutterR);

      // Street-facing windows, sills and timber entrance doors break up the former blank box façades.
      const facadeZ = hz + hd / 2 + 0.075;
      for (const side of [-1, 1]) {
        const wx = hx + side * hw * 0.245;
        const wy = Math.min(hh - 1.15, Math.max(1.8, hh * 0.56));
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.96, 0.13), houseWindowFrameMat);
        frame.position.set(wx, wy, facadeZ);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.69, 0.075), houseWindowGlassMat);
        pane.position.set(wx, wy + 0.015, facadeZ + 0.085);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 0.22), houseWindowFrameMat);
        sill.position.set(wx, wy - 0.53, facadeZ + 0.045);
        sg.add(frame, pane, sill);
      }
      const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.05, 0.15), houseDoorMat);
      frontDoor.position.set(hx, 1.08, facadeZ + 0.04);
      const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.16, 0.22), houseWindowFrameMat);
      doorLintel.position.set(hx, 2.16, facadeZ + 0.045);
      sg.add(frontDoor, doorLintel);

      // Local compound detail: rooftop water tank, satellite dish & compound yard wall
      if (Math.abs(hx) > 30) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.05, 8), concreteMat);
        tank.position.set(hx + hw * 0.22, hh + 0.95, hz - hd * 0.18);
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.08, 0.28, 8), steelMat);
        dish.position.set(hx - hw * 0.26, hh + 0.68, hz + hd * 0.16);
        dish.rotation.x = 0.55;
        const fence = new THREE.Mesh(new THREE.BoxGeometry(hw + 2.4, 1.25, 0.22), plasterMat);
        fence.position.set(hx, 0.62, hz - hd * 0.5 - 1.1);
        sg.add(tank, dish, fence);
      }

      staticColliders.push({
        minX: hx - hw / 2,
        maxX: hx + hw / 2,
        minZ: hz - hd / 2,
        maxZ: hz + hd / 2,
        maxY: hh + 2.2,
        label: 'southgate-house',
      });
    }

    // Old Town Brick Church with Bell Steeple & Cross (52, 402)
    const churchBrickMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.brickFacade,
      bumpMap: textures.brickBump,
      bumpScale: 0.06,
      roughness: 0.88,
    });
    const nave = new THREE.Mesh(new THREE.BoxGeometry(10.5, 6.2, 14.5), churchBrickMat);
    nave.position.set(52, 3.1, 402);
    nave.castShadow = true;
    const churchRoof = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.1, 15.0), terracottaMat);
    churchRoof.position.set(52, 6.65, 402);
    const steepleTower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 12.2, 3.4), churchBrickMat);
    steepleTower.position.set(52, 6.1, 394.6);
    steepleTower.castShadow = true;
    const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.2, 4), terracottaMat);
    spireRoof.rotation.y = Math.PI / 4;
    spireRoof.position.set(52, 14.3, 394.6);
    const crossVert = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 0.18), warmAmberGlowMat);
    crossVert.position.set(52, 17.1, 394.6);
    const crossHoriz = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.18), warmAmberGlowMat);
    crossHoriz.position.set(52, 17.35, 394.6);
    sg.add(nave, churchRoof, steepleTower, spireRoof, crossVert, crossHoriz);
    staticColliders.push({ minX: 46.5, maxX: 57.5, minZ: 392.8, maxZ: 409.5, maxY: 18.5, label: 'oldtown-church' });

    // Area 2 Mosque with Emerald Dome & Twin Minarets (-41, 326) cleanly east of the West Service tarmac road
    const mosqueDomeMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35, metalness: 0.25 });
    const prayerHall = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.4, 12.0), plasterMat);
    prayerHall.position.set(-41, 2.7, 326);
    prayerHall.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mosqueDomeMat);
    dome.position.set(-41, 5.4, 326);
    const minaretL = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 13.5, 10), plasterMat);
    minaretL.position.set(-35.4, 6.75, 320.6);
    const minaretCapL = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 10), mosqueDomeMat);
    minaretCapL.position.set(-35.4, 14.5, 320.6);
    const minaretR = minaretL.clone();
    minaretR.position.set(-35.4, 6.75, 331.4);
    const minaretCapR = minaretCapL.clone();
    minaretCapR.position.set(-35.4, 14.5, 331.4);
    sg.add(prayerHall, dome, minaretL, minaretCapL, minaretR, minaretCapR);
    staticColliders.push({ minX: -47.2, maxX: -34.5, minZ: 319.6, maxZ: 332.4, maxY: 16.0, label: 'area2-mosque' });

    // Southgate Community Hub & Bus Shelter at (-24, 408)
    const hub = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 9), communityHubMat);
    hub.position.set(-28, 2.6, 406);
    hub.castShadow = true;
    sg.add(hub);
    staticColliders.push({ minX: -35, maxX: -21, minZ: 401.5, maxZ: 410.5, maxY: 5.2, label: 'southgate-hub' });
  }

  // C. CAPITAL CENTRE: 58m Civic Tower, Shuttle Bays & Mid-Rise Glass Offices
  {
    const cc = sectorMap.capitalCentre.group;
    const glassTowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.glassCurtainFacade,
      roughnessMap: textures.glassCurtainRoughness,
      roughness: 0.9,
      metalness: 0.72,
      envMapIntensity: 1.4,
    });
    const facadeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: textures.plasterWall,
      roughness: 0.48,
      metalness: 0.25,
    });

    // Recognizable Civic Tower Landmark at (-44, 210)
    const towerX = -44;
    const towerZ = 210;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(20, 7.5, 20), facadeMat);
    plinth.position.set(towerX, 3.75, towerZ);
    const core = new THREE.Mesh(new THREE.BoxGeometry(13, 44, 13), glassTowerMat);
    core.position.set(towerX, 29.5, towerZ);
    core.castShadow = true;
    // Vertical architectural structural fins along corners
    for (const [fx, fz] of [[-6.7, -6.7], [6.7, -6.7], [-6.7, 6.7], [6.7, 6.7]]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.85, 45, 0.85), facadeMat);
      fin.position.set(towerX + fx, 29.5, towerZ + fz);
      cc.add(fin);
    }
    const crownRing = new THREE.Mesh(new THREE.BoxGeometry(14.2, 1.4, 14.2), coolCyanGlowMat);
    crownRing.position.set(towerX, 50.5, towerZ);
    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 8.5), facadeMat);
    penthouse.position.set(towerX, 53.2, towerZ);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 10, 6), coolCyanGlowMat);
    spire.position.set(towerX, 58.0, towerZ);
    cc.add(plinth, core, crownRing, penthouse, spire);
    staticColliders.push({
      minX: towerX - 10.2,
      maxX: towerX + 10.2,
      minZ: towerZ - 10.2,
      maxZ: towerZ + 10.2,
      maxY: 64,
      label: 'civic-tower',
    });

    // Mid-rise Capital Offices framing the triple boulevard & secondary avenues
    const offices: Array<[number, number, number, number, number]> = [
      [34, 214, 16, 22, 14],
      [52, 214, 14, 28, 14],
      [-34, 162, 14, 18, 16],
      [-58, 162, 14, 25, 14],
      [34, 162, 14, 20, 16],
      [56, 162, 14, 24, 14],
      [-54, 122, 12, 16, 12],
      [-72, 122, 12, 21, 12],
      [34, 118, 14, 17, 14],
      [56, 118, 14, 23, 14],
    ];
    for (const [ox, oz, ow, oh, od] of offices) {
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(ow, oh, od), glassTowerMat);
      bldg.position.set(ox, oh / 2, oz);
      bldg.castShadow = true;
      const podium = new THREE.Mesh(new THREE.BoxGeometry(ow + 1.2, 3.2, od + 1.2), facadeMat);
      podium.position.set(ox, 1.6, oz);
      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.6, 0.8, od + 0.6), facadeMat);
      roofCap.position.set(ox, oh + 0.4, oz);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.4, 0.7, od + 0.4), coolCyanGlowMat);
      trim.position.set(ox, oh - 1.2, oz);
      cc.add(bldg, podium, roofCap, trim);
      staticColliders.push({
        minX: ox - ow / 2,
        maxX: ox + ow / 2,
        minZ: oz - od / 2,
        maxZ: oz + od / 2,
        maxY: oh + 0.8,
        label: 'capital-office',
      });
    }

    addCapitalOfficeFacadeDetail(
      cc,
      offices.map(([x, z, width, height, depth]) => ({ x, z, width, height, depth })),
    );

    // Capital Roundabout Directional Route Totems on kerbside gravel (Boulevard N · Market E · Rail Service W)
    const totemSpecs: Array<{ x: number; z: number; mat: THREE.Material }> = [
      { x: -18, z: 236, mat: coolCyanGlowMat },
      { x: 24, z: 240, mat: warmAmberGlowMat },
      { x: -26, z: 274, mat: railBeaconMat },
    ];
    for (const ts of totemSpecs) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.8, 8), steelMat);
      pole.position.set(ts.x, 1.9, ts.z);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 0.24), ts.mat);
      panel.position.set(ts.x, 3.4, ts.z);
      cc.add(pole, panel);
      staticColliders.push({
        minX: ts.x - 0.4,
        maxX: ts.x + 0.4,
        minZ: ts.z - 0.4,
        maxZ: ts.z + 0.4,
        maxY: 3.8,
        label: 'capital-route-totem',
      });
    }

    // Courier Service Yard & Freight Log Terminal at (-74, 158)
    const yardX = -74;
    const yardZ = 158;
    const yardPad = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.12, 14.5), concreteMat);
    yardPad.position.set(yardX, 0.06, yardZ);
    yardPad.receiveShadow = true;
    const yardCanopy = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.28, 9.5), facadeMat);
    yardCanopy.position.set(yardX - 1.0, 4.4, yardZ);
    yardCanopy.castShadow = true;
    for (const pxOff of [-5.8, 3.8]) {
      for (const pzOff of [-4.0, 4.0]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.3, 8), steelMat);
        post.position.set(yardX + pxOff, 2.15, yardZ + pzOff);
        cc.add(post);
      }
    }
    const kioskX = -76.5;
    const kioskZ = 158;
    const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 2.4), glassTowerMat);
    kioskBody.position.set(kioskX, 1.1, kioskZ);
    kioskBody.castShadow = true;
    const kioskScreen = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.4), warmAmberGlowMat);
    kioskScreen.position.set(kioskX + 0.92, 1.35, kioskZ);
    const kioskBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 10), coolCyanGlowMat);
    kioskBeacon.position.set(kioskX, 2.48, kioskZ);
    cc.add(yardPad, yardCanopy, kioskBody, kioskScreen, kioskBeacon);
    if (getRoadSurfaceAt(kioskX, kioskZ) === 'gravel') {
      staticColliders.push({
        minX: kioskX - 1.0,
        maxX: kioskX + 1.0,
        minZ: kioskZ - 1.3,
        maxZ: kioskZ + 1.3,
        maxY: 2.8,
        label: 'courier-terminal-kiosk',
      });
    }

    // 2063 Future Layer: Elevated Hover-Transit Guideway Beam over Capital Boulevard (y = 10.6m) + Holographic Ads
    const holoMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    for (const pz of [110, 164, 225]) {
      const px = roadCenterX(pz);
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 10.6, 8), steelMat);
      pylon.position.set(px, 5.3, pz);
      cc.add(pylon);
    }
    const guidewayGeo = makeRoadStripGeometry(roadCenterX, 240, 114, 1.35, 10, 10.6, 0.08);
    const guidewayBeam = new THREE.Mesh(guidewayGeo, steelMat);
    const maglevGlowL = new THREE.Mesh(makeRoadStripGeometry(roadCenterX, 240, 114, 0.22, 10, 10.72, 0.08), coolCyanGlowMat);
    cc.add(guidewayBeam, maglevGlowL);

    // Holographic 2063 Billboard Screens flanking Capital Centre
    for (const [hx, hz] of [[-21, 186], [21, 148], [21, 224]] as Array<[number, number]>) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.2, 6), steelMat);
      mast.position.set(hx, 4.1, hz);
      const holoBoard = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), holoMat);
      holoBoard.position.set(hx, 7.2, hz);
      holoBoard.rotation.y = hx < 0 ? Math.PI / 2 : -Math.PI / 2;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.95, 5.75), coolCyanGlowMat);
      frame.position.set(hx, 7.2, hz);
      cc.add(mast, holoBoard, frame);
    }
  }

  // Non-interactive Instanced Street Vendor Stalls & Randomized Merchandise inside Capital Centre
  const capitalVendors = populateCapitalVendors(sectorMap.capitalCentre.group, staticColliders);

  // D. WEST RAIL & LOGISTICS: Level Crossing (z=260), Grade-Separated Overpass (z=85), Freight Gantry Crane
  {
    const wr = sectorMap.westRail.group;
    // Guarded level crossing at z = 260
    const lx = RAILWAY_CROSSINGS.levelCrossingX;
    const lz = RAILWAY_CROSSINGS.levelCrossingZ;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.2, 8), steelMat);
      post.position.set(lx + side * 4.5, 1.6, lz + side * 7.8);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 5.8), warmAmberGlowMat);
      arm.position.set(lx + side * 4.5, 2.3, lz + side * 4.9);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), railBeaconMat);
      lamp.position.set(lx + side * 4.5, 3.3, lz + side * 7.8);
      wr.add(post, arm, lamp);
    }

    // Grade-separated Rail Overpass at z = 85 over Western Freight Connector
    const ox = RAILWAY_CROSSINGS.overpassX;
    const oz = RAILWAY_CROSSINGS.overpassZ;
    const overpassDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.85, 26), concreteMat);
    overpassDeck.position.set(ox, 6.8, oz);
    overpassDeck.castShadow = true;
    wr.add(overpassDeck);
    for (const pz of [oz - 12.5, oz + 12.5]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(6.2, 6.6, 1.6), concreteMat);
      pier.position.set(ox, 3.3, pz);
      wr.add(pier);
      staticColliders.push({
        minX: ox - 3.1,
        maxX: ox + 3.1,
        minZ: pz - 0.8,
        maxZ: pz + 0.8,
        maxY: 6.6,
        label: 'rail-overpass-pier',
      });
    }

    // Recognizable Freight Gantry Crane at (-108, 122)
    const gx = RAILWAY_CROSSINGS.freightGantryPos.x;
    const gz = RAILWAY_CROSSINGS.freightGantryPos.z;
    const gantryPaintMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.45 });
    const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(22, 1.8, 2.8), gantryPaintMat);
    bridgeBeam.position.set(gx, 14.5, gz);
    bridgeBeam.castShadow = true;
    wr.add(bridgeBeam);
    for (const lxOff of [-10, 10]) {
      for (const lzOff of [-2.4, 2.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 14.5, 1.1), gantryPaintMat);
        leg.position.set(gx + lxOff, 7.25, gz + lzOff);
        leg.castShadow = true;
        wr.add(leg);
      }
    }

    // Intermodal Freight Containers & Logistics Warehouses (west of railway x = -126)
    const containerColors = [0x0369a1, 0xb91c1c, 0x15803d, 0xd97706];
    const containerZs = [82, 98, 115, 132, 149, 168];
    for (let i = 0; i < containerZs.length; i++) {
      const cz = containerZs[i];
      const cx = -124;
      const cont = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 3.2, 12.2),
        new THREE.MeshStandardMaterial({ color: containerColors[i % containerColors.length], roughness: 0.65 }),
      );
      cont.position.set(cx, 1.6, cz);
      cont.castShadow = true;
      wr.add(cont);
      staticColliders.push({
        minX: cx - 3.1,
        maxX: cx + 3.1,
        minZ: cz - 6.1,
        maxZ: cz + 6.1,
        maxY: 3.2,
        label: 'west-rail-container',
      });
    }

    // West Rail Logistics Warehouses & Freight Depots
    const warehouseMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      map: textures.corrugatedRoof,
      bumpMap: textures.corrugatedBump,
      bumpScale: 0.05,
      roughnessMap: textures.corrugatedRoughness,
      roughness: 0.72,
      metalness: 0.42,
    });
    const warehouseSpecs: Array<[number, number, number, number, number]> = [
      [-132, 216, 16, 8.5, 18],
      [-144, 165, 14, 9.0, 22],
      [-144, 112, 14, 8.2, 20],
      [-132, 64, 16, 7.6, 16],
      [-74, 214, 12, 11.0, 14],
    ];
    for (const [wx, wz, ww, wh, wd] of warehouseSpecs) {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), warehouseMat);
      hall.position.set(wx, wh / 2, wz);
      hall.castShadow = true;
      hall.receiveShadow = true;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.4, 0.9, wd + 0.4), concreteMat);
      plinth.position.set(wx, 0.45, wz);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.6, 0.5, wd + 0.6), steelMat);
      roof.position.set(wx, wh + 0.25, wz);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.3, 0.4, wd + 0.3), warmAmberGlowMat);
      stripe.position.set(wx, wh - 0.8, wz);
      wr.add(hall, plinth, roof, stripe);
      staticColliders.push({
        minX: wx - ww / 2,
        maxX: wx + ww / 2,
        minZ: wz - wd / 2,
        maxZ: wz + wd / 2,
        maxY: wh + 0.5,
        label: 'west-rail-warehouse',
      });
    }

    addWarehouseFacadeDetail(
      wr,
      warehouseSpecs.map(([x, z, width, height, depth]) => ({ x, z, width, height, depth })),
    );
  }

  // E. EASTBANK: Curved White Stucco Villas, Cantilevered Cedar-Soffit Residences & Waterfront Promenades
  {
    const eb = sectorMap.eastbank.group;
    const aptMat = new THREE.MeshStandardMaterial({
      color: 0xf4f0e8,
      map: textures.plasterWall,
      bumpMap: textures.plasterBump,
      bumpScale: 0.032,
      roughness: 0.58,
    });
    const limestoneMat = new THREE.MeshStandardMaterial({
      color: 0xe7dfd1,
      roughness: 0.72,
      metalness: 0.04,
    });
    const cedarSoffitMat = new THREE.MeshStandardMaterial({
      color: 0xa16236,
      roughness: 0.76,
      metalness: 0.04,
    });
    const tealFrameMat = new THREE.MeshStandardMaterial({
      color: 0x3b6978,
      roughness: 0.32,
      metalness: 0.45,
    });
    const aptGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.glassCurtainFacade,
      roughnessMap: textures.glassCurtainRoughness,
      roughness: 0.9,
      metalness: 0.68,
    });
    const warmInteriorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffd699,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.62,
      roughness: 0.14,
      metalness: 0.35,
    });
    const balustradeGlassMat = new THREE.MeshStandardMaterial({
      color: 0xa5d8ec,
      roughness: 0.08,
      metalness: 0.5,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const poolWaterMat = new THREE.MeshStandardMaterial({
      color: 0x1aa6b7,
      emissive: 0x0e7490,
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.45,
    });
    const gardenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88 });

    const makeRoundedRectGeo = (w: number, h: number, d: number, radius: number): THREE.ExtrudeGeometry => {
      const r = Math.min(radius, w * 0.35, d * 0.35);
      const hw = w * 0.5;
      const hd = d * 0.5;
      const shape = new THREE.Shape();
      shape.moveTo(-hw + r, -hd);
      shape.lineTo(hw - r, -hd);
      shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
      shape.lineTo(hw, hd - r);
      shape.quadraticCurveTo(hw, hd, hw - r, hd);
      shape.lineTo(-hw + r, hd);
      shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
      shape.lineTo(-hw, -hd + r);
      shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 8 });
      geo.rotateX(-Math.PI / 2);
      return geo;
    };

    const apts: Array<[number, number, number, number, number]> = [
      [112, 190, 14, 15, 16],
      [132, 190, 14, 21, 14],
      [114, 142, 14, 18, 16],
      [132, 142, 14, 24, 14],
      [112, 96, 14, 14, 14],
      [132, 96, 14, 18, 14],
      [114, 60, 14, 16, 14],
      [108, 16, 12, 14, 14],
    ];
    apts.forEach(([ax, az, aw, ah, ad], idx) => {
      const style = idx % 3;
      if (style === 0) {
        // Style 0 (Ref #1): Curved white stucco tower + tall inset teal-framed golden-lit windows + terrace
        const terrace = new THREE.Mesh(new THREE.BoxGeometry(aw + 1.4, 0.45, ad + 1.4), limestoneMat);
        terrace.position.set(ax, 0.225, az);
        terrace.receiveShadow = true;

        const curvedBody = new THREE.Mesh(makeRoundedRectGeo(aw, ah, ad, 2.3), aptMat);
        curvedBody.position.set(ax, 0.45, az);
        curvedBody.castShadow = true;
        curvedBody.receiveShadow = true;

        // Tall dual-story teal-framed golden dusk windows on west/east/north/south faces
        for (const winOff of [-aw * 0.22, aw * 0.22]) {
          const frameZ = new THREE.Mesh(new THREE.BoxGeometry(2.35, ah * 0.78, ad + 0.16), tealFrameMat);
          frameZ.position.set(ax + winOff, 0.45 + ah * 0.48, az);
          const paneZ = new THREE.Mesh(new THREE.BoxGeometry(1.92, ah * 0.72, ad + 0.24), warmInteriorGlassMat);
          paneZ.position.set(ax + winOff, 0.45 + ah * 0.48, az);
          eb.add(frameZ, paneZ);
        }
        for (const winOffZ of [-ad * 0.22, ad * 0.22]) {
          const frameX = new THREE.Mesh(new THREE.BoxGeometry(aw + 0.16, ah * 0.78, 2.35), tealFrameMat);
          frameX.position.set(ax, 0.45 + ah * 0.48, az + winOffZ);
          const paneX = new THREE.Mesh(new THREE.BoxGeometry(aw + 0.24, ah * 0.72, 1.92), warmInteriorGlassMat);
          paneX.position.set(ax, 0.45 + ah * 0.48, az + winOffZ);
          eb.add(frameX, paneX);
        }

        // Recessed perimeter terrace uplights
        for (const [ux, uz] of [
          [-aw * 0.45, -ad * 0.45],
          [aw * 0.45, -ad * 0.45],
          [-aw * 0.45, ad * 0.45],
          [aw * 0.45, ad * 0.45],
        ]) {
          const uplight = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), warmAmberGlowMat);
          uplight.position.set(ax + ux, 0.48, az + uz);
          eb.add(uplight);
        }
        eb.add(terrace, curvedBody);
      } else if (style === 1) {
        // Style 1 (Ref #7): Cantilevered diagonal-roof contemporary residence + cedar soffit + infinity pool
        const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(aw * 0.86, ah * 0.46, ad * 0.86), concreteMat);
        lowerWing.position.set(ax + 0.5, ah * 0.23, az);
        lowerWing.castShadow = true;

        const upperSlab = new THREE.Mesh(new THREE.BoxGeometry(aw, ah * 0.42, ad), aptMat);
        upperSlab.position.set(ax - 0.35, ah * 0.64, az);
        upperSlab.castShadow = true;

        const curtainGlass = new THREE.Mesh(new THREE.BoxGeometry(aw + 0.12, ah * 0.32, ad * 0.72), aptGlassMat);
        curtainGlass.position.set(ax - 0.35, ah * 0.64, az);

        // Dramatic sloped diagonal roof wing with warm cedar-wood soffit underside
        const diagRoof = new THREE.Mesh(new THREE.BoxGeometry(aw + 2.0, 0.62, ad + 1.4), concreteMat);
        diagRoof.position.set(ax - 0.4, ah + 0.6, az);
        diagRoof.rotation.z = 0.17;
        diagRoof.castShadow = true;
        const diagSoffit = new THREE.Mesh(new THREE.BoxGeometry(aw + 1.7, 0.14, ad + 1.15), cedarSoffitMat);
        diagSoffit.position.set(ax - 0.4, ah + 0.26, az);
        diagSoffit.rotation.z = 0.17;

        // Frameless glass terrace balustrade + infinity pool strip on podium side
        const balustrade = new THREE.Mesh(new THREE.BoxGeometry(aw + 0.2, 1.05, ad + 0.2), balustradeGlassMat);
        balustrade.position.set(ax - 0.35, ah * 0.88, az);
        const poolBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, ad * 0.64), limestoneMat);
        poolBase.position.set(ax - aw * 0.38, 0.45, az);
        const poolWater = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, ad * 0.56), poolWaterMat);
        poolWater.position.set(ax - aw * 0.38, 0.92, az);
        eb.add(lowerWing, upperSlab, curtainGlass, diagRoof, diagSoffit, balustrade, poolBase, poolWater);
      } else {
        // Style 2 (Ref #8): Open-plan terrace villa with stepped limestone deck, cedar soffit overhang & recessed LEDs
        const steps1 = new THREE.Mesh(new THREE.BoxGeometry(aw + 1.4, 0.28, ad + 1.4), limestoneMat);
        steps1.position.set(ax, 0.14, az);
        const steps2 = new THREE.Mesh(new THREE.BoxGeometry(aw + 0.6, 0.28, ad + 0.6), limestoneMat);
        steps2.position.set(ax, 0.42, az);

        const core = new THREE.Mesh(new THREE.BoxGeometry(aw * 0.92, ah - 0.6, ad * 0.92), aptMat);
        core.position.set(ax, 0.56 + (ah - 0.6) * 0.5, az);
        core.castShadow = true;

        const openGlass = new THREE.Mesh(new THREE.BoxGeometry(aw * 0.95, ah * 0.72, ad * 0.66), warmInteriorGlassMat);
        openGlass.position.set(ax, 0.56 + ah * 0.42, az);

        const roofCanopy = new THREE.Mesh(new THREE.BoxGeometry(aw + 1.6, 0.75, ad + 1.6), aptMat);
        roofCanopy.position.set(ax, ah + 0.25, az);
        const cedarSoffit = new THREE.Mesh(new THREE.BoxGeometry(aw + 1.2, 0.12, ad + 1.2), cedarSoffitMat);
        cedarSoffit.position.set(ax, ah - 0.14, az);

        const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(aw + 0.35, 1.0, ad + 0.35), balustradeGlassMat);
        balconyRail.position.set(ax, ah * 0.52, az);

        // Recessed warm ceiling downlights under overhang
        for (const lx of [-aw * 0.3, 0, aw * 0.3]) {
          const led = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8), warmAmberGlowMat);
          led.position.set(ax + lx, ah - 0.2, az - ad * 0.5 - 0.3);
          eb.add(led);
        }
        eb.add(steps1, steps2, core, openGlass, roofCanopy, cedarSoffit, balconyRail);
      }

      staticColliders.push({
        minX: ax - aw / 2,
        maxX: ax + aw / 2,
        minZ: az - ad / 2,
        maxZ: az + ad / 2,
        maxY: ah + 0.8,
        label: 'eastbank-apt',
      });
    });

    addEastbankFacadeDetail(
      eb,
      apts.map(([x, z, width, height, depth]) => ({ x, z, width, height, depth })),
    );

    // Riverside Garden Lawn Strip (non-blocking)
    const garden = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 95), gardenMat);
    garden.position.set(70, 0.08, 150);
    garden.receiveShadow = true;
    eb.add(garden);
  }

  // F. NORTHERN GATEWAY & AIRSTRIP CONNECTOR: Bilingual Overhead Gantries, ANPR Weighbridge, EV Plaza
  {
    const ng = sectorMap.northernGateway.group;
    const gantryConfigs: Array<{ z: number; tex: THREE.CanvasTexture; sector: CitySectorId }> = [
      { z: 205, tex: textures.gantryCapital, sector: 'capitalCentre' },
      { z: 80, tex: textures.gantryWestRail, sector: 'northernGateway' },
      { z: -32, tex: textures.gantryChisamba, sector: 'northernGateway' },
      { z: -310, tex: textures.gantryChisamba, sector: 'airstripConnector' },
    ];
    for (const gc of gantryConfigs) {
      const gx = roadCenterX(gc.z);
      const halfSpan = gc.z === 205 ? 15.5 : 15.2;
      const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7.6, 8), steelMat);
      pillarL.position.set(gx - halfSpan, 3.8, gc.z);
      const pillarR = pillarL.clone();
      pillarR.position.x = gx + halfSpan;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 0.8, 0.65, 0.65), steelMat);
      beam.position.set(gx, 7.4, gc.z);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(16.5, 3.2, 0.25),
        new THREE.MeshStandardMaterial({ map: gc.tex, roughness: 0.32, emissive: 0x111827, emissiveIntensity: 0.35 }),
      );
      board.position.set(gx, 6.4, gc.z);
      sectorMap[gc.sector].group.add(pillarL, pillarR, beam, board);
      for (const px of [gx - halfSpan, gx + halfSpan]) {
        staticColliders.push({
          minX: px - 0.45,
          maxX: px + 0.45,
          minZ: gc.z - 0.45,
          maxZ: gc.z + 0.45,
          maxY: 7.6,
          label: 'highway-gantry-post',
        });
      }
    }

    // Eastbank Bridge approach warning gantry
    const ebGantry = new THREE.Mesh(
      new THREE.BoxGeometry(12.5, 2.5, 0.24),
      new THREE.MeshStandardMaterial({ map: textures.gantryEastbank, roughness: 0.32 }),
    );
    ebGantry.position.set(74, 5.8, 255);
    sectorMap.eastbank.group.add(ebGantry);

    // ANPR Weighbridge Inspection Bay at z = 20 (right by Lv 2 checkpoint)
    const wbX = roadCenterX(20) - 14.5;
    const wbPad = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.16, 18), concreteMat);
    wbPad.position.set(wbX, 0.08, 20);
    const wbRoof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 16), steelMat);
    wbRoof.position.set(wbX, 5.2, 20);
    const wbSign = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 1.4, 0.2),
      new THREE.MeshStandardMaterial({ map: textures.evCanopySign, roughness: 0.35 }),
    );
    wbSign.position.set(wbX, 4.9, 28.1);
    const wbBooth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 4.4), concreteMat);
    wbBooth.position.set(wbX - 5.2, 1.6, 20);
    ng.add(wbPad, wbRoof, wbSign, wbBooth);
    staticColliders.push({
      minX: wbBooth.position.x - 1.8,
      maxX: wbBooth.position.x + 1.8,
      minZ: 17.8,
      maxZ: 22.2,
      maxY: 3.2,
      label: 'weighbridge-booth',
    });

    // 2063 Solar EV Fast-Charge Canopy on roadside plaza at (8, 66)
    const evRoof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.35, 10), steelMat);
    evRoof.position.set(8, 4.8, 66);
    const evStrip = new THREE.Mesh(new THREE.BoxGeometry(12.1, 0.16, 10.1), coolCyanGlowMat);
    evStrip.position.set(8, 4.6, 66);
    const evPost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.8, 8), steelMat);
    evPost1.position.set(3.5, 2.4, 66);
    const evPost2 = evPost1.clone();
    evPost2.position.x = 12.5;
    ng.add(evRoof, evStrip, evPost1, evPost2);
    for (const px of [3.5, 12.5]) {
      staticColliders.push({
        minX: px - 0.4,
        maxX: px + 0.4,
        minZ: 66 - 0.4,
        maxZ: 66 + 0.4,
        maxY: 4.8,
        label: 'ev-canopy-post',
      });
    }

    // Northern Gateway Logistics & Civic Tech Hubs flanking M1 Motorway
    const gatewayFacadeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.glassCurtainFacade,
      roughnessMap: textures.glassCurtainRoughness,
      roughness: 0.9,
      metalness: 0.65,
      envMapIntensity: 1.35,
    });
    const gatewayBuildings: Array<[number, number, number, number, number]> = [
      [-10, 76, 14, 16, 14],
      [48, 76, 12, 18, 12],
      [-14, 18, 12, 13, 12],
      [74, 22, 12, 14, 12],
      [-24, -58, 14, 12, 16],
      [46, -58, 14, 12, 16],
      [-56, -142, 14, 10, 16],
      [18, -142, 14, 10, 16],
    ];
    for (const [gxB, gzB, gw, gh, gd] of gatewayBuildings) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), gatewayFacadeMat);
      box.position.set(gxB, gh / 2, gzB);
      box.castShadow = true;
      box.receiveShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.6, 2.2, gd + 0.6), concreteMat);
      base.position.set(gxB, 1.1, gzB);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.3, 0.55, gd + 0.3), coolCyanGlowMat);
      trim.position.set(gxB, gh - 0.9, gzB);
      ng.add(box, base, trim);
      staticColliders.push({
        minX: gxB - gw / 2,
        maxX: gxB + gw / 2,
        minZ: gzB - gd / 2,
        maxZ: gzB + gd / 2,
        maxY: gh + 0.5,
        label: 'northern-gateway-building',
      });
    }
  }

  // -------------------------------------------------------------------------
  // 3. INSTANCED PROPS: STREETLAMPS, BOULEVARD PALMS, MEDIANS & DISTANT SKYLINE
  // -------------------------------------------------------------------------
  // Warm Old Town & Southgate lamps + Cool Capital/Eastbank/Motorway lamps
  const lampPostGeo = new THREE.CylinderGeometry(0.075, 0.15, 6.2, 10);
  const lampHeadGeo = new THREE.BoxGeometry(0.82, 0.16, 0.34);
  const lampArmGeo = new THREE.BoxGeometry(1.18, 0.085, 0.09);
  const lampLensGeo = new THREE.BoxGeometry(0.58, 0.025, 0.24);
  const lampCollarGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12);
  const warmPositions: Array<[number, number]> = [];
  for (let z = 420; z >= 275; z -= 34) {
    for (const px of [-16.2, 16.2]) {
      if (getRoadSurfaceAt(px, z) === 'gravel') warmPositions.push([px, z]);
    }
  }
  const coolPositions: Array<[number, number]> = [];
  for (let z = 235; z >= -330; z -= 42) {
    const cx = roadCenterX(z);
    for (const px of [cx - 16.5, cx + 16.5]) {
      if (getRoadSurfaceAt(px, z) === 'gravel') coolPositions.push([px, z]);
    }
  }
  for (let z = 215; z >= 45; z -= 48) {
    const px = eastbankRouteX(z) + 9.8;
    if (getRoadSurfaceAt(px, z) === 'gravel') coolPositions.push([px, z]);
  }

  const buildLampInstances = (pts: Array<[number, number]>, headMat: THREE.Material, target: THREE.Group) => {
    const posts = new THREE.InstancedMesh(lampPostGeo, steelMat, pts.length);
    const collars = new THREE.InstancedMesh(lampCollarGeo, steelMat, pts.length);
    const arms = new THREE.InstancedMesh(lampArmGeo, steelMat, pts.length);
    const heads = new THREE.InstancedMesh(lampHeadGeo, steelMat, pts.length);
    const lenses = new THREE.InstancedMesh(lampLensGeo, headMat, pts.length);
    const m = new THREE.Matrix4();
    pts.forEach(([x, z], idx) => {
      // Cantilever each luminaire over the carriageway rather than centring it above the pole.
      const armDirection = x < 0 ? 1 : -1;
      const armX = x + armDirection * 0.56;
      m.makeTranslation(x, 3.1, z);
      posts.setMatrixAt(idx, m);
      m.makeTranslation(x, 5.92, z);
      collars.setMatrixAt(idx, m);
      m.makeTranslation(armX, 6.05, z);
      arms.setMatrixAt(idx, m);
      m.makeTranslation(x + armDirection * 1.08, 6.0, z);
      heads.setMatrixAt(idx, m);
      m.makeTranslation(x + armDirection * 1.08, 5.905, z);
      lenses.setMatrixAt(idx, m);
    });
    for (const mesh of [posts, collars, arms, heads, lenses]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    target.add(posts, collars, arms, heads, lenses);
  };
  buildLampInstances(warmPositions, warmAmberGlowMat, infrastructureGroup);
  buildLampInstances(coolPositions, coolCyanGlowMat, infrastructureGroup);

  // Planted Triple-Boulevard Medians (placed between signalized crossroads) + Date Palm Colonnade
  const medianPts: number[] = [110, 164, 225];
  const medianBoxGeo = new THREE.BoxGeometry(1.5, 0.52, 7.5);
  const medianMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.88 });
  const medianInst = new THREE.InstancedMesh(medianBoxGeo, medianMat, medianPts.length);
  const tmpM = new THREE.Matrix4();
  medianPts.forEach((z, idx) => {
    const px = roadCenterX(z);
    tmpM.makeTranslation(px, 0.26, z);
    medianInst.setMatrixAt(idx, tmpM);
    staticColliders.push({
      minX: px - 0.85,
      maxX: px + 0.85,
      minZ: z - 3.9,
      maxZ: z + 3.9,
      maxY: 10.6,
      label: 'capital-boulevard-median',
    });
  });
  medianInst.instanceMatrix.needsUpdate = true;
  infrastructureGroup.add(medianInst);

  // Sculpted Date Palms along Capital Centre medians & Eastbank villa courtyard strip (2 draw calls via InstancedMesh)
  const eastbankPalmSpots: Array<[number, number, number]> = [
    [70, 172, 1.15],
    [70, 166, 1.05],
    [70, 130, 1.2],
    [70, 122, 1.1],
    [101, 184, 1.25],
    [101, 136, 1.18],
    [101, 90, 1.12],
    [105, 66, 1.15],
  ];
  for (const [px, pz] of eastbankPalmSpots) {
    staticColliders.push({
      minX: px - 0.45,
      maxX: px + 0.45,
      minZ: pz - 0.45,
      maxZ: pz + 0.45,
      maxY: 6.5,
      label: 'eastbank-palm-trunk',
    });
  }
  const palmSpots: Array<[number, number, number]> = [
    ...medianPts.map((z, i): [number, number, number] => [roadCenterX(z), z, 0.9 + (i % 3) * 0.12]),
    ...eastbankPalmSpots,
  ];
  const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 6.2, 7).translate(0, 3.1, 0);
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.92 });
  const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmSpots.length);

  const frondParts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 7; f++) {
    const yaw = (f / 7) * Math.PI * 2;
    const frond = new THREE.ConeGeometry(0.48, 3.4, 4).toNonIndexed();
    frond.scale(0.65, 1.0, 0.26);
    frond.translate(0, 1.65, 0);
    frond.rotateX(1.12);
    frond.rotateY(yaw);
    frond.translate(0, 6.05, 0);
    frondParts.push(frond);
  }
  const palmCrownGeo = mergeGeometries(frondParts, false) ?? new THREE.SphereGeometry(2.2, 8, 6);
  frondParts.forEach((g) => g.dispose());
  const palmCrownMat = new THREE.MeshStandardMaterial({ color: 0x2d6a32, roughness: 0.8 });
  const palmCrownInst = new THREE.InstancedMesh(palmCrownGeo, palmCrownMat, palmSpots.length);
  const palmScale = new THREE.Vector3();
  const palmQuat = new THREE.Quaternion();
  const palmPos = new THREE.Vector3();
  const palmUp = new THREE.Vector3(0, 1, 0);
  palmSpots.forEach(([px, pz, sc], idx) => {
    palmPos.set(px, 0, pz);
    palmQuat.setFromAxisAngle(palmUp, idx * 1.17);
    palmScale.set(sc, sc, sc);
    tmpM.compose(palmPos, palmQuat, palmScale);
    palmTrunkInst.setMatrixAt(idx, tmpM);
    palmCrownInst.setMatrixAt(idx, tmpM);
  });
  palmTrunkInst.instanceMatrix.needsUpdate = true;
  palmCrownInst.instanceMatrix.needsUpdate = true;
  palmTrunkInst.computeBoundingSphere();
  palmCrownInst.computeBoundingSphere();
  infrastructureGroup.add(palmTrunkInst, palmCrownInst);

  // District-coded skyline silhouettes remain visible while nearby architecture streams.
  addLilongweDistrictSkyline(distantLodGroup);
  // Permanent landmark architecture is built once and participates in static collision.
  addDistrictWorldLandmarks(infrastructureGroup, staticColliders);
  addCapitalCivicArchitecture(infrastructureGroup, staticColliders);
  for (const wx of [-38, -22, 22, 36]) {
    staticColliders.push({
      minX: wx - 2.2,
      maxX: wx + 2.2,
      minZ: 239 - 2.2,
      maxZ: 239 + 2.2,
      maxY: 5.5,
      label: 'capital-forecourt-planter',
    });
  }
  addEastbankWaterfrontDistrict(infrastructureGroup, staticColliders);

  // Expanded Metropolis: Procedural Random Roads + Dense Instanced Urban Buildings + Colliders
  const procAvoidPoints: Array<{ x: number; z: number; radius: number }> = [
    ...LANDMARKS.garages.map((lm) => ({ x: lm.x, z: lm.z, radius: 18 })),
    ...LANDMARKS.fuelStops.map((lm) => ({ x: lm.x, z: lm.z, radius: 18 })),
    ...LANDMARKS.markets.map((lm) => ({ x: lm.x, z: lm.z, radius: 22 })),
    ...LANDMARKS.busStops.map((lm) => ({ x: lm.x, z: lm.z, radius: 16 })),
    ...LANDMARKS.elzPads.map((lm) => ({ x: lm.x, z: lm.z, radius: lm.radius + 6 })),
    { x: LANDMARKS.roundaboutCenter.x, z: LANDMARKS.roundaboutCenter.z, radius: 30 },
    { x: LANDMARKS.townSpawn.x, z: LANDMARKS.townSpawn.z, radius: 18 },
    { x: LANDMARKS.marketDepot.x, z: LANDMARKS.marketDepot.z, radius: 20 },
    { x: LANDMARKS.fishingVillage.x, z: LANDMARKS.fishingVillage.z, radius: 24 },
    { x: LANDMARKS.airstripCarPark.x, z: LANDMARKS.airstripCarPark.z, radius: 20 },
    ...SPARE_CARS.map((sc) => ({ x: sc.x, z: sc.z, radius: 10 })),
    ...Object.values(AIRCRAFT_PARKING_SPOTS).map((ap) => ({ x: ap.x, z: ap.z, radius: 22 })),
    ...DRIVING_RINGS.map((dr) => ({ x: dr.x, z: dr.z, radius: 10 })),
    ...ROAD_OBSTACLES.map((ob) => ({ x: ob.x, z: ob.z, radius: 12 })),
    ...OUTER_SHOPFRONT_SPECS.map((sp) => ({ x: sp.x, z: sp.z, radius: 15 })),
    ...OUTER_VENDOR_SLOTS.map((vs) => ({ x: vs.x, z: vs.z, radius: 6 })),
    { x: 52, z: 402, radius: 14 },
    { x: -56, z: 314, radius: 14 },
    { x: 45, z: 310, radius: 18 },
    { x: -44, z: 210, radius: 23 },
    { x: 34, z: 214, radius: 25 },
    { x: -5, z: 239, radius: 38 },
    { x: -83, z: 284, radius: 20 },
    { x: 126, z: -72, radius: 27 },
    { x: 158, z: -72, radius: 18 },
    { x: 140, z: -98, radius: 38 },
  ];
  const procRoads = getActiveProceduralRoads();
  const procBuildings = generateProceduralBuildings(
    getActiveProceduralSeed(),
    (x, z) => getRoadSurfaceAt(x, z) === 'tarmac',
    staticColliders,
    procAvoidPoints,
  );
  const procCityGroup = buildProceduralCityMeshes(
    procRoads,
    procBuildings,
    staticColliders,
    textures.asphalt,
    textures.roadRoughness,
  );
  infrastructureGroup.add(procCityGroup.group);
  addProceduralWorldFacadeDetail(procCityGroup.group, procBuildings);
  addDistrictSignatureArchitecture(procCityGroup.group, procBuildings);
  // Pedestrian-scale furniture gives shopfronts a lived-in streetscape without changing collision or traffic.
  addLilongweStreetLife(procCityGroup.group, procBuildings);
  // Instanced tree canopy and green-space pockets; placement excludes roads, water, runways, rail and structures.
  addLilongweDistrictLandscape(procCityGroup.group, procBuildings, staticColliders, getActiveProceduralSeed());
  // Extended mountain passes (Dedza, Mulanje gravel pass, Chikangawa Crest, Cape Maclear Coastal) + boulders & hillside cottages.
  addMountainRoadsAndScenery(infrastructureGroup, textures, staticColliders);
  populateOuterDistrictVendors(infrastructureGroup, staticColliders);
  // Regional trading centres and their connected highway ribbons stream around the player.
  const regionalSectors = buildMalawiRegionalSettlements(root, staticColliders);

  // Merge static direct child meshes per material in infrastructureGroup & each sector to slash draw calls
  const mergeGroupMeshesByMaterial = (group: THREE.Group): void => {
    const buckets = new Map<
      THREE.Material,
      { meshes: THREE.Mesh[]; geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
    >();

    for (const child of [...group.children]) {
      const m = child as THREE.Mesh;
      if (!m.isMesh || (child as THREE.InstancedMesh).isInstancedMesh) continue;
      if (Array.isArray(m.material) || !m.material || !m.geometry) continue;
      if (!m.geometry.attributes.position) continue;

      let bucket = buckets.get(m.material);
      if (!bucket) {
        bucket = { meshes: [], geos: [], castShadow: false, receiveShadow: false };
        buckets.set(m.material, bucket);
      }
      bucket.meshes.push(m);
      if (m.castShadow) bucket.castShadow = true;
      if (m.receiveShadow) bucket.receiveShadow = true;
    }

    for (const [mat, bucket] of buckets.entries()) {
      if (bucket.meshes.length < 2) continue;
      const prepared: THREE.BufferGeometry[] = [];
      for (const m of bucket.meshes) {
        m.updateMatrix();
        const cloned = m.geometry.clone();
        const nonIdx = cloned.index ? cloned.toNonIndexed() : cloned;
        if (nonIdx !== cloned) cloned.dispose();
        nonIdx.applyMatrix4(m.matrix);
        if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
        if (!nonIdx.attributes.uv) {
          const count = nonIdx.attributes.position.count;
          nonIdx.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
        }
        // Keep a consistent attribute schema across primitives
        for (const attrName of Object.keys(nonIdx.attributes)) {
          if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
            nonIdx.deleteAttribute(attrName);
          }
        }
        prepared.push(nonIdx);
      }
      const merged = mergeGeometries(prepared, false);
      prepared.forEach((g) => g.dispose());
      if (!merged) continue;

      for (const m of bucket.meshes) {
        group.remove(m);
        m.geometry.dispose();
      }
      const combinedMesh = new THREE.Mesh(merged, mat);
      combinedMesh.castShadow = bucket.castShadow;
      combinedMesh.receiveShadow = bucket.receiveShadow;
      group.add(combinedMesh);
    }
  };

  mergeGroupMeshesByMaterial(infrastructureGroup);
  for (const s of sectors) {
    mergeGroupMeshesByMaterial(s.group);
  }

  const presetScaleMap: Record<GraphicsPreset, number> = {
    low: 0.85,
    medium: 1.0,
    high: 1.25,
  };

  let lastPreset: GraphicsPreset | null = null;
  let lastStreamX = Number.NaN;
  let lastStreamZ = Number.NaN;

  const update = (
    playerX: number,
    playerZ: number,
    elapsed: number,
    dt: number,
    preset: GraphicsPreset,
    timeOfDay: TimeOfDay,
    options?: CityStreamUpdateOptions,
  ) => {
    const presetScale = presetScaleMap[preset];
    const altBoost = Math.min(280, Math.max(0, (options?.altitudeM ?? 0) - 10) * 6.5);
    const jumped =
      !Number.isFinite(lastStreamX) ||
      Math.hypot(playerX - lastStreamX, playerZ - lastStreamZ) > 120;
    const snap = Boolean(options?.instant) || jumped;
    lastStreamX = playerX;
    lastStreamZ = playerZ;

    const regionalThresholds = getRegionalStreamingThresholds(options?.altitudeM ?? 0);
    for (const region of regionalSectors) {
      const distance = Math.hypot(playerX - region.spec.x, playerZ - region.spec.z);
      if (!region.active && distance < regionalThresholds.enter) region.active = true;
      else if (region.active && distance > regionalThresholds.exit) region.active = false;
      region.group.visible = region.active;
    }

    for (const sector of sectors) {
      let minDist = Infinity;
      for (let i = 0; i < sector.landmarks.length; i++) {
        const lm = sector.landmarks[i];
        const d = Math.hypot(playerX - lm.x, playerZ - lm.z);
        if (d < minDist) minDist = d;
      }
      sector.nearestLandmarkDist = minDist;

      const enterR = sector.enterRadius * presetScale + altBoost;
      const exitR = sector.exitRadius * presetScale + altBoost;
      if (!sector.active && minDist <= enterR) {
        sector.active = true;
      } else if (sector.active && minDist > exitR) {
        sector.active = false;
      }

      const targetBlend = sector.active ? 1 : 0;
      if (snap) {
        sector.blend = targetBlend;
      } else {
        const rate = sector.active ? 7.5 : 5.5;
        sector.blend += (targetBlend - sector.blend) * (1 - Math.exp(-rate * Math.max(0.001, dt)));
        if (sector.blend < 0.005) sector.blend = 0;
        else if (sector.blend > 0.995) sector.blend = 1;
      }

      if (sector.blend <= 0.005) {
        sector.group.visible = false;
      } else {
        sector.group.visible = true;
        if (sector.blend >= 0.999) {
          sector.group.scale.y = 1;
          sector.group.position.y = 0;
        } else {
          const ease = sector.blend * sector.blend * (3 - 2 * sector.blend);
          sector.group.scale.y = 0.02 + 0.98 * ease;
          sector.group.position.y = (1 - ease) * -0.8;
        }
      }
    }

    // Distant LOD skyline stays visible to preserve city silhouettes when sectors stream out
    if (lastPreset !== preset) {
      lastPreset = preset;
      distantLodGroup.visible = true;
    }

    // Subtle day/dawn/night lighting, facade window emissives, road puddle wetness & building LOD streaming
    const nightAmt = timeOfDay === 'night' ? 1.0 : timeOfDay === 'dawn' ? 0.55 : 0.0;
    const rainWet = Math.max(0, Math.min(1, options?.rainWetness ?? 0));
    roadRainUniform.value = rainWet;
    procCityGroup.setNightAmount(nightAmt);
    procCityGroup.setRainWetness(rainWet);
    nightRoadGlow.visible = timeOfDay === 'night' || rainWet > 0.42;
    procCityGroup.update(playerX, playerZ, preset, options?.altitudeM ?? 0);
    const nightBoost = timeOfDay === 'night' ? 2.1 : timeOfDay === 'dawn' ? 1.45 : 0.85;
    warmAmberGlowMat.emissiveIntensity = nightBoost * 1.15;
    coolCyanGlowMat.emissiveIntensity = nightBoost * 1.25;
    railBeaconMat.emissiveIntensity = 0.8 + Math.max(0, Math.sin(elapsed * 5.2)) * 2.2;
    waterMat.emissiveIntensity = timeOfDay === 'night' ? 0.32 : 0.18 + Math.sin(elapsed * 1.5) * 0.04;
  };

  const getSector = (id: CitySectorId): THREE.Group => sectorMap[id].group;
  const getActiveSectorIds = (): CitySectorId[] =>
    sectors.filter((s) => s.active).map((s) => s.id);

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
  };

  return {
    root,
    infrastructureGroup,
    sectors,
    distantLodGroup,
    regionalSectors,
    procBuildings,
    getSector,
    getActiveSectorIds,
    rerollCapitalVendors: capitalVendors.reroll,
    getCapitalVendorStats: capitalVendors.getStats,
    update,
    dispose,
  };
}
