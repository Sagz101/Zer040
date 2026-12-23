/**
 * Localization-ready UI dictionary (EN + Chichewa `ny`) with Intl formatters
 * for Malawi Kwacha (MK), numbers, distances, and durations.
 */

import type { Language } from '../../types/game';
import type { SpeedUnit } from './uiConfig';

const mkFormatterEn = new Intl.NumberFormat('en-MW', { maximumFractionDigits: 0 });
const mkFormatterNy = new Intl.NumberFormat('en-MW', { maximumFractionDigits: 0 });

export function formatMk(amount: number, lang: Language = 'en'): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = safe < 0 ? '-' : '';
  const body = (lang === 'ny' ? mkFormatterNy : mkFormatterEn).format(Math.abs(safe));
  return `${sign}MK ${body}`;
}

export function formatNumber(value: number, maxFractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-MW', { maximumFractionDigits: maxFractionDigits }).format(safe);
}

export function formatSpeed(speedKmh: number, unit: SpeedUnit = 'kmh'): { value: number; unitLabel: string } {
  const clamped = Math.max(0, Number.isFinite(speedKmh) ? speedKmh : 0);
  if (unit === 'mph') {
    return { value: Math.round(clamped * 0.621371), unitLabel: 'mph' };
  }
  return { value: Math.round(clamped), unitLabel: 'km/h' };
}

export function formatDistanceM(distM: number): string {
  const safe = Math.max(0, Number.isFinite(distM) ? distM : 0);
  if (safe >= 1000) {
    return `${(safe / 1000).toFixed(1)} km`;
  }
  return `${Math.round(safe)} m`;
}

export function formatDurationSec(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface UiDictionary {
  // Common actions
  ok: string;
  cancel: string;
  confirm: string;
  close: string;
  back: string;
  next: string;
  skip: string;
  retry: string;
  apply: string;
  revert: string;
  locked: string;
  owned: string;
  selected: string;
  // HUD zones
  location: string;
  objective: string;
  speed: string;
  fuel: string;
  health: string;
  boost: string;
  nowPlaying: string;
  lowFuel: string;
  hijackRisk: string;
  call990: string;
  ambushAhead: string;
  ruralAmbush: string;
  ruralCorridor: string;
  // HUD profiles
  hudFull: string;
  hudMinimal: string;
  hudCinematic: string;
  hudCockpit: string;
  // Camera
  camChase: string;
  camFarChase: string;
  camHood: string;
  camCockpit: string;
  // Garage
  garageShowcase: string;
  garageMyRide: string;
  garageCharacter: string;
  garageChallenges: string;
  tilePerformance: string;
  tileCustomization: string;
  tileSwapCar: string;
  tilePhotoStudio: string;
  statPower: string;
  statTopSpeed: string;
  statAccel: string;
  statHandling: string;
  statBraking: string;
  statOffroad: string;
  axisRace: string;
  axisDrift: string;
  axisRoad: string;
  axisOffroad: string;
  promptSelect: string;
  promptExitGarage: string;
  promptViewCar: string;
  promptMap: string;
  promptRevEngine: string;
  // Error boundary
  zoneUnavailable: string;
}

export const UI_DICT: Readonly<Record<Language, UiDictionary>> = Object.freeze({
  en: {
    ok: 'OK',
    cancel: 'Cancel',
    confirm: 'Confirm',
    close: 'Close',
    back: 'Back',
    next: 'Next',
    skip: 'Skip',
    retry: 'Retry',
    apply: 'Apply',
    revert: 'Revert',
    locked: 'Locked',
    owned: 'Owned',
    selected: 'Selected',
    location: 'Location',
    objective: 'Objective',
    speed: 'Speed',
    fuel: 'Fuel',
    health: 'Health',
    boost: 'Boost',
    nowPlaying: 'Now Playing',
    lowFuel: 'Low Fuel',
    hijackRisk: 'Hijack Risk',
    call990: 'Call 990',
    ambushAhead: 'Ambush Ahead',
    ruralAmbush: 'Rural Ambush',
    ruralCorridor: 'Rural Corridor',
    hudFull: 'Full',
    hudMinimal: 'Minimal',
    hudCinematic: 'Cinematic',
    hudCockpit: 'Cockpit',
    camChase: 'Chase',
    camFarChase: 'Far Chase',
    camHood: 'Hood',
    camCockpit: 'Cockpit',
    garageShowcase: 'Showcase',
    garageMyRide: 'My Ride',
    garageCharacter: 'Driver',
    garageChallenges: 'Goals',
    tilePerformance: 'Performance',
    tileCustomization: 'Customization',
    tileSwapCar: 'Swap Car',
    tilePhotoStudio: 'Photo Studio',
    statPower: 'Power',
    statTopSpeed: 'Top Speed',
    statAccel: 'Acceleration',
    statHandling: 'Handling',
    statBraking: 'Braking',
    statOffroad: 'Off-Road',
    axisRace: 'Race',
    axisDrift: 'Drift',
    axisRoad: 'Road',
    axisOffroad: 'Off-Road',
    promptSelect: 'Select',
    promptExitGarage: 'Exit Garage',
    promptViewCar: 'View Car',
    promptMap: 'Map',
    promptRevEngine: 'Rev Engine',
    zoneUnavailable: 'Widget paused',
  },
  ny: {
    ok: 'Chabwino',
    cancel: 'Letsani',
    confirm: 'Tsimikizani',
    close: 'Tsekani',
    back: 'Kubwerera',
    next: 'Chotsatira',
    skip: 'Dumphani',
    retry: 'Yesaninso',
    apply: 'Ikani',
    revert: 'Bwezerani',
    locked: 'Yotsekedwa',
    owned: 'Yanu',
    selected: 'Yasankhidwa',
    location: 'Malo',
    objective: 'Cholinga',
    speed: 'Liwiro',
    fuel: 'Mafuta',
    health: 'Thupi la Galimoto',
    boost: 'Boost',
    nowPlaying: 'Ikuyimba',
    lowFuel: 'Mafuta Achepa',
    hijackRisk: 'Chiopsezo cha Kuba',
    call990: 'Imbani 990',
    ambushAhead: 'Chiwembu Patsogolo',
    ruralAmbush: 'Chiwembu Kumidzi',
    ruralCorridor: 'Msewu wa Kumidzi',
    hudFull: 'Zonse',
    hudMinimal: 'Zochepa',
    hudCinematic: 'Sinema',
    hudCockpit: 'Mkati',
    camChase: 'Kumbuyo',
    camFarChase: 'Patali',
    camHood: 'Pa Boneti',
    camCockpit: 'Mkati',
    garageShowcase: 'Chiwonetsero',
    garageMyRide: 'Galimoto Yanga',
    garageCharacter: 'Woyendetsa',
    garageChallenges: 'Zolinga',
    tilePerformance: 'Mphamvu',
    tileCustomization: 'Kukongoletsa',
    tileSwapCar: 'Sinthani Galimoto',
    tilePhotoStudio: 'Zithunzi',
    statPower: 'Mphamvu',
    statTopSpeed: 'Liwiro Lalikulu',
    statAccel: 'Kukwera Liwiro',
    statHandling: 'Kugwira Msewu',
    statBraking: 'Mabuleki',
    statOffroad: 'Njira Zovuta',
    axisRace: 'Mpikisano',
    axisDrift: 'Kuterera',
    axisRoad: 'Msewu',
    axisOffroad: 'Dothi',
    promptSelect: 'Sankhani',
    promptExitGarage: 'Tulukani',
    promptViewCar: 'Onani Galimoto',
    promptMap: 'Mapu',
    promptRevEngine: 'Limbikitsani Injini',
    zoneUnavailable: 'Chida chaima kayi',
  },
});

export function getUiDict(lang: Language): UiDictionary {
  return UI_DICT[lang] ?? UI_DICT.en;
}
