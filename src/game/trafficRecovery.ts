export interface TrafficRecoveryState {
  blockedSeconds: number;
  retryCooldownSeconds: number;
  attempts: number;
  /** Remaining time in a low-speed, corridor-aligned reverse escape. */
  reverseSecondsRemaining: number;
}

export interface TrafficRecoveryInput {
  dt: number;
  obstructionAhead: boolean;
  madeProgress: boolean;
  rearClear?: boolean;
  /** Distinguishes a carriageway-wide/static blockage from a single blocked lane. */
  roadClosureRecommended?: boolean;
}

export interface TrafficRecoveryResult {
  state: TrafficRecoveryState;
  shouldReplan: boolean;
  shouldReverse: boolean;
  /** True only when the obstruction warrants closing a mapped road edge. */
  shouldCloseRoad: boolean;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/**
 * Debounces transient queues. A persistent obstruction can request a graph replan
 * and, only when the rear swept path is clear, a brief reverse to create manoeuvring room.
 */
export function stepTrafficRecovery(
  previous: TrafficRecoveryState | undefined,
  input: TrafficRecoveryInput,
  blockedThresholdSeconds = 2.4,
  retryCooldownSeconds = 7.5,
): TrafficRecoveryResult {
  const state: TrafficRecoveryState = previous
    ? { ...previous }
    : { blockedSeconds: 0, retryCooldownSeconds: 0, attempts: 0, reverseSecondsRemaining: 0 };
  const dt = clamp(input.dt, 0, 0.1);
  state.retryCooldownSeconds = Math.max(0, state.retryCooldownSeconds - dt);

  if (!input.obstructionAhead || input.madeProgress) {
    state.blockedSeconds = 0;
    if (!input.obstructionAhead) state.attempts = 0;
    return { state, shouldReplan: false, shouldReverse: false, shouldCloseRoad: false };
  }

  state.blockedSeconds = Math.min(blockedThresholdSeconds, state.blockedSeconds + dt);
  if (state.blockedSeconds < blockedThresholdSeconds || state.retryCooldownSeconds > 0) {
    return { state, shouldReplan: false, shouldReverse: false, shouldCloseRoad: false };
  }

  state.blockedSeconds = 0;
  state.retryCooldownSeconds = retryCooldownSeconds;
  state.attempts++;
  const shouldReverse = input.rearClear === true;
  state.reverseSecondsRemaining = shouldReverse ? 1.1 : 0;
  return { state, shouldReplan: true, shouldReverse, shouldCloseRoad: input.roadClosureRecommended === true };
}

/** Advances the reverse window and cancels it immediately if the rear path becomes occupied. */
export function advanceTrafficReverse(
  previous: TrafficRecoveryState | undefined,
  dt: number,
  rearPathClear: boolean,
): { state: TrafficRecoveryState; reversing: boolean } {
  const state: TrafficRecoveryState = previous
    ? { ...previous }
    : { blockedSeconds: 0, retryCooldownSeconds: 0, attempts: 0, reverseSecondsRemaining: 0 };
  if (state.reverseSecondsRemaining <= 0) return { state, reversing: false };
  if (!rearPathClear) {
    state.reverseSecondsRemaining = 0;
    return { state, reversing: false };
  }
  state.reverseSecondsRemaining = Math.max(0, state.reverseSecondsRemaining - clamp(dt, 0, 0.1));
  return { state, reversing: state.reverseSecondsRemaining > 0 };
}
