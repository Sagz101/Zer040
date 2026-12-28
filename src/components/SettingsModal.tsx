import { useEffect, useState } from 'react';
import {
  AccessibilitySettings,
  AmbushTelemetryState,
  AssistSettings,
  ColorBlindMode,
  GamepadBindings,
  GraphicsPreset,
  HudAnchorPosition,
  HudElementId,
  HudElementLayout,
  KeyBindings,
  Language,
  RadioTrackId,
  TargetFps,
} from '../types/game';
import { DEFAULT_GAMEPAD_BINDINGS, DEFAULT_KEY_BINDINGS } from '../game/gameConfig';
import { AMBUSH_CONFIG } from '../game/ambush/ambushConfig';
import { createDefaultHudLayout, DEFAULT_HUD_LAYOUT, sanitizeHudLayout } from '../game/saveSystem';
import { TRANSLATIONS } from '../i18n/translations';
import {
  MalawiRadioZoneId,
  RADIO_TRACKS,
  resolveDynamicRadioTrack,
} from '../game/radioData';
import type { GovernorSnapshot, RenderResolutionSpec } from '../game/renderPipeline';
import type { CrashTelemetrySummary } from '../game/damage/crashDamageCoordinator';
import { UI_CONFIG } from '../ui/design/uiConfig';
import { CAMERA_ORDER, CAMERA_SHORT_LABELS, type CameraModeId } from '../game/cameraPresets';
import {
  Camera,
  Compass,
  Cpu,
  Disc,
  Eye,
  Gamepad2,
  Gauge,
  Globe,
  LayoutGrid,
  MapPin,
  Radio,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Smartphone,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';

export interface GraphicsDiagnosticsSnapshot {
  preset: GraphicsPreset;
  resolution: RenderResolutionSpec;
  governor: GovernorSnapshot;
  postProcessingEnabled: boolean;
  forceWebgl: boolean;
  glbLoadedCount: number;
}

interface SettingsModalProps {
  language: Language;
  muted: boolean;
  hapticsEnabled: boolean;
  radioTrack: RadioTrackId;
  dynamicRadio: boolean;
  currentZoneId?: MalawiRadioZoneId;
  currentZoneName?: string | null;
  graphicsPreset: GraphicsPreset;
  targetFps: TargetFps;
  assistSettings: AssistSettings;
  accessibility: AccessibilitySettings;
  // Developer tools
  touchLayoutPreview: boolean;
  postProcessingEnabled: boolean;
  governorLocked: boolean;
  forceWebgl: boolean;
  webgpuTrialNote: string | null;
  diagnostics: GraphicsDiagnosticsSnapshot | null;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onSelectRadioTrack: (track: RadioTrackId) => void;
  onToggleDynamicRadio: () => void;
  onChangeGraphics: (preset: GraphicsPreset) => void;
  onChangeFps: (fps: TargetFps) => void;
  onToggleAssist: (key: keyof AssistSettings) => void;
  onChangeAccessibility: (next: AccessibilitySettings) => void;
  onToggleTouchLayoutPreview: () => void;
  onTogglePostProcessing: () => void;
  onToggleGovernorLocked: () => void;
  onToggleForceWebgl: () => void;
  onTestWebGpu: () => void;
  onOpenShowcase: () => void;
  onResetSave: () => void;
  onClose: () => void;
  initialTab?: SettingsTab;
  ambushTelemetry?: AmbushTelemetryState | null;
  onDebugForceAmbush?: () => void;
  onDebugResetAmbushCooldowns?: () => void;
  onDebugInjectAmbushFine?: () => void;
  onDebugSetAmbushSignalOverride?: (bars: number | null) => void;
  crashTelemetry?: CrashTelemetrySummary | null;
  onDebugDropCar?: (heightM: number) => void;
  onToggleSeatbelt?: () => void;
  onDebugRepairCrash?: () => void;
}

type SettingsTab = 'general' | 'controls' | 'developer';

const REBINDABLE_KEYS: Array<{ id: keyof KeyBindings; labelEn: string; labelNy: string }> = [
  { id: 'accelerate', labelEn: 'Accelerate / Throttle Up', labelNy: 'Liwiro / Throttle' },
  { id: 'brake', labelEn: 'Brake / Reverse', labelNy: 'Buleki' },
  { id: 'steerLeft', labelEn: 'Steer / Bank Left', labelNy: 'Tembenukani Kumanzere' },
  { id: 'steerRight', labelEn: 'Steer / Bank Right', labelNy: 'Tembenukani Kumanja' },
  { id: 'boost', labelEn: 'Boost / Sprint', labelNy: 'Boost / Kuthamanga' },
  { id: 'interact', labelEn: 'Enter / Exit / Board', labelNy: 'Lowani / Tulukani' },
  { id: 'swapOutfit', labelEn: 'Swap Outfit / Air Descend', labelNy: 'Sinthani Chovala' },
  { id: 'callPolice', labelEn: 'Call 990 Rural Dispatch', labelNy: 'Imbirani Apolisi 990' },
  { id: 'toggleSeatbelt', labelEn: 'Toggle Seatbelt', labelNy: 'Lamba la Mpando' },
  { id: 'flightClimb', labelEn: 'Climb / Handbrake', labelNy: 'Kwerani' },
  { id: 'yawLeft', labelEn: 'Aircraft Yaw Left', labelNy: 'Yaw Kumanzere' },
  { id: 'yawRight', labelEn: 'Aircraft Yaw Right', labelNy: 'Yaw Kumanja' },
  { id: 'pullOver', labelEn: 'Pull Over / Handoff', labelNy: 'Imani m’mbali' },
];

const GAMEPAD_LABELS: Record<number, string> = {
  0: 'A (South)',
  1: 'B (East)',
  2: 'X (West)',
  3: 'Y (North)',
  4: 'LB',
  5: 'RB',
  9: 'Start',
};

const GAMEPAD_CYCLE = [0, 1, 2, 3, 4, 5, 9];

const HUD_ELEMENTS: Array<{ id: HudElementId; labelEn: string; labelNy: string; previewTag: string }> = [
  { id: 'speedometer', labelEn: 'Speedometer', labelNy: 'Spidomita', previewTag: '88 KM/H' },
  { id: 'minimap', labelEn: 'Minimap', labelNy: 'Mapu Aang’ono', previewTag: 'MAP' },
  { id: 'pursuitBar', labelEn: 'Pursuit Bar', labelNy: 'Mzere wa Apolisi', previewTag: 'HUNTED' },
];

const HUD_ANCHORS: Array<{ id: HudAnchorPosition; labelEn: string; labelNy: string }> = [
  { id: 'top-left', labelEn: 'Top Left', labelNy: 'Pamwamba Kumanzere' },
  { id: 'top-center', labelEn: 'Top Center', labelNy: 'Pamwamba Pakati' },
  { id: 'top-right', labelEn: 'Top Right', labelNy: 'Pamwamba Kumanja' },
  { id: 'bottom-left', labelEn: 'Bottom Left', labelNy: 'Pansi Kumanzere' },
  { id: 'bottom-center', labelEn: 'Bottom Center', labelNy: 'Pansi Pakati' },
  { id: 'bottom-right', labelEn: 'Bottom Right', labelNy: 'Pansi Kumanja' },
];

function getAnchorPreviewCoords(pos: HudAnchorPosition): {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  tx: string;
} {
  const isTop = pos.startsWith('top');
  const isLeft = pos.endsWith('left');
  const isRight = pos.endsWith('right');
  return {
    ...(isTop ? { top: '24%' } : { bottom: '10%' }),
    ...(isLeft ? { left: '5%', tx: '0%' } : isRight ? { right: '5%', tx: '0%' } : { left: '50%', tx: '-50%' }),
  };
}

export function SettingsModal({
  language,
  muted,
  hapticsEnabled,
  radioTrack,
  dynamicRadio,
  currentZoneId = 'capital',
  currentZoneName = null,
  graphicsPreset,
  targetFps,
  assistSettings,
  accessibility,
  touchLayoutPreview,
  postProcessingEnabled,
  governorLocked,
  forceWebgl,
  webgpuTrialNote,
  diagnostics,
  onToggleLanguage,
  onToggleMute,
  onToggleHaptics,
  onSelectRadioTrack,
  onToggleDynamicRadio,
  onChangeGraphics,
  onChangeFps,
  onToggleAssist,
  onChangeAccessibility,
  onToggleTouchLayoutPreview,
  onTogglePostProcessing,
  onToggleGovernorLocked,
  onToggleForceWebgl,
  onTestWebGpu,
  onOpenShowcase,
  onResetSave,
  onClose,
  initialTab = 'general',
  ambushTelemetry = null,
  onDebugForceAmbush,
  onDebugResetAmbushCooldowns,
  onDebugInjectAmbushFine,
  onDebugSetAmbushSignalOverride,
  crashTelemetry = null,
  onDebugDropCar,
  onToggleSeatbelt,
  onDebugRepairCrash,
}: SettingsModalProps) {
  const t = TRANSLATIONS[language];
  const devParam =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('dev') : null;
  const isViteDev =
    typeof import.meta !== 'undefined' && Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
  const showDeveloperTab =
    devParam === '1' || devParam === 'true' || (isViteDev && devParam !== '0');
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const activeTab: SettingsTab = !showDeveloperTab && tab === 'developer' ? 'general' : tab;
  const [confirmReset, setConfirmReset] = useState(false);
  const [capturingKey, setCapturingKey] = useState<keyof KeyBindings | null>(null);
  const [selectedHudElement, setSelectedHudElement] = useState<HudElementId>('speedometer');
  const [graphicsRevert, setGraphicsRevert] = useState<{
    prevPreset: GraphicsPreset;
    prevFps: TargetFps;
    secLeft: number;
  } | null>(null);
  const dynamicZoneTrack = resolveDynamicRadioTrack(currentZoneId);
  const hudLayout = sanitizeHudLayout(accessibility.hudLayout);

  useEffect(() => {
    if (!graphicsRevert || typeof window === 'undefined') return;
    if (graphicsRevert.secLeft <= 0) {
      onChangeGraphics(graphicsRevert.prevPreset);
      onChangeFps(graphicsRevert.prevFps);
      setGraphicsRevert(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setGraphicsRevert((cur) => (cur ? { ...cur, secLeft: cur.secLeft - 1 } : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [graphicsRevert, onChangeGraphics, onChangeFps]);

  const applyGraphicsWithRevert = (nextPreset: GraphicsPreset) => {
    if (nextPreset === graphicsPreset) return;
    if (!graphicsRevert) {
      setGraphicsRevert({
        prevPreset: graphicsPreset,
        prevFps: targetFps,
        secLeft: UI_CONFIG.motion.graphicsRevertSec,
      });
    }
    onChangeGraphics(nextPreset);
  };

  const applyFpsWithRevert = (nextFps: TargetFps) => {
    if (nextFps === targetFps) return;
    if (!graphicsRevert) {
      setGraphicsRevert({
        prevPreset: graphicsPreset,
        prevFps: targetFps,
        secLeft: UI_CONFIG.motion.graphicsRevertSec,
      });
    }
    onChangeFps(nextFps);
  };

  const updateHudElement = (id: HudElementId, patch: Partial<HudElementLayout>) => {
    onChangeAccessibility({
      ...accessibility,
      hudLayout: {
        ...hudLayout,
        [id]: {
          ...hudLayout[id],
          ...patch,
        },
      },
    });
  };

  const keyBindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS, ...(accessibility.keyBindings || {}) };
  const gamepadBindings: GamepadBindings = {
    ...DEFAULT_GAMEPAD_BINDINGS,
    ...(accessibility.gamepadBindings || {}),
  };

  useEffect(() => {
    if (!capturingKey || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        onChangeAccessibility({
          ...accessibility,
          keyBindings: { ...keyBindings, [capturingKey]: e.code },
        });
      }
      setCapturingKey(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [capturingKey, accessibility, keyBindings, onChangeAccessibility]);

  const toggleA11y = (
    key:
      | 'leftHandedTouch'
      | 'oneThumbTouch'
      | 'subtitlesEnabled'
      | 'reducedShake'
      | 'muteSafeCues'
      | 'analogDrivingSteer'
      | 'showFlightInstruments',
  ) => {
    onChangeAccessibility({ ...accessibility, [key]: !accessibility[key] });
  };

  const cycleGamepadBinding = (field: keyof GamepadBindings) => {
    const cur = gamepadBindings[field];
    const idx = GAMEPAD_CYCLE.indexOf(cur);
    const nextBtn = GAMEPAD_CYCLE[(idx + 1) % GAMEPAD_CYCLE.length];
    onChangeAccessibility({
      ...accessibility,
      gamepadBindings: { ...gamepadBindings, [field]: nextBtn },
    });
  };

  const estFps =
    diagnostics && diagnostics.governor.frameMsEma > 0
      ? Math.min(targetFps, Math.round(1000 / diagnostics.governor.frameMsEma))
      : targetFps;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060a0d]/88 p-4 pointer-events-auto safe-area-hud">
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0B1215] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
        <div className="chitenje-strip shrink-0" />
        <div className="p-5 flex flex-col min-h-0 flex-1">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white tracking-wide">
              {language === 'en' ? 'Settings' : 'Zosintha'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-[#162229] hover:bg-[#1f3039] min-h-[48px] min-w-[48px] flex items-center justify-center text-stone-200 cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className={`grid gap-2 mt-3 shrink-0 ${showDeveloperTab ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {(
            [
              ['general', language === 'en' ? 'Display & Audio' : 'Zithunzi & Mawu'],
              ['controls', language === 'en' ? 'Controls & Access' : 'Zoyendetsera'],
              ...(showDeveloperTab
                ? ([['developer', language === 'en' ? 'Developer' : 'Developer']] as Array<[SettingsTab, string]>)
                : []),
            ] as Array<[SettingsTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-xl px-3 py-2.5 min-h-[48px] font-display text-xs font-bold transition-colors cursor-pointer ${
                activeTab === id
                  ? id === 'developer'
                    ? 'bg-sky-500 text-[#071117]'
                    : 'bg-amber-500 text-[#0c1215]'
                  : 'border border-white/10 bg-[#142027] text-stone-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="mt-4 space-y-3.5 overflow-y-auto pr-1 text-xs">
          {activeTab === 'general' && (
            <>
              {/* Graphics & FPS */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display font-bold text-stone-200">{t.graphicsLabel}</span>
                  <div className="flex gap-1.5">
                    {(['low', 'medium', 'high'] as GraphicsPreset[]).map((p) => (
                      <button
                        key={p}
                        onClick={() => applyGraphicsWithRevert(p)}
                        className={`rounded-lg px-3.5 min-h-[48px] font-display text-xs font-bold uppercase cursor-pointer ${
                          graphicsPreset === p
                            ? 'bg-amber-500 text-[#0c1215]'
                            : 'bg-[#162229] text-stone-300 hover:bg-[#20303a]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="font-display font-bold text-stone-200">{t.fpsLabel}</span>
                  <div className="flex gap-1.5">
                    {([30, 60] as TargetFps[]).map((f) => (
                      <button
                        key={f}
                        onClick={() => applyFpsWithRevert(f)}
                        className={`rounded-lg px-4 min-h-[48px] font-mono-tabular text-xs font-bold cursor-pointer ${
                          targetFps === f
                            ? 'bg-sky-500 text-[#071117]'
                            : 'bg-[#162229] text-stone-300 hover:bg-[#20303a]'
                        }`}
                      >
                        {f} FPS
                      </button>
                    ))}
                  </div>
                </div>

                {graphicsRevert && (
                  <div
                    data-testid="graphics-revert-banner"
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/55 bg-[#201706] px-3 py-2 text-xs"
                  >
                    <span className="text-amber-200 font-semibold">
                      {language === 'en'
                        ? `Keep display settings? Reverting in ${graphicsRevert.secLeft}s`
                        : `Sungani zithunzi? Zibwerera m’masekondi ${graphicsRevert.secLeft}s`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setGraphicsRevert(null)}
                        className="rounded-md bg-amber-500 text-[#0b1215] px-3 min-h-[36px] font-display text-xs font-bold cursor-pointer"
                      >
                        {language === 'en' ? 'Keep' : 'Sungani'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeGraphics(graphicsRevert.prevPreset);
                          onChangeFps(graphicsRevert.prevFps);
                          setGraphicsRevert(null);
                        }}
                        className="rounded-md border border-white/20 bg-[#142027] text-stone-200 px-3 min-h-[36px] font-display text-xs font-bold cursor-pointer"
                      >
                        {language === 'en' ? 'Revert' : 'Bwezani'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Camera & RHD Cockpit Preferences */}
              <div
                data-testid="settings-camera-card"
                className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-display font-bold text-stone-100">
                    <Camera className="w-4 h-4 text-amber-400" />
                    <span>{language === 'en' ? 'Camera & Cockpit View' : 'Kamera & M’kati mwa Galimoto'}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-amber-300">
                    {`FOV ${accessibility.cameraFovDeg ?? UI_CONFIG.camera.defaultFov}°`}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CAMERA_ORDER.map((camId: CameraModeId) => {
                    const active = (accessibility.cameraMode ?? 'chase') === camId;
                    return (
                      <button
                        key={camId}
                        type="button"
                        onClick={() => onChangeAccessibility({ ...accessibility, cameraMode: camId })}
                        className={`rounded-lg px-2.5 min-h-[40px] font-mono-tabular text-[11px] font-bold uppercase cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-[#0c1215]'
                            : 'bg-[#162229] text-stone-300 hover:bg-[#20303a]'
                        }`}
                      >
                        {CAMERA_SHORT_LABELS[camId]}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <input
                    type="range"
                    aria-label={language === 'en' ? 'Camera FOV' : 'FOV ya Kamera'}
                    min={UI_CONFIG.camera.minFov}
                    max={UI_CONFIG.camera.maxFov}
                    step={1}
                    value={accessibility.cameraFovDeg ?? UI_CONFIG.camera.defaultFov}
                    onChange={(e) =>
                      onChangeAccessibility({ ...accessibility, cameraFovDeg: Number(e.target.value) })
                    }
                    className="w-full h-2 rounded-full accent-amber-400 bg-white/15 cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['cockpitHorizonLock', language === 'en' ? 'Horizon Lock' : 'Horizon Lock', Boolean(accessibility.cockpitHorizonLock)],
                      ['cockpitHeadBob', language === 'en' ? 'Head Bob' : 'Kugwedera', accessibility.cockpitHeadBob !== false],
                      ['cockpitVignette', language === 'en' ? 'Visor Vignette' : 'Vignette', accessibility.cockpitVignette !== false],
                    ] as const
                  ).map(([key, label, isOn]) => (
                    <button
                      key={key}
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      onClick={() => onChangeAccessibility({ ...accessibility, [key]: !isOn })}
                      className={`rounded-lg border px-3 min-h-[44px] font-display text-[11px] font-bold cursor-pointer ${
                        isOn
                          ? 'border-emerald-400/60 bg-[#0d241a] text-emerald-200'
                          : 'border-white/12 bg-[#142027] text-stone-400'
                      }`}
                    >
                      {`${label}: ${isOn ? 'ON' : 'OFF'}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Language, Sound & Haptics */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-display font-bold text-stone-200">
                    <Globe className="w-4 h-4 text-amber-400" />
                    <span>{language === 'en' ? 'Language' : 'Chilankhulo'}</span>
                  </span>
                  <button
                    onClick={onToggleLanguage}
                    className="rounded-lg bg-[#162229] hover:bg-[#20303a] border border-white/15 px-4 min-h-[48px] font-display font-bold text-white cursor-pointer"
                  >
                    {language === 'en' ? 'English (Switch to Chichewa)' : 'Chichewa (Sinthani ku English)'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="flex items-center gap-2 font-display font-bold text-stone-200">
                    {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                    <span>{language === 'en' ? 'Game Audio & Radio' : 'Mawu & Wailesi'}</span>
                  </span>
                  <button
                    onClick={onToggleMute}
                    className={`rounded-lg px-5 min-h-[48px] font-bold cursor-pointer ${
                      !muted ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#2a1518] text-red-200 border border-red-400/40'
                    }`}
                  >
                    {muted ? 'MUTED' : 'ON'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="flex items-center gap-2 font-display font-bold text-stone-200">
                    <Smartphone className="w-4 h-4 text-amber-400" />
                    <span>{t.hapticsLabel}</span>
                  </span>
                  <button
                    onClick={onToggleHaptics}
                    className={`rounded-lg px-5 min-h-[48px] font-bold cursor-pointer ${
                      hapticsEnabled ? 'bg-amber-500 text-[#0c1215]' : 'bg-[#162229] text-stone-400'
                    }`}
                  >
                    {hapticsEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {hapticsEnabled && (
                  <div className="pt-2 border-t border-white/10 space-y-1">
                    <div className="flex items-center justify-between text-xs text-stone-300">
                      <span>{language === 'en' ? 'Vibration Intensity' : 'Mphamvu ya Kunjenjemera'}</span>
                      <span className="font-mono-tabular text-amber-300">
                        {Math.round((accessibility.hapticIntensity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round((accessibility.hapticIntensity ?? 1) * 100)}
                      onChange={(e) =>
                        onChangeAccessibility({
                          ...accessibility,
                          hapticIntensity: Number(e.target.value) / 100,
                        })
                      }
                      aria-label={language === 'en' ? 'Vibration Intensity' : 'Mphamvu ya Kunjenjemera'}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                )}
              </div>

              {/* Radio Stations & Dynamic Location Tuner */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display font-bold text-stone-100">
                    <Radio className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{language === 'en' ? 'Radio Stations & Genres' : 'Wailesi & Mitundu ya Nyimbo'}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                    <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <span className="truncate max-w-[230px]">
                      {currentZoneName
                        ? currentZoneName
                        : language === 'en'
                          ? '5 Malawi Regional Stations'
                          : 'Madera 5 a Malawi'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/10">
                  <div className="min-w-0">
                    <div className="font-semibold text-stone-100">
                      {language === 'en' ? 'Dynamic Radio' : 'Dynamic Radio (Malinga ndi Dera)'}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {language === 'en'
                        ? 'Automatically switches genre stations based on your location in Malawi.'
                        : 'Imasintha nyimbo yokha malinga ndi dera la Malawi lomwe muli.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dynamicRadio}
                    onClick={onToggleDynamicRadio}
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                      dynamicRadio ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#162229] text-stone-300'
                    }`}
                  >
                    {dynamicRadio ? 'ON' : 'OFF'}
                  </button>
                </div>

                {muted && (
                  <div className="text-[11px] text-amber-300 pt-1">
                    {language === 'en'
                      ? 'Game audio is currently muted above. Unmute to hear radio stations.'
                      : 'Mawu azimitsidwa pamwambapa. Yatsani kuti mumve wailesi.'}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2.5 border-t border-white/10">
                  {RADIO_TRACKS.map((trk) => {
                    const isOff = trk.id === 'off';
                    const isAutoMatched = dynamicRadio && dynamicZoneTrack === trk.id;
                    const isManualSelected = !dynamicRadio && radioTrack === trk.id;
                    const isActive = isAutoMatched || isManualSelected;
                    return (
                      <button
                        key={trk.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onSelectRadioTrack(trk.id)}
                        className={`w-full text-left rounded-lg border px-3 py-2.5 min-h-[48px] flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                          isActive
                            ? isOff
                              ? 'border-stone-400/60 bg-[#182026] text-white'
                              : 'border-amber-400/80 bg-[#1e180b] text-white'
                            : 'border-white/10 bg-[#121b21] hover:border-white/25 hover:bg-[#162229] text-stone-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-display text-xs font-bold text-white truncate">
                            {isOff ? (
                              <VolumeX className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-stone-200' : 'text-stone-400'}`} />
                            ) : (
                              <Disc className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-amber-400' : 'text-stone-400'}`} />
                            )}
                            <span className="truncate">{language === 'en' ? trk.titleEn : trk.titleNy}</span>
                          </div>
                          <div className="text-[11px] font-mono-tabular text-stone-400 truncate mt-0.5">
                            {isOff
                              ? `${trk.freqLabel} · ${language === 'en' ? 'Engine & World Audio Only' : 'Mawu a Galimoto Okha'}`
                              : `${trk.freqLabel} · ${language === 'en' ? trk.genreEn : trk.genreNy} · ${trk.bpm} BPM · ${language === 'en' ? trk.regionEn : trk.regionNy}`}
                          </div>
                        </div>
                        <span
                          className={`font-mono-tabular text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            isAutoMatched
                              ? 'text-emerald-300'
                              : isManualSelected
                                ? 'text-amber-300'
                                : 'text-stone-400'
                          }`}
                        >
                          {isAutoMatched
                            ? language === 'en'
                              ? 'Auto · Live'
                              : 'Auto'
                            : isManualSelected
                              ? isOff
                                ? language === 'en'
                                  ? 'Muted'
                                  : 'Zimitsa'
                                : language === 'en'
                                  ? 'Selected'
                                  : 'Yasankhidwa'
                              : language === 'en'
                                ? 'Select'
                                : 'Sankhani'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Gameplay Assists */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-2">
                <div className="font-display font-bold text-amber-300 mb-1">{t.assistsHeader}</div>
                {(
                  [
                    ['steeringAssist', t.assistSteering],
                    ['autoBrake', t.assistAutoBrake],
                    ['slowerHazards', t.assistSlowerHazards],
                    ['extraGroundTime', t.assistExtraGroundTime],
                    ['reducedMotion', t.assistReducedMotion],
                  ] as Array<[keyof AssistSettings, string]>
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <span className="text-stone-300">{label}</span>
                    <button
                      onClick={() => onToggleAssist(key)}
                      className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer shrink-0 ${
                        assistSettings[key] ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#162229] text-stone-400'
                      }`}
                    >
                      {assistSettings[key] ? 'ON' : 'OFF'}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'controls' && (
            <>
              {/* Driving & Flight Control Preferences */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 font-display font-bold text-amber-300">
                  <Gamepad2 className="w-4 h-4" />
                  <span>{language === 'en' ? 'Touch & HUD Preferences' : 'Zoyendetsera & HUD'}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-stone-200">{t.oneThumbModeLabel}</div>
                    <div className="text-[11px] text-stone-400">
                      {language === 'en'
                        ? 'Steer and throttle with a single thumb pad when driving on portrait phones.'
                        : 'Yendetsani ndi chala chimodzi pa foni.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleA11y('oneThumbTouch')}
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer shrink-0 ${
                      accessibility.oneThumbTouch ? 'bg-teal-500 text-[#071412]' : 'bg-[#162229] text-stone-400'
                    }`}
                  >
                    {accessibility.oneThumbTouch ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <div>
                    <div className="font-semibold text-stone-200">
                      {language === 'en' ? 'Driving Steering Mode' : 'Chiwongero cha Galimoto'}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {language === 'en'
                        ? 'Choose between broad Left/Right buttons or a continuous analog thumb pad.'
                        : 'Sankhani mabatani kapena choyendetsera chosalala.'}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleA11y('analogDrivingSteer')}
                    className={`rounded-lg px-3.5 min-h-[48px] font-bold cursor-pointer shrink-0 ${
                      accessibility.analogDrivingSteer
                        ? 'bg-sky-500 text-[#071117]'
                        : 'bg-[#162229] text-stone-200 border border-white/15'
                    }`}
                  >
                    {accessibility.analogDrivingSteer ? 'Analog Stick' : 'L/R Buttons'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <div>
                    <div className="font-semibold text-stone-200">
                      {language === 'en' ? 'Flight Instrument View' : 'Zida za Ndege (Instruments)'}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {language === 'en'
                        ? 'Show VSI, wind speed, trim controls & assist toggles tucked at the edge.'
                        : 'Onetsani VSI, mphepo, trim ndi thandizo m’mbali.'}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleA11y('showFlightInstruments')}
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer shrink-0 ${
                      accessibility.showFlightInstruments
                        ? 'bg-emerald-500 text-[#07140d]'
                        : 'bg-[#162229] text-stone-400'
                    }`}
                  >
                    {accessibility.showFlightInstruments ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-200">
                      {language === 'en' ? 'Touch Button Scale' : 'Kukula kwa Mabatani'}
                    </span>
                    <span className="font-mono-tabular font-bold text-amber-300">
                      {Math.round(accessibility.controlScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={85}
                    max={135}
                    step={5}
                    value={Math.round(accessibility.controlScale * 100)}
                    onChange={(e) =>
                      onChangeAccessibility({ ...accessibility, controlScale: Number(e.target.value) / 100 })
                    }
                    className="w-full h-8 accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-200">{t.controlOpacityLabel}</span>
                    <span className="font-mono-tabular font-bold text-teal-300">
                      {Math.round((accessibility.controlOpacity ?? 0.9) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={100}
                    step={5}
                    value={Math.round((accessibility.controlOpacity ?? 0.9) * 100)}
                    onChange={(e) =>
                      onChangeAccessibility({ ...accessibility, controlOpacity: Number(e.target.value) / 100 })
                    }
                    className="w-full h-8 accent-teal-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="font-semibold text-stone-200">{t.textSizeLabel}</span>
                  <div className="flex gap-1.5">
                    {(['normal', 'large'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangeAccessibility({ ...accessibility, textScale: sz })}
                        className={`rounded-lg px-3.5 min-h-[48px] font-bold cursor-pointer ${
                          (accessibility.textScale ?? 'normal') === sz
                            ? 'bg-amber-500 text-[#0c1215]'
                            : 'bg-[#162229] text-stone-300'
                        }`}
                      >
                        {sz === 'normal' ? t.textSizeNormal : t.textSizeLarge}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-200">{t.cameraShakeLabel}</span>
                    <span className="font-mono-tabular font-bold text-amber-300">
                      {Math.round((accessibility.shakeScale ?? (accessibility.reducedShake ? 0 : 1)) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={150}
                    step={10}
                    value={Math.round((accessibility.shakeScale ?? (accessibility.reducedShake ? 0 : 1)) * 100)}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      onChangeAccessibility({
                        ...accessibility,
                        shakeScale: pct / 100,
                        reducedShake: pct === 0,
                      });
                    }}
                    className="w-full h-8 accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="font-semibold text-stone-200">{t.showHintsLabel}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeAccessibility({
                        ...accessibility,
                        hintsDisabled: !accessibility.hintsDisabled,
                      })
                    }
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer ${
                      !accessibility.hintsDisabled ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#162229] text-stone-400'
                    }`}
                  >
                    {!accessibility.hintsDisabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* HUD Element Layout (Reposition & Resize Speedometer, Minimap, Pursuit Bar) */}
              <div
                data-testid="hud-layout-settings"
                className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-display font-bold text-amber-300">
                      <LayoutGrid className="w-4 h-4 shrink-0" />
                      <span>{t.hudLayoutTitle}</span>
                    </div>
                    <p className="text-[11px] text-stone-400 mt-0.5">{t.hudLayoutDesc}</p>
                  </div>
                  <button
                    type="button"
                    data-testid="hud-reset-all-btn"
                    onClick={() =>
                      onChangeAccessibility({
                        ...accessibility,
                        hudLayout: createDefaultHudLayout(),
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#162229] hover:bg-[#1f3039] px-3 min-h-[44px] font-semibold text-stone-200 cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.hudResetAllBtn}</span>
                  </button>
                </div>

                {/* Live Mini Viewport Preview */}
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-stone-400">{t.hudPreviewLabel}</div>
                  <div
                    data-testid="hud-layout-preview"
                    className="relative h-36 sm:h-40 w-full overflow-hidden rounded-lg border border-white/15 bg-gradient-to-b from-[#0f222e] via-[#091319] to-[#11191d]"
                  >
                    {/* Subtle status bar guide at top center */}
                    <div
                      aria-hidden="true"
                      className="absolute top-2 left-1/2 -translate-x-1/2 w-[54%] h-4 rounded border border-white/10 bg-[#060b0f]/75 flex items-center justify-center text-[8px] font-mono-tabular text-stone-400"
                    >
                      STATUS BAR
                    </div>
                    {/* Subtle horizon / road visual */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent pointer-events-none"
                    />
                    {HUD_ELEMENTS.map((el) => {
                      const cfg = hudLayout[el.id];
                      const coords = getAnchorPreviewCoords(cfg.position);
                      const active = selectedHudElement === el.id;
                      const previewOffsetX = Math.round(cfg.offsetX * 0.14);
                      const previewOffsetY = Math.round(cfg.offsetY * 0.12);
                      const previewScale = Math.max(0.7, Math.min(1.3, cfg.scale * 0.92));
                      return (
                        <button
                          key={el.id}
                          type="button"
                          onClick={() => setSelectedHudElement(el.id)}
                          style={{
                            top: coords.top,
                            bottom: coords.bottom,
                            left: coords.left,
                            right: coords.right,
                            transform: `translate(calc(${coords.tx} + ${previewOffsetX}px), ${previewOffsetY}px) scale(${previewScale})`,
                            transformOrigin: cfg.position.replace('-', ' '),
                          }}
                          className={`absolute rounded border px-2 py-1 text-[9px] font-mono-tabular font-bold transition-colors cursor-pointer ${
                            active
                              ? 'z-20 border-amber-400 bg-amber-500/25 text-amber-100 shadow-md'
                              : 'z-10 border-white/20 bg-[#0a1318]/88 text-stone-300 hover:border-white/40'
                          }`}
                        >
                          {el.previewTag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Element Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {HUD_ELEMENTS.map((el) => {
                    const cfg = hudLayout[el.id];
                    const active = selectedHudElement === el.id;
                    const anchorInfo = HUD_ANCHORS.find((a) => a.id === cfg.position);
                    const anchorText = language === 'en' ? anchorInfo?.labelEn : anchorInfo?.labelNy;
                    return (
                      <button
                        key={el.id}
                        type="button"
                        data-testid={`hud-element-tab-${el.id}`}
                        onClick={() => setSelectedHudElement(el.id)}
                        className={`flex flex-col items-start justify-center rounded-lg border px-3 py-2 min-h-[48px] text-left cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-500/18 text-amber-100'
                            : 'border-white/10 bg-[#121b21] text-stone-300 hover:border-white/25'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-semibold text-xs">
                          {el.id === 'speedometer' ? (
                            <Gauge className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          ) : el.id === 'minimap' ? (
                            <Compass className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                          )}
                          <span>{language === 'en' ? el.labelEn : el.labelNy}</span>
                        </span>
                        <span className="text-[10px] font-mono-tabular text-stone-400 mt-0.5">
                          {anchorText} · {Math.round(cfg.scale * 100)}%
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Element Editor */}
                {(() => {
                  const activeDef = HUD_ELEMENTS.find((e) => e.id === selectedHudElement)!;
                  const activeCfg = hudLayout[selectedHudElement];
                  const defCfg = DEFAULT_HUD_LAYOUT[selectedHudElement];
                  const isModified =
                    activeCfg.position !== defCfg.position ||
                    activeCfg.scale !== defCfg.scale ||
                    activeCfg.offsetX !== defCfg.offsetX ||
                    activeCfg.offsetY !== defCfg.offsetY;

                  return (
                    <div className="space-y-3 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-stone-100">
                          {language === 'en' ? activeDef.labelEn : activeDef.labelNy}
                        </span>
                        <button
                          type="button"
                          data-testid="hud-reset-element-btn"
                          disabled={!isModified}
                          onClick={() => updateHudElement(selectedHudElement, { ...defCfg })}
                          className={`rounded-lg border px-3 min-h-[44px] text-xs font-semibold cursor-pointer ${
                            isModified
                              ? 'border-white/15 bg-[#162229] hover:bg-[#1f3039] text-stone-200'
                              : 'border-white/5 bg-[#11191e] text-stone-500 cursor-default'
                          }`}
                        >
                          {t.hudResetOneBtn}
                        </button>
                      </div>

                      {/* 6-Zone Anchor Position */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-stone-300">{t.hudPositionLabel}</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {HUD_ANCHORS.map((anchor) => {
                            const selected = activeCfg.position === anchor.id;
                            return (
                              <button
                                key={anchor.id}
                                type="button"
                                data-testid={`hud-anchor-${anchor.id}`}
                                onClick={() =>
                                  updateHudElement(selectedHudElement, {
                                    position: anchor.id,
                                    offsetX: 0,
                                    offsetY: 0,
                                  })
                                }
                                className={`rounded-lg border px-2 min-h-[44px] text-[11px] font-semibold cursor-pointer ${
                                  selected
                                    ? 'border-sky-400 bg-sky-500 text-[#071117]'
                                    : 'border-white/10 bg-[#162229] text-stone-300 hover:border-white/25'
                                }`}
                              >
                                {language === 'en' ? anchor.labelEn : anchor.labelNy}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Scale Slider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-stone-200">{t.hudSizeLabel}</span>
                          <span className="font-mono-tabular font-bold text-amber-300">
                            {Math.round(activeCfg.scale * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          data-testid="hud-scale-slider"
                          aria-label={`${activeDef.labelEn} ${t.hudSizeLabel}`}
                          min={70}
                          max={140}
                          step={5}
                          value={Math.round(activeCfg.scale * 100)}
                          onChange={(e) =>
                            updateHudElement(selectedHudElement, {
                              scale: Number(e.target.value) / 100,
                            })
                          }
                          className="w-full h-8 accent-amber-400 cursor-pointer"
                        />
                      </div>

                      {/* Fine Offset X / Y Sliders */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-stone-300">{t.hudOffsetXLabel}</span>
                            <span className="font-mono-tabular font-bold text-teal-300">
                              {activeCfg.offsetX > 0 ? `+${activeCfg.offsetX}` : activeCfg.offsetX}px
                            </span>
                          </div>
                          <input
                            type="range"
                            data-testid="hud-offset-x-slider"
                            aria-label={`${activeDef.labelEn} ${t.hudOffsetXLabel}`}
                            min={-160}
                            max={160}
                            step={10}
                            value={activeCfg.offsetX}
                            onChange={(e) =>
                              updateHudElement(selectedHudElement, {
                                offsetX: Number(e.target.value),
                              })
                            }
                            className="w-full h-8 accent-teal-400 cursor-pointer"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-stone-300">{t.hudOffsetYLabel}</span>
                            <span className="font-mono-tabular font-bold text-teal-300">
                              {activeCfg.offsetY > 0 ? `+${activeCfg.offsetY}` : activeCfg.offsetY}px
                            </span>
                          </div>
                          <input
                            type="range"
                            data-testid="hud-offset-y-slider"
                            aria-label={`${activeDef.labelEn} ${t.hudOffsetYLabel}`}
                            min={-160}
                            max={160}
                            step={10}
                            value={activeCfg.offsetY}
                            onChange={(e) =>
                              updateHudElement(selectedHudElement, {
                                offsetY: Number(e.target.value),
                              })
                            }
                            className="w-full h-8 accent-teal-400 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Accessibility Toggles */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-2">
                {(
                  [
                    [
                      'leftHandedTouch',
                      language === 'en'
                        ? 'Left-Handed Touch Layout (Swap Steering & Pedals)'
                        : 'Mabatani a Kumanzere (Sinthani Mbali)',
                    ],
                    [
                      'subtitlesEnabled',
                      language === 'en'
                        ? 'Ambient Radio Captions (Live Dispatch Ticker)'
                        : 'Mawu a Wailesi Pamwamba',
                    ],
                    [
                      'muteSafeCues',
                      language === 'en'
                        ? 'Mute-Safe Visual Alert Indicators'
                        : 'Zizindikiro za Chenjezo Popanda Mawu',
                    ],
                    [
                      'reducedShake',
                      language === 'en'
                        ? 'Reduced Camera Shake & Hitstop'
                        : 'Kuchepetsa Kugwedezeka kwa Kamera',
                    ],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <span className="text-stone-300">{label}</span>
                    <button
                      onClick={() => toggleA11y(key)}
                      className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer shrink-0 ${
                        accessibility[key] ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#162229] text-stone-400'
                      }`}
                    >
                      {accessibility[key] ? 'ON' : 'OFF'}
                    </button>
                  </div>
                ))}
              </div>

              {/* Keyboard & Gamepad Rebinding */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display font-bold text-amber-300">{t.rebindTitle}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturingKey(null);
                      onChangeAccessibility({
                        ...accessibility,
                        keyBindings: { ...DEFAULT_KEY_BINDINGS },
                        gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
                      });
                    }}
                    className="rounded-lg border border-white/15 bg-[#162229] hover:bg-[#1f3039] px-3 min-h-[44px] font-semibold text-stone-200 cursor-pointer"
                  >
                    {t.resetBindingsBtn}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {REBINDABLE_KEYS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCapturingKey(item.id)}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 min-h-[44px] text-left cursor-pointer ${
                        capturingKey === item.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                          : 'border-white/10 bg-[#121b21] text-stone-200 hover:border-white/25'
                      }`}
                    >
                      <span className="truncate">{language === 'en' ? item.labelEn : item.labelNy}</span>
                      <span className="font-mono-tabular font-bold text-amber-300 shrink-0">
                        {capturingKey === item.id ? t.pressKeyToBind : keyBindings[item.id] ?? DEFAULT_KEY_BINDINGS[item.id]}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-2 border-t border-white/10">
                  {(
                    [
                      ['boostButton', 'Boost'],
                      ['interactButton', 'Interact'],
                      ['brakeButton', 'Brake'],
                      ['airDescendButton', 'Air Descend'],
                      ['pauseButton', 'Pause'],
                      ['pullOverButton', 'Pull Over'],
                    ] as Array<[keyof GamepadBindings, string]>
                  ).map(([field, label]) => (
                    <button
                      key={field}
                      type="button"
                      onClick={() => cycleGamepadBinding(field)}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-[#121b21] hover:border-teal-400/50 px-2.5 min-h-[44px] text-[11px] cursor-pointer"
                    >
                      <span className="text-stone-300 truncate">{label}</span>
                      <span className="font-mono-tabular font-bold text-teal-300 shrink-0">
                        {GAMEPAD_LABELS[gamepadBindings[field]] ?? `Btn ${gamepadBindings[field]}`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Colour-Blind Palette */}
              <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 font-display font-bold text-amber-300">
                  <Eye className="w-4 h-4" />
                  <span>{language === 'en' ? 'Colour-Blind Minimap Palette' : 'Mitundu ya Mapu'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      ['off', 'Standard'],
                      ['deuteranopia', 'Deuteranopia'],
                      ['protanopia', 'Protanopia'],
                      ['tritanopia', 'Tritanopia'],
                    ] as Array<[ColorBlindMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      onClick={() => onChangeAccessibility({ ...accessibility, colorBlindMode: mode })}
                      className={`rounded-lg px-2.5 min-h-[48px] font-semibold cursor-pointer ${
                        accessibility.colorBlindMode === mode
                          ? 'bg-sky-500 text-[#071117]'
                          : 'bg-[#162229] text-stone-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Two-step Local Save Reset */}
              <div className="rounded-xl border border-red-500/30 bg-[#1a0d10] p-3.5 space-y-2">
                <div className="font-display font-bold text-red-300">
                  {language === 'en' ? 'Local Save Management (Offline Ready)' : 'Kusunga M’foni'}
                </div>
                {!confirmReset ? (
                  <button
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-2 rounded-lg border border-red-400/50 bg-[#2a1216] hover:bg-[#3a181e] px-4 min-h-[48px] font-semibold text-red-200 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Campaign & Garage Save</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        onResetSave();
                        setConfirmReset(false);
                      }}
                      className="rounded-lg bg-red-600 hover:bg-red-500 px-4 min-h-[48px] font-bold text-white cursor-pointer"
                    >
                      Confirm Full Reset
                    </button>
                    <button
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg bg-[#162229] px-4 min-h-[48px] text-stone-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Crash & Fall Damage Debug */}
              <div className="rounded-xl border border-rose-400/25 bg-[#0b1115] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display font-bold text-rose-300">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Crash &amp; Fall Damage Debug</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-stone-400 uppercase">
                    {crashTelemetry ? `${crashTelemetry.vehicleState} · ${crashTelemetry.lastTier}` : 'INTACT'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {onDebugDropCar && (
                    <>
                      <button
                        type="button"
                        onClick={() => onDebugDropCar(18)}
                        className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0c1215] px-3 min-h-[44px] font-display font-bold cursor-pointer"
                      >
                        Drop Car (18m)
                      </button>
                      <button
                        type="button"
                        onClick={() => onDebugDropCar(32)}
                        className="rounded-lg bg-rose-500 hover:bg-rose-400 text-white px-3 min-h-[44px] font-display font-bold cursor-pointer"
                      >
                        Drop Car (32m Lethal)
                      </button>
                    </>
                  )}
                  {onToggleSeatbelt && (
                    <button
                      type="button"
                      onClick={onToggleSeatbelt}
                      className="rounded-lg bg-[#16242d] hover:bg-[#1f3441] border border-white/15 px-3 min-h-[44px] font-display font-bold text-stone-200 cursor-pointer"
                    >
                      Seatbelt: {crashTelemetry?.seatbeltFastened === false ? 'OFF (75%)' : 'ON (40%)'}
                    </button>
                  )}
                  {onDebugRepairCrash && (
                    <button
                      type="button"
                      onClick={onDebugRepairCrash}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3 min-h-[44px] font-display font-bold cursor-pointer"
                    >
                      Repair / Reset Wreck
                    </button>
                  )}
                </div>

                {crashTelemetry && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-tabular">
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Impact / Tier</div>
                      <div className="text-white font-bold">
                        {crashTelemetry.lastImpactSpeedKmh} km/h · {crashTelemetry.lastTier}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Last Fall Drop</div>
                      <div className="text-white font-bold">
                        {crashTelemetry.lastFallDropM.toFixed(1)} m {crashTelemetry.airborne ? '(AIR)' : ''}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Crumple / FX</div>
                      <div className="text-amber-300 font-bold">
                        {crashTelemetry.crumplePct}% {crashTelemetry.fireActive ? '· FIRE' : crashTelemetry.smokeActive ? '· SMOKE' : ''}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Occupant HP</div>
                      <div className="text-emerald-300 font-bold">
                        {crashTelemetry.occupantHealth}% {crashTelemetry.ejectedRagdollActive ? '· EJECTED' : ''}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'developer' && showDeveloperTab && (
            <>
              <div className="rounded-xl border border-sky-400/30 bg-[#0b141a] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 font-display font-bold text-sky-300">
                  <Wrench className="w-4 h-4" />
                  <span>Developer &amp; Renderer Controls</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-white">Touch Layout Preview</div>
                    <div className="text-[11px] text-stone-400">
                      Render full Android multi-touch controls on desktop and hide keyboard badges.
                    </div>
                  </div>
                  <button
                    onClick={onToggleTouchLayoutPreview}
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer shrink-0 ${
                      touchLayoutPreview ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#162229] text-stone-300'
                    }`}
                  >
                    {touchLayoutPreview ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="text-stone-300">{t.postFxLabel}</span>
                  <button
                    onClick={onTogglePostProcessing}
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer ${
                      postProcessingEnabled ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#162229] text-stone-300'
                    }`}
                  >
                    {postProcessingEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="text-stone-300">{t.governorLabel}</span>
                  <button
                    onClick={onToggleGovernorLocked}
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer ${
                      !governorLocked ? 'bg-sky-500 text-[#071117]' : 'bg-[#162229] text-stone-300'
                    }`}
                  >
                    {governorLocked ? t.governorLocked : t.governorAuto}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="text-stone-300">{t.forceWebglLabel}</span>
                  <button
                    onClick={onToggleForceWebgl}
                    className={`rounded-lg px-4 min-h-[48px] font-bold cursor-pointer ${
                      forceWebgl ? 'bg-amber-500 text-[#0c1215]' : 'bg-[#162229] text-stone-300'
                    }`}
                  >
                    {forceWebgl ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    onClick={onTestWebGpu}
                    className="rounded-lg bg-[#16242d] hover:bg-[#1f3441] border border-sky-400/40 px-4 min-h-[48px] font-display font-bold text-sky-200 cursor-pointer"
                  >
                    {t.testWebGpuBtn}
                  </button>
                  <button
                    onClick={onOpenShowcase}
                    className="rounded-lg bg-[#16242d] hover:bg-[#1f3441] border border-amber-400/40 px-4 min-h-[48px] font-display font-bold text-amber-200 cursor-pointer"
                  >
                    Before / After 3D
                  </button>
                </div>

                {webgpuTrialNote && (
                  <div className="rounded-lg bg-[#070c10] border border-sky-400/25 px-3 py-2 font-mono-tabular text-[11px] text-sky-200">
                    {webgpuTrialNote}
                  </div>
                )}
              </div>

              {/* Rural Bandit Ambush Debug (dev-gated) */}
              {AMBUSH_CONFIG.debug.enabled && (
              <div className="rounded-xl border border-amber-400/25 bg-[#0b1115] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display font-bold text-amber-300">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Rural Bandit Ambush Debug</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-stone-400">
                    {ambushTelemetry ? `${ambushTelemetry.phase} · ${ambushTelemetry.roadTag}` : 'IDLE'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {onDebugForceAmbush && (
                    <button
                      type="button"
                      onClick={onDebugForceAmbush}
                      className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0c1215] px-3 min-h-[44px] font-display font-bold cursor-pointer"
                    >
                      Force Ambush
                    </button>
                  )}
                  {onDebugResetAmbushCooldowns && (
                    <button
                      type="button"
                      onClick={onDebugResetAmbushCooldowns}
                      className="rounded-lg bg-[#16242d] hover:bg-[#1f3441] border border-white/15 px-3 min-h-[44px] font-display font-bold text-stone-200 cursor-pointer"
                    >
                      Reset Cooldowns
                    </button>
                  )}
                  {onDebugInjectAmbushFine && (
                    <button
                      type="button"
                      onClick={onDebugInjectAmbushFine}
                      className="rounded-lg bg-[#16242d] hover:bg-[#1f3441] border border-white/15 px-3 min-h-[44px] font-display font-bold text-amber-200 cursor-pointer"
                    >
                      Inject MK 500 Fine
                    </button>
                  )}
                </div>

                {onDebugSetAmbushSignalOverride && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-stone-400 mr-1">Signal Override:</span>
                    {([null, 0, 1, 2, 3, 4] as const).map((bars) => {
                      const active = (ambushTelemetry?.signalOverrideBars ?? null) === bars;
                      return (
                        <button
                          key={bars === null ? 'auto' : String(bars)}
                          type="button"
                          onClick={() => onDebugSetAmbushSignalOverride(bars)}
                          className={`rounded-lg px-2.5 min-h-[38px] font-mono-tabular text-[11px] font-bold border cursor-pointer ${
                            active
                              ? 'bg-emerald-500 text-[#07140d] border-emerald-400'
                              : 'bg-[#121b21] text-stone-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {bars === null ? 'Auto' : `${bars} bar`}
                        </button>
                      );
                    })}
                  </div>
                )}

                {ambushTelemetry && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-tabular">
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Triggers / Esc</div>
                      <div className="text-white font-bold">
                        {ambushTelemetry.counters.triggers} / {ambushTelemetry.counters.escapes}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">990 Rescues / Hijacks</div>
                      <div className="text-white font-bold">
                        {ambushTelemetry.counters.policeRescues} / {ambushTelemetry.counters.hijacks}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Waivers (Full/Part)</div>
                      <div className="text-emerald-300 font-bold">
                        {ambushTelemetry.counters.fullWaivers} / {ambushTelemetry.counters.partialWaivers}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Ledger / Director</div>
                      <div className="text-amber-300 font-bold truncate">
                        MK {ambushTelemetry.ambushFineTotalMk.toLocaleString()} · {ambushTelemetry.lastEligibilityReason}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Performance Counters */}
              {diagnostics && (
                <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5 space-y-2 font-mono-tabular">
                  <div className="flex items-center gap-2 font-display font-bold text-amber-300">
                    <Cpu className="w-4 h-4" />
                    <span>Performance Counters</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Est. FPS / Cap</div>
                      <div className="text-emerald-300 font-bold">
                        {estFps} / {targetFps}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Frame EMA</div>
                      <div className="text-white font-bold">{diagnostics.governor.frameMsEma.toFixed(1)} ms</div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Post-FX EMA</div>
                      <div className="text-sky-300 font-bold">{diagnostics.governor.postFxMsEma.toFixed(2)} ms</div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Render Res</div>
                      <div className="text-white font-bold">
                        {diagnostics.resolution.renderWidth}×{diagnostics.resolution.renderHeight}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Effective DPR</div>
                      <div className="text-amber-300 font-bold">
                        {diagnostics.resolution.effectiveDpr}x (Nat {diagnostics.resolution.nativeDpr}x)
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#121b21] p-2">
                      <div className="text-stone-400">Gov Stage / GLBs</div>
                      <div className="text-white font-bold">
                        S{diagnostics.governor.stage} · {diagnostics.glbLoadedCount}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
