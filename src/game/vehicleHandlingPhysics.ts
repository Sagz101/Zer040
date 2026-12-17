export interface VehicleSteeringEffectsInput {
  elapsed: number;
  speed: number;
  tyreInstability: number;
  steeringAssist: boolean;
  wheelSteeringPull: number;
  wobbleTimer: number;
  wobbleScale: number;
  steeringDamaged: boolean;
  steeringDamagePull: number;
}

/** Deterministic steering disturbances from tyre, wheel and steering damage. */
export function computeVehicleSteeringEffects(input: VehicleSteeringEffectsInput) {
  const speedFactor = Math.min(1, Math.abs(input.speed) / 7);
  const assistScale = input.steeringAssist ? 0.35 : 1;
  const tyreFailureYaw =
    input.tyreInstability > 0.08
      ? Math.sin(input.elapsed * (13 + Math.abs(input.speed) * 0.42)) *
        input.tyreInstability *
        Math.min(0.16, Math.abs(input.speed) * 0.0045) *
        assistScale
      : 0;
  const wheelFailureYaw = input.wheelSteeringPull * speedFactor * (input.steeringAssist ? 0.4 : 1);
  const wobbleYaw =
    (input.wobbleTimer > 0 ? Math.sin(input.elapsed * 26) * 0.42 * input.wobbleTimer * input.wobbleScale : 0) +
    tyreFailureYaw +
    wheelFailureYaw;
  const damagePull = input.steeringDamaged ? input.steeringDamagePull * speedFactor * input.wobbleScale : 0;

  return { speedFactor, tyreFailureYaw, wheelFailureYaw, wobbleYaw, damagePull };
}
