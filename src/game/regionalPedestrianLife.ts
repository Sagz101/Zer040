export type RuralAmbientActorKind = 'trader' | 'livestock';
export type RuralAnimalBehaviour = 'grazing' | 'alert' | 'fleeing' | 'recovering' | 'walking';
export type RuralAnimalSpecies = 'goat' | 'cattle' | 'dog' | 'chicken';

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
  pauseRemaining?: number;
  nextPauseAt?: number;
  nextDecisionAt?: number;
  startleRemaining?: number;
  startleHeading?: number;
  vehicleReactCooldown?: number;
  collisionCooldown?: number;
  impactVelocityX?: number;
  impactVelocityZ?: number;
  impactRemaining?: number;
  gaitBlend?: number;
  gaitPhase?: number;
  animalBehaviour?: RuralAnimalBehaviour;
  animalSpecies?: RuralAnimalSpecies;
  animalAlertRemaining?: number;
  animalFleeRemaining?: number;
  animalRecoveryRemaining?: number;
  animalFleeHeading?: number;
}

export interface RuralVehicleThreat {
  x: number;
  z: number;
  velocityX: number;
  velocityZ: number;
}

export interface RuralAmbientActorStep {
  x: number;
  z: number;
  heading: number;
  speedScale: number;
  behaviour: 'walking' | 'grazing' | 'startled' | 'turning';
  impactSpeed: number;
  gaitPhase: number;
  animalBehaviour?: RuralAnimalBehaviour;
}


/** Swept-circle test for a player vehicle crossing an ambient rural actor between frames. */
export function sweptRuralActorHit(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number,
  actorX: number,
  actorZ: number,
  radius: number,
): { x: number; z: number; distanceSq: number } | null {
  const dx = nextX - prevX;
  const dz = nextZ - prevZ;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 1e-8
    ? Math.max(0, Math.min(1, ((actorX - prevX) * dx + (actorZ - prevZ) * dz) / lengthSq))
    : 0;
  const x = prevX + dx * t;
  const z = prevZ + dz * t;
  const rx = actorX - x;
  const rz = actorZ - z;
  const distanceSq = rx * rx + rz * rz;
  return distanceSq <= radius * radius ? { x, z, distanceSq } : null;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const wrapAngle = (angle: number) => {
  let result = angle % (Math.PI * 2);
  if (result > Math.PI) result -= Math.PI * 2;
  if (result < -Math.PI) result += Math.PI * 2;
  return result;
};
/** Advances the limb cycle in proportion to actual blended locomotion speed. */
export function advanceRuralGaitPhase(current: number, speedScale: number, dt: number): number {
  const step = clamp(dt, 0, 0.1);
  const speed = clamp(speedScale, 0, 1.75);
  return current + step * speed;
}

/** Smoothly accelerates and settles articulated gait without abrupt pose snaps. */
export function blendRuralGait(current: number, target: number, dt: number): number {
  const step = clamp(dt, 0, 0.1);
  const boundedTarget = clamp(target, 0, 1.75);
  const boundedCurrent = clamp(current, 0, 1.75);
  return boundedCurrent + (boundedTarget - boundedCurrent) * (1 - Math.exp(-8 * step));
}

const hash01 = (value: number) => {
  const n = Math.sin(value * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Deterministic, bounded movement with pauses, startle turns and local group behaviour. */
export function stepRuralAmbientActor(
  actor: RuralAmbientActorState,
  dt: number,
  neighbours: ReadonlyArray<RuralAmbientActorState> = [],
  vehicles: ReadonlyArray<RuralVehicleThreat> = [],
): RuralAmbientActorStep {
  const step = Math.max(0, Math.min(dt, 0.1));
  if (step === 0) {
    return { x: actor.x, z: actor.z, heading: actor.heading, speedScale: 0, behaviour: 'grazing', impactSpeed: 0, gaitPhase: actor.gaitPhase ?? actor.phase, animalBehaviour: actor.kind === 'livestock' ? (actor.animalBehaviour ?? 'grazing') : undefined };
  }

  const identity = actor.anchorX * 0.173 + actor.anchorZ * 0.319 + (actor.kind === 'trader' ? 13 : 29);
  actor.nextPauseAt ??= 5 + hash01(identity) * 5;
  actor.nextDecisionAt ??= 2.5 + hash01(identity + 7) * 3;
  actor.pauseRemaining ??= 0;
  actor.startleRemaining ??= 0;
  actor.vehicleReactCooldown = Math.max(0, (actor.vehicleReactCooldown ?? 0) - step);

  // A collision applies a short physical impulse. Damped motion carries the actor
  // away from the impact before ordinary walking/grazing behaviour resumes.
  if ((actor.impactRemaining ?? 0) > 0) {
    actor.impactRemaining = Math.max(0, (actor.impactRemaining ?? 0) - step);
    actor.x += (actor.impactVelocityX ?? 0) * step;
    actor.z += (actor.impactVelocityZ ?? 0) * step;
    const damp = Math.exp(-4.2 * step);
    actor.impactVelocityX = (actor.impactVelocityX ?? 0) * damp;
    actor.impactVelocityZ = (actor.impactVelocityZ ?? 0) * damp;
    const nx = (actor.x - actor.anchorX) / Math.max(0.001, actor.radiusX);
    const nz = (actor.z - actor.anchorZ) / Math.max(0.001, actor.radiusZ);
    const edgeSq = nx * nx + nz * nz;
    if (edgeSq > 1) {
      const edge = Math.sqrt(edgeSq);
      actor.x = actor.anchorX + (nx / edge) * actor.radiusX * 0.995;
      actor.z = actor.anchorZ + (nz / edge) * actor.radiusZ * 0.995;
      actor.impactVelocityX = -(actor.impactVelocityX ?? 0) * 0.18;
      actor.impactVelocityZ = -(actor.impactVelocityZ ?? 0) * 0.18;
    }
    const impactSpeed = Math.hypot(actor.impactVelocityX ?? 0, actor.impactVelocityZ ?? 0);
    if (impactSpeed < 0.12 || actor.impactRemaining <= 0) {
      actor.impactVelocityX = 0;
      actor.impactVelocityZ = 0;
      actor.impactRemaining = 0;
    }
    if (impactSpeed > 0.001) actor.heading = Math.atan2(-(actor.impactVelocityX ?? 0), -(actor.impactVelocityZ ?? 0));
    actor.gaitBlend = blendRuralGait(actor.gaitBlend ?? 0, 0, step);
    actor.gaitPhase = advanceRuralGaitPhase(actor.gaitPhase ?? actor.phase, actor.gaitBlend, step);
    actor.phase += step;
    actor.pauseRemaining = 0;
    actor.startleRemaining = Math.max(0, (actor.startleRemaining ?? 0) - step);
    if (actor.kind === 'livestock') actor.animalBehaviour = 'recovering';
    return { x: actor.x, z: actor.z, heading: actor.heading, speedScale: actor.gaitBlend, behaviour: 'startled', impactSpeed, gaitPhase: actor.gaitPhase, animalBehaviour: actor.kind === 'livestock' ? 'recovering' : undefined };
  }

  // React only to a vehicle that is actually closing on the actor, not one merely nearby or moving away.
  if ((actor.vehicleReactCooldown ?? 0) <= 0 && (actor.startleRemaining ?? 0) <= 0) {
    const reactionRange = actor.kind === 'livestock' ? (actor.animalSpecies === 'chicken' ? 10 : actor.animalSpecies === 'dog' ? 20 : 24) : 17;
    let closest: RuralVehicleThreat | null = null;
    let closestDistanceSq = reactionRange * reactionRange;
    for (const vehicle of vehicles) {
      const awayX = actor.x - vehicle.x;
      const awayZ = actor.z - vehicle.z;
      const distanceSq = awayX * awayX + awayZ * awayZ;
      const speed = Math.hypot(vehicle.velocityX, vehicle.velocityZ);
      if (distanceSq < 0.01 || distanceSq >= closestDistanceSq || speed < 2) continue;
      const closing = (vehicle.velocityX * awayX + vehicle.velocityZ * awayZ) / (speed * Math.sqrt(distanceSq));
      if (closing > 0.32) { closest = vehicle; closestDistanceSq = distanceSq; }
    }
    if (closest) {
      const awayX = actor.x - closest.x;
      const awayZ = actor.z - closest.z;
      actor.startleHeading = Math.atan2(-awayX, -awayZ);
      actor.startleRemaining = actor.kind === 'livestock' ? (actor.animalSpecies === 'chicken' ? 0.72 : actor.animalSpecies === 'dog' ? 0.95 : 1.55) : 0.8;
      actor.vehicleReactCooldown = actor.kind === 'livestock' ? (actor.animalSpecies === 'chicken' ? 1.5 : 2.8) : 1.8;
      actor.pauseRemaining = 0;
      if (actor.kind === 'livestock') {
        actor.animalBehaviour = 'alert';
        actor.animalAlertRemaining = 0.28;
        actor.animalFleeRemaining = actor.animalSpecies === 'chicken' ? 0.48 : actor.animalSpecies === 'dog' ? 0.62 : 1.05;
        actor.animalRecoveryRemaining = actor.animalSpecies === 'chicken' ? 0.8 : actor.animalSpecies === 'dog' ? 1.0 : 1.35;
        actor.animalFleeHeading = actor.startleHeading;
      }
    }
  }

  // Livestock use an explicit threat-response state machine: alert, flee, recover.
  // Timers are simulation-step based, so the behaviour is deterministic at different frame rates.
  let animalBehaviour: RuralAnimalBehaviour | undefined;
  if (actor.kind === 'livestock') {
    if (actor.animalAlertRemaining && actor.animalAlertRemaining > 0) {
      actor.animalAlertRemaining = Math.max(0, actor.animalAlertRemaining - step);
      animalBehaviour = 'alert';
    } else if (actor.animalFleeRemaining && actor.animalFleeRemaining > 0) {
      actor.animalFleeRemaining = Math.max(0, actor.animalFleeRemaining - step);
      animalBehaviour = 'fleeing';
    } else if (actor.animalRecoveryRemaining && actor.animalRecoveryRemaining > 0) {
      actor.animalRecoveryRemaining = Math.max(0, actor.animalRecoveryRemaining - step);
      animalBehaviour = 'recovering';
    } else {
      animalBehaviour = actor.pauseRemaining && actor.pauseRemaining > 0 ? 'grazing' : 'walking';
    }
    actor.animalBehaviour = animalBehaviour;
  }

  // Rural animals relay alarms within their own species: goats/cattle form a herd,
  // dogs alert nearby dogs, and chickens scatter as a loose flock. A delayed response
  // prevents every actor from moving in lockstep.
  if (actor.kind === 'livestock' && (actor.vehicleReactCooldown ?? 0) <= 0 && (actor.startleRemaining ?? 0) <= 0) {
    const species = actor.animalSpecies ?? 'goat';
    const alarmRadius = species === 'chicken' ? 5 : species === 'dog' ? 9 : 8;
    const alarmed = neighbours.find((other) => other !== actor && other.kind === 'livestock'
      && (other.animalSpecies ?? 'goat') === species
      && (other.animalBehaviour === 'alert' || other.animalBehaviour === 'fleeing')
      && Math.hypot(other.x - actor.x, other.z - actor.z) < alarmRadius);
    if (alarmed) {
      const awayX = actor.x - alarmed.x;
      const awayZ = actor.z - alarmed.z;
      actor.startleHeading = Math.atan2(-awayX, -awayZ);
      actor.startleRemaining = species === 'chicken' ? 0.58 : species === 'dog' ? 0.78 : 0.92;
      actor.vehicleReactCooldown = species === 'chicken' ? 1.35 : 2.4;
      actor.pauseRemaining = 0;
      animalBehaviour = 'alert';
      actor.animalBehaviour = animalBehaviour;
      actor.animalAlertRemaining = species === 'chicken' ? 0.12 : 0.2;
      actor.animalFleeRemaining = species === 'chicken' ? 0.52 : species === 'dog' ? 0.58 : 0.62;
      actor.animalRecoveryRemaining = species === 'chicken' ? 0.72 : species === 'dog' ? 0.82 : 0.9;
      actor.animalFleeHeading = actor.startleHeading;
    }
  }

  // Livestock also read the behaviour of nearby village dogs. An alert or
  // barking dog can disturb cattle, goats and chickens even when no vehicle is present.
  if (actor.kind === 'livestock' && actor.animalSpecies !== 'dog'
    && (actor.vehicleReactCooldown ?? 0) <= 0 && (actor.startleRemaining ?? 0) <= 0) {
    const species = actor.animalSpecies ?? 'goat';
    const hearingRadius = species === 'chicken' ? 7 : species === 'cattle' ? 13 : 10;
    const dogAlarm = neighbours.find((other) => other !== actor && other.kind === 'livestock'
      && other.animalSpecies === 'dog'
      && (other.animalBehaviour === 'alert' || other.animalBehaviour === 'fleeing')
      && Math.hypot(other.x - actor.x, other.z - actor.z) < hearingRadius);
    if (dogAlarm) {
      const awayX = actor.x - dogAlarm.x;
      const awayZ = actor.z - dogAlarm.z;
      actor.startleHeading = Math.atan2(-awayX, -awayZ);
      actor.startleRemaining = species === 'chicken' ? 0.52 : species === 'cattle' ? 0.82 : 0.72;
      actor.vehicleReactCooldown = species === 'chicken' ? 1.5 : 2.1;
      actor.pauseRemaining = 0;
      animalBehaviour = 'alert';
      actor.animalBehaviour = animalBehaviour;
      actor.animalAlertRemaining = species === 'chicken' ? 0.1 : 0.18;
      actor.animalFleeRemaining = species === 'chicken' ? 0.42 : species === 'cattle' ? 0.64 : 0.54;
      actor.animalRecoveryRemaining = species === 'chicken' ? 0.68 : 0.88;
      actor.animalFleeHeading = actor.startleHeading;
    }
  }

  // A rural walker occasionally stops to look around; goats pause more often to graze.
  if (actor.phase >= actor.nextPauseAt && actor.pauseRemaining <= 0 && actor.startleRemaining <= 0) {
    actor.pauseRemaining = actor.kind === 'livestock' ? 1.4 + hash01(identity + actor.phase) * 2.2 : 0.45 + hash01(identity + actor.phase) * 0.9;
    actor.nextPauseAt = actor.phase + (actor.kind === 'livestock' ? 7.5 : 10) + hash01(identity + actor.phase + 3) * 7;
  }

  // Unpredictable but reproducible startle responses: a goat darts aside; a trader
  // makes a short evasive turn before resuming their route.
  if (actor.phase >= actor.nextDecisionAt && actor.startleRemaining <= 0) {
    const turn = (hash01(identity + actor.nextDecisionAt * 2) - 0.5) * (actor.kind === 'livestock' ? 2.4 : 1.35);
    actor.startleHeading = actor.heading + turn;
    actor.startleRemaining = actor.kind === 'livestock' ? 0.8 + hash01(identity + 19) * 0.65 : 0.35;
    actor.pauseRemaining = 0;
    actor.nextDecisionAt = actor.phase + 5 + hash01(identity + actor.phase + 11) * 8;
  }

  let desiredX = Math.sin(actor.phase * (actor.kind === 'trader' ? 0.42 : 0.28));
  let desiredZ = Math.cos(actor.phase * (actor.kind === 'trader' ? 0.42 : 0.28));
  const dx = actor.x - actor.anchorX;
  const dz = actor.z - actor.anchorZ;
  const nx = dx / Math.max(0.001, actor.radiusX);
  const nz = dz / Math.max(0.001, actor.radiusZ);
  const edge = Math.hypot(nx, nz);
  if (edge > 0.62) {
    desiredX -= nx * 1.8;
    desiredZ -= nz * 1.8;
  }

  let nearbyHerd = 0;
  let herdX = 0;
  let herdZ = 0;
  let herdHeadingX = 0;
  let herdHeadingZ = 0;
  for (const other of neighbours) {
    if (other === actor) continue;
    const ox = actor.x - other.x;
    const oz = actor.z - other.z;
    const distanceSq = ox * ox + oz * oz;
    const livestockPair = actor.kind === 'livestock' && other.kind === 'livestock'
      && (actor.animalSpecies ?? 'goat') === (other.animalSpecies ?? 'goat');
    const species = actor.animalSpecies ?? 'goat';
    // Cattle keep a wider personal space than goats and form a loose, slowly
    // moving herd rather than bunching into a single point. Dogs and chickens
    // retain their tighter pack/flock spacing.
    const clearance = livestockPair ? (species === 'cattle' ? 4.6 : species === 'chicken' ? 1.35 : species === 'dog' ? 2.1 : 2.8) : 1.55;
    if (distanceSq > 0.0001 && distanceSq < clearance * clearance) {
      const distance = Math.sqrt(distanceSq);
      const strength = (clearance - distance) / clearance;
      const separation = livestockPair ? (species === 'cattle' ? 3.1 : species === 'chicken' ? 1.8 : 2.5) : 2.2;
      desiredX += (ox / distance) * strength * separation;
      desiredZ += (oz / distance) * strength * separation;
    }
    const herdRadius = species === 'cattle' ? 18 : species === 'chicken' ? 4.5 : species === 'dog' ? 9 : 6;
    if (livestockPair && distanceSq < herdRadius * herdRadius) {
      nearbyHerd++;
      herdX += other.x;
      herdZ += other.z;
      herdHeadingX += -Math.sin(other.heading);
      herdHeadingZ += -Math.cos(other.heading);
    }
  }

  // Species-specific cohesion preserves herd identity without synchronising
  // every animal's route or forcing the group into a tight cluster.
  if (nearbyHerd > 0) {
    const species = actor.animalSpecies ?? 'goat';
    const cohesion = species === 'cattle' ? 0.055 : species === 'chicken' ? 0.16 : 0.12;
    const alignment = species === 'cattle' ? 0.34 : species === 'chicken' ? 0.12 : 0.28;
    const cohesionX = (herdX / nearbyHerd - actor.x) * cohesion;
    const cohesionZ = (herdZ / nearbyHerd - actor.z) * cohesion;
    desiredX += cohesionX + herdHeadingX / nearbyHerd * alignment;
    desiredZ += cohesionZ + herdHeadingZ / nearbyHerd * alignment;
  }

  if (actor.startleRemaining > 0 && actor.startleHeading !== undefined) {
    desiredX = -Math.sin(actor.startleHeading);
    desiredZ = -Math.cos(actor.startleHeading);
  }

  const desiredLength = Math.hypot(desiredX, desiredZ);
  if (desiredLength > 0.001) {
    desiredX /= desiredLength;
    desiredZ /= desiredLength;
  }
  const targetHeading = Math.atan2(-desiredX, -desiredZ);
  const angle = wrapAngle(targetHeading - actor.heading);
  const maxTurn = actor.turnRate * (actor.startleRemaining > 0 ? 2.4 : 1) * step;
  actor.heading += clamp(angle, -maxTurn, maxTurn);

  const isPaused = actor.pauseRemaining > 0 && actor.startleRemaining <= 0;
  const isStartled = actor.startleRemaining > 0;
  const speciesCruise = actor.animalSpecies === 'dog' ? 1.25 : actor.animalSpecies === 'chicken' ? 0.72 : actor.animalSpecies === 'cattle' ? 0.82 : 1;
  const speciesFlight = actor.animalSpecies === 'dog' ? 1.35 : actor.animalSpecies === 'chicken' ? 1.2 : 1.75;
  const targetSpeedScale = isPaused ? 0 : isStartled ? (actor.kind === 'livestock' ? (animalBehaviour === 'alert' ? 0.35 : animalBehaviour === 'fleeing' ? speciesFlight : 0.8) : 1.15) : animalBehaviour === 'recovering' ? 0.62 : edge > 0.88 ? 0.55 : speciesCruise;
  actor.gaitBlend = blendRuralGait(actor.gaitBlend ?? 0, targetSpeedScale, step);
  const speedScale = actor.gaitBlend;
  actor.gaitPhase = advanceRuralGaitPhase(actor.gaitPhase ?? actor.phase, speedScale, step);
  const velocityX = -Math.sin(actor.heading) * actor.speed * speedScale;
  const velocityZ = -Math.cos(actor.heading) * actor.speed * speedScale;
  let x = actor.x + velocityX * step;
  let z = actor.z + velocityZ * step;

  const nextX = (x - actor.anchorX) / Math.max(0.001, actor.radiusX);
  const nextZ = (z - actor.anchorZ) / Math.max(0.001, actor.radiusZ);
  if (nextX * nextX + nextZ * nextZ > 1) {
    actor.heading = Math.atan2(dx, dz);
    x = actor.x;
    z = actor.z;
  }

  actor.x = x;
  actor.z = z;
  actor.phase += step;
  actor.pauseRemaining = Math.max(0, actor.pauseRemaining - step);
  actor.startleRemaining = Math.max(0, actor.startleRemaining - step);
  const behaviour = isStartled ? 'startled' : isPaused ? 'grazing' : Math.abs(angle) > 0.65 ? 'turning' : 'walking';
  return { x, z, heading: actor.heading, speedScale, behaviour, impactSpeed: 0, gaitPhase: actor.gaitPhase, animalBehaviour: actor.kind === 'livestock' ? animalBehaviour : undefined };
}
