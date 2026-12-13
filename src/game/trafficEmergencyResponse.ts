export interface EmergencyYieldInput {
  distance: number;
  aheadDot: number;
  headingDifference: number;
  laneSign: 1 | -1;
  currentLaneOffset: number;
  multiLane: boolean;
  laneClear: boolean;
  cruiseSpeed: number;
}

export interface EmergencyYieldDirective {
  targetLaneOffset: number;
  speedLimit: number;
}

/** Decide when ordinary traffic should pull left and yield to an approaching emergency vehicle. */
export function getEmergencyYieldDirective(input: EmergencyYieldInput): EmergencyYieldDirective | null {
  if (
    input.distance > 34 ||
    input.distance < 0.1 ||
    input.aheadDot > -1.5 ||
    Math.abs(input.headingDifference) > 0.75
  ) return null;

  if (input.laneClear) {
    return {
      targetLaneOffset: input.laneSign * (input.multiLane ? 6.8 : 5.4),
      speedLimit: input.distance < 8 ? 0 : input.cruiseSpeed * 0.48,
    };
  }
  return {
    targetLaneOffset: input.currentLaneOffset,
    speedLimit: input.distance < 12 ? 0 : input.cruiseSpeed * 0.24,
  };
}
