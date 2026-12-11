import type { AnprScanOverlayPayload, Ch1EscapeRouteId, Ch1MissionBeat, PlayerCarId } from '../types/game';
import { getPlayerCarSpec } from './progressionData';
import { classifyOpeningRoute } from './districtRoadGraph';

export const CH1_LOCATIONS = {
  garageSpawn: { x: 34, z: 350 },
  mercyNpc: { x: 33.2, z: 351.2, heading: -Math.PI * 0.35 },
  starterCarBay: { x: 27, z: 353, heading: Math.PI * 0.42 },
  northGarageReturn: { x: 32, z: 324, radius: 14 },
  anprGantry: { x: 0, z: 205 },
  courierYard: { x: -74, z: 158 },
  courierTerminal: { x: -76.5, z: 158, radius: 4.5 },
} as const;

export interface Ch1MissionEvalInput {
  currentBeat: Ch1MissionBeat;
  currentRoute: Ch1EscapeRouteId | null;
  playerX: number;
  playerZ: number;
  inVehicle: boolean;
  onFoot: boolean;
  hasEvidence: boolean;
  pursuitLevel: number;
}

export interface Ch1MissionEvalResult {
  beat: Ch1MissionBeat;
  routeChoice: Ch1EscapeRouteId | null;
  triggerAnprScan: boolean;
  triggerEvidencePickup: boolean;
  triggerChapterClear: boolean;
  blockedByPursuitAtReturn: boolean;
}

export function buildAnprOverlayPayload(
  carId: PlayerCarId = 'car_gt3',
  remainingSec = 5.5,
): AnprScanOverlayPayload {
  const spec = getPlayerCarSpec(carId);
  return {
    plate: 'LL 402 MW',
    gantryLabelEn: 'Capital M1 ANPR Gantry',
    gantryLabelNy: 'Kamera ya ANPR pa M1 Capital',
    playerCarLabel: spec.nameEn,
    clonedProfileLabelEn: 'Silver-Grey Utility Sedan (Active Clone)',
    clonedProfileLabelNy: 'Galimoto ya Siliva-Imvi (Yabedwa)',
    remainingSec,
  };
}

export function evaluateCh1Beat(input: Ch1MissionEvalInput): Ch1MissionEvalResult {
  let beat: Ch1MissionBeat = input.currentBeat;
  let routeChoice: Ch1EscapeRouteId | null = input.currentRoute;
  let triggerAnprScan = false;
  let triggerEvidencePickup = false;
  let triggerChapterClear = false;
  let blockedByPursuitAtReturn = false;

  const distFromGarage = Math.hypot(
    input.playerX - CH1_LOCATIONS.garageSpawn.x,
    input.playerZ - CH1_LOCATIONS.garageSpawn.z,
  );
  const distToYard = Math.hypot(
    input.playerX - CH1_LOCATIONS.courierYard.x,
    input.playerZ - CH1_LOCATIONS.courierYard.z,
  );
  const distToTerminal = Math.hypot(
    input.playerX - CH1_LOCATIONS.courierTerminal.x,
    input.playerZ - CH1_LOCATIONS.courierTerminal.z,
  );
  const distToReturn = Math.hypot(
    input.playerX - CH1_LOCATIONS.northGarageReturn.x,
    input.playerZ - CH1_LOCATIONS.northGarageReturn.z,
  );

  if (beat === 'leaveGarage') {
    if (input.inVehicle && (distFromGarage > 11 || input.playerZ <= 336)) {
      beat = 'passScanner';
    }
  }

  if (beat === 'passScanner') {
    if (input.playerZ <= CH1_LOCATIONS.anprGantry.z + 2) {
      beat = 'chooseRoute';
      triggerAnprScan = true;
    }
  }

  if (beat === 'chooseRoute') {
    const inferred = classifyOpeningRoute(input.playerX, input.playerZ);
    const committedBoulevard = inferred === 'boulevard' && input.playerZ <= 155;
    const committedMarket = inferred === 'market' && (input.playerX >= 22 || input.playerZ <= 275);
    const committedService = inferred === 'service' && input.playerX <= -48;
    if (committedBoulevard || committedMarket || committedService || distToYard <= 55) {
      routeChoice = inferred;
      beat = 'recoverEvidence';
    }
  }

  if (beat === 'recoverEvidence') {
    if (input.hasEvidence || (input.onFoot && distToTerminal <= CH1_LOCATIONS.courierTerminal.radius)) {
      beat = 'returnToMercy';
      triggerEvidencePickup = !input.hasEvidence;
    }
  }

  if (beat === 'returnToMercy') {
    if (input.hasEvidence && distToReturn <= CH1_LOCATIONS.northGarageReturn.radius) {
      if (input.pursuitLevel === 0) {
        triggerChapterClear = true;
      } else {
        blockedByPursuitAtReturn = true;
      }
    }
  }

  return {
    beat,
    routeChoice,
    triggerAnprScan,
    triggerEvidencePickup,
    triggerChapterClear,
    blockedByPursuitAtReturn,
  };
}
