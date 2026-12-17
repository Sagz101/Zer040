/**
 * Bounded fixed-step simulation scheduler.
 *
 * Keeps simulation time independent of render cadence while limiting catch-up
 * work after a slow frame. The callback returns true when the caller needs to
 * stop the current batch (for example, pause or hit-stop).
 */
export interface FixedStepAdvanceResult {
  accumulator: number;
  steps: number;
  interpolationAlpha: number;
  stopped: boolean;
}

export function advanceFixedSteps(
  accumulator: number,
  frameDelta: number,
  fixedDelta: number,
  maxSteps: number,
  step: (fixedDelta: number) => boolean | void,
): FixedStepAdvanceResult {
  if (
    !Number.isFinite(accumulator) ||
    !Number.isFinite(frameDelta) ||
    !Number.isFinite(fixedDelta) ||
    !Number.isFinite(maxSteps) ||
    fixedDelta <= 0 ||
    maxSteps < 1
  ) {
    return { accumulator: 0, steps: 0, interpolationAlpha: 1, stopped: false };
  }

  const stepLimit = Math.max(1, Math.floor(maxSteps));
  const safeAccumulator = Math.max(0, accumulator);
  const safeFrameDelta = Math.max(0, frameDelta);
  let remaining = Math.min(safeAccumulator + safeFrameDelta, fixedDelta * stepLimit);
  let steps = 0;
  let stopped = false;

  while (remaining >= fixedDelta && steps < stepLimit) {
    const stopAfterStep = step(fixedDelta) === true;
    remaining = Math.max(0, remaining - fixedDelta);
    steps += 1;

    if (stopAfterStep) {
      remaining = 0;
      stopped = true;
      break;
    }
  }

  return {
    accumulator: remaining,
    steps,
    interpolationAlpha: stopped
      ? 1
      : Math.min(1, Math.max(0, remaining / fixedDelta)),
    stopped,
  };
}
