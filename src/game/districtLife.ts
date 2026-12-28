import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { StaticCollider } from './collisionPhysics';
import {
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
} from './cityNetwork';
import type { DirectorateFleetId } from '../types/game';
import type { MalawiBuildingSpec } from './models';
import { isOnProceduralRoad, isOutsideAirfieldsAndLake } from './proceduralCity';
import {
  LANDMARKS,
  getRoadSurfaceAt,
  groundHeightAt,
  hillsLoopX,
  lakeshoreLoopX,
  roadCenterX,
} from './worldData';

export type TrafficCorridorId =
  | 'main'
  | 'westRail'
  | 'eastbank'
  | 'westOuter'
  | 'westOuterFar'
  | 'eastCapital'
  | 'eastCapitalOuter'
  | 'southM1'
  | 'southBypass'
  | 'southOuterRing'
  | 'southgate458'
  | 'westCross260'
  | 'eastCross260'
  | 'westCrossNeg250'
  | 'northWestAvenue'
  | 'northEastAvenue'
  | 'northRing'
  | 'stadiumBoulevard'
  | 'stadiumCross'
  | 'hills'
  | 'lakeshore';

export type PatrolRouteId = TrafficCorridorId;

export interface CorridorGeometryDef {
  axis: 'z' | 'x';
  minCoord: number;
  maxCoord: number;
  multiLane: boolean;
  centerAt: (coord: number) => number;
}

export const OUTER_CORRIDOR_DEFS: Record<TrafficCorridorId, CorridorGeometryDef> = {
  main: { axis: 'z', minCoord: -335, maxCoord: 395, multiLane: false, centerAt: (z) => roadCenterX(z) },
  westRail: { axis: 'z', minCoord: -15, maxCoord: 248, multiLane: false, centerAt: () => 0 }, // resolved via westernFreightX in engine
  eastbank: { axis: 'z', minCoord: -15, maxCoord: 248, multiLane: false, centerAt: () => 0 }, // resolved via eastbankRouteX in engine
  hills: { axis: 'z', minCoord: -225, maxCoord: 145, multiLane: false, centerAt: (z) => hillsLoopX(z) },
  lakeshore: { axis: 'z', minCoord: -68, maxCoord: 130, multiLane: false, centerAt: (z) => lakeshoreLoopX(z) },
  westOuter: { axis: 'z', minCoord: -680, maxCoord: 660, multiLane: true, centerAt: () => -285 },
  westOuterFar: { axis: 'z', minCoord: -680, maxCoord: 640, multiLane: true, centerAt: () => -465 },
  eastCapital: { axis: 'z', minCoord: 270, maxCoord: 675, multiLane: true, centerAt: () => 220 },
  eastCapitalOuter: { axis: 'z', minCoord: 270, maxCoord: 670, multiLane: true, centerAt: () => 365 },
  southM1: { axis: 'z', minCoord: 468, maxCoord: 720, multiLane: true, centerAt: () => 0 },
  northWestAvenue: { axis: 'z', minCoord: -730, maxCoord: -355, multiLane: true, centerAt: () => -145 },
  northEastAvenue: { axis: 'z', minCoord: -730, maxCoord: -355, multiLane: true, centerAt: () => 140 },
  southBypass: { axis: 'x', minCoord: -520, maxCoord: 500, multiLane: true, centerAt: () => 540 },
  southOuterRing: { axis: 'x', minCoord: -440, maxCoord: 480, multiLane: true, centerAt: () => 690 },
  southgate458: { axis: 'x', minCoord: -530, maxCoord: 490, multiLane: true, centerAt: () => 458 },
  westCross260: { axis: 'x', minCoord: -545, maxCoord: -125, multiLane: false, centerAt: () => 260 },
  eastCross260: { axis: 'x', minCoord: 165, maxCoord: 500, multiLane: true, centerAt: () => 260 },
  westCrossNeg250: { axis: 'x', minCoord: -545, maxCoord: -120, multiLane: false, centerAt: () => -250 },
  northRing: { axis: 'x', minCoord: -440, maxCoord: 125, multiLane: true, centerAt: () => -760 },
  stadiumBoulevard: { axis: 'z', minCoord: 270, maxCoord: 680, multiLane: true, centerAt: () => 835 },
  stadiumCross: { axis: 'x', minCoord: 525, maxCoord: 905, multiLane: true, centerAt: () => 380 },
};

export interface OuterTrafficSpawnDef {
  kind: 'minibus' | 'truck' | 'bicycle' | 'ev' | 'shuttle' | 'sedan';
  corridor: TrafficCorridorId;
  coord: number; // Z for N-S corridors, X for E-W corridors
  dir: 1 | -1;
  laneSlot?: 0 | 1;
}

export const OUTER_TRAFFIC_DEFS: OuterTrafficSpawnDef[] = [
  // Far West Metropolis Avenue (x = -465)
  { kind: 'sedan', corridor: 'westOuterFar', coord: 410, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'westOuterFar', coord: 170, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'westOuterFar', coord: -65, dir: -1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'westOuterFar', coord: -310, dir: 1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'westOuterFar', coord: -540, dir: -1, laneSlot: 1 },

  // East Capital Outer Boulevard (x = 365)
  { kind: 'ev', corridor: 'eastCapitalOuter', coord: 310, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'eastCapitalOuter', coord: 395, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'eastCapitalOuter', coord: 485, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'eastCapitalOuter', coord: 575, dir: -1, laneSlot: 0 },
  { kind: 'shuttle', corridor: 'eastCapitalOuter', coord: 635, dir: 1, laneSlot: 0 },

  // M1 Deep South (x = 0, z = 468..720)
  { kind: 'minibus', corridor: 'southM1', coord: 495, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'southM1', coord: 575, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'southM1', coord: 635, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'southM1', coord: 695, dir: 1, laneSlot: 0 },

  // Southern Bypass East-West Arterial (z = 540, x = -520..500)
  { kind: 'sedan', corridor: 'southBypass', coord: -410, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'southBypass', coord: -180, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'southBypass', coord: 45, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'southBypass', coord: 250, dir: -1, laneSlot: 0 },
  { kind: 'shuttle', corridor: 'southBypass', coord: 420, dir: 1, laneSlot: 0 },

  // South Outer Ring East-West (z = 690, x = -440..480)
  { kind: 'sedan', corridor: 'southOuterRing', coord: -310, dir: 1, laneSlot: 0 },
  { kind: 'truck', corridor: 'southOuterRing', coord: 90, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'southOuterRing', coord: 340, dir: 1, laneSlot: 1 },

  // West Cross Highway (z = 260, x = -545..-125)
  { kind: 'minibus', corridor: 'westCross260', coord: -480, dir: 1, laneSlot: 0 },
  { kind: 'ev', corridor: 'westCross260', coord: -355, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'westCross260', coord: -225, dir: 1, laneSlot: 0 },
  { kind: 'bicycle', corridor: 'westCross260', coord: -165, dir: -1, laneSlot: 0 },

  // East Capital Waterfront Cross (z = 260, x = 165..500)
  { kind: 'ev', corridor: 'eastCross260', coord: 205, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'eastCross260', coord: 325, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'eastCross260', coord: 450, dir: 1, laneSlot: 1 },

  // West Northern Cross Highway (z = -250, x = -545..-120)
  { kind: 'truck', corridor: 'westCrossNeg250', coord: -460, dir: 1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'westCrossNeg250', coord: -320, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'westCrossNeg250', coord: -185, dir: 1, laneSlot: 0 },

  // North Perimeter / Chisamba Flanks (outside active runway)
  { kind: 'ev', corridor: 'northWestAvenue', coord: -410, dir: -1, laneSlot: 0 },
  { kind: 'truck', corridor: 'northWestAvenue', coord: -560, dir: 1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'northWestAvenue', coord: -690, dir: -1, laneSlot: 1 },

  { kind: 'sedan', corridor: 'northEastAvenue', coord: -395, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'northEastAvenue', coord: -545, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'northEastAvenue', coord: -680, dir: 1, laneSlot: 1 },

  // North Highlands Orbital Ring East-West (z = -760, x = -440..125)
  { kind: 'truck', corridor: 'northRing', coord: -380, dir: 1, laneSlot: 0 },
  { kind: 'ev', corridor: 'northRing', coord: -210, dir: -1, laneSlot: 1 },
  { kind: 'sedan', corridor: 'northRing', coord: -45, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'northRing', coord: 85, dir: -1, laneSlot: 0 },

  // Scenic Blantyre Hills & Lakeshore Loops
  { kind: 'truck', corridor: 'hills', coord: 85, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'hills', coord: -45, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'hills', coord: -165, dir: -1, laneSlot: 0 },

  { kind: 'sedan', corridor: 'lakeshore', coord: 105, dir: -1, laneSlot: 0 },
  { kind: 'bicycle', corridor: 'lakeshore', coord: 40, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'lakeshore', coord: -25, dir: -1, laneSlot: 0 },

  // Expanded Scorchers Stadium District & East Metropolis fleet (more buses, cars, trucks)
  { kind: 'minibus', corridor: 'stadiumBoulevard', coord: 300, dir: 1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'stadiumBoulevard', coord: 360, dir: -1, laneSlot: 1 },
  { kind: 'truck', corridor: 'stadiumBoulevard', coord: 425, dir: 1, laneSlot: 0 },
  { kind: 'shuttle', corridor: 'stadiumBoulevard', coord: 485, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'stadiumBoulevard', coord: 550, dir: 1, laneSlot: 1 },
  { kind: 'minibus', corridor: 'stadiumBoulevard', coord: 615, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'stadiumBoulevard', coord: 655, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'stadiumBoulevard', coord: 330, dir: -1, laneSlot: 0 },

  { kind: 'minibus', corridor: 'stadiumCross', coord: 560, dir: 1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'stadiumCross', coord: 625, dir: -1, laneSlot: 1 },
  { kind: 'ev', corridor: 'stadiumCross', coord: 695, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'stadiumCross', coord: 760, dir: -1, laneSlot: 0 },
  { kind: 'shuttle', corridor: 'stadiumCross', coord: 820, dir: 1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'stadiumCross', coord: 875, dir: -1, laneSlot: 1 },

  // Extra buses, trucks & cars across existing arterials (match-day traffic surge!)
  { kind: 'minibus', corridor: 'eastCapitalOuter', coord: 350, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'eastCapitalOuter', coord: 455, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'eastCapitalOuter', coord: 525, dir: 1, laneSlot: 1 },
  { kind: 'ev', corridor: 'eastCapitalOuter', coord: 605, dir: -1, laneSlot: 1 },
  { kind: 'minibus', corridor: 'southBypass', coord: -310, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'southBypass', coord: -65, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'southBypass', coord: 145, dir: 1, laneSlot: 1 },
  { kind: 'minibus', corridor: 'southBypass', coord: 330, dir: -1, laneSlot: 1 },
  { kind: 'truck', corridor: 'westOuterFar', coord: 280, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'westOuterFar', coord: 40, dir: -1, laneSlot: 1 },
  { kind: 'sedan', corridor: 'westOuterFar', coord: -185, dir: 1, laneSlot: 1 },
  { kind: 'ev', corridor: 'westOuterFar', coord: -415, dir: -1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'southM1', coord: 520, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'southM1', coord: 600, dir: -1, laneSlot: 0 },
  { kind: 'sedan', corridor: 'southM1', coord: 670, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'westOuter', coord: 335, dir: -1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'westOuter', coord: -140, dir: 1, laneSlot: 1 },
  { kind: 'sedan', corridor: 'westOuter', coord: -360, dir: -1, laneSlot: 0 },
  { kind: 'ev', corridor: 'westOuter', coord: 120, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'northRing', coord: -295, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'northRing', coord: -120, dir: -1, laneSlot: 1 },
  { kind: 'sedan', corridor: 'northRing', coord: 20, dir: 1, laneSlot: 0 },
  { kind: 'truck', corridor: 'southOuterRing', coord: -180, dir: 1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'southOuterRing', coord: -25, dir: -1, laneSlot: 1 },
  { kind: 'sedan', corridor: 'southOuterRing', coord: 215, dir: 1, laneSlot: 1 },
  { kind: 'ev', corridor: 'eastCapital', coord: 340, dir: 1, laneSlot: 1 },
  { kind: 'truck', corridor: 'eastCapital', coord: 515, dir: -1, laneSlot: 0 },
  { kind: 'minibus', corridor: 'eastCapital', coord: 615, dir: 1, laneSlot: 1 },
];

export interface OuterPolicePatrolDef {
  route: PatrolRouteId;
  coord: number;
  minCoord: number;
  maxCoord: number;
  dir: 1 | -1;
}

export const OUTER_POLICE_PATROLS: OuterPolicePatrolDef[] = [
  { route: 'westOuter', coord: 140, minCoord: -540, maxCoord: 520, dir: -1 },
  { route: 'westOuterFar', coord: -190, minCoord: -520, maxCoord: 480, dir: 1 },
  { route: 'eastCapital', coord: 440, minCoord: 280, maxCoord: 655, dir: -1 },
  { route: 'southBypass', coord: -140, minCoord: -490, maxCoord: 470, dir: 1 },
  { route: 'northRing', coord: -160, minCoord: -420, maxCoord: 115, dir: -1 },
  { route: 'hills', coord: -20, minCoord: -210, maxCoord: 135, dir: 1 },
];

export interface OuterDirectoratePatrolDef {
  plate: DirectorateFleetId;
  route: PatrolRouteId;
  coord: number;
  minCoord: number;
  maxCoord: number;
  dir: 1 | -1;
}

export const OUTER_DIRECTORATE_PATROLS: OuterDirectoratePatrolDef[] = [
  { plate: '040 MG 001', route: 'westOuter', coord: -220, minCoord: -560, maxCoord: 420, dir: 1 },
  { plate: '040 MG 002', route: 'eastCapitalOuter', coord: 460, minCoord: 280, maxCoord: 650, dir: -1 },
  { plate: '040 MG 003', route: 'southBypass', coord: 190, minCoord: -420, maxCoord: 440, dir: -1 },
  { plate: '040 MG 001', route: 'northWestAvenue', coord: -540, minCoord: -720, maxCoord: -365, dir: 1 },
  { plate: '040 MG 002', route: 'northEastAvenue', coord: -510, minCoord: -720, maxCoord: -365, dir: -1 },
];

export interface OuterHoverBikePatrolDef {
  faction: 'police' | 'directorate';
  plate?: DirectorateFleetId;
  route: PatrolRouteId;
  coord: number;
  minCoord: number;
  maxCoord: number;
  dir: 1 | -1;
  speed: number;
}

export const OUTER_HOVER_BIKE_PATROLS: OuterHoverBikePatrolDef[] = [
  { faction: 'police', route: 'eastCapital', coord: 390, minCoord: 280, maxCoord: 650, dir: -1, speed: 22.0 },
  { faction: 'directorate', plate: '040 MG 003', route: 'southBypass', coord: -90, minCoord: -470, maxCoord: 460, dir: 1, speed: 23.5 },
  { faction: 'police', route: 'northRing', coord: -210, minCoord: -410, maxCoord: 110, dir: 1, speed: 23.0 },
  { faction: 'directorate', plate: '040 MG 001', route: 'eastCapitalOuter', coord: 510, minCoord: 285, maxCoord: 645, dir: -1, speed: 22.5 },
  { faction: 'police', route: 'hills', coord: 10, minCoord: -210, maxCoord: 135, dir: -1, speed: 21.0 },
];

export interface OuterPedestrianDef {
  x: number;
  z: number;
  axis?: 'z' | 'x';
  walkSpan?: number;
  stationary?: boolean;
  heading?: number;
  district: string;
}

export const OUTER_PEDESTRIANS: OuterPedestrianDef[] = [
  // Southgate Deep & Southern Bypass (z = 468..555)
  { x: -13.5, z: 482, axis: 'z', walkSpan: 8, district: 'southgate' },
  { x: 13.5, z: 498, axis: 'z', walkSpan: 8, district: 'southgate' },
  { x: -13.5, z: 575, axis: 'z', walkSpan: 7, district: 'southgate' },
  { x: 13.5, z: 625, axis: 'z', walkSpan: 7, district: 'southgate' },
  { x: -128, z: 526, axis: 'x', walkSpan: 9, district: 'southgate' },
  { x: 128, z: 526, axis: 'x', walkSpan: 9, district: 'southgate' },
  { x: -29, z: 512, stationary: true, heading: Math.PI / 2, district: 'southgate' },
  { x: 29, z: 521, stationary: true, heading: -Math.PI / 2, district: 'southgate' },

  // West Metropolis Avenue (x = -285)
  { x: -298, z: 296, axis: 'z', walkSpan: 9, district: 'westMetropolis' },
  { x: -272, z: 220, axis: 'z', walkSpan: 9, district: 'westMetropolis' },
  { x: -298, z: 76, axis: 'z', walkSpan: 8, district: 'westMetropolis' },
  { x: -272, z: -48, axis: 'z', walkSpan: 8, district: 'westMetropolis' },
  { x: -298, z: -212, axis: 'z', walkSpan: 8, district: 'westMetropolis' },
  { x: -298, z: -445, axis: 'z', walkSpan: 8, district: 'westMetropolis' },
  { x: -299, z: 285, stationary: true, heading: Math.PI / 2, district: 'westMetropolis' },
  { x: -271, z: 212, stationary: true, heading: -Math.PI / 2, district: 'westMetropolis' },

  // Far West Outer Plaza (x = -465) & West Cross Avenues (z = 260, z = -250)
  { x: -478, z: 295, axis: 'z', walkSpan: 8, district: 'westOuterFar' },
  { x: -452, z: 22, axis: 'z', walkSpan: 8, district: 'westOuterFar' },
  { x: -478, z: -218, axis: 'z', walkSpan: 8, district: 'westOuterFar' },
  { x: -452, z: -510, axis: 'z', walkSpan: 7, district: 'westOuterFar' },
  { x: -375, z: 247, axis: 'x', walkSpan: 9, district: 'westCross260' },
  { x: -365, z: -263, axis: 'x', walkSpan: 8, district: 'westCrossNeg250' },

  // West Rail & Blantyre Industrial Depot
  { x: -112, z: 165, axis: 'z', walkSpan: 7, district: 'westRail' },
  { x: -112, z: -12, axis: 'z', walkSpan: 6, district: 'blantyreIndustrial' },
  { x: -114, z: 82, stationary: true, heading: Math.PI / 2, district: 'westRail' },

  // Lakeshore Fishing Village & Eastbank Promenade (strictly south of Lakeshore runway & west of Lake)
  { x: 164, z: 96, axis: 'z', walkSpan: 8, district: 'lakeshoreVillage' },
  { x: 164, z: 38, axis: 'z', walkSpan: 8, district: 'lakeshoreVillage' },
  { x: 170, z: 68, stationary: true, heading: -Math.PI / 2, district: 'lakeshoreVillage' },

  // East Capital & Waterfront District (x = 220 & x = 365 & z = 260)
  { x: 207, z: 298, axis: 'z', walkSpan: 9, district: 'eastCapital' },
  { x: 233, z: 378, axis: 'z', walkSpan: 9, district: 'eastCapital' },
  { x: 207, z: 505, axis: 'z', walkSpan: 8, district: 'eastCapital' },
  { x: 352, z: 292, axis: 'z', walkSpan: 8, district: 'eastCapitalOuter' },
  { x: 378, z: 515, axis: 'z', walkSpan: 8, district: 'eastCapitalOuter' },
  { x: 288, z: 247, axis: 'x', walkSpan: 9, district: 'eastCross260' },
  { x: 206, z: 300, stationary: true, heading: Math.PI / 2, district: 'eastCapital' },
  { x: 379, z: 512, stationary: true, heading: -Math.PI / 2, district: 'eastCapitalOuter' },

  // Northern Gateway EV/Fuel Plaza & Chisamba East Supply Town / North Perimeter
  { x: -24, z: -210, axis: 'z', walkSpan: 7, district: 'northernGateway' },
  { x: 24, z: -195, axis: 'z', walkSpan: 7, district: 'northernGateway' },
  { x: 154, z: -418, axis: 'z', walkSpan: 8, district: 'chisambaEast' },
  { x: 154, z: -458, stationary: true, heading: -Math.PI / 2, district: 'chisambaEast' },
  { x: -158, z: -422, axis: 'z', walkSpan: 8, district: 'chisambaWest' },
  { x: -158, z: -555, axis: 'z', walkSpan: 8, district: 'chisambaWest' },
  { x: -195, z: -746, axis: 'x', walkSpan: 9, district: 'northRing' },
];

export const OUTER_SHOPFRONT_SPECS: MalawiBuildingSpec[] = [
  // Southgate Deep & Bypass
  {
    kind: 'workshop',
    x: -26,
    z: 515,
    rotY: Math.PI / 2,
    w: 13.0,
    h: 4.3,
    d: 10.0,
    wallColor: 0xd9cbb5,
    accentColor: 0x3b4d59,
    signIndex: 2,
    rustRoof: false,
    label: 'Southgate Motors',
  },
  {
    kind: 'shopfront',
    x: 30,
    z: 515,
    rotY: -Math.PI / 2,
    w: 11.8,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe6d6bc,
    accentColor: 0x15803d,
    signIndex: 1,
    rustRoof: false,
    label: 'Area 36 Grocers',
  },
  {
    kind: 'shopfront',
    x: -132,
    z: 518,
    rotY: 0,
    w: 12.0,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe2ceb0,
    accentColor: 0x92400e,
    signIndex: 3,
    rustRoof: true,
    label: 'Bypass Tea & Foods',
  },
  {
    kind: 'shopfront',
    x: 132,
    z: 518,
    rotY: 0,
    w: 11.4,
    h: 3.9,
    d: 9.2,
    wallColor: 0xd8c3a5,
    accentColor: 0x2f5d50,
    signIndex: 5,
    rustRoof: false,
    label: 'Southgate Tailors',
  },

  // West Metropolis Commercial Corridor (x = -285)
  {
    kind: 'workshop',
    x: -308,
    z: 292,
    rotY: Math.PI / 2,
    w: 13.4,
    h: 4.4,
    d: 10.2,
    wallColor: 0xd9cbb5,
    accentColor: 0x1e40af,
    signIndex: 2,
    rustRoof: false,
    label: 'West Kamuzu Auto',
  },
  {
    kind: 'shopfront',
    x: -262,
    z: 214,
    rotY: -Math.PI / 2,
    w: 12.2,
    h: 4.1,
    d: 9.5,
    wallColor: 0xe6d8c3,
    accentColor: 0x8f3f26,
    signIndex: 0,
    rustRoof: false,
    label: 'West Kabu Hardware',
  },
  {
    kind: 'shopfront',
    x: -308,
    z: 74,
    rotY: Math.PI / 2,
    w: 11.6,
    h: 4.0,
    d: 9.2,
    wallColor: 0xdfd3c3,
    accentColor: 0x1e40af,
    signIndex: 4,
    rustRoof: false,
    label: 'Kamuzu West Pharmacy',
  },
  {
    kind: 'shopfront',
    x: -262,
    z: -48,
    rotY: -Math.PI / 2,
    w: 11.8,
    h: 3.9,
    d: 9.4,
    wallColor: 0xe4d3b8,
    accentColor: 0x15803d,
    signIndex: 1,
    rustRoof: false,
    label: 'Westridge Grocers',
  },
  {
    kind: 'shopfront',
    x: -308,
    z: -210,
    rotY: Math.PI / 2,
    w: 12.0,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe2ceb0,
    accentColor: 0x92400e,
    signIndex: 3,
    rustRoof: true,
    label: 'North West Tea & Foods',
  },
  {
    kind: 'workshop',
    x: -308,
    z: -498,
    rotY: Math.PI / 2,
    w: 12.8,
    h: 4.3,
    d: 9.8,
    wallColor: 0xd9cbb5,
    accentColor: 0x3b4d59,
    signIndex: 2,
    rustRoof: false,
    label: 'Chisamba West Motors',
  },

  // Far West Outer Avenue (x = -465)
  {
    kind: 'shopfront',
    x: -488,
    z: 294,
    rotY: Math.PI / 2,
    w: 12.0,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe6d6bc,
    accentColor: 0x2f5d50,
    signIndex: 5,
    rustRoof: false,
    label: 'Outer West Tailors',
  },
  {
    kind: 'shopfront',
    x: -442,
    z: 20,
    rotY: -Math.PI / 2,
    w: 12.0,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe6d8c3,
    accentColor: 0x9a3412,
    signIndex: 0,
    rustRoof: false,
    label: 'Outer West Hardware',
  },
  {
    kind: 'shopfront',
    x: -488,
    z: -214,
    rotY: Math.PI / 2,
    w: 11.4,
    h: 3.9,
    d: 9.2,
    wallColor: 0xe4d3b8,
    accentColor: 0x15803d,
    signIndex: 1,
    rustRoof: false,
    label: 'Mchinji Road Grocers',
  },

  // West Rail & Blantyre Industrial
  {
    kind: 'workshop',
    x: -112,
    z: 202,
    rotY: Math.PI / 2,
    w: 12.0,
    h: 4.2,
    d: 9.4,
    wallColor: 0xd9cbb5,
    accentColor: 0x3b4d59,
    signIndex: 2,
    rustRoof: false,
    label: 'West Rail Depot Works',
  },

  // Lakeshore Fishing & Waterfront Market (south of runway, west of Lake Malawi)
  {
    kind: 'shopfront',
    x: 176,
    z: 96,
    rotY: -Math.PI / 2,
    w: 11.6,
    h: 3.9,
    d: 9.2,
    wallColor: 0xe2ceb0,
    accentColor: 0x0f766e,
    signIndex: 3,
    rustRoof: true,
    label: 'Lakeshore Fish & Tea',
  },
  {
    kind: 'shopfront',
    x: 176,
    z: 36,
    rotY: -Math.PI / 2,
    w: 11.4,
    h: 3.9,
    d: 9.2,
    wallColor: 0xe6d6bc,
    accentColor: 0x15803d,
    signIndex: 1,
    rustRoof: false,
    label: 'Nyanja Market Store',
  },

  // East Capital & Waterfront Commercial (x = 220 & x = 365)
  {
    kind: 'shopfront',
    x: 196,
    z: 298,
    rotY: Math.PI / 2,
    w: 12.2,
    h: 4.1,
    d: 9.5,
    wallColor: 0xdfd3c3,
    accentColor: 0x1e40af,
    signIndex: 4,
    rustRoof: false,
    label: 'East Capital Pharmacy',
  },
  {
    kind: 'shopfront',
    x: 244,
    z: 378,
    rotY: -Math.PI / 2,
    w: 12.2,
    h: 4.1,
    d: 9.6,
    wallColor: 0xe6d8c3,
    accentColor: 0x8f3f26,
    signIndex: 0,
    rustRoof: false,
    label: 'Eastbank Hardware',
  },
  {
    kind: 'workshop',
    x: 196,
    z: 520,
    rotY: Math.PI / 2,
    w: 13.0,
    h: 4.3,
    d: 10.0,
    wallColor: 0xd9cbb5,
    accentColor: 0x3b4d59,
    signIndex: 2,
    rustRoof: false,
    label: 'Area 44 Auto Service',
  },
  {
    kind: 'shopfront',
    x: 342,
    z: 329,
    rotY: Math.PI / 2,
    w: 11.8,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe4d3b8,
    accentColor: 0x15803d,
    signIndex: 1,
    rustRoof: false,
    label: 'Waterfront Grocers',
  },
  {
    kind: 'shopfront',
    x: 390,
    z: 515,
    rotY: -Math.PI / 2,
    w: 12.0,
    h: 4.0,
    d: 9.4,
    wallColor: 0xd8c3a5,
    accentColor: 0x2f5d50,
    signIndex: 5,
    rustRoof: false,
    label: 'East Outer Tailors',
  },

  // Northern Gateway & Chisamba Supply Town (safely outside runway & Lake)
  {
    kind: 'shopfront',
    x: -26,
    z: -296,
    rotY: Math.PI / 2,
    w: 11.8,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe2ceb0,
    accentColor: 0x92400e,
    signIndex: 3,
    rustRoof: true,
    label: 'M1 North Highway Cafe',
  },
  {
    kind: 'shopfront',
    x: 164,
    z: -418,
    rotY: -Math.PI / 2,
    w: 12.0,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe6d8c3,
    accentColor: 0x8f3f26,
    signIndex: 0,
    rustRoof: false,
    label: 'Chisamba East Hardware',
  },
  {
    kind: 'workshop',
    x: 164,
    z: -458,
    rotY: -Math.PI / 2,
    w: 12.8,
    h: 4.3,
    d: 9.8,
    wallColor: 0xd9cbb5,
    accentColor: 0x3b4d59,
    signIndex: 2,
    rustRoof: false,
    label: 'Chisamba East Garage',
  },
  {
    kind: 'shopfront',
    x: -184,
    z: -422,
    rotY: Math.PI / 2,
    w: 11.8,
    h: 4.0,
    d: 9.4,
    wallColor: 0xe4d3b8,
    accentColor: 0x15803d,
    signIndex: 1,
    rustRoof: false,
    label: 'Chisamba West Grocers',
  },
];

export interface OuterVendorSlot {
  id: string;
  x: number;
  z: number;
  heading: number;
  style: 'canopyStall' | 'umbrellaKiosk';
  region: string;
}

export const OUTER_VENDOR_SLOTS: OuterVendorSlot[] = [
  // Southgate Deep & Bypass
  { id: 'sg_1', x: -16, z: 472, heading: Math.PI / 2, style: 'canopyStall', region: 'southgate' },
  { id: 'sg_2', x: 16, z: 472, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'southgate' },
  { id: 'sg_3', x: -16, z: 518, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'southgate' },
  { id: 'sg_4', x: -124, z: 526, heading: 0, style: 'canopyStall', region: 'southgate' },
  { id: 'sg_5', x: -136, z: 526, heading: 0, style: 'umbrellaKiosk', region: 'southgate' },
  { id: 'sg_6', x: 124, z: 526, heading: 0, style: 'canopyStall', region: 'southgate' },
  { id: 'sg_7', x: 136, z: 526, heading: 0, style: 'umbrellaKiosk', region: 'southgate' },

  // West Metropolis Avenue (x = -285)
  { id: 'wm_1', x: -299, z: 280, heading: Math.PI / 2, style: 'canopyStall', region: 'westMetropolis' },
  { id: 'wm_2', x: -299, z: 288, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'westMetropolis' },
  { id: 'wm_3', x: -271, z: 204, heading: -Math.PI / 2, style: 'canopyStall', region: 'westMetropolis' },
  { id: 'wm_4', x: -271, z: 212, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'westMetropolis' },
  { id: 'wm_5', x: -299, z: 64, heading: Math.PI / 2, style: 'canopyStall', region: 'westMetropolis' },
  { id: 'wm_6', x: -271, z: -46, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'westMetropolis' },
  { id: 'wm_7', x: -299, z: -210, heading: Math.PI / 2, style: 'canopyStall', region: 'westMetropolis' },
  { id: 'wm_8', x: -299, z: -432, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'westMetropolis' },

  // Far West Outer Avenue (x = -465) & West Cross (z = 260)
  { id: 'wf_1', x: -479, z: 286, heading: Math.PI / 2, style: 'canopyStall', region: 'westOuterFar' },
  { id: 'wf_2', x: -479, z: 302, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'westOuterFar' },
  { id: 'wf_3', x: -451, z: 12, heading: -Math.PI / 2, style: 'canopyStall', region: 'westOuterFar' },
  { id: 'wf_4', x: -479, z: -206, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'westOuterFar' },
  { id: 'wf_5', x: -394, z: 244, heading: 0, style: 'canopyStall', region: 'westCross260' },
  { id: 'wf_6', x: -394, z: 276, heading: Math.PI, style: 'umbrellaKiosk', region: 'westCross260' },

  // West Rail & Blantyre Industrial
  { id: 'wr_1', x: -108, z: 140, heading: Math.PI / 2, style: 'canopyStall', region: 'westRail' },
  { id: 'wr_2', x: -108, z: 155, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'westRail' },
  { id: 'wr_3', x: -77, z: 96, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'blantyreIndustrial' },

  // Lakeshore Fishing & Waterfront Market
  { id: 'ls_1', x: 164, z: 86, heading: -Math.PI / 2, style: 'canopyStall', region: 'lakeshoreVillage' },
  { id: 'ls_2', x: 164, z: 74, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'lakeshoreVillage' },
  { id: 'ls_3', x: 164, z: 46, heading: -Math.PI / 2, style: 'canopyStall', region: 'lakeshoreVillage' },
  { id: 'ls_4', x: 164, z: 26, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'lakeshoreVillage' },

  // East Capital & Waterfront Commercial
  { id: 'ec_1', x: 206, z: 288, heading: Math.PI / 2, style: 'canopyStall', region: 'eastCapital' },
  { id: 'ec_2', x: 206, z: 328, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'eastCapital' },
  { id: 'ec_3', x: 234, z: 368, heading: -Math.PI / 2, style: 'canopyStall', region: 'eastCapital' },
  { id: 'ec_4', x: 234, z: 386, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'eastCapital' },
  { id: 'ec_5', x: 206, z: 520, heading: Math.PI / 2, style: 'canopyStall', region: 'eastCapital' },
  { id: 'ec_6', x: 352, z: 294, heading: Math.PI / 2, style: 'canopyStall', region: 'eastCapitalOuter' },
  { id: 'ec_7', x: 379, z: 478, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'eastCapitalOuter' },
  { id: 'ec_8', x: 379, z: 520, heading: -Math.PI / 2, style: 'canopyStall', region: 'eastCapitalOuter' },
  { id: 'ec_9', x: 290, z: 244, heading: 0, style: 'umbrellaKiosk', region: 'eastCross260' },

  // Northern Gateway & Chisamba East Supply Town / North Perimeter
  { id: 'ng_1', x: -20, z: -300, heading: Math.PI / 2, style: 'canopyStall', region: 'northernGateway' },
  { id: 'ng_2', x: 24, z: -195, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'northernGateway' },
  { id: 'ch_1', x: 154, z: -410, heading: -Math.PI / 2, style: 'canopyStall', region: 'chisambaEast' },
  { id: 'ch_2', x: 154, z: -426, heading: -Math.PI / 2, style: 'umbrellaKiosk', region: 'chisambaEast' },
  { id: 'ch_3', x: 154, z: -448, heading: -Math.PI / 2, style: 'canopyStall', region: 'chisambaEast' },
  { id: 'ch_4', x: -158, z: -440, heading: Math.PI / 2, style: 'canopyStall', region: 'chisambaWest' },
  { id: 'ch_5', x: -158, z: -430, heading: Math.PI / 2, style: 'umbrellaKiosk', region: 'chisambaWest' },
  { id: 'ch_6', x: -195, z: -746, heading: Math.PI, style: 'umbrellaKiosk', region: 'northRing' },
];

/**
 * Validates that an outer-district shopfront or vendor stall sits cleanly off all tarmac roadways,
 * rail lines, river channels, Lake Malawi, active airfield runways, steep ridges, and existing colliders.
 */
export function isValidOuterBusinessSpot(
  x: number,
  z: number,
  halfSpanX: number,
  halfSpanZ: number,
  staticColliders: ReadonlyArray<StaticCollider> = [],
): boolean {
  if (!isOutsideAirfieldsAndLake(x, z, Math.max(16, Math.max(halfSpanX, halfSpanZ) + 12))) {
    return false;
  }

  // Sample center and 4 corners to make sure zero part touches tarmac or procedural streets
  const probes: Array<[number, number]> = [
    [x, z],
    [x - halfSpanX, z - halfSpanZ],
    [x + halfSpanX, z - halfSpanZ],
    [x - halfSpanX, z + halfSpanZ],
    [x + halfSpanX, z + halfSpanZ],
  ];
  for (const [px, pz] of probes) {
    if (getRoadSurfaceAt(px, pz) !== 'gravel') return false;
    if (isOnProceduralRoad(px, pz, 2.0)) return false;
    const gy = groundHeightAt(px, pz);
    if (gy < -0.1 || gy > 0.45) return false;
  }

  // Keep clear of rail line and river channels
  if (z >= -40 && z <= 270 && Math.abs(x - railwayTrackX(z)) < 8.5 + halfSpanX) return false;
  if (x >= -170 && x <= 148 && Math.abs(z - lilongweRiverZ(x)) < 11 + halfSpanZ) return false;
  if (x >= 44 && x <= 148 && Math.abs(z - lingadziStreamZ(x)) < 9 + halfSpanZ) return false;

  // Keep clear of static building/infrastructure colliders
  const pad = 1.6;
  for (let i = 0; i < staticColliders.length; i++) {
    const c = staticColliders[i];
    if (
      x + halfSpanX + pad >= c.minX &&
      x - halfSpanX - pad <= c.maxX &&
      z + halfSpanZ + pad >= c.minZ &&
      z - halfSpanZ - pad <= c.maxZ
    ) {
      return false;
    }
  }

  // Keep clear of garages, fuel stops, and ELZ pads
  for (const g of LANDMARKS.garages) {
    if (Math.hypot(x - g.x, z - g.z) < 16 + halfSpanX) return false;
  }
  for (const f of LANDMARKS.fuelStops) {
    if (Math.hypot(x - f.x, z - f.z) < 14 + halfSpanX) return false;
  }
  for (const padSpot of LANDMARKS.elzPads) {
    if (Math.hypot(x - padSpot.x, z - padSpot.z) < padSpot.radius + 8) return false;
  }

  return true;
}

export interface OuterVendorBuildResult {
  group: THREE.Group;
  placedSlots: OuterVendorSlot[];
  instancedMeshCount: number;
}

const OUTER_CANOPY_PALETTE = [0xd94e28, 0x1d4ed8, 0xeab308, 0x15803d, 0x0f766e, 0xc2410c, 0xb91c1c];
const OUTER_PRODUCE_PALETTE = [0xf97316, 0xeab308, 0x16a34a, 0xdc2626, 0xfacc15];
const OUTER_FABRIC_PALETTE = [0x1e40af, 0xb91c1c, 0xd97706, 0x0d9488, 0x7e22ce, 0x15803d];

function buildPoleCrossGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const offsets: Array<[number, number]> = [
    [-1.4, -0.68],
    [1.4, -0.68],
    [-1.4, 0.68],
    [1.4, 0.68],
  ];
  for (const [ox, oz] of offsets) {
    const cyl = new THREE.CylinderGeometry(0.032, 0.036, 2.24, 6);
    cyl.translate(ox, 1.12, oz);
    parts.push(cyl);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildCounterTableGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const top = new THREE.BoxGeometry(2.65, 0.08, 1.08);
  top.translate(0, 0.84, 0.06);
  parts.push(top);
  const legOffsets: Array<[number, number]> = [
    [-1.18, -0.38],
    [1.18, -0.38],
    [-1.18, 0.48],
    [1.18, 0.48],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.BoxGeometry(0.08, 0.82, 0.08);
    leg.translate(lx, 0.41, lz);
    parts.push(leg);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Populates outer Malawi districts with GPU-instanced canopy stalls, umbrella kiosks,
 * counter tables, crates, fruit baskets, clay pots, and chitenje textile stacks.
 */
export function populateOuterDistrictVendors(
  targetGroup: THREE.Group,
  staticColliders: ReadonlyArray<StaticCollider> = [],
): OuterVendorBuildResult {
  const group = new THREE.Group();
  group.name = 'outer_district_street_vendors';

  const placedSlots: OuterVendorSlot[] = [];
  for (const slot of OUTER_VENDOR_SLOTS) {
    if (isValidOuterBusinessSpot(slot.x, slot.z, 2.1, 1.4, staticColliders)) {
      placedSlots.push(slot);
    }
  }

  if (placedSlots.length === 0) {
    targetGroup.add(group);
    return { group, placedSlots, instancedMeshCount: 0 };
  }

  const canopySlots = placedSlots.filter((s) => s.style === 'canopyStall');
  const kioskSlots = placedSlots.filter((s) => s.style === 'umbrellaKiosk');

  const canopyGeo = new THREE.BoxGeometry(3.2, 0.12, 1.75);
  const canopyPoleGeo = buildPoleCrossGeo();
  const tableGeo = buildCounterTableGeo();
  const parasolGeo = new THREE.ConeGeometry(1.38, 0.56, 8);
  const kioskPoleGeo = new THREE.CylinderGeometry(0.04, 0.048, 2.28, 7);
  const kioskCounterGeo = new THREE.CylinderGeometry(0.65, 0.58, 0.82, 8);
  const crateGeo = new THREE.BoxGeometry(0.44, 0.34, 0.38);
  const basketGeo = new THREE.CylinderGeometry(0.22, 0.16, 0.16, 8);
  const fabricGeo = new THREE.BoxGeometry(0.46, 0.14, 0.32);

  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a28, roughness: 0.86 });
  const produceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

  const dummy = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();

  let instancedMeshCount = 0;

  // 1. Canopy Stalls
  if (canopySlots.length > 0) {
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, canopySlots.length);
    const poles = new THREE.InstancedMesh(canopyPoleGeo, poleMat, canopySlots.length);
    const tables = new THREE.InstancedMesh(tableGeo, woodMat, canopySlots.length);

    canopySlots.forEach((slot, idx) => {
      const y = groundHeightAt(slot.x, slot.z);
      euler.set(0.1, slot.heading, 0);
      quat.setFromEuler(euler);
      pos.set(slot.x, y + 2.28, slot.z);
      dummy.compose(pos, quat, scale);
      canopies.setMatrixAt(idx, dummy);
      col.setHex(OUTER_CANOPY_PALETTE[idx % OUTER_CANOPY_PALETTE.length]);
      canopies.setColorAt(idx, col);

      euler.set(0, slot.heading, 0);
      quat.setFromEuler(euler);
      pos.set(slot.x, y, slot.z);
      dummy.compose(pos, quat, scale);
      poles.setMatrixAt(idx, dummy);
      tables.setMatrixAt(idx, dummy);
    });

    canopies.receiveShadow = true;
    tables.receiveShadow = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    poles.instanceMatrix.needsUpdate = true;
    tables.instanceMatrix.needsUpdate = true;
    canopies.computeBoundingSphere();
    poles.computeBoundingSphere();
    tables.computeBoundingSphere();
    group.add(canopies, poles, tables);
    instancedMeshCount += 3;
  }

  // 2. Umbrella Kiosks
  if (kioskSlots.length > 0) {
    const parasols = new THREE.InstancedMesh(parasolGeo, canopyMat, kioskSlots.length);
    const kPoles = new THREE.InstancedMesh(kioskPoleGeo, poleMat, kioskSlots.length);
    const kCounters = new THREE.InstancedMesh(kioskCounterGeo, woodMat, kioskSlots.length);

    kioskSlots.forEach((slot, idx) => {
      const y = groundHeightAt(slot.x, slot.z);
      euler.set(0, slot.heading, 0);
      quat.setFromEuler(euler);

      pos.set(slot.x, y + 2.38, slot.z);
      dummy.compose(pos, quat, scale);
      parasols.setMatrixAt(idx, dummy);
      col.setHex(OUTER_CANOPY_PALETTE[(idx + 2) % OUTER_CANOPY_PALETTE.length]);
      parasols.setColorAt(idx, col);

      pos.set(slot.x, y + 1.14, slot.z);
      dummy.compose(pos, quat, scale);
      kPoles.setMatrixAt(idx, dummy);

      pos.set(slot.x, y + 0.41, slot.z);
      dummy.compose(pos, quat, scale);
      kCounters.setMatrixAt(idx, dummy);
    });

    parasols.receiveShadow = true;
    kCounters.receiveShadow = true;
    parasols.instanceMatrix.needsUpdate = true;
    if (parasols.instanceColor) parasols.instanceColor.needsUpdate = true;
    kPoles.instanceMatrix.needsUpdate = true;
    kCounters.instanceMatrix.needsUpdate = true;
    parasols.computeBoundingSphere();
    kPoles.computeBoundingSphere();
    kCounters.computeBoundingSphere();
    group.add(parasols, kPoles, kCounters);
    instancedMeshCount += 3;
  }

  // 3. Merchandise props (2 crates, 2 fruit baskets, 1 fabric stack per placed stall)
  const crateMesh = new THREE.InstancedMesh(crateGeo, woodMat, placedSlots.length * 2);
  const basketMesh = new THREE.InstancedMesh(basketGeo, produceMat, placedSlots.length * 2);
  const fabricMesh = new THREE.InstancedMesh(fabricGeo, fabricMat, placedSlots.length);

  placedSlots.forEach((slot, idx) => {
    const y = groundHeightAt(slot.x, slot.z);
    const c = Math.cos(slot.heading);
    const s = Math.sin(slot.heading);
    const toWorld = (lx: number, lz: number): [number, number] => [
      slot.x + lx * c + lz * s,
      slot.z - lx * s + lz * c,
    ];

    euler.set(0, slot.heading, 0);
    quat.setFromEuler(euler);

    // Crates beside table
    for (let k = 0; k < 2; k++) {
      const [wx, wz] = toWorld(k === 0 ? -1.45 : 1.42, k === 0 ? 0.35 : -0.2);
      pos.set(wx, y + 0.17, wz);
      dummy.compose(pos, quat, scale);
      crateMesh.setMatrixAt(idx * 2 + k, dummy);
    }

    // Produce baskets on table / counter
    const tableTopY = slot.style === 'canopyStall' ? 0.96 : 0.9;
    for (let k = 0; k < 2; k++) {
      const [wx, wz] = toWorld(k === 0 ? -0.42 : 0.36, 0.08);
      pos.set(wx, y + tableTopY, wz);
      dummy.compose(pos, quat, scale);
      basketMesh.setMatrixAt(idx * 2 + k, dummy);
      col.setHex(OUTER_PRODUCE_PALETTE[(idx + k) % OUTER_PRODUCE_PALETTE.length]);
      basketMesh.setColorAt(idx * 2 + k, col);
    }

    // Chitenje fabric fold
    const [fx, fz] = toWorld(slot.style === 'canopyStall' ? 0.85 : 0.0, -0.15);
    pos.set(fx, y + tableTopY + 0.04, fz);
    dummy.compose(pos, quat, scale);
    fabricMesh.setMatrixAt(idx, dummy);
    col.setHex(OUTER_FABRIC_PALETTE[idx % OUTER_FABRIC_PALETTE.length]);
    fabricMesh.setColorAt(idx, col);
  });

  crateMesh.instanceMatrix.needsUpdate = true;
  basketMesh.instanceMatrix.needsUpdate = true;
  if (basketMesh.instanceColor) basketMesh.instanceColor.needsUpdate = true;
  fabricMesh.instanceMatrix.needsUpdate = true;
  if (fabricMesh.instanceColor) fabricMesh.instanceColor.needsUpdate = true;
  crateMesh.computeBoundingSphere();
  basketMesh.computeBoundingSphere();
  fabricMesh.computeBoundingSphere();
  group.add(crateMesh, basketMesh, fabricMesh);
  instancedMeshCount += 3;

  targetGroup.add(group);
  return { group, placedSlots, instancedMeshCount };
}
