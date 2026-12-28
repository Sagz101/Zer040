import { useEffect, useMemo } from 'react';
import {
  applyHapticSettings,
  haptic,
  hapticFromGameSignal,
  isHapticsSupported,
  stopHaptics,
} from '../game/hapticPatterns';

export interface UseHapticsOptions {
  hapticsEnabled: boolean;
  hapticIntensity?: number;
  reducedMotion?: boolean;
}

/**
 * Syncs React accessibility settings to the shared haptic feedback runtime
 * and cancels any active vibration pattern on unmount.
 */
export function useHaptics({
  hapticsEnabled,
  hapticIntensity = 1,
  reducedMotion = false,
}: UseHapticsOptions) {
  useEffect(() => {
    applyHapticSettings({ hapticsEnabled, hapticIntensity, reducedMotion });
  }, [hapticsEnabled, hapticIntensity, reducedMotion]);

  useEffect(() => {
    return () => {
      stopHaptics();
    };
  }, []);

  return useMemo(
    () => ({
      haptic,
      hapticFromGameSignal,
      stopHaptics,
      isSupported: isHapticsSupported(),
    }),
    [],
  );
}
