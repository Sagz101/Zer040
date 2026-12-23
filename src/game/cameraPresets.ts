/**
 * Camera preset registry, per-vehicle calibrated RHD cockpit eye-points,
 * and FOV helpers for ZERO40: Malawi Pursuit.
 */

import { UI_CONFIG } from '../ui/design/uiConfig';

export type CameraModeId = 'chase' | 'farChase' | 'hood' | 'cockpit' | 'cinematic';

export const CAMERA_ORDER: readonly CameraModeId[] = Object.freeze([
  'chase',
  'farChase',
  'hood',
  'cockpit',
  'cinematic',
]);

export const CAMERA_LABELS: Readonly<Record<CameraModeId, [string, string]>> = Object.freeze({
  chase: ['Chase Camera', 'Kamera ya Pambuyo'],
  farChase: ['Far Chase Camera', 'Kamera ya Patali'],
  hood: ['Bonnet Camera', 'Kamera ya pa Kapu'],
  cockpit: ['RHD Cockpit View', 'Kamera ya M’kati'],
  cinematic: ['Cinematic Action Cam', 'Kamera ya Masewero'],
});

export const CAMERA_SHORT_LABELS: Readonly<Record<CameraModeId, string>> = Object.freeze({
  chase: 'CAM',
  farChase: 'FAR',
  hood: 'HOOD',
  cockpit: 'COCKPIT',
  cinematic: 'ACTION',
});

export interface EyeOffsetSpec {
  offset: [number, number, number];
  look: [number, number, number];
  baseFov: number;
}

/** Per-car-class RHD eye offsets with fallback defaults so no car clips into its dash or roof. */
const CAR_COCKPIT_OFFSETS: Readonly<Record<string, EyeOffsetSpec>> = Object.freeze({
  car_gt3: { offset: [0.42, 1.24, 0.06], look: [0.42, 1.03, -18], baseFov: 76 },
  car_super: { offset: [0.42, 1.22, 0.08], look: [0.42, 1.01, -18], baseFov: 78 },
  car_coupe: { offset: [0.44, 1.26, 0.05], look: [0.44, 1.05, -18], baseFov: 76 },
  car_rally: { offset: [0.44, 1.30, 0.04], look: [0.44, 1.08, -18], baseFov: 76 },
  car_muscle: { offset: [0.44, 1.28, 0.06], look: [0.44, 1.06, -18], baseFov: 75 },
  car_sedan: { offset: [0.45, 1.32, 0.02], look: [0.45, 1.10, -18], baseFov: 74 },
  car_taxi: { offset: [0.45, 1.33, 0.02], look: [0.45, 1.11, -18], baseFov: 74 },
  car_suv: { offset: [0.48, 1.54, -0.06], look: [0.48, 1.30, -18], baseFov: 74 },
  car_pickup: { offset: [0.48, 1.56, -0.08], look: [0.48, 1.32, -18], baseFov: 74 },
});

const DEFAULT_CAR_EYE: EyeOffsetSpec = {
  offset: [0.44, 1.28, 0.04],
  look: [0.44, 1.06, -18],
  baseFov: UI_CONFIG.camera.cockpitBaseFov,
};

export function getNextCameraMode(current: CameraModeId): CameraModeId {
  const idx = CAMERA_ORDER.indexOf(current);
  return CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
}

export function getCockpitEyeOffset(
  carModelId: string | undefined,
  isTruck: boolean,
  isHoverBike: boolean,
): EyeOffsetSpec {
  if (isHoverBike) {
    return { offset: [0, 1.48, -0.05], look: [0, 1.25, -18], baseFov: 78 };
  }
  if (isTruck) {
    return { offset: [0.54, 1.72, -0.45], look: [0.54, 1.48, -18], baseFov: 74 };
  }
  if (!carModelId) return DEFAULT_CAR_EYE;
  const exact = CAR_COCKPIT_OFFSETS[carModelId];
  if (exact) return exact;
  if (/suv|rover|cruiser|jeep|4x4/i.test(carModelId)) return CAR_COCKPIT_OFFSETS.car_suv;
  if (/pickup|hilux|truck|ute/i.test(carModelId)) return CAR_COCKPIT_OFFSETS.car_pickup;
  if (/sedan|taxi|saloon/i.test(carModelId)) return CAR_COCKPIT_OFFSETS.car_sedan;
  if (/super|hyper|gt/i.test(carModelId)) return CAR_COCKPIT_OFFSETS.car_gt3;
  return DEFAULT_CAR_EYE;
}

export function clampCameraFov(deg: number | undefined, fallback: number): number {
  const safe = typeof deg === 'number' && Number.isFinite(deg) ? deg : fallback;
  return Math.max(UI_CONFIG.camera.minFov, Math.min(UI_CONFIG.camera.maxFov, safe));
}

export function isValidCameraMode(val: unknown): val is CameraModeId {
  return typeof val === 'string' && (CAMERA_ORDER as readonly string[]).includes(val);
}
