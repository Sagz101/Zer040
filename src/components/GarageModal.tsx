/**
 * ZERO40 Console-Grade Showroom Garage & Workshop.
 * Layout: Top Tabs (SHOWCASE | MY RIDE | DRIVER | GOALS) with L1/R1 (Q/E) hints,
 * left stats panel (6 StatBars + ghost delta preview + HandlingDiamond),
 * center/right live 3D VehicleTurntable, bottom 4-tile action bar
 * (Performance | Customization | Swap Car | Photo Studio),
 * confirm-only purchase dialog, 5s undo toast for free car swaps,
 * and bottom ButtonPrompt bar with Rev Engine.
 */

import { useEffect, useMemo, useState } from 'react';
import {
  BoostFxId,
  CareerLevelId,
  CosmeticLoadout,
  GarageUpgradesState,
  Language,
  LawVehicleChoice,
  LiveryId,
  OutfitId,
  PlateStyleId,
  PlayerCarId,
  RadioTrackId,
  TyreCompound,
  UpgradeCategory,
} from '../types/game';
import {
  COSMETIC_BOOST_FX,
  COSMETIC_LIVERIES,
  COSMETIC_OUTFITS,
  COSMETIC_PLATES,
  GARAGE_UPGRADES,
  getPlayerCarSpec,
  LAUNCH_CARS,
  PLAYER_CARS,
  STARTER_UNLOCKED_CARS,
} from '../game/progressionData';
import { RADIO_TRACKS } from '../game/radioData';
import { VehicleTurntable, type TurntableCameraPreset } from './VehicleTurntable';
import {
  Button,
  ButtonPrompt,
  HandlingDiamond,
  IconCamera,
  IconCar,
  IconCheckCircle,
  IconClose,
  IconLock,
  IconRadio,
  IconShieldAlert,
  IconWrench,
  StatBar,
  Tabs,
  Tile,
  Toast,
  UI_CONFIG,
  Z_INDEX,
  ZoneErrorBoundary,
  type InputDeviceKind,
} from '../ui/design';
import {
  computeGarageStats,
  computeStatDeltas,
  GarageConfirmModal,
  GarageRepairPanel,
  type PendingPurchase,
} from '../ui/garage';
import { Disc, Palette, Sparkles } from 'lucide-react';

type GarageTopTab = 'showcase' | 'myRide' | 'driver' | 'goals';
type GarageSubPanel = 'performance' | 'customization' | 'swapCar' | 'photoStudio';
type CarFilterId = 'all' | 'launch' | 'owned' | 'offroad' | 'speed';

const TOP_TAB_ORDER: readonly GarageTopTab[] = ['showcase', 'myRide', 'driver', 'goals'];

export interface GarageModalProps {
  cash: number;
  upgrades: GarageUpgradesState;
  cosmetics: CosmeticLoadout;
  completedLevels: Record<CareerLevelId, boolean>;
  collectedIds: string[];
  radioTrack: RadioTrackId;
  dynamicRadio?: boolean;
  language: Language;
  vehicleHealthPct?: number;
  blownWheelCount?: number;
  reducedMotion?: boolean;
  inputDevice?: InputDeviceKind;
  onBuyUpgrade: (category: UpgradeCategory) => void;
  onSelectTyreCompound: (compound: TyreCompound) => void;
  onSelectOrBuyLivery: (id: LiveryId) => void;
  onSelectOrBuyPlate: (id: PlateStyleId) => void;
  onSelectOrBuyOutfit: (id: OutfitId) => void;
  onSelectOrBuyBoostFx: (id: BoostFxId) => void;
  onSelectCarModel?: (id: PlayerCarId) => void;
  onSelectLawVehicle?: (choice: LawVehicleChoice) => void;
  onSelectRadioTrack: (track: RadioTrackId) => void;
  onToggleDynamicRadio?: () => void;
  onRepairVehicle?: () => void;
  onClose: () => void;
}

export function GarageModal({
  cash,
  upgrades,
  cosmetics,
  completedLevels,
  collectedIds,
  radioTrack,
  dynamicRadio = false,
  language,
  vehicleHealthPct = 100,
  blownWheelCount = 0,
  reducedMotion = false,
  inputDevice = 'keyboard',
  onBuyUpgrade,
  onSelectTyreCompound,
  onSelectOrBuyLivery,
  onSelectOrBuyPlate,
  onSelectOrBuyOutfit,
  onSelectOrBuyBoostFx,
  onSelectCarModel,
  onSelectLawVehicle,
  onSelectRadioTrack,
  onToggleDynamicRadio,
  onRepairVehicle,
  onClose,
}: GarageModalProps) {
  const [topTab, setTopTab] = useState<GarageTopTab>('myRide');
  const [subPanel, setSubPanel] = useState<GarageSubPanel>('performance');
  const [carFilter, setCarFilter] = useState<CarFilterId>('all');
  const [cameraPreset, setCameraPreset] = useState<TurntableCameraPreset>('front3q');
  const [revPulse, setRevPulse] = useState(0);
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase | null>(null);
  const [undoSwap, setUndoSwap] = useState<{ prevCarId: PlayerCarId; newName: string } | null>(null);
  const [hoveredCarId, setHoveredCarId] = useState<PlayerCarId | null>(null);
  const [hoveredUpgrade, setHoveredUpgrade] = useState<UpgradeCategory | null>(null);
  const [hoveredTyre, setHoveredTyre] = useState<TyreCompound | null>(null);

  const highestCleared = ([1, 2, 3, 4, 5] as CareerLevelId[]).filter((l) => completedLevels[l]).length;
  const activeCarId: PlayerCarId = cosmetics.carModel ?? 'car_gt3';
  const activeLawVehicle: LawVehicleChoice = cosmetics.lawVehicleChoice ?? 'car';
  const unlockedList = cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS;

  const activeCar = getPlayerCarSpec(activeCarId);
  const previewCar = hoveredCarId ? getPlayerCarSpec(hoveredCarId) : activeCar;

  const baseStats = useMemo(() => computeGarageStats(activeCar, upgrades), [activeCar, upgrades]);
  const previewStats = useMemo(() => {
    if (hoveredCarId && hoveredCarId !== activeCarId) {
      return computeGarageStats(previewCar, upgrades);
    }
    if (hoveredTyre && hoveredTyre !== upgrades.tyreCompound) {
      return computeGarageStats(activeCar, upgrades, hoveredTyre);
    }
    if (hoveredUpgrade) {
      const curTier = upgrades[hoveredUpgrade] as number;
      if (curTier < 5) {
        const nextUpgrades: GarageUpgradesState = { ...upgrades, [hoveredUpgrade]: curTier + 1 };
        return computeGarageStats(activeCar, nextUpgrades);
      }
    }
    return baseStats;
  }, [activeCar, activeCarId, baseStats, hoveredCarId, hoveredTyre, hoveredUpgrade, previewCar, upgrades]);

  const deltas = useMemo(() => computeStatDeltas(baseStats, previewStats), [baseStats, previewStats]);
  const hasPreviewDelta =
    hoveredCarId !== null || hoveredTyre !== null || hoveredUpgrade !== null;

  const filteredCars = useMemo(() => {
    return PLAYER_CARS.filter((car) => {
      const owned = unlockedList.includes(car.id) || car.unlockCostMk === 0;
      if (carFilter === 'launch') return Boolean(car.isLaunchRoster);
      if (carFilter === 'owned') return owned;
      if (carFilter === 'offroad') return car.gravelGripMult >= 1.1;
      if (carFilter === 'speed') return car.topSpeedMult >= 1.04;
      return true;
    });
  }, [carFilter, unlockedList]);

  useEffect(() => {
    if (!undoSwap) return;
    const t = window.setTimeout(() => setUndoSwap(null), UI_CONFIG.motion.undoWindowMs);
    return () => window.clearTimeout(t);
  }, [undoSwap]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Escape') {
        if (pendingPurchase) {
          setPendingPurchase(null);
        } else if (subPanel === 'photoStudio') {
          setSubPanel('performance');
        } else {
          onClose();
        }
      } else if (e.code === 'KeyQ') {
        setTopTab((prev) => TOP_TAB_ORDER[(TOP_TAB_ORDER.indexOf(prev) - 1 + TOP_TAB_ORDER.length) % TOP_TAB_ORDER.length]);
      } else if (e.code === 'KeyE') {
        setTopTab((prev) => TOP_TAB_ORDER[(TOP_TAB_ORDER.indexOf(prev) + 1) % TOP_TAB_ORDER.length]);
      } else if (e.code === 'KeyR') {
        setRevPulse((n) => n + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, pendingPurchase, subPanel]);

  const handleCarAction = (carId: PlayerCarId) => {
    const car = getPlayerCarSpec(carId);
    const owned = unlockedList.includes(car.id) || car.unlockCostMk === 0;
    const reqLevel = car.unlockLevel ?? 1;
    const chapterMet = highestCleared + 1 >= reqLevel;
    if (owned) {
      if (car.id !== activeCarId) {
        const prev = activeCarId;
        onSelectCarModel?.(car.id);
        setUndoSwap({ prevCarId: prev, newName: language === 'en' ? car.nameEn : car.nameNy });
      }
      return;
    }
    if (!chapterMet || cash < car.unlockCostMk) return;
    setPendingPurchase({
      title: language === 'en' ? car.nameEn : car.nameNy,
      categoryLabel: language === 'en' ? `Vehicle · ${car.classEn}` : `Galimoto · ${car.classNy}`,
      costMk: car.unlockCostMk,
      effectNote: language === 'en' ? car.handlingIdentityEn : car.handlingIdentityNy,
      onConfirm: () => onSelectCarModel?.(car.id),
    });
  };

  const photoStudioActive = topTab === 'myRide' && subPanel === 'photoStudio';
  const showShowroom = topTab === 'showcase' || topTab === 'myRide';

  return (
    <div
      data-ui-screen="garage"
      style={{ zIndex: Z_INDEX.modals }}
      className="fixed inset-0 flex flex-col bg-[#060c11]/94 backdrop-blur-md pointer-events-auto text-[var(--ds-text-primary)] overflow-hidden"
    >
      <div className="chitenje-strip h-1 w-full shrink-0" />

      {/* Top Console Tab Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[var(--ds-border-subtle)] bg-[#070f15]/90 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <IconWrench size={18} className="text-[var(--ds-accent-text)]" />
            <span className="font-display text-sm sm:text-base font-bold uppercase tracking-wider text-white">
              {language === 'en' ? 'ZERO40 GARAGE' : 'GARAJI ZERO40'}
            </span>
          </div>
          <Tabs
            ariaLabel={language === 'en' ? 'Garage Sections' : 'Magawo a Garaji'}
            device={inputDevice}
            activeId={topTab}
            onChange={(id) => {
              const next = id as GarageTopTab;
              setTopTab(next);
              if (next === 'showcase') setSubPanel('swapCar');
            }}
            items={[
              { id: 'showcase', label: language === 'en' ? 'Showcase' : 'ChiWonetsero', testId: 'garage-tab-showcase' },
              { id: 'myRide', label: language === 'en' ? 'My Ride' : 'Galimoto Yanga', testId: 'garage-tab-myride' },
              { id: 'driver', label: language === 'en' ? 'Driver' : 'Woyendetsa', testId: 'garage-tab-driver' },
              { id: 'goals', label: language === 'en' ? 'Goals' : 'Zolinga', hasNotification: highestCleared < 5, testId: 'garage-tab-goals' },
            ]}
          />
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-3 py-1.5 rounded-[var(--ds-radius-xs)] border border-[var(--ds-accent)]/40 bg-[#1a1508] font-mono-tabular text-xs sm:text-sm font-bold text-[var(--ds-accent-text)]">
            MK {cash.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ds-focus-ring min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] hover:text-white cursor-pointer"
          >
            <IconClose size={18} />
          </button>
        </div>
      </header>

      {/* Main Scrollable Showroom Body */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
        {showShowroom && (
          <div className={`grid grid-cols-1 gap-4 items-stretch ${photoStudioActive ? 'lg:grid-cols-1' : 'lg:grid-cols-12'}`}>
            {/* Left Stats Panel + HandlingDiamond */}
            {!photoStudioActive && (
              <section
                data-testid="garage-stats-panel"
                className="lg:col-span-4 rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081218]/92 p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--ds-text-muted)]">
                      {language === 'en' ? previewCar.classEn : previewCar.classNy}
                    </div>
                    <h2 className="font-display text-lg font-bold text-white leading-tight truncate mt-0.5">
                      {language === 'en' ? previewCar.nameEn : previewCar.nameNy}
                    </h2>
                    {previewCar.handlingIdentityEn ? (
                      <p className="mt-1 text-[11px] text-[var(--ds-text-secondary)] leading-snug">
                        {language === 'en' ? previewCar.handlingIdentityEn : previewCar.handlingIdentityNy}
                      </p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right border-l border-white/12 pl-3">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--ds-radius-xs)] bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] font-display text-xs font-bold mr-1.5">
                      {previewStats.classTier}
                    </span>
                    <span className="font-display text-2xl font-bold tabular-nums text-[var(--ds-accent-text)] align-middle">
                      {previewStats.perfRating}
                    </span>
                    <div className="text-[9px] font-mono-tabular uppercase tracking-wider text-[var(--ds-text-muted)] mt-0.5">
                      {hasPreviewDelta ? (language === 'en' ? 'PREVIEW' : 'KUWONERA') : 'RATING'}
                    </div>
                  </div>
                </div>

                {/* 6 StatBars with ghost deltas */}
                <div className="space-y-2">
                  <StatBar label={language === 'en' ? 'Power' : 'Mphamvu'} value={baseStats.power} max={10} delta={deltas.power} />
                  <StatBar label={language === 'en' ? 'Top Speed' : 'Liwiro'} value={baseStats.topSpeed} max={10} delta={deltas.topSpeed} />
                  <StatBar label={language === 'en' ? 'Acceleration' : 'Kuyamba'} value={baseStats.acceleration} max={10} delta={deltas.acceleration} />
                  <StatBar label={language === 'en' ? 'Handling' : 'Kuyendetsa'} value={baseStats.handling} max={10} delta={deltas.handling} />
                  <StatBar label={language === 'en' ? 'Braking' : 'Mabuleki'} value={baseStats.braking} max={10} delta={deltas.braking} />
                  <StatBar label={language === 'en' ? 'Off-Road' : 'Panja'} value={baseStats.offRoad} max={10} delta={deltas.offRoad} />
                </div>

                <div className="flex items-center justify-center pt-1 border-t border-white/8">
                  <HandlingDiamond
                    size={136}
                    raceDrift={baseStats.raceDrift}
                    roadOffroad={baseStats.roadOffroad}
                    previewRaceDrift={hasPreviewDelta ? previewStats.raceDrift : undefined}
                    previewRoadOffroad={hasPreviewDelta ? previewStats.roadOffroad : undefined}
                  />
                </div>
              </section>
            )}

            {/* Right / Center Showroom Turntable + Angle Presets */}
            <section className={`${photoStudioActive ? 'col-span-1' : 'lg:col-span-8'} flex flex-col gap-2.5`}>
              <ZoneErrorBoundary zoneName="garage-turntable">
                <VehicleTurntable
                  carId={previewCar.id}
                  livery={cosmetics.livery}
                  boostFx={cosmetics.boostFx}
                  plateStyle={cosmetics.plateStyle}
                  language={language}
                  cameraPreset={cameraPreset}
                  revPulse={revPulse}
                  photoStudioMode={photoStudioActive}
                  reducedMotion={reducedMotion}
                />
              </ZoneErrorBoundary>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      ['front3q', '3/4 Front'],
                      ['side', 'Side'],
                      ['rear3q', 'Rear'],
                      ['top', 'Top'],
                    ] as Array<[TurntableCameraPreset, string]>
                  ).map(([presetId, label]) => (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => setCameraPreset(presetId)}
                      className={`ds-focus-ring min-h-[38px] px-3 rounded-[var(--ds-radius-xs)] border font-mono-tabular text-[11px] font-bold uppercase cursor-pointer ${
                        cameraPreset === presetId
                          ? 'bg-[var(--ds-text-primary)] text-[var(--ds-text-inverse)] border-[var(--ds-accent)]'
                          : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border-[var(--ds-border-subtle)] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {photoStudioActive ? (
                  <Button variant="secondary" size="sm" onClick={() => setSubPanel('performance')}>
                    {language === 'en' ? 'Exit Studio' : 'Tulukani Studio'}
                  </Button>
                ) : (
                  <span className="font-mono-tabular text-[11px] text-[var(--ds-text-muted)]">
                    {`${unlockedList.length}/${PLAYER_CARS.length} ${language === 'en' ? 'Vehicles Unlocked' : 'Magalimoto'}`}
                  </span>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Bottom 4-Tile Action Selector (My Ride & Showcase) */}
        {showShowroom && !photoStudioActive && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Tile
              testId="garage-tile-performance"
              label={language === 'en' ? 'Performance' : 'Mphamvu'}
              sublabel="Tier 1–5 & Tyres"
              icon={<IconWrench size={22} />}
              selected={subPanel === 'performance'}
              onClick={() => {
                setTopTab('myRide');
                setSubPanel('performance');
              }}
            />
            <Tile
              testId="garage-tile-customization"
              label={language === 'en' ? 'Customization' : 'Mitundu'}
              sublabel="Paint · Plates · FX"
              icon={<Palette className="w-5 h-5" />}
              selected={subPanel === 'customization'}
              onClick={() => {
                setTopTab('myRide');
                setSubPanel('customization');
              }}
            />
            <Tile
              testId="garage-tile-swapcar"
              label={language === 'en' ? 'Swap Car' : 'Sinthani Galimoto'}
              sublabel={`${unlockedList.length}/${PLAYER_CARS.length} Owned`}
              icon={<IconCar size={22} />}
              selected={subPanel === 'swapCar'}
              onClick={() => setSubPanel('swapCar')}
            />
            <Tile
              testId="garage-tile-studio"
              label={language === 'en' ? 'Photo Studio' : 'Studio'}
              sublabel="Clean Framing"
              icon={<IconCamera size={22} />}
              selected={false}
              onClick={() => {
                setTopTab('myRide');
                setSubPanel('photoStudio');
              }}
            />
          </div>
        )}

        {/* Sub-Panel: Performance + Vehicle Repair */}
        {showShowroom && !photoStudioActive && subPanel === 'performance' && (
          <div className="space-y-3">
            <GarageRepairPanel
              healthPct={vehicleHealthPct}
              blownWheelCount={blownWheelCount}
              cash={cash}
              language={language}
              onRepairVehicle={onRepairVehicle}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {GARAGE_UPGRADES.map((spec) => {
                const tier = upgrades[spec.category] as number;
                const nextCost = tier < 5 ? spec.tierCosts[tier] : null;
                const chapterUnlocked = highestCleared + 1 >= spec.unlockLevel;
                const canBuy = Boolean(nextCost !== null && chapterUnlocked && cash >= nextCost);

                return (
                  <div
                    key={spec.category}
                    onMouseEnter={() => setHoveredUpgrade(spec.category)}
                    onMouseLeave={() => setHoveredUpgrade(null)}
                    className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white">
                          {language === 'en' ? spec.nameEn : spec.nameNy}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-[var(--ds-accent-text)]">
                          TIER {tier}/5
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-5 gap-1">
                        {[0, 1, 2, 3, 4].map((idx) => (
                          <div
                            key={idx}
                            className={`h-1.5 rounded-[1px] ${idx < tier ? 'bg-[var(--ds-accent)]' : 'bg-white/10'}`}
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-xs text-[var(--ds-success-text)]">
                        {tier < 5 ? `Next: ${spec.effectsEn[tier]}` : `Maxed: ${spec.effectsEn[4]}`}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--ds-text-muted)] leading-snug">
                        {language === 'en' ? spec.tradeoffEn : spec.tradeoffNy}
                      </p>
                    </div>

                    {spec.category === 'grip' && (
                      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10">
                        {(
                          [
                            ['allSeason', 'All-Season'],
                            ['tarmac', 'Tarmac'],
                            ['gravel', 'Gravel'],
                          ] as Array<[TyreCompound, string]>
                        ).map(([cid, label]) => (
                          <button
                            key={cid}
                            type="button"
                            onMouseEnter={() => setHoveredTyre(cid)}
                            onMouseLeave={() => setHoveredTyre(null)}
                            onClick={() => onSelectTyreCompound(cid)}
                            className={`ds-focus-ring rounded-[var(--ds-radius-xs)] px-2 py-1.5 min-h-[44px] text-[11px] font-semibold cursor-pointer ${
                              upgrades.tyreCompound === cid
                                ? 'bg-teal-500 text-[#071117]'
                                : 'bg-[#14222c] text-[var(--ds-text-secondary)] hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}

                    {!chapterUnlocked ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--ds-text-muted)] min-h-[44px]">
                        <IconLock size={14} className="text-[var(--ds-accent-text)]" />
                        <span>Clear Chapter {spec.unlockLevel - 1} to unlock</span>
                      </div>
                    ) : nextCost !== null ? (
                      <Button
                        variant="primary"
                        size="sm"
                        fullWidth
                        disabled={!canBuy}
                        onClick={() =>
                          setPendingPurchase({
                            title: `${language === 'en' ? spec.nameEn : spec.nameNy} · Tier ${tier + 1}`,
                            categoryLabel: language === 'en' ? 'Performance Upgrade' : 'Kukweza Mphamvu',
                            costMk: nextCost,
                            effectNote: spec.effectsEn[tier],
                            onConfirm: () => onBuyUpgrade(spec.category),
                          })
                        }
                      >
                        {`Install T${tier + 1} · MK ${nextCost.toLocaleString()}`}
                      </Button>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5 w-full rounded-[var(--ds-radius-sm)] border border-emerald-500/40 bg-emerald-950/35 min-h-[44px] text-xs font-bold text-[var(--ds-success-text)]">
                        <IconCheckCircle size={15} />
                        <span>MAX TIER</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Sub-Panel: Customization */}
        {showShowroom && !photoStudioActive && subPanel === 'customization' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Liveries */}
            <div className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-3.5 space-y-2.5">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-[var(--ds-accent-text)]">
                {language === 'en' ? 'Paint & Liveries' : 'Mitundu ya Galimoto'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {COSMETIC_LIVERIES.map((item) => {
                  const owned = cosmetics.unlockedLiveries.includes(item.id);
                  const equipped = cosmetics.livery === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!owned && cash < item.costMk}
                      onClick={() => {
                        if (owned) onSelectOrBuyLivery(item.id);
                        else {
                          setPendingPurchase({
                            title: language === 'en' ? item.nameEn : item.nameNy,
                            categoryLabel: 'Livery',
                            costMk: item.costMk,
                            onConfirm: () => onSelectOrBuyLivery(item.id),
                          });
                        }
                      }}
                      className={`ds-focus-ring text-left rounded-[var(--ds-radius-xs)] border p-2.5 min-h-[48px] cursor-pointer disabled:opacity-50 ${
                        equipped ? 'border-[var(--ds-accent)] bg-[#1d190b]' : 'border-white/12 bg-[#0e1922] hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0" style={{ backgroundColor: item.previewHex }} />
                        <span className="font-display text-xs font-bold text-white truncate">
                          {language === 'en' ? item.nameEn : item.nameNy}
                        </span>
                      </div>
                      <div className="mt-1 font-mono-tabular text-[10px] text-[var(--ds-text-secondary)]">
                        {equipped ? 'EQUIPPED' : owned ? 'OWNED' : `MK ${item.costMk.toLocaleString()}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plates, Boost FX & Law Unit */}
            <div className="space-y-3">
              <div className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-3.5 space-y-2">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-sky-200">
                  {language === 'en' ? 'Plate Styles & Law Unit' : 'Manambala & Galimoto ya 990'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {COSMETIC_PLATES.map((item) => {
                    const owned = cosmetics.unlockedPlates.includes(item.id);
                    const equipped = cosmetics.plateStyle === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!owned && cash < item.costMk}
                        onClick={() => (owned ? onSelectOrBuyPlate(item.id) : setPendingPurchase({
                          title: language === 'en' ? item.nameEn : item.nameNy,
                          categoryLabel: 'Plate Style',
                          costMk: item.costMk,
                          onConfirm: () => onSelectOrBuyPlate(item.id),
                        }))}
                        className={`ds-focus-ring flex items-center justify-between rounded-[var(--ds-radius-xs)] border px-2.5 py-2 min-h-[44px] cursor-pointer disabled:opacity-50 ${
                          equipped ? 'border-sky-400 bg-[#0e1f2a]' : 'border-white/12 bg-[#0e1922]'
                        }`}
                      >
                        <span className="text-xs font-bold text-white truncate">{language === 'en' ? item.nameEn : item.nameNy}</span>
                        <span className="font-mono-tabular text-[10px] text-[var(--ds-accent-text)] shrink-0 ml-1">
                          {equipped ? 'ON' : owned ? 'USE' : `MK ${item.costMk.toLocaleString()}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {onSelectLawVehicle && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                    {(
                      [
                        ['car', '4×4 Patrol Unit'],
                        ['hoverBike', 'Hover Bike Unit'],
                      ] as Array<[LawVehicleChoice, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectLawVehicle(id)}
                        className={`ds-focus-ring min-h-[44px] rounded-[var(--ds-radius-xs)] border px-2.5 text-xs font-bold cursor-pointer ${
                          activeLawVehicle === id ? 'border-sky-400 bg-[#0f222e] text-white' : 'border-white/12 bg-[#0e1922] text-[var(--ds-text-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-3.5 space-y-2">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-[var(--ds-accent-text)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Boost Exhaust FX' : 'Lawi la Boost'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {COSMETIC_BOOST_FX.map((item) => {
                    const owned = cosmetics.unlockedBoostFx.includes(item.id);
                    const equipped = cosmetics.boostFx === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!owned && cash < item.costMk}
                        onClick={() => (owned ? onSelectOrBuyBoostFx(item.id) : setPendingPurchase({
                          title: language === 'en' ? item.nameEn : item.nameNy,
                          categoryLabel: 'Boost FX',
                          costMk: item.costMk,
                          onConfirm: () => onSelectOrBuyBoostFx(item.id),
                        }))}
                        className={`ds-focus-ring flex items-center justify-between rounded-[var(--ds-radius-xs)] border px-2.5 py-2 min-h-[44px] cursor-pointer disabled:opacity-50 ${
                          equipped ? 'border-[var(--ds-accent)] bg-[#1f1909]' : 'border-white/12 bg-[#0e1922]'
                        }`}
                      >
                        <span className="text-xs font-bold text-white truncate">{language === 'en' ? item.nameEn : item.nameNy}</span>
                        <span className="font-mono-tabular text-[10px] text-[var(--ds-accent-text)] shrink-0 ml-1">
                          {equipped ? 'ON' : owned ? 'USE' : `MK ${item.costMk.toLocaleString()}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sub-Panel: Swap Car Carousel + Filters */}
        {showShowroom && !photoStudioActive && subPanel === 'swapCar' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `All (${PLAYER_CARS.length})`],
                    ['launch', `Launch (${LAUNCH_CARS.length})`],
                    ['owned', `Owned (${unlockedList.length})`],
                    ['offroad', 'Off-Road'],
                    ['speed', 'Speed'],
                  ] as Array<[CarFilterId, string]>
                ).map(([fid, label]) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => setCarFilter(fid)}
                    className={`ds-focus-ring min-h-[38px] px-3 rounded-[var(--ds-radius-xs)] border font-mono-tabular text-[11px] font-bold uppercase cursor-pointer ${
                      carFilter === fid
                        ? 'bg-[var(--ds-text-primary)] text-[var(--ds-text-inverse)] border-[var(--ds-accent)]'
                        : 'bg-[#0b151d] text-[var(--ds-text-secondary)] border-white/12 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {filteredCars.map((car) => {
                const owned = unlockedList.includes(car.id) || car.unlockCostMk === 0;
                const reqLevel = car.unlockLevel ?? 1;
                const chapterMet = highestCleared + 1 >= reqLevel;
                const canBuy = !owned && chapterMet && cash >= car.unlockCostMk;
                const equipped = activeCarId === car.id;
                const swatch = `#${car.defaultHex.toString(16).padStart(6, '0')}`;
                const carStats = computeGarageStats(car, upgrades);
                return (
                  <button
                    key={car.id}
                    type="button"
                    disabled={!owned && !canBuy}
                    onMouseEnter={() => setHoveredCarId(car.id)}
                    onMouseLeave={() => setHoveredCarId(null)}
                    onFocus={() => setHoveredCarId(car.id)}
                    onBlur={() => setHoveredCarId(null)}
                    onClick={() => handleCarAction(car.id)}
                    className={`ds-focus-ring text-left rounded-[var(--ds-radius-sm)] border p-3 min-h-[76px] transition-colors ${
                      equipped
                        ? 'border-[var(--ds-accent)] bg-[#1c1809] cursor-pointer'
                        : owned || canBuy
                          ? 'border-white/15 bg-[#0a141c] hover:border-white/40 cursor-pointer'
                          : 'border-white/8 bg-[#070e13] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0" style={{ backgroundColor: swatch }} />
                        <span className="font-display text-xs font-bold text-white truncate">
                          {language === 'en' ? car.nameEn : car.nameNy}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded-[var(--ds-radius-xs)] bg-white/10 text-[var(--ds-accent-text)] shrink-0">
                        {carStats.classTier} {carStats.perfRating}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] font-mono-tabular">
                      <span className="text-[var(--ds-text-muted)] truncate">
                        {language === 'en' ? car.classEn : car.classNy}
                      </span>
                      <span className={equipped ? 'text-[var(--ds-success-text)] font-bold' : 'text-[var(--ds-accent-text)] font-bold'}>
                        {equipped ? 'ACTIVE' : owned ? 'DRIVE' : !chapterMet ? `CH.${reqLevel - 1}` : `MK ${car.unlockCostMk.toLocaleString()}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* DRIVER Tab: Outfits + Radio Deck */}
        {topTab === 'driver' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-4 space-y-2.5">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--ds-success-text)]">
                {language === 'en' ? 'Tadala’s Outfits' : 'Zovala za Tadala'}
              </h3>
              {COSMETIC_OUTFITS.map((item) => {
                const owned = cosmetics.unlockedOutfits.includes(item.id);
                const equipped = cosmetics.outfit === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!owned && cash < item.costMk}
                    onClick={() => (owned ? onSelectOrBuyOutfit(item.id) : setPendingPurchase({
                      title: language === 'en' ? item.nameEn : item.nameNy,
                      categoryLabel: 'Outfit',
                      costMk: item.costMk,
                      onConfirm: () => onSelectOrBuyOutfit(item.id),
                    }))}
                    className={`ds-focus-ring w-full flex items-center justify-between rounded-[var(--ds-radius-sm)] border p-3 min-h-[48px] cursor-pointer disabled:opacity-50 ${
                      equipped ? 'border-emerald-400 bg-[#0c2016]' : 'border-white/12 bg-[#0d1821]'
                    }`}
                  >
                    <span className="font-display text-xs font-bold text-white">
                      {language === 'en' ? item.nameEn : item.nameNy}
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-[var(--ds-accent-text)]">
                      {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `MK ${item.costMk.toLocaleString()}`}
                    </span>
                  </button>
                );
              })}
            </section>

            <section className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--ds-accent-text)] flex items-center gap-2">
                  <IconRadio size={16} />
                  <span>{language === 'en' ? 'Radio Deck' : 'Wailesi'}</span>
                </h3>
                {onToggleDynamicRadio && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dynamicRadio}
                    onClick={onToggleDynamicRadio}
                    className={`ds-focus-ring rounded-[var(--ds-radius-xs)] px-3 min-h-[40px] font-display text-xs font-bold cursor-pointer ${
                      dynamicRadio ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#15242f] text-[var(--ds-text-secondary)] border border-white/15'
                    }`}
                  >
                    {`Dynamic Radio: ${dynamicRadio ? 'ON' : 'OFF'}`}
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {RADIO_TRACKS.map((trk) => {
                  const locked = Boolean(trk.requiresCollectibleId && !collectedIds.includes(trk.requiresCollectibleId));
                  const active = radioTrack === trk.id;
                  return (
                    <button
                      key={trk.id}
                      type="button"
                      disabled={locked}
                      onClick={() => onSelectRadioTrack(trk.id)}
                      className={`ds-focus-ring w-full text-left rounded-[var(--ds-radius-sm)] border p-3 min-h-[48px] flex items-center justify-between cursor-pointer disabled:opacity-50 ${
                        active ? 'border-[var(--ds-accent)] bg-[#1f1909]' : 'border-white/12 bg-[#0d1821]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Disc className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--ds-accent-text)]' : 'text-[var(--ds-text-muted)]'}`} />
                        <div className="min-w-0">
                          <div className="font-display text-xs font-bold text-white truncate">
                            {language === 'en' ? trk.titleEn : trk.titleNy}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[var(--ds-text-muted)] truncate">
                            {trk.bpm > 0 ? `${trk.freqLabel} · ${trk.bpm} BPM` : `${trk.freqLabel} · Ambient`}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-[11px] font-bold text-[var(--ds-accent-text)] shrink-0">
                        {locked ? 'CASSETTE' : active ? (dynamicRadio ? 'AUTO' : 'PLAYING') : 'SELECT'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* GOALS Tab: Chapter Progression & Collectibles */}
        {topTab === 'goals' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-4 space-y-3">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--ds-accent-text)]">
                {language === 'en' ? 'Chapter Progression' : 'Zochitika za Masewero'}
              </h3>
              <div className="space-y-2">
                {([1, 2, 3, 4, 5] as CareerLevelId[]).map((lvl) => {
                  const done = completedLevels[lvl];
                  return (
                    <div
                      key={lvl}
                      className="flex items-center justify-between rounded-[var(--ds-radius-xs)] border border-white/10 bg-[#0d1720] px-3 py-2.5"
                    >
                      <span className="font-display text-xs font-bold text-white">
                        {language === 'en' ? `Chapter ${lvl}` : `Mutu ${lvl}`}
                      </span>
                      <span className={`flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold ${done ? 'text-[var(--ds-success-text)]' : 'text-[var(--ds-text-muted)]'}`}>
                        {done ? <IconCheckCircle size={14} /> : <IconShieldAlert size={14} />}
                        <span>{done ? 'CLEARED' : 'PENDING'}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#081118] p-4 space-y-3">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-sky-200">
                {language === 'en' ? 'Collection & Unlock Roadmap' : 'Zosonkhanitsa'}
              </h3>
              <div className="grid grid-cols-2 gap-3 font-mono-tabular">
                <div className="rounded-[var(--ds-radius-xs)] border border-white/10 bg-[#0d1720] p-3">
                  <div className="text-[11px] text-[var(--ds-text-muted)]">CARS OWNED</div>
                  <div className="text-xl font-bold text-[var(--ds-accent-text)] mt-0.5">
                    {unlockedList.length}/{PLAYER_CARS.length}
                  </div>
                </div>
                <div className="rounded-[var(--ds-radius-xs)] border border-white/10 bg-[#0d1720] p-3">
                  <div className="text-[11px] text-[var(--ds-text-muted)]">COLLECTIBLES</div>
                  <div className="text-xl font-bold text-[var(--ds-success-text)] mt-0.5">
                    {collectedIds.length}/18
                  </div>
                </div>
              </div>
              <p className="text-xs text-[var(--ds-text-secondary)] leading-relaxed">
                {language === 'en'
                  ? 'Clear Chapters 1–5 to unlock higher garage upgrade tiers (up to Tier 5) and collector vehicles across Lilongwe, Blantyre Ridge, and Lake Malawi.'
                  : 'Malizani Mitu 1–5 kuti mutsegule magalimoto ndi zipangizo za mphamvu.'}
              </p>
            </section>
          </div>
        )}
      </main>

      {/* 5s Undo Swap Toast */}
      {undoSwap && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40">
          <Toast
            severity="info"
            message={`${language === 'en' ? 'Switched to' : 'Mwasintha'} ${undoSwap.newName}`}
            actionLabel={language === 'en' ? 'Undo' : 'Bwezani'}
            onAction={() => {
              onSelectCarModel?.(undoSwap.prevCarId);
              setUndoSwap(null);
            }}
            onDismiss={() => setUndoSwap(null)}
          />
        </div>
      )}

      {/* Bottom Console Button-Prompt Bar */}
      <footer className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-t border-[var(--ds-border-subtle)] bg-[#050b10] shrink-0">
        <div className="flex flex-wrap items-center gap-4">
          <ButtonPrompt device={inputDevice} keyboardKey="Q / E" gamepadGlyph="L1/R1" touchLabel="TAB" actionLabel={language === 'en' ? 'Tabs' : 'Magawo'} />
          <ButtonPrompt
            device={inputDevice}
            keyboardKey="R"
            gamepadGlyph="R2"
            touchLabel="REV"
            actionLabel={language === 'en' ? 'Rev Engine' : 'Limbitsani Injini'}
            onClick={() => setRevPulse((n) => n + 1)}
          />
          <ButtonPrompt
            device={inputDevice}
            keyboardKey="ESC"
            gamepadGlyph="B"
            touchLabel="EXIT"
            actionLabel={language === 'en' ? 'Exit Garage' : 'Tulukani'}
            onClick={onClose}
          />
        </div>
        <span className="hidden sm:inline font-mono-tabular text-[11px] text-[var(--ds-text-muted)]">
          {language === 'en' ? 'Auntie Mercy’s Workshop · ZERO40' : 'Garaji ya Auntie Mercy · ZERO40'}
        </span>
      </footer>

      {pendingPurchase && (
        <GarageConfirmModal
          purchase={pendingPurchase}
          cash={cash}
          language={language}
          onCancel={() => setPendingPurchase(null)}
        />
      )}
    </div>
  );
}
