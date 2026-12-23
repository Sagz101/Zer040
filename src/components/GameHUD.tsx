import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  AccessibilitySettings,
  AircraftKind,
  CoopHazardCallout,
  CoopRoomState,
  HudElementLayout,
  InputSource,
  LandingSiteId,
  Language,
  QuickChatKey,
  RadioMessage,
  TelemetrySnapshot,
} from '../types/game';
import { QUICK_CHAT_LABELS, TRANSLATIONS } from '../i18n/translations';
import { AIRCRAFT_PROFILES, isAirVehicleMode, isFixedWingKind, isHelicopterKind } from '../game/flightPhysics';
import { getRadioTrackMeta } from '../game/radioData';
import { sanitizeHudLayout } from '../game/saveSystem';
import { EscapeRouteOverlay } from './EscapeRouteOverlay';
import { Minimap } from './Minimap';
import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Flame,
  MapPin,
  MessageSquare,
  Music,
  Pause,
  PhoneCall,
  Plane,
  Radio,
  Rocket,
  ShieldAlert,
  Smartphone,
  RadioTower,
  Trophy,
  Users,
  X,
} from 'lucide-react';

type VirtualAction =
  | 'accel'
  | 'brake'
  | 'left'
  | 'right'
  | 'boost'
  | 'climb'
  | 'descend'
  | 'yawLeft'
  | 'yawRight';

interface GameHUDProps {
  telemetry: TelemetrySnapshot;
  radio: RadioMessage | null;
  language: Language;
  coopRoom: CoopRoomState | null;
  showTouchControls: boolean;
  inputSource: InputSource;
  accessibility: AccessibilitySettings;
  achievementToast?: { title: string; rewardMk: number } | null;
  onPullOver: () => void;
  onPolicePullOver: () => void;
  onConfirmPlate: () => void;
  onDismissPlate: () => void;
  onHandoffPing: () => void;
  onPause: () => void;
  onExitEnter: () => void;
  onInteract: () => void;
  onToggleFlightAssist: () => void;
  onToggleYawAssist: () => void;
  onToggleHoverAssist: () => void;
  onStartEngine: () => void;
  onShutDownEngine: () => void;
  onSelectLandingSite: (site: LandingSiteId) => void;
  onGoAround: () => void;
  onFlightThrottle: (pct: number | null) => void;
  onFlightCollective: (pct: number | null) => void;
  onAdjustTrim: (deltaRad: number, reset?: boolean) => void;
  onTogglePumaCargo: () => void;
  onClaimPilotSeat: () => void;
  onSendQuickChat: (key: QuickChatKey) => void;
  onSendHazardCallout: (kind: CoopHazardCallout['kind']) => void;
  onPingMap: (wx: number, wz: number) => void;
  onPingRingRoute: (wx: number, wz: number) => void;
  onActivateRocket: () => void;
  onTouchJoystick: (nx: number, ny: number) => void;
  onVirtualControl: (action: VirtualAction, active: boolean) => void;
  onQuickBoardAircraft?: (kind: AircraftKind) => void;
  onToggleFlaps?: () => void;
  onToggleGear?: () => void;
  onSwapOutfit?: () => void;
  onCallPolice?: () => void;
  onToggleSeatbelt?: () => void;
  onDismissOneTimeHint?: (hintId: string) => void;
  starterHintVisible?: boolean;
  minimalHud?: boolean;
  onToggleMinimalHud?: () => void;
  onCycleCamera?: () => void;
  onDismissStarterHint?: () => void;
}

const DRIVER_QUICK_CHAT_ORDER: QuickChatKey[] = [
  'takeRoute',
  'takeBonusBranch',
  'waitForMe',
  'readyToBoard',
  'runwayInSight',
  'incomingFire',
  'useBoost',
  'obstacleAhead',
];

const LAW_QUICK_CHAT_ORDER: QuickChatKey[] = [
  'plateVerified',
  'suspectSpotted',
  'pullOverNow',
  'handoffReady',
  'takeRoute',
  'waitForMe',
];

interface VerticalSliderProps {
  label: string;
  valuePct: number;
  accentColor: 'amber' | 'emerald';
  onChange: (pct: number) => void;
}

function VerticalSliderControl({ label, valuePct, accentColor, onChange }: VerticalSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    onChange(Math.round(ratio * 100));
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none touch-btn">
      <div className="font-mono-tabular text-[11px] font-bold text-white bg-[#0c1317]/90 border border-white/15 rounded-md px-2 py-0.5">
        {label} {valuePct}%
      </div>
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          e.preventDefault();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current === e.pointerId) {
            updateFromClientY(e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current === e.pointerId) pointerIdRef.current = null;
        }}
        onPointerCancel={() => {
          pointerIdRef.current = null;
        }}
        onLostPointerCapture={() => {
          pointerIdRef.current = null;
        }}
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valuePct}
        className="relative w-11 sm:w-14 h-32 sm:h-36 rounded-2xl border-2 border-white/25 bg-[#0a1216]/90 overflow-hidden shadow-xl cursor-pointer touch-none"
      >
        <div
          className={`absolute bottom-0 inset-x-0 transition-[height] duration-75 ${
            accentColor === 'amber' ? 'bg-amber-500/45' : 'bg-emerald-500/45'
          }`}
          style={{ height: `${valuePct}%` }}
        />
        <div
          className={`absolute inset-x-1.5 h-4 -mb-2 rounded-lg border border-white/60 shadow ${
            accentColor === 'amber' ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
          style={{ bottom: `${valuePct}%` }}
        />
      </div>
    </div>
  );
}

interface AnalogSteerPadProps {
  onSteer: (nx: number) => void;
}

function AnalogSteerPad({ onSteer }: AnalogSteerPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobX, setKnobX] = useState(0);

  const updateFromClientX = (clientX: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const half = Math.max(1, rect.width * 0.4);
    const dx = clientX - (rect.left + rect.width / 2);
    const nx = Math.max(-1, Math.min(1, dx / half));
    setKnobX(nx);
    onSteer(nx);
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnobX(0);
    onSteer(0);
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.preventDefault();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          updateFromClientX(e.clientX);
        }
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
      aria-label="Analog Steering"
      className="relative w-36 sm:w-44 h-16 rounded-2xl border-2 border-white/25 bg-[#0c1317]/88 flex items-center justify-center touch-btn shadow-xl cursor-pointer"
    >
      <div className="w-24 sm:w-28 h-1 rounded-full bg-white/15 pointer-events-none" />
      <div
        className="absolute w-12 h-12 rounded-xl border border-amber-300/80 bg-amber-400/90 text-[#0c1215] flex items-center justify-center font-display text-[10px] font-bold pointer-events-none shadow"
        style={{ transform: `translateX(${Math.round(knobX * 42)}px)` }}
      >
        STEER
      </div>
    </div>
  );
}

interface OneThumbDrivePadProps {
  rocketActive: boolean;
  onSteer: (nx: number) => void;
  onVirtualControl: (action: VirtualAction, active: boolean) => void;
}

function OneThumbDrivePad({ rocketActive, onSteer, onVirtualControl }: OneThumbDrivePadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const activeHoldRef = useRef<'accel' | 'brake' | 'climb' | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const setHoldAction = (next: 'accel' | 'brake' | 'climb' | null) => {
    if (activeHoldRef.current === next) return;
    if (activeHoldRef.current) onVirtualControl(activeHoldRef.current, false);
    activeHoldRef.current = next;
    if (next) onVirtualControl(next, true);
  };

  const updateFromPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const halfW = Math.max(1, rect.width * 0.38);
    const halfH = Math.max(1, rect.height * 0.5);
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const nx = Math.max(-1, Math.min(1, dx / halfW));
    const ny = Math.max(-1, Math.min(1, dy / halfH));
    setKnobPos({ x: nx, y: ny });
    onSteer(nx);
    const relY = (clientY - rect.top) / Math.max(1, rect.height);
    if (relY > 0.68) {
      setHoldAction(rocketActive ? 'climb' : 'brake');
    } else {
      setHoldAction('accel');
    }
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    onSteer(0);
    setHoldAction(null);
  };

  return (
    <div
      ref={padRef}
      data-testid="one-thumb-pad"
      onPointerDown={(e) => {
        e.preventDefault();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateFromPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          updateFromPoint(e.clientX, e.clientY);
        }
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
      aria-label="One-Thumb Drive Pad"
      className="relative w-36 h-24 rounded-2xl border-2 border-emerald-400/70 bg-[#0b181d]/90 flex flex-col items-center justify-between p-2 touch-btn shadow-xl cursor-pointer select-none"
    >
      <span className="text-[9px] font-display font-bold tracking-wider text-emerald-300 pointer-events-none">
        ACCEL · STEER
      </span>
      <div className="w-24 h-1 rounded-full bg-white/15 pointer-events-none" />
      <span className="text-[9px] font-display font-bold tracking-wider text-amber-300/90 pointer-events-none">
        {rocketActive ? 'CLIMB' : 'BRAKE'}
      </span>
      <div
        className="absolute top-1/2 left-1/2 -ml-5 -mt-5 w-10 h-10 rounded-full border border-amber-300 bg-amber-400/90 text-[#0c1215] flex items-center justify-center font-display text-[9px] font-bold pointer-events-none shadow"
        style={{ transform: `translate(${Math.round(knobPos.x * 38)}px, ${Math.round(knobPos.y * 20)}px)` }}
      >
        GO
      </div>
    </div>
  );
}

export function GameHUD({
  telemetry,
  radio,
  language,
  coopRoom,
  showTouchControls,
  inputSource,
  accessibility,
  achievementToast,
  onPullOver,
  onPolicePullOver,
  onConfirmPlate,
  onDismissPlate,
  onHandoffPing,
  onPause,
  onExitEnter,
  onInteract,
  onToggleFlightAssist,
  onToggleYawAssist,
  onToggleHoverAssist,
  onStartEngine,
  onShutDownEngine,
  onSelectLandingSite,
  onGoAround,
  onFlightThrottle,
  onFlightCollective,
  onAdjustTrim,
  onTogglePumaCargo,
  onClaimPilotSeat,
  onSendQuickChat,
  onSendHazardCallout,
  onPingMap,
  onPingRingRoute,
  onActivateRocket,
  onTouchJoystick,
  onVirtualControl,
  onQuickBoardAircraft,
  onToggleFlaps,
  onToggleGear,
  onSwapOutfit,
  onCallPolice,
  onToggleSeatbelt,
  onDismissOneTimeHint,
  starterHintVisible,
  minimalHud = false,
  onToggleMinimalHud,
  onCycleCamera,
  onDismissStarterHint,
}: GameHUDProps) {
  const t = TRANSLATIONS[language];
  const [chatOpen, setChatOpen] = useState(false);
  const [airFleetOpen, setAirFleetOpen] = useState(false);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [shutdownHoldPct, setShutdownHoldPct] = useState(0);
  const [hasDrivenOnce, setHasDrivenOnce] = useState(false);
  const [sitePickerExpanded, setSitePickerExpanded] = useState(true);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<'missions' | 'map' | 'radio' | 'contacts'>('missions');
  const [radialOpen, setRadialOpen] = useState(false);

  const joyPointerIdRef = useRef<number | null>(null);
  const joyElRef = useRef<HTMLDivElement | null>(null);
  const shutdownHoldTimerRef = useRef<number | null>(null);
  const pointerActionsRef = useRef<Map<number, VirtualAction>>(new Map());
  const activeActionCountsRef = useRef<Record<VirtualAction, number>>({
    accel: 0,
    brake: 0,
    left: 0,
    right: 0,
    boost: 0,
    climb: 0,
    descend: 0,
    yawLeft: 0,
    yawRight: 0,
  });

  const showKeyHints = !showTouchControls && inputSource === 'keyboard';

  const isAir = isAirVehicleMode(telemetry.vehicleMode);
  const isFixedWingMode = isAir && isFixedWingKind(telemetry.vehicleMode as AircraftKind);
  const isHeliMode = isAir && isHelicopterKind(telemetry.vehicleMode as AircraftKind);
  const isGround = telemetry.vehicleMode === 'car' || telemetry.vehicleMode === 'truck';
  const isGroundedAircraft = isAir && telemetry.altitudeM <= 1.2;

  const releaseAllVirtualActions = () => {
    const actions: VirtualAction[] = [
      'accel',
      'brake',
      'left',
      'right',
      'boost',
      'climb',
      'descend',
      'yawLeft',
      'yawRight',
    ];
    for (const act of actions) {
      if (activeActionCountsRef.current[act] > 0) {
        onVirtualControl(act, false);
      }
      activeActionCountsRef.current[act] = 0;
    }
    pointerActionsRef.current.clear();
  };

  const beginPointerAction = (pointerId: number, action: VirtualAction) => {
    if (pointerActionsRef.current.has(pointerId)) return;
    pointerActionsRef.current.set(pointerId, action);
    activeActionCountsRef.current[action] += 1;
    if (activeActionCountsRef.current[action] === 1) {
      onVirtualControl(action, true);
    }
    if (action === 'accel' && isGround) {
      setHasDrivenOnce(true);
    }
  };

  const endPointerAction = (pointerId: number) => {
    const action = pointerActionsRef.current.get(pointerId);
    if (!action) return;
    pointerActionsRef.current.delete(pointerId);
    activeActionCountsRef.current[action] = Math.max(0, activeActionCountsRef.current[action] - 1);
    if (activeActionCountsRef.current[action] === 0) {
      onVirtualControl(action, false);
    }
  };

  const touchHoldProps = (action: VirtualAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      beginPointerAction(e.pointerId, action);
    },
    onPointerUp: (e: React.PointerEvent) => endPointerAction(e.pointerId),
    onPointerCancel: (e: React.PointerEvent) => endPointerAction(e.pointerId),
    onLostPointerCapture: (e: React.PointerEvent) => endPointerAction(e.pointerId),
  });

  const clearShutdownHold = () => {
    if (shutdownHoldTimerRef.current !== null) {
      window.clearInterval(shutdownHoldTimerRef.current);
      shutdownHoldTimerRef.current = null;
    }
    setShutdownHoldPct(0);
  };

  const beginShutdownHold = () => {
    if (!telemetry.aircraftCanShutDown) return;
    clearShutdownHold();
    const startTs = performance.now();
    const holdDurationMs = 680;
    shutdownHoldTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, Math.round(((performance.now() - startTs) / holdDurationMs) * 100));
      setShutdownHoldPct(pct);
      if (pct >= 100) {
        clearShutdownHold();
        onShutDownEngine();
      }
    }, 35);
  };

  useEffect(() => {
    if (!telemetry.aircraftCanShutDown) {
      clearShutdownHold();
    }
  }, [telemetry.aircraftCanShutDown]);

  // Release held rocket climb action when rocket flight ends so virtual Space never sticks
  useEffect(() => {
    if (!telemetry.rocketActive && !isAir && activeActionCountsRef.current.climb > 0) {
      activeActionCountsRef.current.climb = 0;
      for (const [pid, act] of pointerActionsRef.current.entries()) {
        if (act === 'climb') pointerActionsRef.current.delete(pid);
      }
      onVirtualControl('climb', false);
    }
  }, [telemetry.rocketActive, isAir]);

  // Reset held actions and joystick on mode / touch toggle / control ownership transitions
  useEffect(() => {
    releaseAllVirtualActions();
    joyPointerIdRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onTouchJoystick(0, 0);
  }, [telemetry.vehicleMode, showTouchControls, telemetry.isControlOwner]);

  // Reset landing site picker cleanly on entering aircraft escape
  useEffect(() => {
    if (telemetry.vehicleMode === 'dornier228') {
      setSitePickerExpanded(true);
    }
  }, [telemetry.vehicleMode]);

  // Dismiss first-drive prompt if player speeds up via keyboard or gamepad
  useEffect(() => {
    if (isGround && telemetry.speedKmh > 12 && !hasDrivenOnce) {
      setHasDrivenOnce(true);
    }
  }, [isGround, telemetry.speedKmh, hasDrivenOnce]);

  useEffect(() => {
    const onBlurOrHide = () => {
      clearShutdownHold();
      releaseAllVirtualActions();
      joyPointerIdRef.current = null;
      setJoyKnob({ x: 0, y: 0 });
      onTouchJoystick(0, 0);
    };
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);
    return () => {
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
      clearShutdownHold();
      releaseAllVirtualActions();
    };
  }, []);

  const updateJoystickFromEvent = (e: React.PointerEvent) => {
    const el = joyElRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = dist > maxR && dist > 0 ? maxR / dist : 1;
    const nx = (dx * clamped) / maxR;
    const ny = (dy * clamped) / maxR;
    setJoyKnob({ x: nx, y: ny });
    onTouchJoystick(nx, ny);
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onTouchJoystick(0, 0);
  };

  const zoneName = language === 'en' ? telemetry.zoneNameEn : telemetry.zoneNameNy;
  const overSpeedLimit =
    isGround && telemetry.playerRole === 'driver' && telemetry.speedKmh > telemetry.speedLimitKmh + 10;
  const speeding =
    overSpeedLimit &&
    (Boolean(telemetry.activeRoadCheckKind) || telemetry.pursuitLevel > 0 || telemetry.pullOverGraceSec !== null);

  // Clean contextual label with key hints ONLY when desktop keyboard active
  const getContextActionLabel = (): string | null => {
    const key = (k: string) => (showKeyHints ? ` [${k}]` : '');
    if (telemetry.contextAction === 'captureSuspect') {
      return `${language === 'en' ? 'Capture Suspect' : 'Gwirani Wothawayo'}${key('E')}`;
    }
    if (telemetry.contextAction === 'boardAircraft') {
      const nearKind = telemetry.nearAircraftPrompt;
      const name =
        nearKind === 'gazelle'
          ? 'Gazelle'
          : nearKind === 'puma'
            ? 'Puma'
            : nearKind === 'dornier228'
              ? 'Dornier 228'
              : nearKind && isAirVehicleMode(nearKind)
                ? AIRCRAFT_PROFILES[nearKind]?.label ?? nearKind
                : 'Dornier 228';
      return `${language === 'en' ? 'Board' : 'Kwerani'} ${name}${key('E')}`;
    }
    if (telemetry.contextAction === 'enterCar') {
      return `${
        telemetry.nearSpareCarPrompt
          ? language === 'en'
            ? 'Enter Spare Car'
            : 'Lowani Galimoto Yobiriwira'
          : language === 'en'
            ? 'Enter Car'
            : 'Lowani M’galimoto'
      }${key('E')}`;
    }
    if (telemetry.contextAction === 'exitCar') {
      return `${language === 'en' ? 'Exit Car' : 'Tulukani'}${key('E')}`;
    }
    return null;
  };
  const contextLabel = getContextActionLabel();

  // Compute ONE crisp top-center single-line objective
  const getPrimaryObjectiveLine = (): string => {
    if (telemetry.waitingForPartnerCheckpoint) {
      return language === 'en'
        ? 'Wait for partner at Witness Exit Gate'
        : 'Dikirirani mnzanu pa Chipata cha Mboni';
    }
    if (telemetry.waitingForPartnerBoard) {
      return language === 'en'
        ? 'Wait for partner to board Dornier 228'
        : 'Dikirirani mnzanu akwere Dornier 228';
    }
    if (
      telemetry.isCoopMode &&
      coopRoom?.mode === 'coopEscape' &&
      telemetry.coopRole === 'navigatorCopilot' &&
      coopRoom.sharedObjectiveLabel
    ) {
      if (telemetry.escapeStage === 'landedOnFoot') {
        return `${coopRoom.sharedObjectiveLabel} · ${telemetry.getawayCarDistM ?? 0}m`;
      }
      if (telemetry.escapeStage === 'getawayDrive') {
        return `${coopRoom.sharedObjectiveLabel} · ${telemetry.getawayCheckpointDistM ?? 0}m`;
      }
      if (telemetry.landingWaypointDistM !== null) {
        return `${coopRoom.sharedObjectiveLabel} · ${telemetry.landingWaypointDistM}m`;
      }
      return coopRoom.sharedObjectiveLabel;
    }
    if (telemetry.activeJob) {
      const title = language === 'en' ? telemetry.activeJob.titleEn : telemetry.activeJob.titleNy;
      return `${title} · ${telemetry.jobStopIndex + 1}/${telemetry.jobTotalStops} · ${telemetry.jobTargetDistM}m (${telemetry.jobTimeRemainingSec}s)`;
    }
    if (telemetry.activeAirMission !== 'none' && telemetry.activeAirMission !== 'escapeLanding') {
      const name =
        telemetry.activeAirMission === 'gazellePrecision'
          ? t.flightLesson
          : telemetry.activeAirMission === 'pumaSupply'
            ? t.pumaMission
            : t.extendedMission;
      return `${name} · ${telemetry.flightLessonRingsLeft} checkpoints left`;
    }
    if (telemetry.extendedPlayActive) {
      return `${t.extendedMission} · ${telemetry.extendedPlayRingsLeft} rings · ${telemetry.extendedPlayTimeSec}s`;
    }
    if (telemetry.ch5Step === 'reachSupportCar' || telemetry.escapeStage === 'landedOnFoot') {
      const timerTxt =
        telemetry.groundResponseTimerSec !== null
          ? telemetry.groundResponseActive
            ? 'PATROL'
            : `${telemetry.groundResponseTimerSec}s`
          : '';
      const prefix = telemetry.ch5Step === 'reachSupportCar' ? 'Ch.5 Step 6/7 · Support Car' : 'Getaway Car';
      return `${prefix} · ${telemetry.getawayCarDistM ?? 0}m${timerTxt ? ` · ${timerTxt}` : ''}`;
    }
    if (telemetry.ch5Step === 'witnessGate' || telemetry.escapeStage === 'getawayDrive') {
      const prefix = telemetry.ch5Step === 'witnessGate' ? 'Ch.5 Step 7/7 · Witness Gate' : 'Exit Checkpoint';
      return `${prefix} · ${telemetry.getawayCheckpointDistM ?? 0}m${
        telemetry.groundResponseTimerSec !== null ? ` · ${telemetry.groundResponseTimerSec}s` : ''
      }`;
    }
    if (telemetry.ch5Step === 'startEngine') {
      return 'Ch.5 Step 1/7 · Start Engines';
    }
    if (telemetry.ch5Step === 'takeoff') {
      return 'Ch.5 Step 2/7 · Climb off Runway 18';
    }
    if (telemetry.ch5Step === 'selectStrip') {
      const siteLabel = telemetry.selectedLandingSite === 'highland' ? 'Highland Strip' : 'Lakeside Strip';
      return `Ch.5 Step 3/7 · Fly to ${siteLabel}`;
    }
    if (telemetry.ch5Step === 'landStop') {
      const destName = telemetry.landingWaypointLabel || 'Runway';
      const dist = telemetry.landingWaypointDistM !== null ? ` · ${telemetry.landingWaypointDistM}m` : '';
      return `Ch.5 Step 4/7 · Land ${destName}${dist}`;
    }
    if (telemetry.ch5Step === 'shutDownExit') {
      return 'Ch.5 Step 5/7 · Shut Down & Exit';
    }
    if (isFixedWingMode || telemetry.activeAirMission === 'escapeLanding') {
      const destName = telemetry.landingWaypointLabel || 'Runway';
      const dist = telemetry.landingWaypointDistM !== null ? ` · ${telemetry.landingWaypointDistM}m` : '';
      return `${destName}${dist} · ${telemetry.tookAirFireHit ? 'HIT' : 'CLEAN'}`;
    }
    if (isHeliMode) {
      return `${telemetry.activeAircraftLabel ?? 'Rotorcraft'} · ${telemetry.altitudeM}m · ${telemetry.speedKmh} km/h`;
    }
    if (telemetry.playerRole === 'police') {
      if (telemetry.policeObjectiveStage === 'protectWitness') {
        return `${t.protectWitnessOrder} · ${telemetry.suspectDistM !== null ? `${telemetry.suspectDistM}m` : 'Escorting'}`;
      }
      return `990 · Suspect ${telemetry.suspectDistM !== null ? `${telemetry.suspectDistM}m` : 'Tracking'}${
        telemetry.suspectOnFoot ? ' (ON FOOT)' : ''
      }`;
    }
    if (telemetry.playerRole === 'directorate') {
      const targetMeta = telemetry.scanTargetBodyType
        ? ` (${telemetry.scanTargetColour ?? ''} ${telemetry.scanTargetBodyType})`
        : '';
      return `${telemetry.directorateFleetId} · ${telemetry.scanTargetPlate || telemetry.wantedPlate}${targetMeta} · ${telemetry.scanProgressPct}%`;
    }
    if (telemetry.careerLevel === 1 && telemetry.ch1Beat) {
      if (telemetry.ch1Beat === 'leaveGarage') {
        return language === 'en'
          ? 'Ch.1 · Enter Car at Garage'
          : 'Mutu 1 · Lowani M’galimoto';
      }
      if (telemetry.ch1Beat === 'passScanner') {
        return language === 'en'
          ? `Ch.1 · M1 ANPR Gantry (${telemetry.levelCheckpointDistM ?? 0}m)`
          : `Mutu 1 · Kamera ya M1 (${telemetry.levelCheckpointDistM ?? 0}m)`;
      }
      if (telemetry.ch1Beat === 'chooseRoute') {
        return language === 'en'
          ? 'Ch.1 · Reach Courier Yard'
          : 'Mutu 1 · Pitani ku Courier Yard';
      }
      if (telemetry.ch1Beat === 'recoverEvidence') {
        return language === 'en'
          ? `Ch.1 · Courier Log (${telemetry.ch1TerminalDistM ?? 0}m)`
          : `Mutu 1 · Umboni (${telemetry.ch1TerminalDistM ?? 0}m)`;
      }
      return language === 'en'
        ? `Ch.1 · Return to Mercy (${telemetry.ch1MercyReturnDistM ?? 0}m)`
        : `Mutu 1 · Bwererani kwa Mercy (${telemetry.ch1MercyReturnDistM ?? 0}m)`;
    }
    if (telemetry.levelCheckpointDistM !== null) {
      if (telemetry.careerLevel === 1 && telemetry.hasDeliveryReceipt === false) {
        return language === 'en'
          ? `Ch.1 · Courier Log (${telemetry.ch1TerminalDistM ?? telemetry.levelCheckpointDistM}m)`
          : `Mutu 1 · Umboni (${telemetry.ch1TerminalDistM ?? telemetry.levelCheckpointDistM}m)`;
      }
      if (telemetry.careerLevel === 4) {
        return `Ch.4 · Chisamba Apron (${telemetry.levelCheckpointDistM}m) · Board Dornier`;
      }
      return `Ch.${telemetry.careerLevel} · Checkpoint ${telemetry.levelCheckpointDistM}m`;
    }
    return zoneName;
  };

  // Compute at most ONE urgent edge/alert banner (keeps runway & center road unobstructed)
  const getUrgentAlert = (): {
    tone: 'red' | 'amber' | 'emerald' | 'sky';
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null => {
    if (isAir && telemetry.samWarningActive) {
      return {
        tone: 'red',
        text: `${t.samDangerLabel} · ${telemetry.samCountdownSec.toFixed(1)}s`,
      };
    }
    if (isAir && (telemetry.mgBurstWarning || telemetry.incomingFireWarning)) {
      return { tone: 'red', text: t.incomingFire };
    }
    if (isAir && telemetry.stallWarning) {
      return { tone: 'red', text: `${t.stallWarningBanner} (${telemetry.stallPct}%)` };
    }
    if (isAir && telemetry.descentRateWarning) {
      return {
        tone: 'amber',
        text: `${t.descentWarningBanner} (${telemetry.verticalSpeedMs.toFixed(1)} m/s)`,
      };
    }
    if (telemetry.rocketLandNowCue) {
      return { tone: 'red', text: `${t.rocketLandNow} (${telemetry.rocketTimeLeftSec.toFixed(1)}s)` };
    }
    if (
      telemetry.playerRole === 'driver' &&
      (telemetry.officerCapturePct > 0 ||
        (telemetry.officerOnFootDistM !== null && telemetry.officerOnFootDistM < 18))
    ) {
      return {
        tone: 'red',
        text: `${t.captureAlertBanner} (${telemetry.officerCapturePct}%)`,
      };
    }
    if (telemetry.pullOverGraceSec !== null && telemetry.pursuitLevel === 0) {
      return {
        tone: 'amber',
        text: `Pull Over · ${telemetry.pullOverGraceSec}s (40% off)`,
        actionLabel: !showTouchControls && telemetry.canPullOver ? `Pull Over${showKeyHints ? ' [P]' : ''}` : undefined,
        onAction: !showTouchControls && telemetry.canPullOver ? onPullOver : undefined,
      };
    }
    if (telemetry.pursuitLevel > 0) {
      const basePursuit =
        telemetry.pursuitLevel === 1 ? t.pursuitL1 : telemetry.pursuitLevel === 2 ? t.pursuitL2 : t.pursuitL3;
      const containmentTag = telemetry.containmentActive ? ' · CONTAINMENT' : '';
      return {
        tone: 'red',
        text: `${basePursuit}${containmentTag}${
          telemetry.pursuitCooldown > 0 ? ` · ${t.losingPursuit} ${Math.round(telemetry.pursuitCooldown * 100)}%` : ''
        }`,
        actionLabel: !showTouchControls && telemetry.canPullOver ? `Pull Over${showKeyHints ? ' [P]' : ''}` : undefined,
        onAction: !showTouchControls && telemetry.canPullOver ? onPullOver : undefined,
      };
    }
    if (telemetry.plateAlertActive) {
      return {
        tone: 'amber',
        text: `${t.plateAlertActive} · ${telemetry.plateAlertRemainingSec}s`,
      };
    }
    if (telemetry.roadblockStopReady) {
      return { tone: 'emerald', text: t.roadblockStopBay };
    }
    if (telemetry.roadblockClearedBanner) {
      return { tone: 'emerald', text: t.roadblockCleared };
    }
    if (telemetry.spikeStripAheadDistM !== null) {
      return { tone: 'red', text: `Spike Strip · ${telemetry.spikeStripAheadDistM}m` };
    }
    if (telemetry.roadblockWarningDistM !== null) {
      return { tone: 'amber', text: `${t.roadblockAhead} · ${telemetry.roadblockWarningDistM}m` };
    }
    if (telemetry.activeRoadCheckKind && telemetry.activeRoadCheckDistM !== null) {
      const checkTitle =
        telemetry.activeRoadCheckKind === 'police'
          ? language === 'en'
            ? 'Police Check Ahead'
            : 'Apolisi Patsogolo'
          : language === 'en'
            ? 'Traffic Radar Check'
            : 'Kamera ya Liwiro';
      return {
        tone: overSpeedLimit ? 'red' : 'amber',
        text: `${checkTitle} · ${telemetry.activeRoadCheckDistM}m`,
      };
    }
    if (telemetry.inCanopyCover || telemetry.heliSpotterSearching) {
      return {
        tone: telemetry.inCanopyCover ? 'emerald' : 'amber',
        text: telemetry.inCanopyCover
          ? 'Canopy Cover'
          : 'Spotter Overhead — Find Trees',
      };
    }
    if (telemetry.currentCarDisabled && !isAir) {
      return {
        tone: 'red',
        text: showKeyHints ? t.carDisabledBanner : 'Car disabled — Find spare car',
      };
    }
    if (telemetry.livestockAheadDistM !== null) {
      return { tone: 'amber', text: `Hazard · ${telemetry.livestockAheadDistM}m` };
    }
    return null;
  };
  const urgentAlert = getUrgentAlert();

  // Single concise next-action prompt tied to live state (replaces 4-step boxed tutorials)
  const getContextualNextPrompt = (): string | null => {
    if (isGround && !hasDrivenOnce && telemetry.speedKmh < 5) {
      return showTouchControls
        ? language === 'en'
          ? 'Hold ACCEL to drive'
          : 'Gwirani ACCEL kuti muyendetse'
        : language === 'en'
          ? 'Hold W / Up Arrow to drive'
          : 'Gwirani W kuti muyendetse';
    }
    if (isAir) {
      if (telemetry.aircraftEngineState === 'starting') {
        return `Starting engines… ${telemetry.aircraftEnginePct}%`;
      }
      if (telemetry.aircraftEngineState === 'shuttingDown') {
        return `Engines spinning down… ${telemetry.aircraftEnginePct}%`;
      }
      if (isFixedWingMode && telemetry.aircraftEngineState === 'running') {
        if (isGroundedAircraft && !telemetry.aircraftCanShutDown) {
          return telemetry.speedKmh < 40
            ? showTouchControls
              ? 'Slide Throttle up & pull Stick back to lift off'
              : 'Hold W to accelerate, Space to climb'
            : null;
        }
        if (telemetry.canLandOnPad) {
          return showTouchControls
            ? 'Touch down & hold Wheel Brake'
            : 'Touch down & hold S to brake to a stop';
        }
      }
    }
    return null;
  };
  const nextPrompt = getContextualNextPrompt();

  const recentChats = coopRoom ? coopRoom.chat.slice(-2) : [];
  const isCoopSupport =
    telemetry.isCoopMode &&
    (telemetry.coopRole === 'navigatorCopilot' || telemetry.coopRole === 'scoutEscort');
  const quickChatOrder = telemetry.playerRole !== 'driver' ? LAW_QUICK_CHAT_ORDER : DRIVER_QUICK_CHAT_ORDER;

  const activeSite =
    telemetry.landingSites.find((s) => s.id === telemetry.selectedLandingSite) || telemetry.landingSites[0];

  // Single Aircraft Action Cluster (rendered ONLY in ONE place per screen!)
  const renderAircraftActionCluster = () => {
    const startLabel = `${language === 'en' ? 'Start Engine' : 'Yambitsani Injini'}${showKeyHints ? ' [F]' : ''}`;
    const exitLabel = `${language === 'en' ? 'Exit' : 'Tulukani'}${showKeyHints ? ' [E]' : ''}`;
    const exitFullLabel = `${language === 'en' ? 'Exit Aircraft' : 'Tulukani m’Ndege'}${showKeyHints ? ' [E]' : ''}`;
    const shutLabel = `${language === 'en' ? 'Hold Shut Down' : 'Gwirani Zimitsani'}${showKeyHints ? ' [F]' : ''}`;

    if (telemetry.aircraftCanStartEngine) {
      return (
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onStartEngine}
            className="min-h-[48px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 font-display text-xs font-bold text-[#07140d] shadow-xl cursor-pointer touch-btn"
          >
            {startLabel}
          </button>
          <button
            onClick={onExitEnter}
            className="min-h-[48px] px-3 rounded-xl border border-white/25 bg-[#0f181d]/92 hover:bg-[#1a2830] font-display text-xs font-semibold text-stone-200 shadow-lg cursor-pointer touch-btn"
          >
            {exitLabel}
          </button>
        </div>
      );
    }

    if (telemetry.aircraftEngineState === 'starting') {
      return (
        <div className="min-h-[48px] flex items-center rounded-xl border border-amber-400/50 bg-[#1c1609]/92 px-4 font-mono-tabular text-xs font-bold text-amber-200 shadow-lg">
          {t.startingEngine} {telemetry.aircraftEnginePct}%
        </div>
      );
    }

    if (telemetry.aircraftCanShutDown) {
      return (
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            beginShutdownHold();
          }}
          onPointerUp={clearShutdownHold}
          onPointerCancel={clearShutdownHold}
          onLostPointerCapture={clearShutdownHold}
          className="relative overflow-hidden min-h-[48px] px-4 rounded-xl border-2 border-amber-400 bg-[#2a1908]/95 hover:bg-[#3a220b] font-display text-xs font-bold text-amber-100 shadow-xl cursor-pointer touch-btn pointer-events-auto"
        >
          {shutdownHoldPct > 0 && (
            <span
              className="absolute inset-y-0 left-0 bg-amber-400/40 pointer-events-none"
              style={{ width: `${shutdownHoldPct}%` }}
            />
          )}
          <span className="relative z-10">{shutLabel}</span>
        </button>
      );
    }

    if (telemetry.aircraftEngineState === 'shuttingDown') {
      return (
        <div className="min-h-[48px] flex items-center rounded-xl border border-orange-400/50 bg-[#221409]/92 px-4 font-mono-tabular text-xs font-bold text-orange-200 shadow-lg">
          {t.shuttingDownEngine} {telemetry.aircraftEnginePct}%
        </div>
      );
    }

    if (telemetry.aircraftCanExit) {
      return (
        <button
          onClick={onExitEnter}
          className="min-h-[48px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-95 font-display text-xs font-bold text-[#071117] shadow-xl cursor-pointer touch-btn pointer-events-auto"
        >
          {exitFullLabel}
        </button>
      );
    }

    if (telemetry.goAroundRecommended) {
      return (
        <button
          onClick={onGoAround}
          className="min-h-[48px] px-4 rounded-xl border-2 border-amber-300 bg-[#2c1b06]/95 hover:bg-[#3f2709] font-display text-xs font-bold text-amber-200 shadow-xl cursor-pointer touch-btn pointer-events-auto"
        >
          {t.goAroundBtn}
        </button>
      );
    }

    return null;
  };

  // Render Left Thumb Pad (when Touch Controls visible)
  const renderLeftThumbControls = () => {
    if (!showTouchControls) return null;
    if (isGround && accessibility.oneThumbTouch) return null;

    // On Foot OR Aircraft (Flight Stick / Cyclic)
    if (telemetry.vehicleMode === 'onFoot' || isAir) {
      const stickTag =
        telemetry.vehicleMode === 'onFoot'
          ? telemetry.onFootGait.toUpperCase()
          : isFixedWingMode
            ? isGroundedAircraft
              ? 'TAXI'
              : 'PITCH/ROLL'
            : 'CYCLIC';

      return (
        <div
          ref={joyElRef}
          onPointerDown={(e) => {
            e.preventDefault();
            joyPointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateJoystickFromEvent(e);
          }}
          onPointerMove={(e) => {
            if (joyPointerIdRef.current === e.pointerId) updateJoystickFromEvent(e);
          }}
          onPointerUp={resetJoystick}
          onPointerCancel={resetJoystick}
          onLostPointerCapture={resetJoystick}
          className="relative w-28 h-28 rounded-full border-2 border-white/25 bg-[#0c1317]/86 flex items-center justify-center pointer-events-auto touch-btn shadow-xl"
        >
          <div className="w-14 h-14 rounded-full border border-dashed border-white/20 pointer-events-none" />
          <div
            className={`absolute w-12 h-12 rounded-full border flex items-center justify-center font-display text-[9px] font-bold pointer-events-none shadow-md ${
              isAir
                ? 'border-sky-300/80 bg-sky-400/90 text-[#071117]'
                : 'border-amber-300/80 bg-amber-400/90 text-[#0c1215]'
            }`}
            style={{
              transform: `translate(${Math.round(joyKnob.x * 36)}px, ${Math.round(joyKnob.y * 36)}px)`,
            }}
          >
            {stickTag}
          </div>
        </div>
      );
    }

    // Driving: optional Analog Steer OR broad Steer L / Steer R buttons
    if (accessibility.analogDrivingSteer) {
      return (
        <div className="pointer-events-auto">
          <AnalogSteerPad onSteer={(nx) => onTouchJoystick(nx, 0)} />
        </div>
      );
    }

    return (
      <div className="flex items-end gap-1.5 sm:gap-3 pointer-events-auto">
        <button
          {...touchHoldProps('left')}
          className="w-[54px] sm:w-[72px] h-[54px] sm:h-[64px] min-w-[44px] min-h-[44px] rounded-2xl border-2 border-white/25 bg-[#0c1317]/90 active:bg-amber-400 active:text-[#0c1215] active:scale-95 flex items-center justify-center text-white shadow-xl touch-btn cursor-pointer"
          aria-label="Steer Left"
        >
          <ChevronLeft className="w-7 h-7 sm:w-8 sm:h-8" />
        </button>
        <button
          {...touchHoldProps('right')}
          className="w-[54px] sm:w-[72px] h-[54px] sm:h-[64px] min-w-[44px] min-h-[44px] rounded-2xl border-2 border-white/25 bg-[#0c1317]/90 active:bg-amber-400 active:text-[#0c1215] active:scale-95 flex items-center justify-center text-white shadow-xl touch-btn cursor-pointer"
          aria-label="Steer Right"
        >
          <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8" />
        </button>
      </div>
    );
  };

  // Reachable Bottom-Center Thumb Slot for Touch Role Actions & Pull Over (removed from top-left/top-center on touch)
  const renderTouchThumbRoleActions = () => {
    if (!showTouchControls) return null;
    const isDriverPullOver = telemetry.playerRole === 'driver' && telemetry.canPullOver;
    const isPolice = telemetry.playerRole === 'police';
    const isPoliceArrest = isPolice && telemetry.canAttemptCapture && telemetry.vehicleMode !== 'onFoot';
    const isDirScan =
      telemetry.playerRole === 'directorate' &&
      Boolean(telemetry.scanTargetPlate && telemetry.scanProgressPct >= 35);
    const isDirHandoff =
      telemetry.playerRole === 'directorate' && telemetry.plateConfirmed && !telemetry.handoffSent;

    if (!isDriverPullOver && !isPolice && !isDirScan && !isDirHandoff) {
      return null;
    }

    return (
      <div className="mx-auto flex flex-wrap items-center justify-center gap-2 px-2 pointer-events-auto">
        {isDriverPullOver && (
          <button
            onClick={onPullOver}
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border border-amber-300 bg-amber-400 active:bg-amber-300 font-display text-xs font-bold text-[#0c1215] shadow-xl cursor-pointer touch-btn"
          >
            Pull Over
          </button>
        )}
        {isPolice && (
          <button
            onClick={onPolicePullOver}
            className={`min-h-[44px] min-w-[44px] px-3.5 rounded-xl font-display text-xs font-bold shadow-xl cursor-pointer touch-btn ${
              telemetry.policePullOverSent
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                : 'bg-sky-500 text-[#071117]'
            }`}
          >
            Pull Over
          </button>
        )}
        {isPoliceArrest && (
          <button
            onClick={onExitEnter}
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-amber-500 font-display text-xs font-bold text-[#0c1215] shadow-xl cursor-pointer touch-btn"
          >
            Arrest
          </button>
        )}
        {isDirScan && (
          <>
            <button
              onClick={onConfirmPlate}
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-emerald-500 font-display text-xs font-bold text-[#07140d] shadow-xl cursor-pointer touch-btn"
            >
              Confirm Plate
            </button>
            <button
              onClick={onDismissPlate}
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-stone-700 font-display text-xs font-bold text-stone-100 shadow-xl cursor-pointer touch-btn"
            >
              Dismiss Decoy
            </button>
          </>
        )}
        {isDirHandoff && (
          <button
            onClick={onHandoffPing}
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-amber-500 font-display text-xs font-bold text-[#0c1215] shadow-xl cursor-pointer touch-btn"
          >
            Handoff 990
          </button>
        )}
      </div>
    );
  };

  // Render Right Thumb Controls (when Touch Controls visible)
  const renderRightThumbControls = () => {
    if (!showTouchControls) return null;
    const isLeftHanded = accessibility.leftHandedTouch && showTouchControls;
    const thumbColAlign = isLeftHanded ? 'items-start' : 'items-end';
    const thumbRowJustify = isLeftHanded ? 'justify-start' : 'justify-end';

    if (telemetry.vehicleMode === 'onFoot') {
      return (
        <div className="flex flex-wrap items-end justify-end gap-2 sm:gap-3 pointer-events-auto">
          {telemetry.onFootCanSwapOutfit && onSwapOutfit && (
            <button
              onClick={onSwapOutfit}
              className="min-h-[48px] min-w-[44px] px-3.5 rounded-2xl border-2 border-teal-400/75 bg-[#092220]/95 active:bg-teal-400 active:text-[#061514] font-display text-xs font-bold text-teal-100 shadow-xl touch-btn cursor-pointer"
            >
              {language === 'en' ? 'Swap Outfit' : 'Sinthani Chovala'}
            </button>
          )}
          {contextLabel && (
            <button
              onClick={onExitEnter}
              className="min-h-[52px] min-w-[44px] px-4 rounded-2xl border-2 border-amber-300 bg-[#291d07]/95 active:bg-amber-400 active:text-[#0c1215] active:scale-95 font-display text-xs font-bold text-amber-100 shadow-xl touch-btn cursor-pointer"
            >
              {contextLabel}
            </button>
          )}
          <button
            {...touchHoldProps('boost')}
            className="min-w-[84px] h-[56px] px-4 rounded-2xl border-2 border-amber-400/70 bg-[#241b09]/92 active:bg-amber-400 active:text-[#0c1215] active:scale-95 font-display text-xs font-bold text-amber-200 shadow-xl touch-btn cursor-pointer"
          >
            SPRINT
          </button>
        </div>
      );
    }

    if (isFixedWingMode) {
      return (
        <div className={`flex items-end gap-1.5 sm:gap-3 pointer-events-auto ${isLeftHanded ? 'flex-row-reverse' : ''}`}>
          <div className={`flex flex-col ${thumbColAlign} gap-2`}>
            {renderAircraftActionCluster()}
            {/* Pitch Trim exposed directly on touch without needing Flight Instrument View */}
            <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#0b161d]/90 p-1 max-w-[102px] sm:max-w-none">
              <button
                type="button"
                onClick={() => onAdjustTrim(-0.025)}
                aria-label="Trim Nose Down"
                className="min-w-[44px] min-h-[44px] rounded-lg bg-stone-800 active:bg-amber-400 active:text-[#0c1215] font-mono-tabular text-xs font-bold text-stone-100 cursor-pointer touch-btn"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => onAdjustTrim(0, true)}
                aria-label="Reset Pitch Trim"
                className="max-sm:order-first max-sm:w-full min-w-[44px] min-h-[44px] rounded-lg bg-stone-800/90 active:bg-amber-400 active:text-[#0c1215] px-1.5 font-mono-tabular text-[10px] font-bold text-amber-300 cursor-pointer touch-btn"
              >
                TRIM {telemetry.pitchTrimDeg.toFixed(1)}°
              </button>
              <button
                type="button"
                onClick={() => onAdjustTrim(0.025)}
                aria-label="Trim Nose Up"
                className="min-w-[44px] min-h-[44px] rounded-lg bg-stone-800 active:bg-amber-400 active:text-[#0c1215] font-mono-tabular text-xs font-bold text-stone-100 cursor-pointer touch-btn"
              >
                +
              </button>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                {...touchHoldProps('yawLeft')}
                className="min-w-[44px] sm:min-w-[54px] min-h-[44px] sm:min-h-[48px] px-1.5 sm:px-3 rounded-xl border border-sky-400/50 bg-[#0d1f29]/92 active:bg-sky-400 active:text-[#071117] font-display text-[10px] sm:text-xs font-bold text-sky-200 touch-btn cursor-pointer"
              >
                YAW ◄
              </button>
              <button
                {...touchHoldProps('yawRight')}
                className="min-w-[44px] sm:min-w-[54px] min-h-[44px] sm:min-h-[48px] px-1.5 sm:px-3 rounded-xl border border-sky-400/50 bg-[#0d1f29]/92 active:bg-sky-400 active:text-[#071117] font-display text-[10px] sm:text-xs font-bold text-sky-200 touch-btn cursor-pointer"
              >
                YAW ►
              </button>
            </div>
            {isGroundedAircraft && (
              <button
                {...touchHoldProps('brake')}
                className="min-w-[88px] min-h-[48px] sm:min-h-[52px] px-3 sm:px-4 rounded-2xl border-2 border-red-400/70 bg-[#260e10]/92 active:bg-red-500 active:text-white active:scale-95 font-display text-[11px] sm:text-xs font-bold text-red-100 shadow-xl touch-btn cursor-pointer"
              >
                WHEEL BRAKE
              </button>
            )}
          </div>
          <VerticalSliderControl
            label="THR"
            valuePct={telemetry.throttlePct}
            accentColor="amber"
            onChange={(pct) => onFlightThrottle(pct)}
          />
        </div>
      );
    }

    if (isHeliMode) {
      return (
        <div className={`flex items-end gap-2 sm:gap-3 pointer-events-auto ${isLeftHanded ? 'flex-row-reverse' : ''}`}>
          <div className={`flex flex-col ${thumbColAlign} gap-2`}>
            {renderAircraftActionCluster()}
            {telemetry.vehicleMode === 'puma' && isGroundedAircraft && telemetry.speedKmh <= 6 && (
              <button
                onClick={onTogglePumaCargo}
                className="min-h-[48px] min-w-[44px] px-3.5 rounded-xl border border-amber-400/60 bg-[#221909]/92 active:bg-amber-400 active:text-[#0c1215] font-display text-[11px] font-bold text-amber-200 touch-btn cursor-pointer"
              >
                {telemetry.cargoLoadKg > 0 ? 'Unload Cargo' : 'Load Cargo'}
              </button>
            )}
            <div className="flex items-center gap-2">
              <button
                {...touchHoldProps('yawLeft')}
                className="min-w-[54px] min-h-[48px] px-3 rounded-xl border border-sky-400/50 bg-[#0d1f29]/92 active:bg-sky-400 active:text-[#071117] font-display text-xs font-bold text-sky-200 touch-btn cursor-pointer"
              >
                YAW ◄
              </button>
              <button
                {...touchHoldProps('yawRight')}
                className="min-w-[54px] min-h-[48px] px-3 rounded-xl border border-sky-400/50 bg-[#0d1f29]/92 active:bg-sky-400 active:text-[#071117] font-display text-xs font-bold text-sky-200 touch-btn cursor-pointer"
              >
                YAW ►
              </button>
            </div>
          </div>
          <VerticalSliderControl
            label="COL"
            valuePct={telemetry.collectivePct}
            accentColor="emerald"
            onChange={(pct) => onFlightCollective(pct)}
          />
        </div>
      );
    }

    // Driving Right Thumb: Wrapping action row (max-w-[180px]) clearly separated above large Brake/Climb & Accelerator pedals
    const highlightAccel = !hasDrivenOnce && telemetry.speedKmh < 5;
    return (
      <div className={`flex flex-col ${thumbColAlign} gap-2.5 sm:gap-3 pointer-events-auto`}>
        <div className={`flex flex-wrap items-center ${thumbRowJustify} gap-2 max-w-[180px]`}>
          {telemetry.nearGaragePrompt && !contextLabel && (
            <button
              onClick={onInteract}
              className="min-h-[48px] min-w-[44px] px-3 rounded-xl border border-sky-400/70 bg-[#0c1d29]/94 font-display text-[11px] font-bold text-sky-200 touch-btn cursor-pointer"
            >
              Swap Vehicle
            </button>
          )}
          {contextLabel && (
            <button
              onClick={onExitEnter}
              className="min-h-[48px] min-w-[44px] px-3.5 rounded-xl border border-white/30 bg-[#121c22]/94 active:bg-amber-400 active:text-[#0c1215] font-display text-[11px] font-bold text-stone-100 touch-btn cursor-pointer"
            >
              {contextLabel}
            </button>
          )}
          {telemetry.rocketCanLaunch && (
            <button
              onClick={onActivateRocket}
              className="min-h-[48px] min-w-[44px] px-3 rounded-xl border border-amber-400 bg-[#281b07]/95 font-display text-[11px] font-bold text-amber-200 touch-btn cursor-pointer"
            >
              <Rocket className="w-4 h-4 inline mr-1" />
              LAUNCH
            </button>
          )}
          <button
            {...touchHoldProps('boost')}
            className={`min-h-[48px] min-w-[44px] px-3.5 rounded-xl border-2 font-display text-xs font-bold active:scale-95 touch-btn cursor-pointer ${
              telemetry.boostReady
                ? 'border-cyan-400 bg-[#0c262d]/92 text-cyan-200 active:bg-cyan-400 active:text-[#071418]'
                : 'border-amber-500/40 bg-[#1e1709]/85 text-amber-300/75'
            }`}
          >
            <Flame className="w-3.5 h-3.5 inline mr-1" />
            BOOST
          </button>
        </div>

        {accessibility.oneThumbTouch ? (
          <OneThumbDrivePad
            rocketActive={telemetry.rocketActive}
            onSteer={(nx) => onTouchJoystick(nx, 0)}
            onVirtualControl={onVirtualControl}
          />
        ) : (
          <div className="flex items-end gap-1.5 sm:gap-3">
            {telemetry.rocketActive ? (
              <button
                {...touchHoldProps('climb')}
                className="w-[58px] sm:w-[70px] h-[54px] sm:h-[62px] min-w-[44px] min-h-[44px] rounded-2xl border-2 border-sky-400/80 bg-[#0b2330]/94 active:bg-sky-400 active:text-[#071117] active:scale-95 font-display text-[11px] sm:text-xs font-bold text-sky-100 shadow-xl touch-btn cursor-pointer"
              >
                CLIMB
              </button>
            ) : (
              <button
                {...touchHoldProps('brake')}
                className="w-[58px] sm:w-[70px] h-[54px] sm:h-[62px] min-w-[44px] min-h-[44px] rounded-2xl border-2 border-red-400/70 bg-[#260e10]/92 active:bg-red-500 active:text-white active:scale-95 font-display text-[11px] sm:text-xs font-bold text-red-100 shadow-xl touch-btn cursor-pointer"
              >
                BRAKE
              </button>
            )}
            <button
              {...touchHoldProps('accel')}
              className={`w-[66px] sm:w-[86px] h-[62px] sm:h-[74px] min-w-[44px] min-h-[44px] rounded-2xl border-2 active:bg-emerald-400 active:text-[#07140d] active:scale-95 font-display text-[11px] sm:text-xs font-bold shadow-xl touch-btn cursor-pointer ${
                highlightAccel
                  ? 'border-emerald-300 bg-[#133b27]/96 text-emerald-100 ring-2 ring-emerald-400/70'
                  : 'border-emerald-400/70 bg-[#0d2419]/92 text-emerald-100'
              }`}
            >
              ACCEL
            </button>
          </div>
        )}
      </div>
    );
  };

  // Compact Edge Live Gauge (only relevant metrics per mode!)
  const renderCompactEdgeGauge = () => {
    if (telemetry.vehicleMode === 'onFoot') {
      const showStamina = telemetry.stamina < 100 || telemetry.sprintExhausted;
      const showSwapOutfit = Boolean(!showTouchControls && telemetry.onFootCanSwapOutfit && onSwapOutfit);
      if (!showStamina && showTouchControls && !showSwapOutfit) return null;
      return (
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          {showSwapOutfit && (
            <button
              onClick={onSwapOutfit}
              className="min-h-[48px] px-4 rounded-xl border-2 border-teal-400/75 bg-[#092220]/95 font-display text-xs font-bold text-teal-100 shadow-lg cursor-pointer"
            >
              {t.swapOutfitPrompt}
            </button>
          )}
          {!showTouchControls && contextLabel && (
            <button
              onClick={onExitEnter}
              className="min-h-[48px] px-4 rounded-xl border-2 border-amber-300 bg-[#291d07]/95 font-display text-xs font-bold text-amber-100 shadow-lg cursor-pointer"
            >
              {contextLabel}
            </button>
          )}
          {showStamina && (
            <div className="rounded-xl border border-white/15 bg-[#0c1317]/88 px-3 py-2 min-w-[146px] shadow-lg">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular mb-1">
                <span className="font-bold text-amber-300">
                  {telemetry.sprintExhausted ? t.gaitExhausted : telemetry.onFootGait.toUpperCase()}
                </span>
                <span className="text-stone-200">{telemetry.stamina}%</span>
              </div>
              <div className="h-1.5 w-full rounded bg-stone-800 overflow-hidden">
                <div
                  className={`h-full ${
                    telemetry.sprintExhausted
                      ? 'bg-red-500'
                      : telemetry.onFootGait === 'sprint'
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${telemetry.stamina}%` }}
                />
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isAir) {
      const isHeli = isHeliMode;
      const showTouchdownCue = isHeli && telemetry.altitudeM <= 18;
      const pitchShiftPx = Math.max(-9, Math.min(9, Math.round(telemetry.pitchTrimDeg * 0.7)));
      const rollDeg = telemetry.runwayAlignmentStatus === 'left' ? -12 : telemetry.runwayAlignmentStatus === 'right' ? 12 : 0;
      const calloutCopy =
        telemetry.landingCallout === 'tooFast'
          ? t.flightTooFast
          : telemetry.landingCallout === 'flareNow'
            ? t.flightFlareNow
            : telemetry.landingCallout === 'aligned'
              ? t.flightAligned
              : null;

      return (
        <div data-hud-element="air-gauge" className="flex flex-col items-end gap-2 pointer-events-auto">
          {!showTouchControls && renderAircraftActionCluster()}
          {telemetry.activeAircraftLabel && !showTouchControls && (
            <div className="rounded-lg border border-sky-400/35 bg-[#0b1822]/90 px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-sky-200">
              {telemetry.activeAircraftLabel}
            </div>
          )}
          {calloutCopy && (
            <div
              data-testid="flight-landing-callout"
              className={`rounded-lg border px-2.5 py-1 font-display text-[10px] font-bold shadow ${
                telemetry.landingCallout === 'tooFast'
                  ? 'border-red-400/75 bg-[#2e0c10]/94 text-red-200'
                  : telemetry.landingCallout === 'flareNow'
                    ? 'border-amber-400/75 bg-[#2a1b07]/94 text-amber-200'
                    : 'border-emerald-400/75 bg-[#0b2418]/94 text-emerald-200'
              }`}
            >
              {calloutCopy}
            </div>
          )}
          {isFixedWingMode && telemetry.runwayAlignmentStatus !== 'none' && (
            <div
              className={`rounded-lg border px-2.5 py-1 font-mono-tabular text-[10px] font-bold shadow ${
                telemetry.runwayAlignmentStatus === 'aligned'
                  ? 'border-emerald-400/70 bg-[#0d2419]/92 text-emerald-200'
                  : 'border-amber-400/70 bg-[#261a07]/92 text-amber-200'
              }`}
            >
              {telemetry.runwayAlignmentStatus === 'aligned'
                ? t.rwyAlignAligned
                : telemetry.runwayAlignmentStatus === 'left'
                  ? `${t.rwyAlignLeft} (${Math.abs(telemetry.runwayCrossTrackM)}m)`
                  : `${t.rwyAlignRight} (${Math.abs(telemetry.runwayCrossTrackM)}m)`}
            </div>
          )}
          {showTouchdownCue && (
            <div className="rounded-lg border border-sky-400/40 bg-[#0b1822]/90 px-2.5 py-1 font-mono-tabular text-[10px] text-sky-200">
              DRIFT {telemetry.hoverDriftMs.toFixed(1)} m/s · VSI {telemetry.verticalSpeedMs.toFixed(1)}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0c1317]/90 px-2.5 py-2 shadow-lg font-mono-tabular">
            {/* Compact Attitude Horizon Ball */}
            <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0 rounded-full border border-sky-400/40 bg-[#0a1a24]" aria-label="Attitude">
              <g transform={`translate(18, 18) rotate(${rollDeg}) translate(0, ${pitchShiftPx})`}>
                <rect x="-24" y="-24" width="48" height="24" fill="#0d4f6b" />
                <rect x="-24" y="0" width="48" height="24" fill="#452811" />
                <line x1="-22" y1="0" x2="22" y2="0" stroke="#fde68a" strokeWidth="1.5" />
              </g>
              <line x1="11" y1="18" x2="25" y2="18" stroke="#f59e0b" strokeWidth="1.5" />
            </svg>
            <div>
              <div className="text-[9px] text-stone-400">IAS</div>
              <div className="text-lg font-bold text-white leading-none">
                {telemetry.speedKmh} <span className="text-[10px] font-normal text-stone-400">km/h</span>
              </div>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div>
              <div className="text-[9px] text-stone-400">{t.alt}</div>
              <div className="text-lg font-bold text-emerald-400 leading-none">{telemetry.altitudeM}m</div>
            </div>
            {isFixedWingMode && onToggleFlaps && (
              <button
                type="button"
                onClick={onToggleFlaps}
                className={`min-h-[44px] min-w-[44px] rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer touch-btn ${
                  telemetry.flapsDeployed
                    ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                    : 'border-white/15 bg-stone-900 text-stone-300'
                }`}
              >
                {t.flapsLabel}
              </button>
            )}
            {isFixedWingMode ? (
              onToggleGear ? (
                <button
                  type="button"
                  onClick={onToggleGear}
                  title={showKeyHints ? '[G]' : undefined}
                  className={`min-h-[44px] min-w-[44px] rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer touch-btn ${
                    telemetry.gearDown
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                      : 'border-sky-400/45 bg-stone-900 text-sky-200'
                  }`}
                >
                  {telemetry.gearDown ? t.gearDownLabel : t.gearUpLabel}
                </button>
              ) : (
                <span
                  className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                    telemetry.gearDown
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                      : 'bg-stone-800 border-sky-400/40 text-sky-200'
                  }`}
                >
                  {telemetry.gearDown ? t.gearDownLabel : t.gearUpLabel}
                </span>
              )
            ) : (
              telemetry.gearDown && (
                <span className="rounded bg-emerald-500/20 border border-emerald-400/45 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                  {t.gearDownLabel}
                </span>
              )
            )}
            {telemetry.health < 100 && (
              <>
                <div className="h-6 w-px bg-white/10" />
                <div>
                  <div className="text-[9px] text-stone-400">AIRFRAME</div>
                  <div className={`text-sm font-bold leading-none ${telemetry.health < 35 ? 'text-red-400' : 'text-amber-300'}`}>
                    {telemetry.health}%
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      );
    }

    // Driving desktop-only quick action buttons (Speed/Gear/Boost dial lives in bottom-center!)
    if (showTouchControls) return null;
    if (!telemetry.nearGaragePrompt && !contextLabel) return null;
    return (
      <div className="flex items-center gap-2 pointer-events-auto">
        {telemetry.nearGaragePrompt && (
          <button
            onClick={onInteract}
            className="min-h-[48px] px-3 rounded-xl border border-sky-400/70 bg-[#0c1d29]/94 text-xs font-bold text-sky-200 cursor-pointer"
          >
            {showKeyHints ? 'Swap Vehicle [G]' : 'Swap Vehicle'}
          </button>
        )}
        {contextLabel && (
          <button
            onClick={onExitEnter}
            className="min-h-[48px] px-3.5 rounded-xl border border-white/25 bg-[#121c22]/94 text-xs font-bold text-stone-100 cursor-pointer"
          >
            {contextLabel}
          </button>
        )}
      </div>
    );
  };

  const hudLayout = sanitizeHudLayout(accessibility.hudLayout);
  const speedCfg = hudLayout.speedometer;
  const minimapCfg = hudLayout.minimap;
  const pursuitCfg = hudLayout.pursuitBar;
  const speedCustom =
    speedCfg.position !== 'bottom-right' || speedCfg.scale !== 1 || speedCfg.offsetX !== 0 || speedCfg.offsetY !== 0;
  const minimapCustom =
    minimapCfg.position !== 'bottom-left' || minimapCfg.scale !== 1 || minimapCfg.offsetX !== 0 || minimapCfg.offsetY !== 0;
  const pursuitMoved =
    pursuitCfg.position !== 'top-center' || pursuitCfg.offsetX !== 0 || pursuitCfg.offsetY !== 0;
  const pursuitCustom = pursuitMoved || pursuitCfg.scale !== 1;
  const hudStyleVars = (cfg: HudElementLayout): CSSProperties =>
    ({
      '--hud-scale': String(cfg.scale),
      '--hud-offset-x': `${cfg.offsetX}px`,
      '--hud-offset-y': `${cfg.offsetY}px`,
    }) as CSSProperties;

  const renderPursuitStateBar = () => {
    if (telemetry.playerRole !== 'driver') return null;
    const pState =
      telemetry.playerPursuitState ??
      (telemetry.pursuitLevel > 0
        ? 'hunted'
        : telemetry.policeAwareness === 'searching'
          ? 'lost'
          : 'unseen');
    if (
      pState === 'unseen' &&
      !telemetry.pursuitLevel &&
      (!telemetry.policeAwareness || telemetry.policeAwareness === 'unaware') &&
      (telemetry.evidenceOverallPct ?? 0) <= 5
    ) {
      return null;
    }
    const label =
      pState === 'hunted'
        ? t.pursuitStateHunted
        : pState === 'lost'
          ? t.pursuitStateLost
          : t.pursuitStateUnseen;
    const toneClass =
      pState === 'hunted'
        ? 'border-red-400/55 bg-[#2d0a0d]/80 text-red-200'
        : pState === 'lost'
          ? 'border-amber-400/55 bg-[#261a07]/80 text-amber-200'
          : 'border-teal-400/45 bg-[#082220]/78 text-teal-200';
    const lostSec =
      typeof telemetry.lostCountdownSec === 'number' && telemetry.lostCountdownSec > 0
        ? Math.ceil(telemetry.lostCountdownSec)
        : null;
    return (
      <div
        data-testid="pursuit-state-bar"
        data-hud-anchor={pursuitCfg.position}
        data-hud-customized={pursuitCustom ? 'true' : undefined}
        style={hudStyleVars(pursuitCfg)}
        className={`${
          pursuitMoved ? 'z40-pursuit-bar-floating ' : 'z40-pursuit-bar-inline '
        }flex items-center justify-center gap-1.5 rounded-lg border backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-display font-bold tracking-wider shadow ${toneClass}`}
      >
        <span>{label}</span>
        {lostSec !== null && (
          <span className="font-mono-tabular text-amber-100">
            · {t.lostThemIn} {lostSec}s
          </span>
        )}
        {telemetry.spotlightLocked && (
          <span className="font-mono-tabular text-sky-200">· SPOTLIGHT LOCK</span>
        )}
        {(telemetry.takedownCount ?? 0) > 0 && (
          <span className="font-mono-tabular text-emerald-200">
            · {telemetry.takedownCount} {telemetry.takedownCount === 1 ? 'TAKEDOWN' : 'TAKEDOWNS'}
          </span>
        )}
      </div>
    );
  };

  // Bottom-Center Motorsport Tachometer Arc / Gear / ABS-ESP-TCS / Nitrous Dial
  const renderDrivingCenterDial = () => {
    if (!isGround) return null;
    const gearLabel =
      telemetry.currentGear ??
      (telemetry.speedKmh < 2
        ? 'N'
        : telemetry.speedKmh < 28
          ? '1'
          : telemetry.speedKmh < 56
            ? '2'
            : telemetry.speedKmh < 86
              ? '3'
              : telemetry.speedKmh < 118
                ? '4'
                : telemetry.speedKmh < 150
                  ? '5'
                  : '6');
    const rpmRatio = Math.max(
      0.08,
      Math.min(
        1,
        telemetry.engineRpmRatio ??
          (telemetry.speedKmh < 2 ? 0.14 : Math.min(0.96, 0.3 + ((telemetry.speedKmh % 32) / 32) * 0.65)),
      ),
    );
    const rpmRedline = rpmRatio > 0.84;
    const rpmR = 32;
    const rpmCirc = 2 * Math.PI * rpmR;
    const rpmArcSpan = rpmCirc * 0.72; // 260° sweep
    const rpmDashOffset = rpmArcSpan * (1 - rpmRatio);

    const boostR = 25;
    const boostCirc = 2 * Math.PI * boostR;
    const boostPct = Math.max(0, Math.min(100, telemetry.boostCharge));
    const boostArcSpan = boostCirc * 0.72;
    const boostDashOffset = boostArcSpan * (1 - boostPct / 100);

    return (
      <div
        data-hud-element="speed-dial"
        data-testid="driving-speed-dial"
        data-hud-anchor={speedCfg.position}
        data-hud-customized={speedCustom ? 'true' : undefined}
        style={hudStyleVars(speedCfg)}
        className="z40-driving-instrument flex items-center gap-2.5 rounded-[3px] border border-white/15 bg-gradient-to-b from-[#0f181f]/94 to-[#080d11]/95 px-2.5 py-1.5 shadow-2xl"
      >
        <div className="relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 80 80" className="w-full h-full rotate-[140deg]" aria-label="Tachometer and Boost">
            {/* Outer RPM track */}
            <circle
              cx="40"
              cy="40"
              r={rpmR}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="4.5"
              strokeDasharray={`${rpmArcSpan} ${rpmCirc}`}
              strokeLinecap="butt"
            />
            {/* Redline zone tick highlight */}
            <circle
              cx="40"
              cy="40"
              r={rpmR}
              fill="none"
              stroke="rgba(239,68,68,0.45)"
              strokeWidth="4.5"
              strokeDasharray={`${rpmArcSpan * 0.18} ${rpmCirc}`}
              strokeDashoffset={-rpmArcSpan * 0.82}
              strokeLinecap="butt"
            />
            {/* Live RPM fill arc */}
            <circle
              cx="40"
              cy="40"
              r={rpmR}
              fill="none"
              stroke={rpmRedline ? '#ef4444' : telemetry.boosting ? '#d946ef' : '#38bdf8'}
              strokeWidth="4.5"
              strokeDasharray={`${rpmArcSpan} ${rpmCirc}`}
              strokeDashoffset={rpmDashOffset}
              strokeLinecap="butt"
            />
            {/* Inner Boost track */}
            <circle
              cx="40"
              cy="40"
              r={boostR}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="3"
              strokeDasharray={`${boostArcSpan} ${boostCirc}`}
            />
            {/* Inner Boost fill arc */}
            <circle
              cx="40"
              cy="40"
              r={boostR}
              fill="none"
              stroke={telemetry.boosting ? '#22d3ee' : telemetry.boostReady ? '#2dd4bf' : '#f59e0b'}
              strokeWidth="3"
              strokeDasharray={`${boostArcSpan} ${boostCirc}`}
              strokeDashoffset={boostDashOffset}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
            <span className="font-display text-sm sm:text-base font-bold tabular-nums text-white">G{gearLabel}</span>
            <span className="text-[7px] sm:text-[8px] font-mono-tabular text-sky-300/90 mt-0.5">
              {Math.round(boostPct)}%
            </span>
          </div>
        </div>

        <div className="min-w-[82px] sm:min-w-[100px]">
          <div className="flex items-baseline gap-1">
            <span
              className={`font-display text-2xl sm:text-3xl font-bold tabular-nums leading-none ${
                speeding ? 'text-red-400' : overSpeedLimit ? 'text-amber-300' : 'text-white'
              }`}
            >
              {telemetry.speedKmh}
            </span>
            <span className="text-[10px] font-mono-tabular text-stone-400 uppercase">{t.kmh}</span>
          </div>

          <div className="mt-1 flex items-center gap-1.5 font-mono-tabular text-[8px] font-bold tracking-wider">
            <span className={telemetry.absActive ? 'text-amber-300' : 'text-stone-600'}>ABS</span>
            <span className={telemetry.espActive ? 'text-sky-300' : 'text-stone-600'}>ESP</span>
            <span className={telemetry.tcsActive ? 'text-rose-400' : 'text-stone-600'}>TCS</span>
            {telemetry.boosting && <span className="text-fuchsia-300">NOS</span>}
          </div>

          {telemetry.health < 100 && (
            <div className="mt-1 h-1 w-full rounded-[1px] bg-stone-800 overflow-hidden" title="Hull">
              <div
                className={`h-full ${telemetry.health > 40 ? 'bg-amber-400' : 'bg-red-500'}`}
                style={{ width: `${telemetry.health}%` }}
              />
            </div>
          )}
          {(telemetry.blownWheelCount ?? 0) > 0 && (
            <div className="mt-0.5 font-mono-tabular text-[9px] font-bold tracking-wide text-rose-400">
              {telemetry.blownWheelCount === 1 ? 'TYRE BLOWN' : `${telemetry.blownWheelCount} TYRES BLOWN`}
            </div>
          )}
        </div>

        <div
          className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border-[3px] border-red-600 bg-stone-100 text-[#111518] shrink-0"
          title={t.speedLimit}
        >
          <span className="font-display text-[11px] sm:text-xs font-bold tabular-nums">{telemetry.speedLimitKmh}</span>
        </div>
      </div>
    );
  };

  const interfaceMode = isAir ? (isHeliMode ? 'HELICOPTER' : 'FLIGHT') : telemetry.playerRole === 'police' ? 'POLICE 990' : telemetry.playerRole === 'directorate' ? 'DIRECTORATE' : isGround ? 'DRIVING' : 'ON FOOT';
  const interfaceClock = telemetry.timeClockLabel || (telemetry.timeOfDay === 'night' ? 'NIGHT' : telemetry.timeOfDay === 'dawn' ? 'DAWN' : 'DAY');

  const crackStage = telemetry.ambush?.crackStage ?? 0;

  return (
    <div data-ui-screen="game-hud" className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between safe-area-hud select-none">
      {/* Hairline SVG Windshield Crack Overlay (stages 1-3) */}
      {isGround && crackStage > 0 && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
        >
          <g stroke="rgba(226, 232, 240, 0.72)" strokeWidth="1.5" fill="none" strokeLinecap="round">
            <path d="M 105 90 L 168 152 L 152 215 L 204 256" />
            <path d="M 168 152 L 238 144 L 285 184" />
            {crackStage >= 2 && (
              <>
                <path d="M 1075 110 L 990 175 L 1015 245 L 950 302" />
                <path d="M 990 175 L 920 162 L 875 208" />
                <path d="M 152 215 L 92 260 L 65 320" />
              </>
            )}
            {crackStage >= 3 && (
              <>
                <path d="M 96 675 L 185 605 L 245 628 L 310 572" />
                <path d="M 1095 660 L 1005 592 L 945 612 L 892 555" />
                <path d="M 1015 245 L 1110 278" />
              </>
            )}
          </g>
        </svg>
      )}
      {!minimalHud && (
        <section aria-label="Mission status" className="z40-status-bar pointer-events-none">
          <div className="z40-status-location">
            <span className="z40-status-kicker">{language === 'en' ? 'LOCATION' : 'MALO'}</span>
            <strong>{zoneName}</strong>
          </div>
          <div className="z40-status-mission">
            <span className="z40-status-kicker">{language === 'en' ? 'MISSION' : 'NTCHITO'}</span>
            <strong>{getPrimaryObjectiveLine()}</strong>
          </div>
          <div className="z40-status-meta">
            <span className="z40-mode-chip" data-mode={interfaceMode.toLowerCase().replace(/\s+/g, '-')}>{interfaceMode}</span>
            <span className="z40-status-time tabular-nums">{interfaceClock}</span>
          </div>
        </section>
      )}
      {minimalHud && (speeding || telemetry.stallWarning || telemetry.descentRateWarning || telemetry.policeAwareness === 'alerted' || telemetry.landingCallout) && (
        <div role="alert" aria-live="assertive" className="z40-cinematic-warning">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{speeding ? 'SPEED LIMIT EXCEEDED' : telemetry.stallWarning ? 'STALL WARNING' : telemetry.descentRateWarning ? 'DESCENT RATE WARNING' : telemetry.policeAwareness === 'alerted' ? 'POLICE SEARCH ACTIVE' : telemetry.landingCallout === 'flareNow' ? 'FLARE — LANDING' : 'FLIGHT / LANDING ALERT'}</span>
        </div>
      )}
      <div className="z40-mobile-device-dock pointer-events-auto">
        <button type="button" onClick={() => {setPhoneOpen((v)=>!v);setRadialOpen(false);}} aria-label="Open in-game phone" title="Phone" className="z40-device-button"><Smartphone/><span>PHONE</span></button>
        <button type="button" onClick={() => {setRadialOpen((v)=>!v);setPhoneOpen(false);}} aria-label="Open radio quick-select wheel" title="Radio wheel" className="z40-device-button z40-radio-button"><RadioTower/><span>RADIO</span></button>
      </div>
      {phoneOpen && (
        <section className="z40-phone-shell pointer-events-auto" aria-label="In-game smartphone">
          <div className="z40-phone-top"><span className="z40-phone-camera" /><span>ZERO40 MOBILE</span><button type="button" onClick={()=>setPhoneOpen(false)} aria-label="Close phone"><X/></button></div>
          <div className="z40-phone-screen">
            <div className="z40-phone-clock">{interfaceClock}<small>FIELD NETWORK · MALAWI</small></div>
            <div className="z40-phone-tabs">
              {(['missions','map','radio','contacts'] as const).map(tab=><button key={tab} type="button" data-active={phoneTab===tab} onClick={()=>setPhoneTab(tab)}>{tab.toUpperCase()}</button>)}
            </div>
            {phoneTab==='missions' && <div className="z40-phone-content"><span className="z40-phone-label">CURRENT ASSIGNMENT</span><strong>{getPrimaryObjectiveLine()}</strong><p>{zoneName}</p><button type="button" onClick={()=>{setPhoneOpen(false);setMapExpanded(true);}}>OPEN GPS <Compass/></button></div>}
            {phoneTab==='map' && <div className="z40-phone-content"><span className="z40-phone-label">SATELLITE NAVIGATION</span><strong>{zoneName}</strong><p>Live route, road network and operational landmarks.</p><button type="button" onClick={()=>{setPhoneOpen(false);setMapExpanded(true);}}>EXPAND MAP <Compass/></button></div>}
            {phoneTab==='radio' && <div className="z40-phone-content"><span className="z40-phone-label">RADIO QUICK MESSAGES</span>{quickChatOrder.slice(0,5).map(k=><button key={k} type="button" onClick={()=>{onSendQuickChat(k);setPhoneOpen(false);}}>{QUICK_CHAT_LABELS[k][language]}</button>)}</div>}
            {phoneTab==='contacts' && <div className="z40-phone-content"><span className="z40-phone-label">RECENT RADIO TRAFFIC</span>{recentChats.length ? recentChats.map(msg=><p key={msg.id}><b>{msg.senderName}</b><br/>{QUICK_CHAT_LABELS[msg.key][language]}</p>) : <p>No recent contacts. Radio traffic will appear here during operations.</p>}</div>}
          </div>
          <div className="z40-phone-home" />
        </section>
      )}
      {radialOpen && (
        <div className="z40-radio-wheel pointer-events-auto" role="dialog" aria-label="Radio quick-select">
          <div className="z40-radio-wheel-core"><RadioTower/><span>RADIO</span><small>SELECT</small></div>
          {quickChatOrder.slice(0,8).map((k,i)=>{const angle=i*45;return <button key={k} type="button" className="z40-radial-option" style={{transform:`rotate(${angle}deg) translateY(-112px) rotate(-${angle}deg)`}} onClick={()=>{onSendQuickChat(k);setRadialOpen(false);}}>{QUICK_CHAT_LABELS[k][language]}</button>;})}
          <button type="button" className="z40-wheel-close" onClick={()=>setRadialOpen(false)} aria-label="Close radio wheel"><X/></button>
        </div>
      )}
      {pursuitMoved && renderPursuitStateBar()}
      {!minimalHud && mapExpanded && (
        <div data-hud-element="expanded-map" className="z40-expanded-map pointer-events-auto">
          <div className="z40-expanded-map-heading">
            <div><span>LIVE NAVIGATION</span><strong>{zoneName}</strong></div>
            <button type="button" onClick={() => setMapExpanded(false)} aria-label="Close navigation map">CLOSE MAP <X className="w-4 h-4" /></button>
          </div>
          <Minimap compact telemetry={telemetry} colorBlindMode={accessibility.colorBlindMode} onPingMap={telemetry.isCoopMode ? onPingMap : undefined} />
          <p className="z40-expanded-map-note">Map centred on your position · North up · Road hierarchy and active route shown</p>
        </div>
      )}
      {/* TOP BAR (<= 15% vertical height, center runway & road completely clear) */}
      <div className="relative flex items-start justify-between gap-1.5 sm:gap-2">
        {/* UPPER-LEFT: Compact Minimap + Left-Edge Escape/Awareness Chips + Role Actions + Instruments + Co-op */}
        {!minimalHud ? (
        <div
          data-hud-element="minimap"
          data-ui-dock="navigation"
          data-hud-anchor={minimapCfg.position}
          data-hud-customized={minimapCustom ? 'true' : undefined}
          style={hudStyleVars(minimapCfg)}
          className="flex flex-col items-start gap-1 shrink-0 pointer-events-auto"
        >
          <Minimap
            compact
            showTouchControls={showTouchControls}
            telemetry={telemetry}
            colorBlindMode={accessibility.colorBlindMode}
            hideEscapeFooter={Boolean(telemetry.playerRole === 'driver' && !isAir && telemetry.escapeGuidance?.active)}
            onPingMap={telemetry.isCoopMode ? onPingMap : undefined}
            onToggleExpanded={() => setMapExpanded((value) => !value)}
          />
          <div className="z40-vitals-strip" aria-label="Player status">
            <div className="z40-vital"><span>HEALTH</span><div><i className={telemetry.health <= 35 ? 'critical' : ''} style={{width:`${Math.max(0,Math.min(100,telemetry.health))}%`}} /></div></div>
            <div className="z40-vital"><span>BOOST</span><div><i className="boost" style={{width:`${Math.max(0,Math.min(100,telemetry.boostCharge))}%`}} /></div></div>
            {telemetry.pursuitLevel > 0 && <div className="z40-wanted-mini" aria-label={`Wanted level ${telemetry.pursuitLevel}`}>{Array.from({length:Math.min(5,telemetry.pursuitLevel)},(_,i)=><span key={i}>★</span>)}</div>}
          </div>

          {/* Compact Driver Escape Route tucked cleanly under Minimap (zero center viewport clutter) */}
          <EscapeRouteOverlay
            telemetry={telemetry}
            language={language}
            colorBlindMode={accessibility.colorBlindMode}
          />

          {/* Compact Seatbelt & Crash Integrity Strip */}
          {isGround && telemetry.crash && (() => {
            const c = telemetry.crash;
            const beltKey = (accessibility.keyBindings?.toggleSeatbelt ?? 'KeyG').replace('Key', '');
            const danger = c.ejectedRagdollActive || c.fireActive || c.wrecked || c.occupantHealth < 60;
            return (
              <div
                data-testid="crash-seatbelt-hud"
                className={`w-[228px] sm:w-[258px] rounded-xl border px-2.5 py-1.5 text-[10px] backdrop-blur-sm shadow-md flex items-center justify-between gap-2 ${
                  danger
                    ? 'border-rose-400/55 bg-[#1b0b0d]/90 text-rose-100'
                    : 'border-white/15 bg-[#0a1318]/85 text-stone-200'
                }`}
              >
                <div className="min-w-0 font-mono-tabular">
                  <div className="font-bold truncate">
                    {c.ejectedRagdollActive
                      ? 'OCCUPANT EJECTED'
                      : c.fireActive
                        ? 'VEHICLE BURNING'
                        : c.wrecked
                          ? 'CHASSIS WRECKED'
                          : c.airborne
                            ? 'AIRBORNE'
                            : `OCCUPANT ${c.occupantHealth}%`}
                  </div>
                  {(c.lastFallDropM > 0 || c.lastImpactSpeedKmh > 0) && (
                    <div className="text-[9px] text-stone-400 truncate">
                      Last: {c.lastImpactSpeedKmh} km/h · Drop {c.lastFallDropM.toFixed(1)}m ({c.lastTier})
                    </div>
                  )}
                </div>
                {onToggleSeatbelt && (
                  <button
                    type="button"
                    data-testid="toggle-seatbelt-btn"
                    onClick={onToggleSeatbelt}
                    className={`rounded-lg border px-2.5 min-h-[44px] font-display text-[10px] font-bold shrink-0 cursor-pointer touch-btn ${
                      c.seatbeltFastened
                        ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                        : 'border-amber-400/60 bg-amber-500/25 text-amber-200 hover:bg-amber-500/35'
                    }`}
                  >
                    {c.seatbeltFastened ? 'BELT ON' : 'NO BELT'}
                    {showKeyHints ? ` [${beltKey}]` : ''}
                  </button>
                )}
              </div>
            );
          })()}

          {/* Compact Rural Bandit Ambush & 990 Dispatch Strip */}
          {telemetry.playerRole === 'driver' &&
            isGround &&
            telemetry.ambush &&
            (telemetry.ambush.phase === 'WARNING' ||
              telemetry.ambush.phase === 'AMBUSH' ||
              telemetry.ambush.phase === 'RESOLUTION' ||
              telemetry.ambush.roadTag === 'rural' ||
              telemetry.ambush.roadTag === 'mountainRural' ||
              telemetry.ambush.policeStatus !== 'IDLE' ||
              (telemetry.ambush.lockoutRemainingSec ?? 0) > 0 ||
              telemetry.ambush.puncturedWheels > 0 ||
              telemetry.ambush.fuelLeaking ||
              telemetry.ambush.crackStage > 0) && (() => {
              const amb = telemetry.ambush!;
              const callKey = (accessibility.keyBindings?.callPolice ?? 'KeyC').replace('Key', '');
              const activeThreat = amb.phase === 'WARNING' || amb.phase === 'AMBUSH';
              return (
                <div
                  data-testid="rural-ambush-hud"
                  className={`w-[228px] sm:w-[258px] rounded-xl border px-2.5 py-2 text-[10px] space-y-1.5 backdrop-blur-sm shadow-lg ${
                    activeThreat
                      ? 'border-red-400/55 bg-[#1b0b0d]/90 text-red-50'
                      : 'border-white/15 bg-[#0a1318]/88 text-stone-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-display font-bold truncate">
                      <ShieldAlert className={`w-3.5 h-3.5 shrink-0 ${activeThreat ? 'text-red-400' : 'text-amber-300'}`} />
                      <span className="truncate">
                        {amb.phase === 'WARNING'
                          ? 'AMBUSH AHEAD'
                          : amb.phase === 'AMBUSH'
                            ? 'RURAL AMBUSH'
                            : amb.phase === 'RESOLUTION'
                              ? amb.outcome
                              : 'RURAL CORRIDOR'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 font-mono-tabular shrink-0" aria-label={`Cellular signal ${amb.signalBars} of 4 bars`}>
                      <div className="flex items-end gap-0.5 h-3">
                        {[1, 2, 3, 4].map((bar) => (
                          <span
                            key={bar}
                            className={`w-1 rounded-xs ${
                              amb.signalBars >= bar
                                ? amb.signalBars >= 2
                                  ? 'bg-emerald-400'
                                  : 'bg-amber-400'
                                : 'bg-stone-700'
                            }`}
                            style={{ height: `${bar * 25}%` }}
                          />
                        ))}
                      </div>
                      <span className="text-[9px] text-stone-300">{amb.signalBars}/4</span>
                    </div>
                  </div>

                  {accessibility.muteSafeCues && activeThreat && (
                    <div className="rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                      VISUAL ALERT · SHOTS / ROADBLOCK ACTIVE
                    </div>
                  )}

                  {amb.hijackMeterPct > 0 || amb.hijackInGrace ? (
                    <div className="space-y-0.5 font-mono-tabular">
                      <div className="flex justify-between text-[9px] text-red-200 font-bold">
                        <span>{amb.hijackInGrace ? 'STALLED · MOVE NOW' : 'HIJACK RISK'}</span>
                        <span>{amb.hijackMeterPct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-black/50 overflow-hidden">
                        <div
                          className="h-full bg-red-500 transition-[width] duration-75"
                          style={{ width: `${Math.min(100, amb.hijackMeterPct)}%` }}
                        />
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono-tabular text-[9px] text-stone-300">
                    <span>
                      Wheels {4 - amb.puncturedWheels}/4 · Eng {amb.enginePct}%
                    </span>
                    <span className={amb.fuelLeaking ? 'text-amber-300 font-bold' : ''}>
                      Fuel {amb.fuelPct}%{amb.fuelLeaking ? ' LEAK' : ''}
                    </span>
                  </div>

                  {amb.policeStatus === 'DISPATCHED' && amb.policeEtaSec !== null && (
                    <div className="font-mono-tabular text-[10px] font-bold text-sky-300">
                      990 En Route · ETA {amb.policeEtaSec}s
                    </div>
                  )}
                  {amb.lockoutRemainingSec !== null && amb.lockoutRemainingSec > 0 && (
                    <div className="font-mono-tabular text-[10px] font-bold text-amber-300">
                      990 Lockout · {amb.lockoutRemainingSec}s
                    </div>
                  )}

                  {!accessibility.hintsDisabled && amb.tutorialHint && (
                    <div className="text-[9px] leading-snug text-teal-200 bg-black/30 rounded px-1.5 py-1">
                      {amb.tutorialHint}
                    </div>
                  )}

                  {onCallPolice && (
                    <button
                      type="button"
                      data-testid="call-990-btn"
                      onClick={onCallPolice}
                      disabled={amb.policeStatus === 'DISPATCHED' || (amb.lockoutRemainingSec ?? 0) > 0}
                      className={`w-full min-h-[48px] rounded-lg border px-2.5 flex items-center justify-center gap-1.5 font-display text-[11px] font-bold cursor-pointer touch-btn ${
                        amb.policeStatus === 'DISPATCHED' || (amb.lockoutRemainingSec ?? 0) > 0
                          ? 'bg-stone-800/80 border-white/10 text-stone-400 cursor-not-allowed'
                          : activeThreat
                            ? 'bg-sky-500 hover:bg-sky-400 border-sky-300 text-[#06131c]'
                            : 'bg-[#122029] hover:bg-[#192c38] border-sky-400/35 text-sky-200'
                      }`}
                    >
                      <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {amb.policeStatus === 'DISPATCHED'
                          ? `990 ETA ${amb.policeEtaSec ?? 0}s`
                          : (amb.lockoutRemainingSec ?? 0) > 0
                            ? `Locked ${amb.lockoutRemainingSec}s`
                            : `Call 990${showKeyHints ? ` [${callKey}]` : ''}`}
                      </span>
                    </button>
                  )}
                </div>
              );
            })()}

          {/* Slim Police Awareness & Unit Chip tucked cleanly under Minimap */}
          {telemetry.playerRole === 'driver' &&
            ((telemetry.policeAwareness && telemetry.policeAwareness !== 'unaware') ||
              (telemetry.evidenceOverallPct ?? 0) > 10) && (() => {
              const aw = telemetry.policeAwareness ?? 'suspicious';
              const evPct = telemetry.evidenceOverallPct ?? 0;
              const stateLabel =
                aw === 'alerted'
                  ? 'ALERTED'
                  : aw === 'searching'
                    ? 'SEARCHING'
                    : aw === 'evaded'
                      ? 'EVADED'
                      : 'SUSPICIOUS';
              const stateToneClass =
                aw === 'alerted'
                  ? 'text-red-300 border-red-400/40'
                  : aw === 'searching'
                    ? 'text-amber-300 border-amber-400/40'
                    : aw === 'evaded'
                      ? 'text-emerald-300 border-emerald-400/40'
                      : 'text-sky-200 border-sky-400/35';
              const barColorClass =
                aw === 'alerted'
                  ? 'bg-red-500'
                  : aw === 'searching'
                    ? 'bg-amber-400'
                    : aw === 'evaded'
                      ? 'bg-emerald-400'
                      : 'bg-sky-400';
              const roles = telemetry.activeUnitRoles;
              const roleParts: string[] = [];
              if (roles && roles.chasers > 0) roleParts.push(`${roles.chasers} ${roles.chasers === 1 ? 'Chaser' : 'Chasers'}`);
              if (roles && roles.blockers > 0) roleParts.push(`${roles.blockers} ${roles.blockers === 1 ? 'Blocker' : 'Blockers'}`);
              if (roles && roles.spotters > 0) roleParts.push(`${roles.spotters} ${roles.spotters === 1 ? 'Spotter' : 'Spotters'}`);
              if (telemetry.spotterBlockedByCover && (aw === 'alerted' || aw === 'searching')) {
                roleParts.push('Spotter Cover');
              }

              return (
                <div className={`max-w-[196px] sm:max-w-[220px] rounded-lg border bg-[#0b1318]/78 backdrop-blur-sm px-2 py-1 text-[9px] shadow pointer-events-none ${stateToneClass}`}>
                  <div className="flex items-center justify-between gap-1.5 font-mono-tabular">
                    <span className="font-bold tracking-wide">{stateLabel}</span>
                    <span className="text-stone-200">Evidence {evPct}%</span>
                  </div>
                  <div className="mt-0.5 h-0.5 w-full rounded bg-stone-800 overflow-hidden">
                    <div className={`h-full transition-transform duration-150 origin-left ${barColorClass}`} style={{ width: `${evPct}%` }} />
                  </div>
                  {roleParts.length > 0 && (
                    <div className="mt-0.5 text-[9px] text-stone-300 font-mono-tabular truncate">
                      {roleParts.join(' · ')}
                    </div>
                  )}
                </div>
              );
            })()}

          {/* Compact Now Playing Radio Strip (when driving with radio on) */}
          {!minimalHud &&
            isGround &&
            telemetry.activeRadioTrack &&
            telemetry.activeRadioTrack !== 'off' &&
            (() => {
              const trackMeta = getRadioTrackMeta(telemetry.activeRadioTrack);
              return (
                <div className="hidden sm:flex items-center gap-2 max-w-[205px] rounded-[2px] border border-white/10 bg-[#0b1318]/80 px-2 py-1 text-[10px] shadow pointer-events-none">
                  <Music className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <div className="min-w-0 leading-tight">
                    <div className="font-display font-bold text-white truncate">
                      {language === 'ny' ? trackMeta.titleNy : trackMeta.titleEn}
                    </div>
                    <div className="font-mono-tabular text-[9px] text-stone-400 truncate">
                      {trackMeta.freqLabel} · {language === 'ny' ? trackMeta.genreNy : trackMeta.genreEn}
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Role Actions for Police / Directorate tucked under Minimap ONLY on desktop/gamepad (moved to thumb zone on touch) */}
          {!showTouchControls && telemetry.playerRole === 'police' && (
            <div className="flex flex-wrap gap-1 max-w-[180px]">
              <button
                onClick={onPolicePullOver}
                className={`min-h-[48px] px-3 rounded-lg text-[10px] font-bold cursor-pointer touch-btn ${
                  telemetry.policePullOverSent
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                    : 'bg-sky-500 text-[#071117]'
                }`}
              >
                Pull Over{showKeyHints ? ' [P]' : ''}
              </button>
              {telemetry.canAttemptCapture && (
                <button
                  onClick={onExitEnter}
                  className="min-h-[48px] px-3 rounded-lg bg-amber-500 text-[#0c1215] text-[10px] font-bold cursor-pointer touch-btn"
                >
                  Arrest{showKeyHints ? ' [E]' : ''}
                </button>
              )}
            </div>
          )}

          {telemetry.playerRole === 'directorate' && (
            <div className="flex flex-col gap-1 max-w-[180px]">
              {telemetry.scanTargetPlate && telemetry.scanTargetBodyType && (
                <div className="rounded-lg border border-yellow-400/35 bg-[#12150c]/90 px-2 py-1 text-[9px] font-mono-tabular text-stone-200 leading-tight">
                  <div className="text-yellow-300 font-bold">
                    Wanted: Burnt Orange Rally Coupe
                  </div>
                  <div className={telemetry.scanTargetIsSuspect ? 'text-emerald-300' : 'text-amber-300'}>
                    Scan: {telemetry.scanTargetColour} {telemetry.scanTargetBodyType}
                  </div>
                </div>
              )}
              {!showTouchControls && telemetry.scanTargetPlate && telemetry.scanProgressPct >= 35 && (
                <div className="flex gap-1">
                  <button
                    onClick={onConfirmPlate}
                    className="flex-1 min-h-[48px] rounded-lg bg-emerald-500 px-2.5 text-[10px] font-bold text-[#07140d] cursor-pointer touch-btn"
                  >
                    Confirm{showKeyHints ? ' [V]' : ''}
                  </button>
                  <button
                    onClick={onDismissPlate}
                    className="flex-1 min-h-[48px] rounded-lg bg-stone-700 px-2.5 text-[10px] font-bold text-stone-100 cursor-pointer touch-btn"
                  >
                    Decoy{showKeyHints ? ' [X]' : ''}
                  </button>
                </div>
              )}
              {!showTouchControls && telemetry.plateConfirmed && !telemetry.handoffSent && (
                <button
                  onClick={onHandoffPing}
                  className="min-h-[48px] rounded-lg bg-amber-500 px-3 text-[10px] font-bold text-[#0c1215] cursor-pointer touch-btn"
                >
                  Handoff 990{showKeyHints ? ' [P]' : ''}
                </button>
              )}
            </div>
          )}

          {/* Optional Flight Instrument View (OFF by default, tucked under Minimap) */}
          {isAir && accessibility.showFlightInstruments && (
            <div
              className={`rounded-xl border border-sky-400/30 bg-[#0b161d]/90 px-2.5 py-2 text-[10px] font-mono-tabular space-y-1.5 ${
                showTouchControls ? 'max-w-[236px]' : 'max-w-[200px]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-sky-200">
                <span>VSI {telemetry.verticalSpeedMs.toFixed(1)}</span>
                <span>WND {telemetry.windSpeedMs.toFixed(1)}</span>
                <span className="flex items-center gap-0.5">
                  <Compass className="w-3 h-3" />
                  {String(telemetry.headingDeg).padStart(3, '0')}°
                </span>
              </div>
              {isFixedWingMode && (
                <div className="flex items-center justify-between gap-1">
                  <span className="text-stone-400">Trim</span>
                  <button
                    onClick={() => onAdjustTrim(-0.025)}
                    className={`rounded bg-stone-800 cursor-pointer ${
                      showTouchControls ? 'min-w-[44px] min-h-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-0.5'
                    }`}
                  >
                    -
                  </button>
                  <button
                    onClick={() => onAdjustTrim(0, true)}
                    className={`rounded bg-stone-800 text-amber-300 cursor-pointer ${
                      showTouchControls ? 'min-w-[44px] min-h-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-0.5'
                    }`}
                  >
                    {telemetry.pitchTrimDeg.toFixed(1)}°
                  </button>
                  <button
                    onClick={() => onAdjustTrim(0.025)}
                    className={`rounded bg-stone-800 cursor-pointer ${
                      showTouchControls ? 'min-w-[44px] min-h-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-0.5'
                    }`}
                  >
                    +
                  </button>
                </div>
              )}
              <div className="flex gap-1">
                <button
                  onClick={onToggleYawAssist}
                  className={`flex-1 rounded font-bold cursor-pointer ${
                    showTouchControls ? 'min-w-[44px] min-h-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-1'
                  } ${
                    telemetry.yawAssist ? 'bg-sky-500/25 text-sky-200' : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  Yaw {telemetry.yawAssist ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={isFixedWingMode ? onToggleFlightAssist : onToggleHoverAssist}
                  className={`flex-1 rounded font-bold cursor-pointer ${
                    showTouchControls ? 'min-w-[44px] min-h-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-1'
                  } ${
                    (isFixedWingMode ? telemetry.flightAssist : telemetry.hoverAssist)
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  Assist {(isFixedWingMode ? telemetry.flightAssist : telemetry.hoverAssist) ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {/* Chisamba Airfield 14-Aircraft Quick-Board Hangar Selector (desktop inline + mobile drawer) */}
          {telemetry.availableAircraftFleet &&
            telemetry.availableAircraftFleet.length > 0 &&
            onQuickBoardAircraft &&
            (!showTouchControls ? (
              <div className="rounded-xl border border-amber-400/35 bg-[#0b1318]/92 px-2 py-1.5 text-[10px] max-w-[232px] shadow-xl">
                <button
                  onClick={() => setAirFleetOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 font-display font-bold text-amber-300 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Plane className="w-3.5 h-3.5" />
                    {language === 'en' ? 'Air Fleet' : 'Zombo'} ({telemetry.availableAircraftFleet.length})
                  </span>
                  <span className="text-[9px] text-stone-300">
                    {airFleetOpen ? (language === 'en' ? 'Hide' : 'Bisa') : language === 'en' ? 'Board' : 'Kwerani'}
                  </span>
                </button>
                {airFleetOpen && (
                  <div className="mt-1.5 space-y-1.5 max-h-60 overflow-y-auto pr-0.5 border-t border-white/10 pt-1.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-sky-300">
                      {language === 'en' ? 'Fixed-Wing Airplanes' : 'Ndege za Mapiko'}
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {telemetry.availableAircraftFleet
                        .filter((f) => f.category === 'plane')
                        .map((item) => (
                          <button
                            key={item.kind}
                            onClick={() => {
                              onQuickBoardAircraft(item.kind);
                              setAirFleetOpen(false);
                            }}
                            className={`flex items-center justify-between gap-1 rounded px-2 py-1 text-left text-[10px] cursor-pointer ${
                              telemetry.vehicleMode === item.kind
                                ? 'bg-amber-400 text-[#0c1215] font-bold'
                                : 'bg-[#142029] text-stone-200 hover:bg-[#1d2e3a]'
                            }`}
                          >
                            <span className="truncate">{item.label}</span>
                            <span className="shrink-0 font-mono-tabular text-[9px] opacity-80">
                              {Math.round(AIRCRAFT_PROFILES[item.kind].maxAirspeedMs * 3.6)} km/h
                            </span>
                          </button>
                        ))}
                    </div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-300 pt-0.5">
                      {language === 'en' ? 'Helicopters & Rotorcraft' : 'Mahelikopita'}
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {telemetry.availableAircraftFleet
                        .filter((f) => f.category === 'helicopter')
                        .map((item) => (
                          <button
                            key={item.kind}
                            onClick={() => {
                              onQuickBoardAircraft(item.kind);
                              setAirFleetOpen(false);
                            }}
                            className={`flex items-center justify-between gap-1 rounded px-2 py-1 text-left text-[10px] cursor-pointer ${
                              telemetry.vehicleMode === item.kind
                                ? 'bg-emerald-400 text-[#07140d] font-bold'
                                : 'bg-[#142029] text-stone-200 hover:bg-[#1d2e3a]'
                            }`}
                          >
                            <span className="truncate">{item.label}</span>
                            <span className="shrink-0 font-mono-tabular text-[9px] opacity-80">
                              {Math.round(AIRCRAFT_PROFILES[item.kind].maxAirspeedMs * 3.6)} km/h
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAirFleetOpen((v) => !v)}
                  className="flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-[#0b1318]/92 px-3 py-2 min-h-[44px] text-xs font-display font-bold text-amber-300 shadow-xl cursor-pointer touch-btn"
                >
                  <Plane className="w-4 h-4 shrink-0" />
                  <span>
                    {language === 'en' ? 'Air Fleet' : 'Zombo'} ({telemetry.availableAircraftFleet.length})
                  </span>
                </button>
                {airFleetOpen && (
                  <div className="fixed inset-0 z-40 flex items-start justify-center bg-[#060a0d]/70 p-4 pt-16 pointer-events-auto">
                    <div className="w-full max-w-sm rounded-2xl border border-amber-400/45 bg-[#0b1318] p-4 shadow-2xl max-h-[65vh] flex flex-col">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                        <div className="flex items-center gap-2 font-display text-sm font-bold text-amber-300">
                          <Plane className="w-4 h-4" />
                          <span>
                            {language === 'en'
                              ? `Chisamba Air Fleet (${telemetry.availableAircraftFleet.length})`
                              : `Ndege za Chisamba (${telemetry.availableAircraftFleet.length})`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAirFleetOpen(false)}
                          className="rounded-lg border border-white/15 bg-[#162229] p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-200 cursor-pointer"
                          aria-label="Close"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="mt-2.5 space-y-2 overflow-y-auto pr-1">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                          {language === 'en' ? 'Fixed-Wing Airplanes' : 'Ndege za Mapiko'}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {telemetry.availableAircraftFleet
                            .filter((f) => f.category === 'plane')
                            .map((item) => (
                              <button
                                key={item.kind}
                                type="button"
                                onClick={() => {
                                  onQuickBoardAircraft(item.kind);
                                  setAirFleetOpen(false);
                                }}
                                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 min-h-[44px] text-left text-xs cursor-pointer ${
                                  telemetry.vehicleMode === item.kind
                                    ? 'bg-amber-400 text-[#0c1215] font-bold'
                                    : 'bg-[#142029] text-stone-100 hover:bg-[#1d2e3a]'
                                }`}
                              >
                                <span className="truncate">{item.label}</span>
                                <span className="shrink-0 font-mono-tabular text-[11px] opacity-80">
                                  {Math.round(AIRCRAFT_PROFILES[item.kind].maxAirspeedMs * 3.6)} km/h
                                </span>
                              </button>
                            ))}
                        </div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 pt-1">
                          {language === 'en' ? 'Helicopters & Rotorcraft' : 'Mahelikopita'}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {telemetry.availableAircraftFleet
                            .filter((f) => f.category === 'helicopter')
                            .map((item) => (
                              <button
                                key={item.kind}
                                type="button"
                                onClick={() => {
                                  onQuickBoardAircraft(item.kind);
                                  setAirFleetOpen(false);
                                }}
                                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 min-h-[44px] text-left text-xs cursor-pointer ${
                                  telemetry.vehicleMode === item.kind
                                    ? 'bg-emerald-400 text-[#07140d] font-bold'
                                    : 'bg-[#142029] text-stone-100 hover:bg-[#1d2e3a]'
                                }`}
                              >
                                <span className="truncate">{item.label}</span>
                                <span className="shrink-0 font-mono-tabular text-[11px] opacity-80">
                                  {Math.round(AIRCRAFT_PROFILES[item.kind].maxAirspeedMs * 3.6)} km/h
                                </span>
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ))}

          {/* Co-op Mini Quick-Chat & Ping Toggle */}
          {telemetry.isCoopMode && (
            <div
              className={`rounded-xl border border-sky-400/30 bg-[#0b1720]/90 px-2.5 py-1.5 text-[10px] space-y-1 ${
                showTouchControls ? 'max-w-[232px]' : 'max-w-[190px]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono-tabular">
                <span className="flex items-center gap-1 font-bold text-sky-300">
                  <Users className="w-3 h-3" />
                  P{telemetry.coopSlot}
                </span>
                <span className={telemetry.partnerConnected ? 'text-emerald-400' : 'text-amber-300'}>
                  {telemetry.partnerConnected ? 'LIVE' : 'WAIT'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setChatOpen((v) => !v)}
                  className={`rounded bg-[#152936] text-sky-200 cursor-pointer flex items-center justify-center gap-1 ${
                    showTouchControls ? 'min-h-[44px] min-w-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-1'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Chat</span>
                </button>
                <button
                  onClick={() => onPingMap(Math.round(telemetry.playerX), Math.round(telemetry.playerZ))}
                  className={`rounded bg-[#152936] text-cyan-200 cursor-pointer flex items-center justify-center gap-1 ${
                    showTouchControls ? 'min-h-[44px] min-w-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-1'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>Ping</span>
                </button>
                {telemetry.playerRole === 'driver' && (
                  <button
                    onClick={() => onPingRingRoute(Math.round(telemetry.playerX), Math.round(telemetry.playerZ))}
                    className={`rounded bg-[#261638] text-purple-200 cursor-pointer ${
                      showTouchControls ? 'min-h-[44px] min-w-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-1'
                    }`}
                  >
                    Rings
                  </button>
                )}
                {telemetry.canSwitchSeat && (
                  <button
                    onClick={onClaimPilotSeat}
                    className={`rounded bg-amber-500 font-bold text-[#0c1215] cursor-pointer ${
                      showTouchControls ? 'min-h-[44px] min-w-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-1'
                    }`}
                  >
                    Pilot
                  </button>
                )}
              </div>
              {chatOpen && (
                <div className="grid grid-cols-2 gap-1 pt-1 border-t border-white/10">
                  {quickChatOrder.map((k) => (
                    <button
                      key={k}
                      onClick={() => onSendQuickChat(k)}
                      className={`rounded bg-[#13232e] text-left text-stone-200 truncate cursor-pointer ${
                        showTouchControls ? 'min-h-[44px] min-w-[44px] px-2 py-2 touch-btn' : 'px-1.5 py-1'
                      }`}
                    >
                      {QUICK_CHAT_LABELS[k][language]}
                    </button>
                  ))}
                  {(isCoopSupport || telemetry.coopModeKind === 'coopEscape') && (
                    <button
                      onClick={() => onSendHazardCallout('roadblock')}
                      className={`col-span-2 rounded bg-[#291714] text-amber-200 cursor-pointer ${
                        showTouchControls ? 'min-h-[44px] min-w-[44px] px-2.5 py-2 touch-btn' : 'px-1.5 py-1'
                      }`}
                    >
                      Callout: Hazard Ahead!
                    </button>
                  )}
                </div>
              )}
              {recentChats.length > 0 && (
                <div className="border-t border-white/10 pt-1 space-y-0.5 text-[9px] text-stone-300">
                  {recentChats.map((msg) => (
                    <div key={msg.id} className="truncate">
                      <span className="font-bold text-sky-300">{msg.senderName}: </span>
                      {QUICK_CHAT_LABELS[msg.key][language]}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        ) : (
          <div className="w-10 shrink-0" aria-hidden="true" />
        )}

        {/* UPPER-CENTER: Crisp sharp objective strip with MISSION / NTCHITO kicker */}
        <div data-hud-element="objective-pursuit" className="flex flex-col items-center gap-1 flex-1 min-w-[160px] max-w-md sm:max-w-lg text-center px-1 sm:px-2">
          {!minimalHud && (
            <div className="z40-mission-strip w-full max-w-full" data-testid="hud-mission-strip">
              <span className="z40-mission-kicker">{language === 'en' ? 'MISSION' : 'NTCHITO'}</span>
              <span className="truncate font-display text-[11px] font-bold text-white tracking-wide">
                {getPrimaryObjectiveLine()}
              </span>
            </div>
          )}

          {/* Floating Drift Score Callout when actively sliding */}
          {!minimalHud && isGround && telemetry.driftActive && (telemetry.driftLivePts ?? 0) > 15 && (
            <div
              data-testid="drift-live-callout"
              className="mt-1 flex items-baseline gap-2 px-3 py-0.5 rounded-[2px] bg-gradient-to-r from-transparent via-[#0b1318]/85 to-transparent pointer-events-none"
            >
              <span className="font-display text-lg sm:text-xl font-bold tabular-nums text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                +{(telemetry.driftLivePts ?? 0).toLocaleString()}
              </span>
              <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-sky-300">
                {language === 'ny' ? 'KUTERERA' : 'DRIFT'}
              </span>
              {(telemetry.styleMultiplier ?? 1) > 1 && (
                <span className="font-mono-tabular text-[10px] font-bold text-emerald-300">
                  ×{telemetry.styleMultiplier}
                </span>
              )}
            </div>
          )}

          {/* Slim Player-Facing Pursuit State Bar: UNSEEN | HUNTED | LOST ("Lost them in Ns") */}
          {!pursuitMoved && renderPursuitStateBar()}

          {/* Landing Site Selector: twin options ONLY until player confirms choice, then 1 active site */}
          {!minimalHud &&
            (telemetry.vehicleMode === 'dornier228' || telemetry.activeAirMission === 'escapeLanding') &&
            (sitePickerExpanded ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto">
                {telemetry.landingSites.map((site) => {
                  const active = telemetry.selectedLandingSite === site.id;
                  return (
                    <button
                      key={site.id}
                      onClick={() => {
                        onSelectLandingSite(site.id);
                        setSitePickerExpanded(false);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[10px] font-mono-tabular font-bold cursor-pointer ${
                        showTouchControls ? 'min-h-[44px] min-w-[44px] touch-btn' : 'min-h-[34px]'
                      } ${
                        active
                          ? site.id === 'highland'
                            ? 'border-amber-400 bg-[#291b07]/85 text-amber-200'
                            : 'border-emerald-400 bg-[#0b2619]/85 text-emerald-200'
                          : 'border-white/15 bg-[#0c1317]/78 text-stone-300 hover:text-white'
                      }`}
                    >
                      {site.id === 'lakeside' ? 'Lakeside (Easy)' : 'Highland (Hard)'} · {site.distFromPlayerM}m
                    </button>
                  );
                })}
              </div>
            ) : (
              activeSite && (
                <button
                  onClick={() => setSitePickerExpanded(true)}
                  className={`pointer-events-auto rounded-lg border border-white/15 bg-[#0c1317]/78 px-2.5 text-[10px] font-mono-tabular text-stone-300 hover:text-white cursor-pointer ${
                    showTouchControls ? 'min-h-[44px] min-w-[44px] py-2 touch-btn' : 'py-0.5'
                  }`}
                >
                  Target: {activeSite.id === 'lakeside' ? 'Lakeside' : 'Highland'} · {activeSite.distFromPlayerM}m (Switch)
                </button>
              )
            ))}

          {/* Single Urgent Alert Strip (hidden for routine alerts in cinematic mode unless actionable/danger) */}
          {urgentAlert &&
            (!minimalHud ||
              Boolean(urgentAlert.actionLabel) ||
              telemetry.samWarningActive ||
              telemetry.incomingFireWarning ||
              telemetry.mgBurstWarning ||
              telemetry.stallWarning ||
              telemetry.officerCapturePct > 0 ||
              telemetry.roadblockWarningDistM !== null ||
              telemetry.spikeStripAheadDistM !== null ||
              telemetry.currentCarDisabled) && (
            <div
              className={`flex items-center justify-center gap-1.5 rounded-lg border backdrop-blur-sm px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] leading-tight font-display font-bold shadow max-w-full pointer-events-auto ${
                urgentAlert.tone === 'red'
                  ? 'border-red-400/70 bg-[#32090c]/84 text-red-100'
                  : urgentAlert.tone === 'amber'
                    ? 'border-amber-400/70 bg-[#291a07]/84 text-amber-100'
                    : urgentAlert.tone === 'emerald'
                      ? 'border-emerald-400/70 bg-[#0c2418]/84 text-emerald-100'
                      : 'border-sky-400/70 bg-[#0b1c28]/84 text-sky-100'
              }`}
            >
              {urgentAlert.tone === 'red' ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{urgentAlert.text}</span>
              {urgentAlert.actionLabel && urgentAlert.onAction && (
                <button
                  onClick={urgentAlert.onAction}
                  className="rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 py-0.5 min-h-[44px] text-[10px] font-bold text-[#0c1215] cursor-pointer touch-btn shrink-0"
                >
                  {urgentAlert.actionLabel}
                </button>
              )}
            </div>
          )}

          {/* Slim Single-Line Callouts (hidden in cinematic pursuit mode) */}
          {!minimalHud && (telemetry.adaptationBannerEn || telemetry.adaptationBannerNy) && (
            <div className="rounded-md bg-[#1b1408]/76 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-display font-semibold text-amber-200 max-w-full truncate">
              {language === 'en' ? telemetry.adaptationBannerEn : telemetry.adaptationBannerNy}
            </div>
          )}

          {!minimalHud && (telemetry.mercyCalloutEn || telemetry.mercyCalloutNy) && (
            <div className="rounded-md bg-[#081f1e]/76 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-medium text-teal-100 max-w-full truncate">
              Auntie Mercy: {language === 'en' ? telemetry.mercyCalloutEn : telemetry.mercyCalloutNy}
            </div>
          )}

          {!minimalHud && (telemetry.gripAlertEn || telemetry.gripAlertNy) && (
            <div className="rounded-md bg-[#231807]/76 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-display font-bold text-amber-200 max-w-full truncate">
              {language === 'en' ? telemetry.gripAlertEn : telemetry.gripAlertNy}
            </div>
          )}
        </div>

        {/* UPPER-RIGHT: Camera Toggle [N] + Cinematic HUD [H] + Clean 48px Pause Button + Live Arcade Chase Combo */}
        <div className="relative flex flex-col items-end gap-1.5 shrink-0 pointer-events-auto">
          <div className="flex items-center gap-1.5">
            {onCycleCamera && telemetry.vehicleMode !== 'onFoot' && (
              <button
                type="button"
                data-testid="camera-cycle-btn"
                onClick={onCycleCamera}
                title={showKeyHints ? 'Cycle Camera [N]' : 'Cycle Camera'}
                aria-label="Cycle Camera Mode"
                className="flex items-center gap-1.5 px-2.5 min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-[#0c1317]/72 hover:bg-[#17252d] text-stone-200 backdrop-blur-sm shadow-lg cursor-pointer touch-btn whitespace-nowrap shrink-0"
              >
                <Camera className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                <span className="font-mono-tabular text-[10px] font-bold tracking-wider uppercase">
                  {telemetry.cameraMode === 'hood'
                    ? 'HOOD'
                    : telemetry.cameraMode === 'cockpit'
                      ? 'COCKPIT'
                      : telemetry.cameraMode === 'cinematic'
                        ? 'ACTION'
                        : 'CAM'}
                  {showKeyHints ? ' [N]' : ''}
                </span>
              </button>
            )}
            {onToggleMinimalHud && (
              <button
                type="button"
                data-testid="cinematic-hud-toggle"
                onClick={onToggleMinimalHud}
                title={
                  minimalHud
                    ? language === 'en'
                      ? 'Show HUD [H]'
                      : 'Onetsani HUD [H]'
                    : language === 'en'
                      ? 'Cinematic HUD [H]'
                      : 'Bisani HUD [H]'
                }
                aria-label={minimalHud ? 'Show Full HUD' : 'Toggle Cinematic HUD'}
                className={`${
                  minimalHud
                    ? 'flex items-center gap-1.5 px-2.5 min-h-[44px] min-w-[44px] bg-[#0c1317]/65 hover:bg-[#17252d]/90 text-amber-200 border-amber-400/40'
                    : 'flex items-center justify-center min-w-[44px] min-h-[44px] bg-[#0c1317]/72 hover:bg-[#17252d] text-stone-300 border-white/15'
                } rounded-xl border backdrop-blur-sm shadow-lg cursor-pointer touch-btn transition-opacity`}
              >
                {minimalHud ? <Eye className="w-4 h-4 shrink-0" /> : <EyeOff className="w-4 h-4 shrink-0" />}
                {minimalHud && (
                  <span className="font-mono-tabular text-[10px] font-bold tracking-wider">
                    HUD{showKeyHints ? ' [H]' : ''}
                  </span>
                )}
              </button>
            )}
            <button
              data-hud-element="pause"
              onClick={onPause}
              className={`min-w-[44px] min-h-[44px] rounded-[2px] border border-white/22 hover:bg-[#17252d] flex items-center justify-center text-white shadow-xl cursor-pointer touch-btn ${
                minimalHud ? 'bg-[#070b0f]/65' : 'bg-[#070b0f]/92'
              }`}
              aria-label="Pause"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* GTA-Standard Top-Right: 5-Slot Wanted Stars + Hard-Shadow MK Cash Stack */}
          {!minimalHud && (
            <div className="flex flex-col items-end gap-0.5 pointer-events-none select-none pr-0.5">
              <div
                data-testid="hud-wanted-stars"
                className={`z40-wanted-strip ${
                  telemetry.pursuitLevel > 0 &&
                  (telemetry.policeAwareness === 'alerted' || telemetry.policeAwareness === 'searching')
                    ? 'is-flashing'
                    : telemetry.pursuitLevel > 0
                      ? 'is-active'
                      : ''
                }`}
                aria-label={`${language === 'en' ? 'Wanted level' : 'Mulingo wofunidwa'} ${Math.min(5, telemetry.pursuitLevel)} / 5`}
              >
                {[0, 1, 2, 3, 4].map((slot) => {
                  const filled = slot < Math.min(5, telemetry.pursuitLevel);
                  return (
                    <span
                      key={slot}
                      className={`z40-star-slot ${filled ? 'is-filled' : 'is-empty'}`}
                      aria-hidden="true"
                    >
                      ★
                    </span>
                  );
                })}
              </div>
              <div data-testid="hud-cash-stack" className="z40-cash-stack font-mono-tabular">
                <span className="z40-cash-currency">MK</span>
                <span>{telemetry.cash.toLocaleString()}</span>
              </div>
            </div>
          )}

          {!minimalHud &&
            telemetry.vehicleMode !== 'onFoot' &&
            ((telemetry.styleScore ?? 0) > 0 ||
              (telemetry.stylePendingPts ?? 0) > 0 ||
              (telemetry.proximityRushPct ?? 0) >= 20 ||
              Boolean(telemetry.styleBankedToastEn)) && (
              <div className="max-sm:absolute max-sm:right-0 max-sm:top-[54px] rounded-xl border border-amber-400/35 bg-[#0b1318]/92 px-2 sm:px-3 py-1 sm:py-1.5 text-right shadow-xl min-w-[104px] sm:min-w-[146px] pointer-events-none">
                <div className="flex items-center justify-between gap-1.5 sm:gap-2 font-mono-tabular text-[10px] sm:text-[11px]">
                  <span className="text-stone-400 uppercase tracking-wider text-[8px] sm:text-[9px]">STYLE</span>
                  <span className="font-bold text-white">
                    {(telemetry.styleScore ?? 0).toLocaleString()} PTS
                  </span>
                </div>
                {(telemetry.proximityRushPct ?? 0) >= 20 && (
                  <div className="mt-1 space-y-0.5">
                    <div className="flex items-center justify-between font-mono-tabular text-[8px] sm:text-[9px] text-sky-300 font-bold">
                      <span>PROXIMITY</span>
                      <span>{telemetry.proximityRushPct}%</span>
                    </div>
                    <div className="h-1 w-full rounded bg-stone-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-400 transition-[width] duration-75"
                        style={{ width: `${Math.min(100, telemetry.proximityRushPct ?? 0)}%` }}
                      />
                    </div>
                  </div>
                )}
                {(telemetry.stylePendingPts ?? 0) > 0 ? (
                  <>
                    <div className="mt-0.5 flex items-center justify-between gap-1.5 sm:gap-2 font-mono-tabular text-[11px] sm:text-xs font-bold">
                      <span className="text-amber-300">
                        +{(telemetry.stylePendingPts ?? 0).toLocaleString()}
                      </span>
                      <span className="text-emerald-300">×{telemetry.styleMultiplier ?? 1}</span>
                    </div>
                    {(telemetry.styleLastTagEn || telemetry.styleLastTagNy) && (
                      <div className="text-[9px] sm:text-[10px] font-display font-bold text-amber-200 truncate">
                        {language === 'ny' ? telemetry.styleLastTagNy : telemetry.styleLastTagEn}
                      </div>
                    )}
                    <div className="mt-1 h-1 w-full rounded bg-stone-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-[width] duration-75"
                        style={{ width: `${Math.round((telemetry.styleComboRatio ?? 0) * 100)}%` }}
                      />
                    </div>
                  </>
                ) : (
                  telemetry.styleBankedToastEn && (
                    <div className="mt-0.5 font-mono-tabular text-[9px] sm:text-[10px] font-bold text-emerald-300">
                      {t.styleBankedLabel} {telemetry.styleBankedToastEn}
                    </div>
                  )
                )}
              </div>
            )}
        </div>
      </div>

      {/* LOWER HUD ROW: Ephemeral captions/tips tucked low, Reachable Thumb-Zone Role Slot, Center Driving Dial & Touch Controls */}
      <div className="flex flex-col gap-1.5">
        {/* Ephemeral Captions, Hints & Toasts tucked cleanly above bottom dial (hidden in cinematic pursuit mode) */}
        {!minimalHud && (
        <div className="flex flex-col items-center gap-1 px-2">
          {telemetry.pickupToast && (
            <div
              data-testid="pickup-toast"
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-[#0b1215]/78 backdrop-blur-sm px-2.5 py-0.5 text-[11px] font-display font-bold text-amber-200 shadow"
            >
              <span>{language === 'en' ? telemetry.pickupToast.labelEn : telemetry.pickupToast.labelNy}</span>
              {telemetry.pickupToast.amountText && (
                <span className="font-mono-tabular text-emerald-300">{telemetry.pickupToast.amountText}</span>
              )}
            </div>
          )}

          {achievementToast && (
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-[#1c1609]/80 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-bold text-amber-200 shadow">
              <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
              <span>{achievementToast.title}</span>
              {achievementToast.rewardMk > 0 && (
                <span className="font-mono-tabular text-emerald-300">
                  +MK {achievementToast.rewardMk.toLocaleString()}
                </span>
              )}
            </div>
          )}

          {accessibility.subtitlesEnabled &&
            radio &&
            radio.textEn !== telemetry.mercyCalloutEn && (
              <div className="flex items-center gap-1.5 rounded-lg bg-[#091014]/72 backdrop-blur-sm px-2.5 py-0.5 text-[10px] text-stone-200 max-w-md truncate">
                <Radio className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate">{language === 'en' ? radio.textEn : radio.textNy}</span>
              </div>
            )}

          {!accessibility.hintsDisabled && telemetry.oneTimeHintEn && (
            <div className="flex items-center gap-1.5 rounded-lg border border-teal-400/35 bg-[#081c1e]/78 backdrop-blur-sm px-2.5 py-0.5 text-[10px] text-teal-100 shadow max-w-md pointer-events-auto">
              <span className="truncate">{language === 'en' ? telemetry.oneTimeHintEn : telemetry.oneTimeHintNy ?? telemetry.oneTimeHintEn}</span>
              {onDismissOneTimeHint && telemetry.oneTimeHintId && (
                <button
                  type="button"
                  onClick={() => onDismissOneTimeHint(telemetry.oneTimeHintId!)}
                  className="min-w-[44px] min-h-[44px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-stone-200 cursor-pointer shrink-0"
                  aria-label="Dismiss tip"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {starterHintVisible && (
            <div
              data-testid="ftue-starter-tracker"
              className="flex items-center gap-2.5 rounded-lg border border-amber-400/35 bg-[#081218]/88 backdrop-blur-md px-3 py-1.5 text-[11px] text-stone-100 shadow-lg max-w-lg pointer-events-auto"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 min-w-0">
                <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-amber-300 shrink-0">
                  {language === 'en' ? 'Quick Start' : 'Malangizo'}
                </span>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-stone-200">
                  <span className={telemetry.vehicleMode === 'onFoot' ? 'text-amber-200 font-semibold' : 'text-teal-300 line-through opacity-75'}>
                    1. {t.ftueStepEnterCar}{showKeyHints && telemetry.vehicleMode === 'onFoot' ? ' [E]' : ''}
                  </span>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <span className={telemetry.vehicleMode === 'car' && telemetry.speedKmh <= 10 ? 'text-amber-200 font-semibold' : telemetry.speedKmh > 10 ? 'text-teal-300 line-through opacity-75' : 'text-stone-400'}>
                    2. {t.ftueStepDrive}{showKeyHints && telemetry.vehicleMode === 'car' && !showTouchControls ? ' [WASD]' : ''}
                  </span>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <span className={telemetry.boosting ? 'text-teal-300 line-through opacity-75' : 'text-stone-300'}>
                    3. {t.ftueStepBoost}{showKeyHints && !showTouchControls ? ' [Shift]' : ''}
                  </span>
                </div>
              </div>
              {onDismissStarterHint && (
                <button
                  onClick={onDismissStarterHint}
                  className={`rounded-lg bg-white/10 hover:bg-white/20 p-1 flex items-center justify-center text-stone-200 shrink-0 cursor-pointer ${
                    showTouchControls ? 'min-w-[44px] min-h-[44px] touch-btn' : 'min-w-[32px] min-h-[32px]'
                  }`}
                  aria-label="Dismiss hint"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {telemetry.glbLoadingLabel && (
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0b1720]/75 backdrop-blur-sm px-2 py-0.5 text-[10px] font-mono-tabular text-sky-200">
              <Plane className="w-3 h-3 text-sky-300 shrink-0" />
              <span>
                {language === 'en' ? 'Loading' : 'Kuyika'} {telemetry.glbLoadingLabel}…
              </span>
            </div>
          )}

          {nextPrompt && (
            <div className="mx-auto rounded-lg border border-white/12 bg-[#091116]/76 backdrop-blur-sm px-3 py-0.5 text-[11px] font-display font-semibold text-amber-200 shadow text-center">
              {nextPrompt}
            </div>
          )}
        </div>
        )}

        {renderTouchThumbRoleActions()}

        {renderDrivingCenterDial()}

        <div
          className={`flex items-end justify-between gap-2 sm:gap-4 ${
            accessibility.leftHandedTouch && showTouchControls ? 'flex-row-reverse' : ''
          }`}
        >
          {/* Left Side (Left Thumb in Touch Mode, empty on Desktop so center stays open) */}
          <div
            style={
              showTouchControls
                ? {
                    transform: `scale(${accessibility.controlScale})`,
                    transformOrigin: accessibility.leftHandedTouch ? 'bottom right' : 'bottom left',
                    opacity: Math.max(0.45, Math.min(1, accessibility.controlOpacity ?? 0.9)),
                  }
                : undefined
            }
          >
            {renderLeftThumbControls()}
          </div>

          {/* Right Side (Compact Edge Gauge + Right Thumb Controls when Touch visible) */}
          <div
            className={`flex flex-col gap-2 ${
              accessibility.leftHandedTouch && showTouchControls ? 'items-start' : 'items-end'
            }`}
            style={
              showTouchControls
                ? {
                    transform: `scale(${accessibility.controlScale})`,
                    transformOrigin: accessibility.leftHandedTouch ? 'bottom left' : 'bottom right',
                    opacity: Math.max(0.45, Math.min(1, accessibility.controlOpacity ?? 0.9)),
                  }
                : undefined
            }
          >
            {renderCompactEdgeGauge()}
            {renderRightThumbControls()}
          </div>
        </div>
      </div>
      {/* Subtle compositor-only edge glow during Nitrous Boost */}
      {isGround && telemetry.boosting && !telemetry.reducedMotion && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(192,38,211,0.16)_84%,rgba(6,182,212,0.22)_100%)]"
        />
      )}
    </div>
  );
}
