/**
 * Pure state machine for Bingu National Stadium (Malawi Scorchers vs Argentina).
 * Handles stealth entry during police pursuit, live match scoreboard progression,
 * search timeout countdown, and getaway escape window prompt.
 */

export const SCORCHERS_STADIUM_CENTER = { x: 745, z: 465 } as const;
export const SCORCHERS_STADIUM_HALF_W = 66;
export const SCORCHERS_STADIUM_HALF_L = 52;
export const STADIUM_SEARCH_TIMEOUT_SEC = 20;
export const STADIUM_EXIT_WINDOW_SEC = 22;

export type StadiumHidePhase = 'outside' | 'inside' | 'searching' | 'timeoutReady';

export interface StadiumMatchScore {
  malawiGoals: number;
  argentinaGoals: number;
  minute: number;
  lastGoalTeam: 'malawi' | 'argentina' | null;
  lastGoalTimerSec: number;
}

export interface StadiumHideState {
  phase: StadiumHidePhase;
  insideStadium: boolean;
  watchingMatch: boolean;
  searchRemainingSec: number;
  exitWindowSec: number;
  match: StadiumMatchScore;
  visitsCount: number;
  escapesCompleted: number;
}

export function createStadiumHideState(): StadiumHideState {
  return {
    phase: 'outside',
    insideStadium: false,
    watchingMatch: false,
    searchRemainingSec: 0,
    exitWindowSec: 0,
    match: {
      malawiGoals: 2,
      argentinaGoals: 1,
      minute: 62,
      lastGoalTeam: null,
      lastGoalTimerSec: 0,
    },
    visitsCount: 0,
    escapesCompleted: 0,
  };
}

export function isInsideScorchersStadium(x: number, z: number, insetM = 4): boolean {
  return (
    Math.abs(x - SCORCHERS_STADIUM_CENTER.x) < SCORCHERS_STADIUM_HALF_W - insetM &&
    Math.abs(z - SCORCHERS_STADIUM_CENTER.z) < SCORCHERS_STADIUM_HALF_L - insetM
  );
}

export interface StadiumStepResult {
  enteredStadium: boolean;
  exitedStadium: boolean;
  searchStarted: boolean;
  timeoutCompleted: boolean;
  goalScoredBy: 'malawi' | 'argentina' | null;
}

/**
 * Steps the stadium match clock, stealth hide countdown, and post-timeout getaway prompt.
 */
export function stepStadiumState(
  state: StadiumHideState,
  dt: number,
  playerX: number,
  playerZ: number,
  pursuitActive: boolean,
): StadiumStepResult {
  const safeDt = Math.max(0, Math.min(0.25, dt));
  const res: StadiumStepResult = {
    enteredStadium: false,
    exitedStadium: false,
    searchStarted: false,
    timeoutCompleted: false,
    goalScoredBy: null,
  };

  // Advance live match clock continuously (90' loop with lively drama)
  const prevMinFloor = Math.floor(state.match.minute);
  state.match.minute += safeDt * 0.45;
  if (state.match.minute >= 95) {
    state.match.minute = 1;
    state.match.malawiGoals = 0;
    state.match.argentinaGoals = 0;
    state.match.lastGoalTeam = null;
    state.match.lastGoalTimerSec = 0;
  }
  const newMinFloor = Math.floor(state.match.minute);
  if (state.match.lastGoalTimerSec > 0) {
    state.match.lastGoalTimerSec = Math.max(0, state.match.lastGoalTimerSec - safeDt);
  }
  if (newMinFloor !== prevMinFloor) {
    // Memorable Scorchers goals & competitive Argentina replies
    if (newMinFloor === 18 || newMinFloor === 54 || newMinFloor === 78) {
      state.match.malawiGoals += 1;
      state.match.lastGoalTeam = 'malawi';
      state.match.lastGoalTimerSec = 6.0;
      res.goalScoredBy = 'malawi';
    } else if (newMinFloor === 34 || newMinFloor === 71) {
      state.match.argentinaGoals += 1;
      state.match.lastGoalTeam = 'argentina';
      state.match.lastGoalTimerSec = 6.0;
      res.goalScoredBy = 'argentina';
    }
  }

  const nowInside = isInsideScorchersStadium(playerX, playerZ);
  if (nowInside && !state.insideStadium) {
    state.insideStadium = true;
    state.visitsCount += 1;
    res.enteredStadium = true;
    if (pursuitActive) {
      state.phase = 'searching';
      state.searchRemainingSec = STADIUM_SEARCH_TIMEOUT_SEC;
      res.searchStarted = true;
    } else {
      state.phase = 'inside';
    }
  } else if (!nowInside && state.insideStadium) {
    state.insideStadium = false;
    state.watchingMatch = false;
    res.exitedStadium = true;
    if (state.phase === 'searching') {
      // Left early before timeout completed
      state.searchRemainingSec = 0;
      state.phase = 'outside';
    } else if (state.phase === 'inside') {
      state.phase = 'outside';
    }
    // Note: keep timeoutReady + exitWindowSec briefly so the player can run to a getaway car outside!
  }

  if (state.insideStadium) {
    if (pursuitActive && state.phase !== 'searching' && state.phase !== 'timeoutReady') {
      state.phase = 'searching';
      state.searchRemainingSec = STADIUM_SEARCH_TIMEOUT_SEC;
      res.searchStarted = true;
    }

    if (state.phase === 'searching') {
      state.searchRemainingSec = Math.max(0, state.searchRemainingSec - safeDt);
      if (state.searchRemainingSec <= 0) {
        state.phase = 'timeoutReady';
        state.exitWindowSec = STADIUM_EXIT_WINDOW_SEC;
        state.escapesCompleted += 1;
        res.timeoutCompleted = true;
      }
    }
  }

  if (state.phase === 'timeoutReady') {
    state.exitWindowSec = Math.max(0, state.exitWindowSec - safeDt);
    if (state.exitWindowSec <= 0) {
      state.phase = state.insideStadium ? 'inside' : 'outside';
    }
  }

  return res;
}
