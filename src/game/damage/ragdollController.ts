import { CRASH_DAMAGE_CONFIG } from './crashDamageConfig';
import type { DamageableEntity } from './damageable';
import {
  createFallTrackState,
  sampleSurfaceNormal,
  stepVerticalFallAndSurface,
  type FallTrackState,
  type SurfaceHeightSampler,
} from './fallDetector';
import type { PlayerCharacterRig } from '../characterRig';

export interface RagdollActorState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitch: number;
  yaw: number;
  roll: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  elapsedSec: number;
  settledSec: number;
  fallState: FallTrackState;
}

export function createRagdollState(): RagdollActorState {
  return {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
    angVelX: 0,
    angVelY: 0,
    angVelZ: 0,
    elapsedSec: 0,
    settledSec: 0,
    fallState: createFallTrackState(0),
  };
}

/**
 * Launches a ragdoll carrying the source vehicle/entity velocity plus upward & spin impulse.
 */
export function launchRagdollFromImpact(
  ragdoll: RagdollActorState,
  x: number,
  y: number,
  z: number,
  heading: number,
  vx: number,
  vy: number,
  vz: number,
  lateralImpulse = 0,
): void {
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);

  ragdoll.active = true;
  ragdoll.x = x;
  ragdoll.y = y + 0.85;
  ragdoll.z = z;
  ragdoll.vx = vx + rightX * lateralImpulse;
  ragdoll.vy = Math.max(CRASH_DAMAGE_CONFIG.occupants.ejectUpwardSpeedMs, vy + CRASH_DAMAGE_CONFIG.occupants.ejectUpwardSpeedMs);
  ragdoll.vz = vz + rightZ * lateralImpulse;
  ragdoll.pitch = 0.25;
  ragdoll.yaw = heading;
  ragdoll.roll = 0.2;
  ragdoll.angVelX = 5.4;
  ragdoll.angVelY = 2.6;
  ragdoll.angVelZ = 4.1;
  ragdoll.elapsedSec = 0;
  ragdoll.settledSec = 0;
  ragdoll.fallState = {
    grounded: false,
    airborne: true,
    vy: ragdoll.vy,
    leaveGroundY: ragdoll.y,
    peakY: ragdoll.y,
    airTimeSec: 0,
    lastFallDropM: 0,
    lastLandingImpactSpeedMs: 0,
    killZoneTriggered: false,
  };
}

/**
 * Advances a tumbling ragdoll using swept ground detection and feeds landing impacts
 * back into its DamageableEntity component.
 */
export function stepRagdollPhysics(
  ragdoll: RagdollActorState,
  damageable: DamageableEntity,
  dt: number,
  sampleSurfaceY: SurfaceHeightSampler,
): { landed: boolean; settled: boolean; hitKillZone: boolean } {
  if (!ragdoll.active) {
    return { landed: false, settled: false, hitKillZone: false };
  }

  const safeDt = Math.max(0.001, Math.min(0.08, dt));
  ragdoll.elapsedSec += safeDt;

  const prevX = ragdoll.x;
  const prevY = ragdoll.y;
  const prevZ = ragdoll.z;

  const airDrag = Math.exp(-CRASH_DAMAGE_CONFIG.ragdoll.airDrag * safeDt);
  ragdoll.vx *= airDrag;
  ragdoll.vz *= airDrag;

  const nextX = prevX + ragdoll.vx * safeDt;
  const nextZ = prevZ + ragdoll.vz * safeDt;

  ragdoll.fallState.vy = ragdoll.vy;
  const fallRes = stepVerticalFallAndSurface({
    dt: safeDt,
    prevX,
    prevY,
    prevZ,
    nextX,
    nextZ,
    vx: ragdoll.vx,
    vz: ragdoll.vz,
    fallState: ragdoll.fallState,
    damageable,
    sampleSurfaceY,
  });

  ragdoll.x = nextX;
  ragdoll.z = nextZ;
  ragdoll.y = fallRes.y;
  ragdoll.vy = ragdoll.fallState.vy;

  if (fallRes.hitKillZone) {
    return { landed: false, settled: true, hitKillZone: true };
  }

  let bounced = false;
  if (fallRes.landed) {
    const impactVert = Math.abs(fallRes.impactSpeedMs);
    if (impactVert > 4.5 && !damageable.isDestroyed) {
      const normal = sampleSurfaceNormal(ragdoll.x, ragdoll.z, ragdoll.y, sampleSurfaceY);
      ragdoll.vy = impactVert * CRASH_DAMAGE_CONFIG.ragdoll.bounceRestitution;
      ragdoll.vx = ragdoll.vx * CRASH_DAMAGE_CONFIG.ragdoll.groundFriction + normal.x * 2.5;
      ragdoll.vz = ragdoll.vz * CRASH_DAMAGE_CONFIG.ragdoll.groundFriction + normal.z * 2.5;
      ragdoll.fallState.grounded = false;
      ragdoll.fallState.airborne = true;
      ragdoll.fallState.vy = ragdoll.vy;
      ragdoll.fallState.leaveGroundY = ragdoll.y;
      ragdoll.fallState.peakY = ragdoll.y;
      bounced = true;
    } else {
      ragdoll.vx *= CRASH_DAMAGE_CONFIG.ragdoll.groundFriction;
      ragdoll.vz *= CRASH_DAMAGE_CONFIG.ragdoll.groundFriction;
      ragdoll.vy = 0;
    }
  } else if (ragdoll.fallState.grounded) {
    const damp = Math.exp(-5.5 * safeDt);
    ragdoll.vx *= damp;
    ragdoll.vz *= damp;
    ragdoll.angVelX *= CRASH_DAMAGE_CONFIG.ragdoll.spinDamping;
    ragdoll.angVelY *= CRASH_DAMAGE_CONFIG.ragdoll.spinDamping;
    ragdoll.angVelZ *= CRASH_DAMAGE_CONFIG.ragdoll.spinDamping;
    // Settle onto ground plane
    ragdoll.pitch += (Math.PI * 0.48 - ragdoll.pitch) * Math.min(1, safeDt * 7);
    ragdoll.roll += (0 - ragdoll.roll) * Math.min(1, safeDt * 7);
  }

  if (!ragdoll.fallState.grounded || bounced) {
    ragdoll.pitch += ragdoll.angVelX * safeDt;
    ragdoll.yaw += ragdoll.angVelY * safeDt;
    ragdoll.roll += ragdoll.angVelZ * safeDt;
  }

  const speedHoriz = Math.hypot(ragdoll.vx, ragdoll.vz);
  if (ragdoll.fallState.grounded && speedHoriz < 0.75) {
    ragdoll.settledSec += safeDt;
  } else {
    ragdoll.settledSec = 0;
  }

  const settled = ragdoll.settledSec >= CRASH_DAMAGE_CONFIG.ragdoll.stumbleDurationSec;
  return { landed: fallRes.landed, settled, hitKillZone: false };
}

/**
 * Applies a splayed ragdoll or stumble limb pose onto an articulated PlayerCharacterRig.
 */
export function poseRagdollCharacterRig(
  rig: PlayerCharacterRig,
  ragdoll: RagdollActorState,
  elapsedSec: number,
): void {
  if (rig.shadowDisc) {
    rig.shadowDisc.visible = false;
  }
  const flail = ragdoll.fallState.airborne ? Math.sin(elapsedSec * 14) * 0.45 : 0.15;
  rig.root.position.set(ragdoll.x, ragdoll.y + (ragdoll.fallState.grounded ? 0.22 : 0), ragdoll.z);
  rig.root.rotation.order = 'YXZ';
  rig.root.rotation.set(ragdoll.pitch, ragdoll.yaw, ragdoll.roll);
  rig.armLPivot.rotation.set(-0.6 + flail, 0, 1.15);
  rig.armRPivot.rotation.set(-0.4 - flail, 0, -1.25);
  rig.legLPivot.rotation.set(0.45 - flail * 0.6, 0, 0.22);
  rig.legRPivot.rotation.set(-0.35 + flail * 0.6, 0, -0.22);
  rig.headGroup.rotation.set(0.28, flail * 0.35, 0);
}
