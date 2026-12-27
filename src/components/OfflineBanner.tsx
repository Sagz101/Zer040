import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { Language } from '../types/game';

interface OfflineBannerProps {
  language?: Language;
}

export function OfflineBanner({ language = 'en' }: OfflineBannerProps) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-banner"
      className="z40-offline-banner pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {language === 'en'
          ? 'Offline — local progress stays saved.'
          : 'Palibe intaneti — zosungidwa zikupitilira.'}
      </span>
    </div>
  );
}
