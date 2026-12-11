import { DynamicWeatherEvent, TimeOfDay, WeatherMode } from '../types/game';
import { CityDistrictId } from './cityNetwork';
import { GAME_CONFIG } from './gameConfig';

export interface WeatherEventSpec {
  id: DynamicWeatherEvent;
  labelEn: string;
  labelNy: string;
  minDurationSec: number;
  maxDurationSec: number;
  windMultiplier: number;
  baseWindMs: number;
  fogDensityBoost: number;
  fogTintDay: number;
  fogTintDawn: number;
  fogTintNight: number;
  sunIntensityScale: number;
  hemiIntensityScale: number;
  heatHazeStrength: number;
  bloomBoost: number;
  warmthShift: number;
  drivingGripScale: number;
  radioHintEn: string;
  radioHintNy: string;
}

export const WEATHER_EVENT_SPECS: Record<DynamicWeatherEvent, WeatherEventSpec> = {
  none: {
    id: 'none',
    labelEn: 'Calm',
    labelNy: 'Bata',
    minDurationSec: 0,
    maxDurationSec: 0,
    windMultiplier: 1.0,
    baseWindMs: 2.2,
    fogDensityBoost: 0,
    fogTintDay: 0xdcc39b,
    fogTintDawn: 0xe4a782,
    fogTintNight: 0x101c28,
    sunIntensityScale: 1.0,
    hemiIntensityScale: 1.0,
    heatHazeStrength: 0,
    bloomBoost: 0,
    warmthShift: 0,
    drivingGripScale: 1.0,
    radioHintEn: '',
    radioHintNy: '',
  },
  lakeBreeze: {
    id: 'lakeBreeze',
    labelEn: 'Lake Breeze',
    labelNy: 'Mphepo ya Nyanja',
    minDurationSec: 24,
    maxDurationSec: 36,
    windMultiplier: 1.85,
    baseWindMs: 9.6,
    fogDensityBoost: -0.00025,
    fogTintDay: 0xc8dced,
    fogTintDawn: 0xdcb498,
    fogTintNight: 0x112030,
    sunIntensityScale: 1.05,
    hemiIntensityScale: 1.08,
    heatHazeStrength: 0,
    bloomBoost: 0.01,
    warmthShift: -0.015,
    drivingGripScale: GAME_CONFIG.weather.lakeBreezeDrivingGripScale,
    radioHintEn: 'Fresh Lake Malawi crosswinds rising across the corridor — mind your steering and air drift.',
    radioHintNy: 'Mphepo ya Nyanja ikukulira pamsewu — samalani chiwongolero ndi ndege.',
  },
  highlandMist: {
    id: 'highlandMist',
    labelEn: 'Highland Mist',
    labelNy: 'Nkhungu ya M’mapiri',
    minDurationSec: 26,
    maxDurationSec: 38,
    windMultiplier: 0.65,
    baseWindMs: 1.6,
    fogDensityBoost: 0.0046,
    fogTintDay: 0xcbd2d6,
    fogTintDawn: 0xc8bdc0,
    fogTintNight: 0x182532,
    sunIntensityScale: 0.72,
    hemiIntensityScale: 0.88,
    heatHazeStrength: 0,
    bloomBoost: 0.05,
    warmthShift: -0.025,
    drivingGripScale: GAME_CONFIG.weather.highlandMistDrivingGripScale,
    radioHintEn: 'Highland mist rolling into the basin — visibility is down and patrols are pulling in closer.',
    radioHintNy: 'Nkhungu ikugwa m’dera lino — kuona kwachepa ndipo apolisi akuyandikira.',
  },
  heatHaze: {
    id: 'heatHaze',
    labelEn: 'Heat Haze',
    labelNy: 'Chifundira cha Dzuwa',
    minDurationSec: 22,
    maxDurationSec: 34,
    windMultiplier: 0.85,
    baseWindMs: 2.6,
    fogDensityBoost: 0.00065,
    fogTintDay: 0xe6c48c,
    fogTintDawn: 0xebb07e,
    fogTintNight: 0x101c28,
    sunIntensityScale: 1.14,
    hemiIntensityScale: 1.06,
    heatHazeStrength: 1.0,
    bloomBoost: 0.085,
    warmthShift: 0.055,
    drivingGripScale: GAME_CONFIG.weather.heatHazeDrivingGripScale,
    radioHintEn: 'Midday tarmac heat haze shimmering across Lilongwe — clean grip, watch distant traffic.',
    radioHintNy: 'Dzuwa likupanga chifundira pamsewu — kugwira kwa matayala kuli bwino.',
  },
};

export const DYNAMIC_WEATHER_CYCLE_ORDER: DynamicWeatherEvent[] = [
  'none',
  'lakeBreeze',
  'highlandMist',
  'heatHaze',
];

export function isWeatherEventCompatible(
  event: DynamicWeatherEvent,
  weather: WeatherMode,
  timeOfDay: TimeOfDay,
): boolean {
  if (event === 'none') return true;
  if (event === 'heatHaze') {
    return weather === 'clear' && timeOfDay === 'day';
  }
  if (event === 'highlandMist') {
    return weather === 'fog' || weather === 'rain' || timeOfDay === 'dawn' || timeOfDay === 'night';
  }
  if (event === 'lakeBreeze') {
    return weather !== 'fog';
  }
  return true;
}

export function selectNextWeatherEvent(
  weather: WeatherMode,
  timeOfDay: TimeOfDay,
  districtId: CityDistrictId,
  lastEvent: DynamicWeatherEvent,
  rollFn: () => number = Math.random,
): DynamicWeatherEvent {
  if (weather === 'fog') {
    return 'highlandMist';
  }

  const weights: Array<{ id: DynamicWeatherEvent; w: number }> = [];
  const coastalWindDistrict =
    districtId === 'eastbank' || districtId === 'northernGateway' || districtId === 'chisamba';
  const urbanAsphaltDistrict =
    districtId === 'oldTown' || districtId === 'capitalCentre' || districtId === 'westRail';

  if (isWeatherEventCompatible('lakeBreeze', weather, timeOfDay)) {
    let w = coastalWindDistrict ? 1.55 : 1.05;
    if (weather === 'rain') w *= 1.35;
    if (lastEvent === 'lakeBreeze') w *= 0.35;
    weights.push({ id: 'lakeBreeze', w });
  }

  // Highland mist can also sweep across northern/eastbank river basins on clear mornings or anytime dawn/night
  const mistAllowed =
    isWeatherEventCompatible('highlandMist', weather, timeOfDay) ||
    (weather === 'clear' && (districtId === 'northernGateway' || districtId === 'chisamba' || districtId === 'eastbank'));
  if (mistAllowed) {
    let w = timeOfDay === 'dawn' ? 1.65 : timeOfDay === 'night' ? 1.35 : 0.65;
    if (districtId === 'chisamba' || districtId === 'northernGateway' || districtId === 'eastbank') {
      w *= 1.3;
    }
    if (lastEvent === 'highlandMist') w *= 0.35;
    weights.push({ id: 'highlandMist', w });
  }

  if (isWeatherEventCompatible('heatHaze', weather, timeOfDay)) {
    let w = urbanAsphaltDistrict ? 1.6 : 1.15;
    if (lastEvent === 'heatHaze') w *= 0.35;
    weights.push({ id: 'heatHaze', w });
  }

  if (weights.length === 0) return 'lakeBreeze';
  const total = weights.reduce((acc, item) => acc + item.w, 0);
  let r = Math.max(0, Math.min(0.999999, rollFn())) * total;
  for (const item of weights) {
    r -= item.w;
    if (r <= 0) return item.id;
  }
  return weights[weights.length - 1].id;
}

export interface WeatherVisualModifiers {
  activeEvent: DynamicWeatherEvent;
  targetEvent: DynamicWeatherEvent;
  intensity: number;
  fogDensityDelta: number;
  fogTintTargetHex: number;
  sunIntensityScale: number;
  hemiIntensityScale: number;
  heatHazeStrength: number;
  bloomBoost: number;
  warmthShift: number;
  windMultiplier: number;
  windSpeedMs: number;
  drivingGripScale: number;
  visibilityFactor: number;
}

export interface WeatherStepContext {
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  districtId: CityDistrictId;
  reducedMotion: boolean;
  activeGameplay: boolean;
}

export interface WeatherStepResult extends WeatherVisualModifiers {
  eventChanged: boolean;
  previousEvent: DynamicWeatherEvent;
  breezeDirRad: number;
}

export class DynamicWeatherController {
  private activeEvent: DynamicWeatherEvent = 'none';
  private targetEvent: DynamicWeatherEvent = 'none';
  private lastTriggeredEvent: DynamicWeatherEvent = 'none';
  private intensity = 0;
  private eventRemainingSec = 0;
  private cooldownSec = 16;
  private windPhase = 0;
  private breezeDirRad = Math.PI * 0.32; // ENE trade wind from Lake Malawi
  private rollFn: () => number;

  constructor(rollFn: () => number = Math.random) {
    this.rollFn = rollFn;
  }

  public reset(weather: WeatherMode, timeOfDay: TimeOfDay): void {
    this.activeEvent = 'none';
    this.targetEvent = 'none';
    this.lastTriggeredEvent = 'none';
    this.intensity = 0;
    this.eventRemainingSec = 0;
    this.cooldownSec = 15 + this.rollFn() * 7;
    this.windPhase = 0;
    if (weather === 'fog') {
      this.onAtmosphereChanged(weather, timeOfDay, true);
    }
  }

  public onAtmosphereChanged(weather: WeatherMode, timeOfDay: TimeOfDay, instant = false): void {
    if (weather === 'fog') {
      this.targetEvent = 'highlandMist';
      this.activeEvent = 'highlandMist';
      this.lastTriggeredEvent = 'highlandMist';
      this.eventRemainingSec = 34;
      this.intensity = instant ? 1 : Math.max(this.intensity, 0.35);
      return;
    }

    if (
      this.targetEvent === 'highlandMist' &&
      !isWeatherEventCompatible('highlandMist', weather, timeOfDay)
    ) {
      this.targetEvent = 'none';
      this.eventRemainingSec = 0;
      if (instant) {
        this.activeEvent = 'none';
        this.intensity = 0;
      }
      return;
    }

    if (this.targetEvent !== 'none' && !isWeatherEventCompatible(this.targetEvent, weather, timeOfDay)) {
      this.targetEvent = 'none';
      this.eventRemainingSec = 0;
      if (instant) {
        this.activeEvent = 'none';
        this.intensity = 0;
      }
    }
  }

  public triggerEvent(
    event: DynamicWeatherEvent,
    durationSec?: number,
    instant = false,
  ): void {
    if (event === 'none') {
      this.targetEvent = 'none';
      this.eventRemainingSec = 0;
      this.cooldownSec = 22;
      if (instant) {
        this.activeEvent = 'none';
        this.intensity = 0;
      }
      return;
    }
    const spec = WEATHER_EVENT_SPECS[event];
    const dur =
      durationSec ??
      spec.minDurationSec + this.rollFn() * Math.max(1, spec.maxDurationSec - spec.minDurationSec);
    this.targetEvent = event;
    this.activeEvent = event;
    this.lastTriggeredEvent = event;
    this.eventRemainingSec = dur;
    this.cooldownSec = 24;
    if (instant) {
      this.intensity = 1;
    } else if (this.intensity < 0.08) {
      this.intensity = 0.08;
    }
  }

  public update(dt: number, ctx: WeatherStepContext): WeatherStepResult {
    const safeDt = Math.min(0.1, Math.max(0, dt));
    const prevEvent = this.activeEvent;
    let eventChanged = false;

    this.windPhase += safeDt * (this.activeEvent === 'lakeBreeze' ? 0.95 : 0.38);

    // Fog atmosphere setting directly sustains Highland Mist
    if (ctx.weather === 'fog') {
      if (this.targetEvent !== 'highlandMist') {
        this.targetEvent = 'highlandMist';
        this.activeEvent = 'highlandMist';
        this.eventRemainingSec = 34;
        eventChanged = prevEvent !== 'highlandMist';
      }
    } else if (ctx.activeGameplay) {
      if (this.targetEvent !== 'none') {
        // Clear incompatible active event gracefully when atmosphere changes (e.g. night/rain)
        if (
          this.targetEvent === 'heatHaze' &&
          !isWeatherEventCompatible('heatHaze', ctx.weather, ctx.timeOfDay)
        ) {
          this.targetEvent = 'none';
          this.eventRemainingSec = 0;
        } else {
          this.eventRemainingSec -= safeDt;
          if (this.eventRemainingSec <= 0) {
            this.targetEvent = 'none';
            this.eventRemainingSec = 0;
            this.cooldownSec = 22 + this.rollFn() * 14;
          }
        }
      } else if (this.intensity <= 0.04) {
        this.cooldownSec -= safeDt;
        if (this.cooldownSec <= 0) {
          const next = selectNextWeatherEvent(
            ctx.weather,
            ctx.timeOfDay,
            ctx.districtId,
            this.lastTriggeredEvent,
            this.rollFn,
          );
          if (next !== 'none') {
            this.triggerEvent(next, undefined, false);
            eventChanged = true;
          } else {
            this.cooldownSec = 18;
          }
        }
      }
    }

    const desiredIntensity = this.targetEvent === 'none' ? 0 : 1;
    const lambda = this.targetEvent === 'none' ? 0.55 : 0.72;
    this.intensity = this.intensity + (desiredIntensity - this.intensity) * (1 - Math.exp(-lambda * safeDt));
    if (this.targetEvent === 'none' && this.intensity < 0.015) {
      this.intensity = 0;
      if (this.activeEvent !== 'none') {
        this.activeEvent = 'none';
        eventChanged = true;
      }
    }

    const mods = this.getVisualModifiers(ctx.weather, ctx.timeOfDay, ctx.reducedMotion);
    return {
      ...mods,
      eventChanged,
      previousEvent: prevEvent,
      breezeDirRad: this.breezeDirRad + Math.sin(this.windPhase * 0.5) * 0.22,
    };
  }

  public getVisualModifiers(
    weather: WeatherMode,
    timeOfDay: TimeOfDay,
    reducedMotion = false,
  ): WeatherVisualModifiers {
    const spec = WEATHER_EVENT_SPECS[this.activeEvent];
    const t = this.activeEvent === 'none' ? 0 : Math.max(0, Math.min(1, this.intensity));
    const baseWind = weather === 'rain' ? 5.6 : weather === 'fog' ? 1.5 : 2.3;
    const targetWind = spec.baseWindMs * (weather === 'rain' && this.activeEvent === 'lakeBreeze' ? 1.25 : 1.0);
    const windSpeedMs =
      baseWind + (targetWind - baseWind) * t + Math.sin(this.windPhase) * (0.45 + 1.45 * t * (this.activeEvent === 'lakeBreeze' ? 1 : 0.25));

    const fogTintTargetHex =
      timeOfDay === 'night'
        ? spec.fogTintNight
        : timeOfDay === 'dawn'
          ? spec.fogTintDawn
          : spec.fogTintDay;

    const fogDensityDelta = spec.fogDensityBoost * t;
    const visibilityFactor = Number(Math.max(0.25, Math.min(1.1, 1 - fogDensityDelta * 125)).toFixed(2));

    return {
      activeEvent: this.activeEvent,
      targetEvent: this.targetEvent,
      intensity: Number(t.toFixed(3)),
      fogDensityDelta,
      fogTintTargetHex,
      sunIntensityScale: 1 + (spec.sunIntensityScale - 1) * t,
      hemiIntensityScale: 1 + (spec.hemiIntensityScale - 1) * t,
      heatHazeStrength: reducedMotion ? 0 : spec.heatHazeStrength * t,
      bloomBoost: spec.bloomBoost * t,
      warmthShift: spec.warmthShift * t,
      windMultiplier: 1 + (spec.windMultiplier - 1) * t,
      windSpeedMs: Math.max(0.4, windSpeedMs),
      drivingGripScale: 1 + (spec.drivingGripScale - 1) * t,
      visibilityFactor,
    };
  }

  public getStateSnapshot(): {
    activeEvent: DynamicWeatherEvent;
    targetEvent: DynamicWeatherEvent;
    intensity: number;
    remainingSec: number;
    cooldownSec: number;
  } {
    return {
      activeEvent: this.activeEvent,
      targetEvent: this.targetEvent,
      intensity: this.intensity,
      remainingSec: Math.max(0, this.eventRemainingSec),
      cooldownSec: Math.max(0, this.cooldownSec),
    };
  }
}
