import { CareerLevelId, TimeOfDay, WeatherMode } from '../types/game';

export interface ChallengeSpec {
  id: string;
  kind: 'daily' | 'weekly';
  dateKey: string;
  titleEn: string;
  titleNy: string;
  descEn: string;
  descNy: string;
  level: CareerLevelId;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  requireNoPursuit: boolean;
  minRings: number;
  targetTimeSec: number;
  rewardMk: number;
}

const DAILY_TEMPLATES: Omit<ChallengeSpec, 'kind' | 'dateKey'>[] = [
  {
    id: 'daily_clean_market',
    titleEn: 'Dawn Courier · Clean Capital',
    titleNy: 'Ulendo wa M’mawa',
    descEn: 'Clear Chapter 1 at Dawn with 0 pursuits and 4+ driving rings.',
    descNy: 'Malizani Mutu 1 m’mawa popanda polisi ndi zingwe 4+.',
    level: 1,
    weather: 'clear',
    timeOfDay: 'dawn',
    requireNoPursuit: true,
    minRings: 4,
    targetTimeSec: 80,
    rewardMk: 4500,
  },
  {
    id: 'daily_rain_weighbridge',
    titleEn: 'Monsoon M1 · Plate Evasion',
    titleNy: 'Mvula pa M1',
    descEn: 'Beat Chapter 2 in Rain under 105s with 6+ rings.',
    descNy: 'Malizani Mutu 2 m’mvula pansi pa 105s.',
    level: 2,
    weather: 'rain',
    timeOfDay: 'day',
    requireNoPursuit: false,
    minRings: 6,
    targetTimeSec: 105,
    rewardMk: 6000,
  },
  {
    id: 'daily_fog_ridge',
    titleEn: 'Mist Over Blantyre',
    titleNy: 'Chifunga cha Blantyre',
    descEn: 'Climb Chapter 3 in Fog, stop cleanly at the roadblock, reach Ridge under 120s.',
    descNy: 'Kwerani Mutu 3 m’chifunga ndi kuima bwino pachotsekera.',
    level: 3,
    weather: 'fog',
    timeOfDay: 'dawn',
    requireNoPursuit: true,
    minRings: 6,
    targetTimeSec: 120,
    rewardMk: 7500,
  },
  {
    id: 'daily_night_chisamba',
    titleEn: 'Night Express to Chisamba',
    titleNy: 'Ulendo wa Usiku ku Chisamba',
    descEn: 'Clear Chapter 4 at Night collecting 10+ rings.',
    descNy: 'Malizani Mutu 4 usiku ndi zingwe 10+.',
    level: 4,
    weather: 'clear',
    timeOfDay: 'night',
    requireNoPursuit: false,
    minRings: 10,
    targetTimeSec: 130,
    rewardMk: 9000,
  },
];

const WEEKLY_TEMPLATES: Omit<ChallengeSpec, 'kind' | 'dateKey'>[] = [
  {
    id: 'weekly_runway_legend',
    titleEn: 'Weekly Dispatch · Rain-Night Runway',
    titleNy: 'Mayeso a Sabata · Ku Bwalo la Ndege',
    descEn: 'Complete Chapter 5 in Night Rain in under 190s with 0 runaway crashes.',
    descNy: 'Malizani Mutu 5 mu mvula ya usiku pansi pa 190s.',
    level: 5,
    weather: 'rain',
    timeOfDay: 'night',
    requireNoPursuit: false,
    minRings: 8,
    targetTimeSec: 190,
    rewardMk: 15000,
  },
  {
    id: 'weekly_hills_pacifist',
    titleEn: 'Weekly Dispatch · Diplomatic Hillside',
    titleNy: 'Mayeso a Sabata · Mapiri a Mtendere',
    descEn: 'Clear Chapter 3 in Fog with zero pursuits and 8+ rings.',
    descNy: 'Malizani Mutu 3 m’chifunga popanda mlandu uliwonse.',
    level: 3,
    weather: 'fog',
    timeOfDay: 'day',
    requireNoPursuit: true,
    minRings: 8,
    targetTimeSec: 115,
    rewardMk: 12000,
  },
];

export function getTodayDateKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function getWeekDateKey(now = new Date()): string {
  const start = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const week = Math.ceil((days + start.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function getActiveDailyChallenge(now = new Date()): ChallengeSpec {
  const daySeed = Math.floor(now.getTime() / 86400000);
  const tpl = DAILY_TEMPLATES[Math.abs(daySeed) % DAILY_TEMPLATES.length];
  return { ...tpl, kind: 'daily', dateKey: getTodayDateKey(now) };
}

export function getActiveWeeklyChallenge(now = new Date()): ChallengeSpec {
  const weekSeed = Math.floor(now.getTime() / (86400000 * 7));
  const tpl = WEEKLY_TEMPLATES[Math.abs(weekSeed) % WEEKLY_TEMPLATES.length];
  return { ...tpl, kind: 'weekly', dateKey: getWeekDateKey(now) };
}
