import type { ReactNode } from 'react';
import type { DeviceProfile } from '../../hooks/useDeviceProfile';
import type { Language } from '../../types/game';

export interface MobilePlayShellProps {
  profile: DeviceProfile;
  language: Language;
  className?: string;
  children: ReactNode;
}

/**
 * Full-viewport play shell that annotates form factor, orientation, and touch state
 * while enforcing safe-area insets and overscroll locks for Android/iOS browsers.
 */
export function MobilePlayShell({
  profile,
  language,
  className = '',
  children,
}: MobilePlayShellProps) {
  return (
    <div
      data-ui-shell="mobile-play"
      data-form-factor={profile.formFactor}
      data-orientation={profile.orientation}
      data-touch-device={profile.isTouch ? 'true' : 'false'}
      data-compact-height={profile.isCompactHeight ? 'true' : 'false'}
      lang={language}
      className={`z40-mobile-shell ${className}`.trim()}
    >
      {children}
    </div>
  );
}
