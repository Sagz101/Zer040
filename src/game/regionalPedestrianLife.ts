export type RuralAmbientActorKind = 'trader' | 'livestock';

export interface RuralAmbientActorState {
  kind: RuralAmbientActorKind;
  x: number;
  z: number;
  anchorX: number;
  anchorZ: number;
  radiusX: number;
  radiusZ: number;
  heading: number;
  phase: number;
  speed: number;
  turnRate: number;
}

export interface RuralAmbientActorStep {
  x: number;
  z: number;
  heading: number;
}

/** Deterministic, bounded movement for rural settlement pedestrians and livestock. */
export function stepRuralAmbientActor(
  actor: RuralAmbientActorState,
  dt: number,
  neighbours: ReadonlyArray<RuralAmbientActorState> = [],
): RuralAmbientActorStep {
  const step = Math.max(0, Math.min(dt, 0.1));
  if (step === 0) return { x: actor.x, z: actor.z, heading: actor.heading };

  const t = actor.phase;
  let desiredX = Math.sin(t * (actor.kind === 'trader' ? 0.42 : 0.28));
  let desiredZ = Math.cos(t * (actor.kind === 'trader' ? 0.42 : 0.28));
  const dx = actor.x - actor.anchorX;
  const dz = actor.z - actor.anchorZ;
  const nx = dx / Math.max(0.001, actor.radiusX);
  const nz = dz / Math.max(0.001, actor.radiusZ);
  const edge = Math.hypot(nx, nz);
  if (edge > 0.62) {
    desiredX -= nx * 1.8;
    desiredZ -= nz * 1.8;
  }

  // Keep walkers and goats from occupying the same small patch of ground.
  for (const other of neighbours) {
    if (other === actor) continue;
    const ox = actor.x - other.x;
    const oz = actor.z - other.z;
    const distanceSq = ox * ox + oz * oz;
    const clearance = actor.kind === 'livestock' || other.kind === 'livestock' ? 2.1 : 1.35;
    if (distanceSq > 0.0001 && distanceSq < clearance * clearance) {
      const strength = (clearance - Math.sqrt(distanceSq)) / clearance;
      desiredX += (ox / Math.sqrt(distanceSq)) * strength * 2.2;
      desiredZ += (oz / Math.sqrt(distanceSq)) * strength * 2.2;
    }
  }

  const desiredLength = Math.hypot(desiredX, desiredZ);
  if (desiredLength > 0.001) {
    desiredX /= desiredLength;
    desiredZ /= desiredLength;
  }
  const targetHeading = Math.atan2(-desiredX, -desiredZ);
  let angle = (targetHeading - actor.heading) % (Math.PI * 2);
  if (angle > Math.PI) angle -= Math.PI * 2;
  if (angle < -Math.PI) angle += Math.PI * 2;
  const maxTurn = actor.turnRate * step;
  actor.heading += Math.max(-maxTurn, Math.min(maxTurn, angle));

  const speedScale = edge > 0.88 ? 0.55 : 1;
  const velocityX = -Math.sin(actor.heading) * actor.speed * speedScale;
  const velocityZ = -Math.cos(actor.heading) * actor.speed * speedScale;
  let x = actor.x + velocityX * step;
  let z = actor.z + velocityZ * step;

  const nextX = (x - actor.anchorX) / Math.max(0.001, actor.radiusX);
  const nextZ = (z - actor.anchorZ) / Math.max(0.001, actor.radiusZ);
  if (nextX * nextX + nextZ * nextZ > 1) {
    actor.heading = Math.atan2(-dx, -dz);
    x = actor.x;
    z = actor.z;
  }

  actor.x = x;
  actor.z = z;
  actor.phase += step;
  return { x, z, heading: actor.heading };
}
