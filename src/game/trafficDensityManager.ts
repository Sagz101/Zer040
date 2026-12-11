import type { GraphicsPreset, TimeOfDay } from '../types/game';
import {
  CityDistrictId,
  computeDistrictTrafficBudget,
  DEFAULT_CLOCK_HOURS_BY_TIME,
  DistrictTrafficProfile,
  EVENING_RUSH_END_HOUR,
  EVENING_RUSH_START_HOUR,
  isMajorRoadTier,
  MORNING_RUSH_END_HOUR,
  MORNING_RUSH_START_HOUR,
  resolveTrafficTimePeriod,
  RoadTier,
  TrafficTimePeriod,
} from './cityNetwork';
import type { TrafficCorridorId } from './districtLife';

export type { TrafficTimePeriod } from './cityNetwork';
export {
  EVENING_RUSH_END_HOUR,
  EVENING_RUSH_START_HOUR,
  isMajorRoadTier,
  MORNING_RUSH_END_HOUR,
  MORNING_RUSH_START_HOUR,
  resolveTrafficTimePeriod,
} from './cityNetwork';

export interface TimeOfDayDensitySnapshot {
  period: TrafficTimePeriod;
  periodLabelEn: string;
  periodLabelNy: string;
  clockMinutes: number;
  clockHour: number;
  formattedTime: string;
  rushIntensity: number; // 0..1 smooth peak across morning/evening rush
  isRushHour: boolean;
  roadTier: RoadTier;
  isMajorRoad: boolean;
  densityMultiplier: number;
  spawnRateMultiplier: number;
  speedScaleMultiplier: number;
  rebalanceIntervalSec: number;
  maxSpawnsPerCycle: number;
  targetCount: number;
  profile: DistrictTrafficProfile;
}

export function normalizeClockMinutes(minutes: number): number {
  const m = minutes % 1440;
  return m < 0 ? m + 1440 : m;
}

export function formatClockTime(clockMinutes: number): string {
  const norm = Math.floor(normalizeClockMinutes(clockMinutes));
  const hh = Math.floor(norm / 60)
    .toString()
    .padStart(2, '0');
  const mm = (norm % 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

const MAJOR_CORRIDOR_SET: ReadonlySet<TrafficCorridorId> = new Set<TrafficCorridorId>([
  'main',
  'westRail',
  'eastbank',
  'westOuter',
  'westOuterFar',
  'eastCapital',
  'eastCapitalOuter',
  'southM1',
  'southBypass',
  'southOuterRing',
  'southgate458',
  'westCross260',
  'eastCross260',
  'northRing',
]);

export function isMajorTrafficCorridor(corridor: TrafficCorridorId): boolean {
  return MAJOR_CORRIDOR_SET.has(corridor);
}

/**
 * Evaluates time-of-day traffic density, major-road spawn-rate multipliers,
 * speed scaling, and rebalance cadence for a given district & clock hour.
 */
export function evaluateTimeOfDayTrafficDensity(params: {
  districtId: CityDistrictId;
  preset: GraphicsPreset;
  timeOfDay: TimeOfDay;
  clockHour?: number;
  slowerHazards?: boolean;
  poolCapacity?: number;
}): TimeOfDayDensitySnapshot {
  const {
    districtId,
    preset,
    timeOfDay,
    clockHour,
    slowerHazards = false,
    poolCapacity = 42,
  } = params;

  const budget = computeDistrictTrafficBudget(
    districtId,
    preset,
    timeOfDay,
    slowerHazards,
    poolCapacity,
    clockHour,
  );
  const clockMinutes = normalizeClockMinutes(budget.clockHour * 60);

  // Faster spawn cadence & batch spawns on major roads during morning/evening rush hours
  const rebalanceIntervalSec =
    budget.isRushHour && budget.isMajorRoad
      ? Number((0.75 - 0.37 * budget.rushIntensity).toFixed(3))
      : budget.period === 'nightQuiet'
        ? 1.05
        : 0.75;

  const maxSpawnsPerCycle =
    budget.isRushHour && budget.isMajorRoad
      ? budget.rushIntensity >= 0.75
        ? 4
        : 3
      : budget.isRushHour
        ? 2
        : 1;

  return {
    period: budget.period,
    periodLabelEn: budget.periodLabelEn,
    periodLabelNy: budget.periodLabelNy,
    clockMinutes,
    clockHour: budget.clockHour,
    formattedTime: formatClockTime(clockMinutes),
    rushIntensity: budget.rushIntensity,
    isRushHour: budget.isRushHour,
    roadTier: budget.roadTier,
    isMajorRoad: budget.isMajorRoad,
    densityMultiplier: budget.densityMultiplier,
    spawnRateMultiplier: budget.spawnRateMultiplier,
    speedScaleMultiplier: budget.speedScaleMultiplier,
    rebalanceIntervalSec,
    maxSpawnsPerCycle,
    targetCount: budget.targetCount,
    profile: budget.profile,
  };
}

const CYCLE_PRESETS: ReadonlyArray<{
  timeOfDay: TimeOfDay;
  clockMinutes: number;
}> = [
  { timeOfDay: 'day', clockMinutes: 12 * 60 + 30 }, // 12:30 Midday
  { timeOfDay: 'dawn', clockMinutes: 17 * 60 + 45 }, // 17:45 Evening Rush (amber dusk light)
  { timeOfDay: 'night', clockMinutes: 23 * 60 }, // 23:00 Night Quiet
  { timeOfDay: 'dawn', clockMinutes: 7 * 60 + 45 }, // 07:45 Morning Rush (golden dawn light)
];

/**
 * Stateful runtime manager tracking the 24-hour game clock and producing
 * deterministic Time-of-Day traffic density & spawn-rate schedules.
 */
export class TimeOfDayDensityManager {
  private clockMinutes: number;
  private autoAdvance: boolean;
  private minutesPerRealSecond: number;
  private cycleIndex = 0;

  constructor(
    initialTimeOfDay: TimeOfDay = 'day',
    autoAdvance = true,
    minutesPerRealSecond = 0.45,
  ) {
    this.clockMinutes = DEFAULT_CLOCK_HOURS_BY_TIME[initialTimeOfDay] * 60;
    this.autoAdvance = autoAdvance;
    this.minutesPerRealSecond = minutesPerRealSecond;
    this.cycleIndex = initialTimeOfDay === 'day' ? 0 : initialTimeOfDay === 'night' ? 2 : 3;
  }

  public syncToTimeOfDay(timeOfDay: TimeOfDay, clockHourOverride?: number): void {
    if (clockHourOverride !== undefined) {
      this.clockMinutes = normalizeClockMinutes(clockHourOverride * 60);
    } else {
      this.clockMinutes = DEFAULT_CLOCK_HOURS_BY_TIME[timeOfDay] * 60;
    }
    this.cycleIndex = timeOfDay === 'day' ? 0 : timeOfDay === 'night' ? 2 : 3;
  }

  public setClockHour(hour: number): void {
    this.clockMinutes = normalizeClockMinutes(hour * 60);
  }

  public setAutoAdvance(enabled: boolean): void {
    this.autoAdvance = enabled;
  }

  public getClockMinutes(): number {
    return this.clockMinutes;
  }

  public getClockHour(): number {
    return this.clockMinutes / 60;
  }

  /**
   * Cycles cleanly through Midday (12:30) -> Evening Rush (17:45) -> Night (23:00) -> Morning Rush (07:45).
   * Returns the matching coarse TimeOfDay lighting key so atmosphere & rush-hour traffic stay in sync.
   */
  public cycleToNextWindow(): { timeOfDay: TimeOfDay; clockHour: number } {
    this.cycleIndex = (this.cycleIndex + 1) % CYCLE_PRESETS.length;
    const preset = CYCLE_PRESETS[this.cycleIndex];
    this.clockMinutes = preset.clockMinutes;
    return {
      timeOfDay: preset.timeOfDay,
      clockHour: preset.clockMinutes / 60,
    };
  }

  /**
   * Advances the 24-hour clock during active gameplay and returns the lighting TimeOfDay
   * bucket corresponding to the current hour.
   */
  public step(dt: number, activeGameplay: boolean): TimeOfDay | null {
    if (!this.autoAdvance || !activeGameplay) return null;
    const safeDt = Math.min(0.1, Math.max(0, dt));
    this.clockMinutes = normalizeClockMinutes(
      this.clockMinutes + safeDt * this.minutesPerRealSecond,
    );
    const h = this.clockMinutes / 60;
    if (h >= 19.5 || h < 5.5) return 'night';
    if ((h >= 5.5 && h < 9.25) || (h >= 16.5 && h < 19.5)) return 'dawn';
    return 'day';
  }

  public evaluate(
    districtId: CityDistrictId,
    preset: GraphicsPreset,
    timeOfDay: TimeOfDay,
    slowerHazards = false,
    poolCapacity = 42,
  ): TimeOfDayDensitySnapshot {
    return evaluateTimeOfDayTrafficDensity({
      districtId,
      preset,
      timeOfDay,
      clockHour: this.getClockHour(),
      slowerHazards,
      poolCapacity,
    });
  }
}
