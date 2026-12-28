import type { ReactNode } from 'react';
import type { DeviceProfile } from '../../hooks/useDeviceProfile';

export interface TouchControlLayoutProps {
  profile: DeviceProfile;
  leftHanded?: boolean;
  controlScale?: number;
  controlOpacity?: number;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
  topRightSlot?: ReactNode;
  className?: string;
}

function clampScale(raw?: number, compactHeight?: boolean): number {
  const base = Number.isFinite(raw) ? (raw as number) : 1;
  const clamped = Math.max(0.75, Math.min(1.35, base));
  return compactHeight ? Number(Math.min(clamped, 1.0).toFixed(2)) : clamped;
}

function clampOpacity(raw?: number): number {
  const base = Number.isFinite(raw) ? (raw as number) : 0.9;
  return Math.max(0.45, Math.min(1, base));
}

/**
 * Safe-area and handedness-aware slot layout for mobile/tablet touch controls.
 */
export function TouchControlLayout({
  profile,
  leftHanded = false,
  controlScale = 1,
  controlOpacity = 0.9,
  leftSlot,
  rightSlot,
  topRightSlot,
  className = '',
}: TouchControlLayoutProps) {
  const effectiveScale = clampScale(controlScale, profile.isCompactHeight);
  const effectiveOpacity = clampOpacity(controlOpacity);

  return (
    <>
      {topRightSlot && (
        <div
          data-touch-slot="top-right"
          className="z40-touch-slot-top-right"
        >
          {topRightSlot}
        </div>
      )}

      <div
        data-ui-component="touch-control-layout"
        data-left-handed={leftHanded ? 'true' : 'false'}
        data-form-factor={profile.formFactor}
        className={`z40-touch-layout flex items-end justify-between gap-2 sm:gap-4 ${
          leftHanded ? 'is-left-handed flex-row-reverse' : ''
        } ${className}`.trim()}
      >
        <div
          data-touch-slot="left"
          className="z40-touch-slot z40-touch-slot-left"
          style={{
            transform: `scale(${effectiveScale})`,
            transformOrigin: leftHanded ? 'bottom right' : 'bottom left',
            opacity: effectiveOpacity,
          }}
        >
          {leftSlot}
        </div>

        <div
          data-touch-slot="right"
          className={`z40-touch-slot z40-touch-slot-right flex flex-col gap-2 ${
            leftHanded ? 'items-start' : 'items-end'
          }`}
          style={{
            transform: `scale(${effectiveScale})`,
            transformOrigin: leftHanded ? 'bottom left' : 'bottom right',
            opacity: effectiveOpacity,
          }}
        >
          {rightSlot}
        </div>
      </div>
    </>
  );
}
