import {
  CityDistrictId,
  eastbankRouteX,
  getDistrictAt,
  westernFreightX,
} from './cityNetwork';
import {
  hillsLoopX,
  lakeshoreLoopX,
  roadCenterX,
  roadTangentAngle,
} from './worldData';

export type RandomRoadCheckKind = 'police' | 'traffic';

export interface RandomRoadCheckSpot {
  id: string;
  kind: RandomRoadCheckKind;
  districtId: CityDistrictId;
  labelEn: string;
  labelNy: string;
  roadX: number;
  roadZ: number;
  propX: number;
  propZ: number;
  heading: number;
  detectRadiusM: number;
  nominalLimitKmh: number;
}

export interface ActiveRandomRoadCheck {
  spot: RandomRoadCheckSpot;
  clearedCooldownSec: number;
}

export interface RoadCheckEvalInput {
  playerX: number;
  playerZ: number;
  speedKmh: number;
  speedLimitKmh: number;
  activeChecks: ReadonlyArray<RandomRoadCheckSpot>;
  activePoliceUnits: ReadonlyArray<{ x: number; z: number }>;
  activeDirectorateUnits: ReadonlyArray<{ x: number; z: number }>;
  policePatrolRadiusM?: number;
  directoratePatrolRadiusM?: number;
  speedToleranceKmh?: number;
}

export interface RoadCheckEvalResult {
  overKmh: number;
  isOverLimit: boolean;
  nearPoliceCheck: boolean;
  nearTrafficCheck: boolean;
  nearPolicePatrol: boolean;
  nearDirectoratePatrol: boolean;
  triggeredBy: 'policeCheck' | 'trafficCheck' | 'policePatrol' | 'directoratePatrol' | null;
  matchedCheckId: string | null;
  nearestActiveCheck: {
    id: string;
    kind: RandomRoadCheckKind;
    labelEn: string;
    labelNy: string;
    distM: number;
  } | null;
  canTriggerSpeedOffence: boolean;
}

function makeNSCheckSpot(params: {
  id: string;
  kind: RandomRoadCheckKind;
  labelEn: string;
  labelNy: string;
  roadX: number;
  roadZ: number;
  shoulderOffsetX: number;
  heading?: number;
  detectRadiusM?: number;
  nominalLimitKmh: number;
}): RandomRoadCheckSpot {
  return {
    id: params.id,
    kind: params.kind,
    districtId: getDistrictAt(params.roadX, params.roadZ).id,
    labelEn: params.labelEn,
    labelNy: params.labelNy,
    roadX: params.roadX,
    roadZ: params.roadZ,
    propX: params.roadX + params.shoulderOffsetX,
    propZ: params.roadZ,
    heading: params.heading ?? 0,
    detectRadiusM: params.detectRadiusM ?? 42,
    nominalLimitKmh: params.nominalLimitKmh,
  };
}

function makeEWCheckSpot(params: {
  id: string;
  kind: RandomRoadCheckKind;
  labelEn: string;
  labelNy: string;
  roadX: number;
  roadZ: number;
  shoulderOffsetZ: number;
  detectRadiusM?: number;
  nominalLimitKmh: number;
}): RandomRoadCheckSpot {
  return {
    id: params.id,
    kind: params.kind,
    districtId: getDistrictAt(params.roadX, params.roadZ).id,
    labelEn: params.labelEn,
    labelNy: params.labelNy,
    roadX: params.roadX,
    roadZ: params.roadZ,
    propX: params.roadX,
    propZ: params.roadZ + params.shoulderOffsetZ,
    heading: Math.PI / 2,
    detectRadiusM: params.detectRadiusM ?? 42,
    nominalLimitKmh: params.nominalLimitKmh,
  };
}

/**
 * Candidate roadside police check & RTD mobile traffic/speed radar spots across Lilongwe.
 * Only a random subset is active at any time so unchecked roads (including 50 km/h urban streets)
 * allow speeding unless the driver meets an active check or patrolling unit.
 */
export const RANDOM_ROAD_CHECK_SPOTS: RandomRoadCheckSpot[] = [
  // 50 km/h Urban Roads (Old Town, Eastbank, Southgate Loop)
  makeNSCheckSpot({
    id: 'chk_oldtown_m1_police',
    kind: 'police',
    labelEn: 'Old Town M1 Police Check',
    labelNy: 'Malipiro a Apolisi ku Old Town',
    roadX: roadCenterX(295),
    roadZ: 295,
    shoulderOffsetX: -16.5,
    detectRadiusM: 40,
    nominalLimitKmh: 50,
  }),
  makeEWCheckSpot({
    id: 'chk_oldtown_east_traffic',
    kind: 'traffic',
    labelEn: 'Old Town East Radar Check',
    labelNy: 'Kamera ya Liwiro ku Old Town',
    roadX: 84,
    roadZ: 330,
    shoulderOffsetZ: -8.2,
    detectRadiusM: 38,
    nominalLimitKmh: 50,
  }),
  makeNSCheckSpot({
    id: 'chk_southgate_east_police',
    kind: 'police',
    labelEn: 'Southgate Loop Police Check',
    labelNy: 'Malipiro a Apolisi ku Southgate',
    roadX: 62,
    roadZ: 372,
    shoulderOffsetX: 10.6,
    detectRadiusM: 38,
    nominalLimitKmh: 50,
  }),
  makeNSCheckSpot({
    id: 'chk_southgate_west_traffic',
    kind: 'traffic',
    labelEn: 'Area 22 Traffic Check',
    labelNy: 'Kamera ya Msewu ku Area 22',
    roadX: -62,
    roadZ: 306,
    shoulderOffsetX: -10.6,
    detectRadiusM: 38,
    nominalLimitKmh: 50,
  }),
  makeNSCheckSpot({
    id: 'chk_eastbank_north_traffic',
    kind: 'traffic',
    labelEn: 'Eastbank Waterfront Traffic Check',
    labelNy: 'Kamera ya Liwiro ku Eastbank',
    roadX: eastbankRouteX(162),
    roadZ: 162,
    shoulderOffsetX: 11.4,
    detectRadiusM: 40,
    nominalLimitKmh: 50,
  }),
  makeNSCheckSpot({
    id: 'chk_eastbank_south_police',
    kind: 'police',
    labelEn: 'Eastbank Bridge Police Check',
    labelNy: 'Malipiro a Apolisi ku Eastbank',
    roadX: eastbankRouteX(72),
    roadZ: 72,
    shoulderOffsetX: 11.4,
    detectRadiusM: 40,
    nominalLimitKmh: 50,
  }),
  makeNSCheckSpot({
    id: 'chk_southgate_m1_traffic',
    kind: 'traffic',
    labelEn: 'Southgate M1 Speed Check',
    labelNy: 'Kamera ya Liwiro ku Southgate',
    roadX: roadCenterX(408),
    roadZ: 408,
    shoulderOffsetX: 16.5,
    detectRadiusM: 40,
    nominalLimitKmh: 40,
  }),

  // 60 km/h Arterials & Boulevards
  makeNSCheckSpot({
    id: 'chk_capital_m1_traffic',
    kind: 'traffic',
    labelEn: 'Capital Centre Mobile Radar',
    labelNy: 'Kamera ya 040 ku Capital Centre',
    roadX: roadCenterX(205),
    roadZ: 205,
    shoulderOffsetX: -16.2,
    detectRadiusM: 44,
    nominalLimitKmh: 60,
  }),
  makeNSCheckSpot({
    id: 'chk_capital_south_police',
    kind: 'police',
    labelEn: 'Capital Plaza Police Check',
    labelNy: 'Malipiro a Apolisi ku Capital Plaza',
    roadX: roadCenterX(172),
    roadZ: 172,
    shoulderOffsetX: 16.5,
    heading: roadTangentAngle(172),
    detectRadiusM: 44,
    nominalLimitKmh: 60,
  }),
  makeNSCheckSpot({
    id: 'chk_westrail_north_police',
    kind: 'police',
    labelEn: 'West Rail Yard Police Check',
    labelNy: 'Malipiro a Apolisi ku West Rail',
    roadX: westernFreightX(152),
    roadZ: 152,
    shoulderOffsetX: -12.5,
    detectRadiusM: 40,
    nominalLimitKmh: 60,
  }),
  makeNSCheckSpot({
    id: 'chk_westrail_south_traffic',
    kind: 'traffic',
    labelEn: 'West Freight 040 Speed Trap',
    labelNy: 'Kamera ya 040 ku West Freight',
    roadX: westernFreightX(72),
    roadZ: 72,
    shoulderOffsetX: -11.8,
    detectRadiusM: 40,
    nominalLimitKmh: 60,
  }),
  makeNSCheckSpot({
    id: 'chk_hills_ridge_police',
    kind: 'police',
    labelEn: 'Blantyre Ridge Police Check',
    labelNy: 'Malipiro a Apolisi ku Mapiri',
    roadX: hillsLoopX(-65),
    roadZ: -65,
    shoulderOffsetX: -11.0,
    detectRadiusM: 40,
    nominalLimitKmh: 60,
  }),
  makeNSCheckSpot({
    id: 'chk_lakeshore_traffic',
    kind: 'traffic',
    labelEn: 'Lakeshore Road Radar Check',
    labelNy: 'Kamera ya Nyanja',
    roadX: lakeshoreLoopX(-55),
    roadZ: -55,
    shoulderOffsetX: 10.6,
    detectRadiusM: 40,
    nominalLimitKmh: 60,
  }),

  // 80–90 km/h Northern Gateway & Outer Corridors
  makeNSCheckSpot({
    id: 'chk_gateway_south_police',
    kind: 'police',
    labelEn: 'M1 Northern Gateway Police Check',
    labelNy: 'Malipiro a Apolisi pa M1 Kumpoto',
    roadX: roadCenterX(-40),
    roadZ: -40,
    shoulderOffsetX: -14.0,
    heading: roadTangentAngle(-40),
    detectRadiusM: 45,
    nominalLimitKmh: 90,
  }),
  makeNSCheckSpot({
    id: 'chk_gateway_north_traffic',
    kind: 'traffic',
    labelEn: 'Chisamba Approach 040 Radar',
    labelNy: 'Kamera ya 040 ku Chisamba',
    roadX: roadCenterX(-215),
    roadZ: -215,
    shoulderOffsetX: 14.0,
    heading: roadTangentAngle(-215),
    detectRadiusM: 45,
    nominalLimitKmh: 90,
  }),
  makeNSCheckSpot({
    id: 'chk_west_outer_police',
    kind: 'police',
    labelEn: 'West Metropolis Police Check',
    labelNy: 'Malipiro a Apolisi Kumadzulo',
    roadX: -285,
    roadZ: 140,
    shoulderOffsetX: -12.2,
    detectRadiusM: 42,
    nominalLimitKmh: 60,
  }),
  makeNSCheckSpot({
    id: 'chk_east_capital_traffic',
    kind: 'traffic',
    labelEn: 'East Capital 040 Traffic Check',
    labelNy: 'Kamera ya 040 Kum’mawa',
    roadX: 220,
    roadZ: 390,
    shoulderOffsetX: 12.2,
    detectRadiusM: 42,
    nominalLimitKmh: 60,
  }),
  makeEWCheckSpot({
    id: 'chk_south_bypass_police',
    kind: 'police',
    labelEn: 'Southern Bypass Police Check',
    labelNy: 'Malipiro a Apolisi ku Bypass',
    roadX: 140,
    roadZ: 540,
    shoulderOffsetZ: 16.5,
    detectRadiusM: 42,
    nominalLimitKmh: 60,
  }),
  // Extended Mountain Tarmac Passes (Dedza, Chikangawa, Cape Maclear)
  makeNSCheckSpot({
    id: 'chk_dedza_escarpment_police',
    kind: 'police',
    labelEn: 'Dedza Escarpment Lookout Check',
    labelNy: 'Malipiro a Apolisi ku Dedza',
    roadX: -1020,
    roadZ: -205,
    shoulderOffsetX: -11.5,
    detectRadiusM: 44,
    nominalLimitKmh: 60,
  }),
  makeEWCheckSpot({
    id: 'chk_chikangawa_crest_traffic',
    kind: 'traffic',
    labelEn: 'Chikangawa Highland 040 Radar',
    labelNy: 'Kamera ya 040 ku Chikangawa',
    roadX: -550,
    roadZ: -1145,
    shoulderOffsetZ: -11.5,
    detectRadiusM: 44,
    nominalLimitKmh: 70,
  }),
  makeNSCheckSpot({
    id: 'chk_cape_maclear_police',
    kind: 'police',
    labelEn: 'Cape Maclear Coastal Check',
    labelNy: 'Malipiro a Apolisi ku Cape Maclear',
    roadX: 895,
    roadZ: -395,
    shoulderOffsetX: 11.5,
    detectRadiusM: 44,
    nominalLimitKmh: 60,
  }),
];

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function rollRandomRoadChecks(options: {
  playerX: number;
  playerZ: number;
  policeCount: number;
  trafficCount: number;
  minDistFromPlayerM?: number;
  spots?: ReadonlyArray<RandomRoadCheckSpot>;
  rng?: () => number;
}): RandomRoadCheckSpot[] {
  const rng = options.rng ?? Math.random;
  const minDist = options.minDistFromPlayerM ?? 65;
  const spots = options.spots ?? RANDOM_ROAD_CHECK_SPOTS;

  const eligiblePolice = shuffleInPlace(
    spots.filter(
      (s) =>
        s.kind === 'police' &&
        Math.hypot(s.roadX - options.playerX, s.roadZ - options.playerZ) >= minDist,
    ),
    rng,
  );
  const eligibleTraffic = shuffleInPlace(
    spots.filter(
      (s) =>
        s.kind === 'traffic' &&
        Math.hypot(s.roadX - options.playerX, s.roadZ - options.playerZ) >= minDist,
    ),
    rng,
  );

  const pickedPolice = eligiblePolice.slice(0, Math.max(0, options.policeCount));
  const pickedTraffic = eligibleTraffic.slice(0, Math.max(0, options.trafficCount));
  return [...pickedPolice, ...pickedTraffic];
}

export interface PatrolDeploymentCandidate {
  id: string;
  isCore: boolean;
  minCoord: number;
  maxCoord: number;
  resolveWorldXZ: (coord: number) => { x: number; z: number };
}

export interface RolledPatrolDeployment {
  id: string;
  active: boolean;
  coord: number;
  dir: 1 | -1;
}

export function rollRandomPatrolDeployments(options: {
  candidates: ReadonlyArray<PatrolDeploymentCandidate>;
  coreActiveLimit: number;
  outerActivationProb: number;
  playerX: number;
  playerZ: number;
  minPlayerDistM?: number;
  rng?: () => number;
}): RolledPatrolDeployment[] {
  const rng = options.rng ?? Math.random;
  const minDist = options.minPlayerDistM ?? 75;

  const coreIndices: number[] = [];
  options.candidates.forEach((c, idx) => {
    if (c.isCore) coreIndices.push(idx);
  });
  shuffleInPlace(coreIndices, rng);
  const activeCoreSet = new Set(
    coreIndices.slice(0, Math.max(0, Math.min(coreIndices.length, options.coreActiveLimit))),
  );

  return options.candidates.map((c, idx) => {
    const active = c.isCore
      ? activeCoreSet.has(idx)
      : rng() < Math.max(0, Math.min(1, options.outerActivationProb));
    const span = Math.max(1, c.maxCoord - c.minCoord);

    // Try several random coordinates along patrol span to avoid spawning right on top of the player
    let chosenCoord = c.minCoord + rng() * span;
    for (let attempt = 0; attempt < 8; attempt++) {
      const cand = c.minCoord + rng() * span;
      const pos = c.resolveWorldXZ(cand);
      if (Math.hypot(pos.x - options.playerX, pos.z - options.playerZ) >= minDist) {
        chosenCoord = cand;
        break;
      }
    }
    const dir: 1 | -1 = rng() < 0.5 ? -1 : 1;
    return {
      id: c.id,
      active,
      coord: chosenCoord,
      dir,
    };
  });
}

export function evaluateRoadCheckEnforcement(input: RoadCheckEvalInput): RoadCheckEvalResult {
  const tolerance = input.speedToleranceKmh ?? 4;
  const policePatrolRadius = input.policePatrolRadiusM ?? 56;
  const directoratePatrolRadius = input.directoratePatrolRadiusM ?? 64;

  const overKmh = Math.round(input.speedKmh - input.speedLimitKmh);
  const isOverLimit = overKmh >= tolerance;

  let nearPoliceCheck = false;
  let nearTrafficCheck = false;
  let matchedCheckId: string | null = null;
  let nearestCheck: RoadCheckEvalResult['nearestActiveCheck'] = null;

  for (let i = 0; i < input.activeChecks.length; i++) {
    const chk = input.activeChecks[i];
    const distM = Math.hypot(chk.roadX - input.playerX, chk.roadZ - input.playerZ);
    if (!nearestCheck || distM < nearestCheck.distM) {
      nearestCheck = {
        id: chk.id,
        kind: chk.kind,
        labelEn: chk.labelEn,
        labelNy: chk.labelNy,
        distM: Math.round(distM),
      };
    }
    if (distM <= chk.detectRadiusM) {
      if (chk.kind === 'police') {
        nearPoliceCheck = true;
      } else {
        nearTrafficCheck = true;
      }
      if (!matchedCheckId) matchedCheckId = chk.id;
    }
  }

  let nearPolicePatrol = false;
  for (let i = 0; i < input.activePoliceUnits.length; i++) {
    const p = input.activePoliceUnits[i];
    if (Math.hypot(p.x - input.playerX, p.z - input.playerZ) < policePatrolRadius) {
      nearPolicePatrol = true;
      break;
    }
  }

  let nearDirectoratePatrol = false;
  for (let i = 0; i < input.activeDirectorateUnits.length; i++) {
    const d = input.activeDirectorateUnits[i];
    if (Math.hypot(d.x - input.playerX, d.z - input.playerZ) < directoratePatrolRadius) {
      nearDirectoratePatrol = true;
      break;
    }
  }

  const triggeredBy: RoadCheckEvalResult['triggeredBy'] =
    nearTrafficCheck
      ? 'trafficCheck'
      : nearDirectoratePatrol
        ? 'directoratePatrol'
        : nearPoliceCheck
          ? 'policeCheck'
          : nearPolicePatrol
            ? 'policePatrol'
            : null;

  return {
    overKmh,
    isOverLimit,
    nearPoliceCheck,
    nearTrafficCheck,
    nearPolicePatrol,
    nearDirectoratePatrol,
    triggeredBy,
    matchedCheckId,
    nearestActiveCheck: nearestCheck,
    canTriggerSpeedOffence: isOverLimit && triggeredBy !== null,
  };
}
