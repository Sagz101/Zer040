/**
 * Non-blocking directional audio caption strip for sirens, chopper lock,
 * and rural ambush dispatch cues when subtitles are enabled.
 */

import type { Language, TelemetrySnapshot } from '../../types/game';
import { UI_CONFIG, Z_INDEX } from '../design';

interface DirectionalAudioCaptionsProps {
  telemetry: TelemetrySnapshot | null;
  language: Language;
  enabled: boolean;
  scale?: number;
}

export function DirectionalAudioCaptions({
  telemetry,
  language,
  enabled,
  scale = 1,
}: DirectionalAudioCaptionsProps) {
  if (!enabled || !telemetry) return null;

  const cues: { arrow: string; text: string; tone: string }[] = [];
  if (telemetry.spotlightLocked) {
    cues.push({
      arrow: '▲',
      text: language === 'en' ? 'Chopper rotor & spotlight overhead' : 'Helikopita ili pamwamba',
      tone: 'border-red-400/55 text-red-100 bg-[#220a0d]/88',
    });
  } else if (telemetry.pursuitLevel > 0) {
    cues.push({
      arrow: '◄',
      text: language === 'en' ? `Police 990 siren (Heat L${telemetry.pursuitLevel})` : `Saileni ya 990 (L${telemetry.pursuitLevel})`,
      tone: 'border-amber-400/50 text-amber-100 bg-[#1e1507]/88',
    });
  }
  if (telemetry.ambush?.phase === 'WARNING' || telemetry.ambush?.phase === 'AMBUSH') {
    cues.push({
      arrow: '►',
      text:
        telemetry.ambush.policeStatus === 'DISPATCHED'
          ? language === 'en'
            ? `990 dispatch en route (${telemetry.ambush.policeEtaSec ?? 0}s)`
            : `Apolisi 990 akubwera (${telemetry.ambush.policeEtaSec ?? 0}s)`
          : language === 'en'
            ? 'Rural ambush hazard ahead'
            : 'Chikamba cham’mbali mwa msewu',
      tone: 'border-red-400/55 text-red-100 bg-[#220a0d]/88',
    });
  }

  if (cues.length === 0) return null;
  const clampedScale = Math.max(UI_CONFIG.a11y.minCaptionScale, Math.min(UI_CONFIG.a11y.maxCaptionScale, scale));

  return (
    <div
      data-testid="directional-audio-captions"
      role="status"
      aria-live="polite"
      style={{ zIndex: Z_INDEX.toasts, transform: `scale(${clampedScale})`, transformOrigin: 'bottom center' }}
      className="fixed bottom-16 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none px-3 max-w-md w-full"
    >
      {cues.slice(0, 2).map((cue, idx) => (
        <div
          key={`${cue.arrow}-${idx}`}
          className={`flex items-center gap-2 rounded-[var(--ds-radius-xs)] border px-3 py-1 text-xs font-mono-tabular shadow-lg backdrop-blur-sm ${cue.tone}`}
        >
          <span aria-hidden="true" className="font-bold">{cue.arrow}</span>
          <span>[{cue.text}]</span>
        </div>
      ))}
    </div>
  );
}
