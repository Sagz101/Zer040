import { useEffect, useState } from 'react';

export type DeviceFormFactor = 'phone' | 'tablet' | 'desktop';
export type DeviceOrientation = 'portrait' | 'landscape';

export interface DeviceProfile {
  formFactor: DeviceFormFactor;
  orientation: DeviceOrientation;
  width: number;
  height: number;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isPortrait: boolean;
  isLandscape: boolean;
  isCompactHeight: boolean;
  isTouch: boolean;
  pointerCoarse: boolean;
  reducedMotion: boolean;
  devicePixelRatio: number;
}

function resolveFormFactor(width: number, height: number, isTouch: boolean): DeviceFormFactor {
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);
  if (width < 640 || (isTouch && shortSide < 520)) {
    return 'phone';
  }
  if (isTouch && longSide <= 1366 && shortSide >= 520) {
    return 'tablet';
  }
  if (width < 1024 && isTouch) {
    return 'tablet';
  }
  return 'desktop';
}

export function detectDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      formFactor: 'desktop',
      orientation: 'landscape',
      width: 1280,
      height: 720,
      isPhone: false,
      isTablet: false,
      isDesktop: true,
      isPortrait: false,
      isLandscape: true,
      isCompactHeight: false,
      isTouch: false,
      pointerCoarse: false,
      reducedMotion: false,
      devicePixelRatio: 1,
    };
  }

  const width = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1280);
  const height = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 720);
  const pointerCoarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const isTouch = pointerCoarse || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const orientation: DeviceOrientation = height > width ? 'portrait' : 'landscape';
  const formFactor = resolveFormFactor(width, height, isTouch);
  const devicePixelRatio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));

  return {
    formFactor,
    orientation,
    width,
    height,
    isPhone: formFactor === 'phone',
    isTablet: formFactor === 'tablet',
    isDesktop: formFactor === 'desktop',
    isPortrait: orientation === 'portrait',
    isLandscape: orientation === 'landscape',
    isCompactHeight: height <= 520,
    isTouch,
    pointerCoarse,
    reducedMotion,
    devicePixelRatio,
  };
}

/**
 * Reactive device & input capability profile for adaptive mobile/tablet/desktop play shells.
 */
export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => detectDeviceProfile());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = () => {
      const next = detectDeviceProfile();
      setProfile((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.formFactor === next.formFactor &&
        prev.orientation === next.orientation &&
        prev.isTouch === next.isTouch &&
        prev.pointerCoarse === next.pointerCoarse &&
        prev.reducedMotion === next.reducedMotion &&
        prev.devicePixelRatio === next.devicePixelRatio
          ? prev
          : next,
      );
    };

    const coarseMql = window.matchMedia?.('(pointer: coarse)');
    const motionMql = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    window.addEventListener('resize', update, { passive: true });
    window.addEventListener('orientationchange', update, { passive: true });
    coarseMql?.addEventListener?.('change', update);
    motionMql?.addEventListener?.('change', update);

    update();

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      coarseMql?.removeEventListener?.('change', update);
      motionMql?.removeEventListener?.('change', update);
    };
  }, []);

  return profile;
}
