export interface TrafficRecoveryState {
  blockedSeconds: number;
  retryCooldownSeconds: number;
  attempts: number;
}

export interface TrafficRecoveryInput {
  dt: number;
  obstructionAhead: boolean;
  madeProgress: boolean;
}

export interface TrafficRecoveryResult {
  state: TrafficRecoveryState;
  shouldReplan: boolean;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/**
 * Debounces transient traffic queues and triggers a route recovery only when an
 * obstruction has held an actor nearly stationary for a sustained interval.
 * A retry cooldown prevents repeated impossible manoeuvres and route churn.
 */
export function stepTrafficRecovery(
  previous: TrafficRecoveryState | undefined,
  input: TrafficRecoveryInput,
  blockedThresholdSeconds = 2.4,
  retryCooldownSeconds = 7.5,
): TrafficRecoveryResult {
  const state: TrafficRecoveryState = previous
    ? { ...previous }
    : { blockedSeconds: 0, retryCooldownSeconds: 0, attempts: 0 };
  const dt = clamp(input.dt, 0, 0.1);
  state.retryCooldownSeconds = Math.max(0, state.retryCooldownSeconds - dt);

  if (!input.obstructionAhead || input.madeProgress) {
    state.blockedSeconds = 0;
    if (!input.obstructionAhead) state.attempts = 0;
    return { state, shouldReplan: false };
  }

  state.blockedSeconds = Math.min(blockedThresholdSeconds, state.blockedSeconds + dt);
  if (state.blockedSeconds < blockedThresholdSeconds || state.retryCooldownSeconds > 0) {
    return { state, shouldReplan: false };
  }

  state.blockedSeconds = 0;
  state.retryCooldownSeconds = retryCooldownSeconds;
  state.attempts++;
  return { state, shouldReplan: true };
}
