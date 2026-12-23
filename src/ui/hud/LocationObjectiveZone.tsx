/**
 * Top-Left HUD Zone: Road-type icon + Location/District + Clock.
 * Gently fades to UI_CONFIG.hud.locationFadeOpacity (0.4) after 6s idle
 * when no pursuit or ambush is active to keep the driving view serene.
 */

import { useEffect, useState } from 'react';
import { UI_CONFIG } from '../design/uiConfig';
import {
  IconRoadCity,
  IconRoadMountain,
  IconRoadRural,
  IconRoadTrunk,
} from '../design/icons';

export type RoadTagKind = 'city' | 'trunk' | 'rural' | 'mountainRural' | string | undefined;

export interface LocationObjectiveZoneProps {
  zoneName: string;
  interfaceMode: string;
  interfaceClock: string;
  roadTag?: RoadTagKind;
  isUrgent: boolean;
  locationKicker: string;
  weatherLabel?: string;
}

function renderRoadIcon(roadTag: RoadTagKind) {
  if (roadTag === 'mountainRural') return <IconRoadMountain size={16} className="text-[var(--ds-accent-text)] shrink-0" />;
  if (roadTag === 'rural') return <IconRoadRural size={16} className="text-[var(--ds-warning-text)] shrink-0" />;
  if (roadTag === 'trunk') return <IconRoadTrunk size={16} className="text-[var(--ds-text-primary)] shrink-0" />;
  return <IconRoadCity size={16} className="text-[var(--ds-text-secondary)] shrink-0" />;
}

export function LocationObjectiveZone({
  zoneName,
  interfaceMode,
  interfaceClock,
  roadTag,
  isUrgent,
  locationKicker,
  weatherLabel,
}: LocationObjectiveZoneProps) {
  const [faded, setFaded] = useState(false);

  useEffect(() => {
    setFaded(false);
    if (isUrgent) return;
    const timer = window.setTimeout(() => {
      setFaded(true);
    }, UI_CONFIG.hud.locationFadeIdleMs);
    return () => window.clearTimeout(timer);
  }, [zoneName, interfaceMode, isUrgent]);

  return (
    <section
      data-hud-zone="location"
      aria-label={locationKicker}
      style={{
        opacity: faded && !isUrgent ? UI_CONFIG.hud.locationFadeOpacity : 1,
        transition: `opacity ${UI_CONFIG.motion.slowMs}ms var(--ds-ease-out)`,
      }}
      className="ds-hud-zone z40-status-bar pointer-events-none"
    >
      <div className="z40-status-location flex items-center gap-2 min-w-0">
        {renderRoadIcon(roadTag)}
        <div className="min-w-0">
          <span className="z40-status-kicker block">{locationKicker}</span>
          <strong className="block truncate">{zoneName}</strong>
        </div>
      </div>
      <div className="z40-status-meta">
        <span className="z40-mode-chip" data-mode={interfaceMode.toLowerCase().replace(/\s+/g, '-')}>
          {interfaceMode}
        </span>
        {weatherLabel ? (
          <span className="hidden md:inline font-mono-tabular text-[10px] text-[var(--ds-text-secondary)] uppercase">
            {weatherLabel}
          </span>
        ) : null}
        <span className="z40-status-time tabular-nums">{interfaceClock}</span>
      </div>
    </section>
  );
}
