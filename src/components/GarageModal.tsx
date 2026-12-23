import { useState } from 'react';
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
  getEffectiveUpgradeMultipliers,
  getPlayerCarSpec,
  LAUNCH_CARS,
  PLAYER_CARS,
  STARTER_UNLOCKED_CARS,
} from '../game/progressionData';
import { RADIO_TRACKS } from '../game/radioData';
import { VehicleTurntable } from './VehicleTurntable';
import { Check, Disc, Lock, Palette, Radio, ShieldCheck, Wrench, X } from 'lucide-react';

interface GarageModalProps {
  cash: number;
  upgrades: GarageUpgradesState;
  cosmetics: CosmeticLoadout;
  completedLevels: Record<CareerLevelId, boolean>;
  collectedIds: string[];
  radioTrack: RadioTrackId;
  dynamicRadio?: boolean;
  language: Language;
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
  onClose,
}: GarageModalProps) {
  const [tab, setTab] = useState<'upgrades' | 'cosmetics' | 'radio'>('upgrades');
  const highestCleared = ([1, 2, 3, 4, 5] as CareerLevelId[]).filter((l) => completedLevels[l]).length;
  const activeCarId: PlayerCarId = cosmetics.carModel ?? 'car_gt3';
  const activeLawVehicle: LawVehicleChoice = cosmetics.lawVehicleChoice ?? 'car';
  const activeCar = getPlayerCarSpec(activeCarId);
  const mults = getEffectiveUpgradeMultipliers(upgrades, false);

  const tyreOffroadShift = upgrades.tyreCompound === 'gravel' ? 0.52 : upgrades.tyreCompound === 'tarmac' ? -0.34 : 0.08;
  const tyreDriftShift = upgrades.tyreCompound === 'gravel' ? 0.34 : upgrades.tyreCompound === 'tarmac' ? -0.26 : 0.04;

  const powerScore = Math.max(1.2, Math.min(10, Number(((activeCar.accelMult * mults.accelMult - 0.65) * 8.2).toFixed(1))));
  const topSpeedScore = Math.max(1.2, Math.min(10, Number(((activeCar.topSpeedMult * mults.topSpeedMult - 0.68) * 8.6).toFixed(1))));
  const gripScore = Math.max(
    1.2,
    Math.min(
      10,
      Number((((activeCar.tarmacGripMult * mults.tarmacGripMult + activeCar.gravelGripMult * mults.gravelGripMult) * 0.5 - 0.7) * 9.5).toFixed(1)),
    ),
  );
  const nitrousScore = Math.max(1.2, Math.min(10, Number((2.0 + (upgrades.speed ?? 0) * 1.15 + (mults.boostChargeMult - 1) * 6.5).toFixed(1))));
  const perfRating = Math.round(90 + (powerScore + topSpeedScore + gripScore + nitrousScore) * 8.8);

  // 2D Handling Grid marker position (0..100%): X = Race (left) .. Drift (right), Y = Off-Road (top) .. Road (bottom)
  const gridOffroadBias = Math.max(
    -0.88,
    Math.min(0.88, (activeCar.gravelGripMult - activeCar.tarmacGripMult) * 3.1 + tyreOffroadShift),
  );
  const gridDriftBias = Math.max(
    -0.88,
    Math.min(0.88, (1.06 - activeCar.tarmacGripMult * mults.tarmacGripMult) * 2.1 + tyreDriftShift),
  );
  const gridX = Math.round(50 + gridDriftBias * 44);
  const gridY = Math.round(50 - gridOffroadBias * 44);

  return (
    <div data-ui-screen="garage" className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#0f171c] overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
        <div className="chitenje-strip h-1.5 w-full shrink-0" />
        <div className="p-5 overflow-y-auto">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <Wrench className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {language === 'en' ? 'Auntie Mercy’s Garage · Zero40 Workshop' : 'Garaji ya Auntie Mercy · Zero40'}
                </h2>
                <p className="text-xs text-stone-400">
                  {language === 'en'
                    ? '3 Build Paths (Speed · Grip · Stealth) · 5 Launch Cars'
                    : 'Njira 3 za Mphamvu · Magalimoto 5'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono-tabular text-sm font-bold text-amber-400">
                MK {cash.toLocaleString()}
              </span>
              <button
                onClick={onClose}
                className="rounded-lg border border-white/15 bg-[#162229] p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live 3D Turntable + 3-Stat Bars */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
            <div className="md:col-span-7">
              <VehicleTurntable
                carId={activeCarId}
                livery={cosmetics.livery}
                boostFx={cosmetics.boostFx}
                plateStyle={cosmetics.plateStyle}
                language={language}
              />
            </div>
            <div className="md:col-span-5 rounded-[3px] border border-white/15 bg-gradient-to-b from-[#0e171d] to-[#090e12] p-3.5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-stone-400">
                    {language === 'en' ? activeCar.classEn : activeCar.classNy}
                  </div>
                  <div className="font-display text-base font-bold text-white leading-tight truncate mt-0.5">
                    {language === 'en' ? activeCar.nameEn : activeCar.nameNy}
                  </div>
                </div>
                <div className="shrink-0 text-right border-l border-white/15 pl-3">
                  <div className="text-[9px] font-mono-tabular uppercase tracking-wider text-stone-400">
                    RATING
                  </div>
                  <div className="font-display text-xl font-bold tabular-nums text-amber-300 leading-none">
                    {perfRating}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3 items-center">
                <div className="col-span-7 space-y-2 text-[10px] font-mono-tabular">
                  {[
                    { label: language === 'en' ? 'POWER' : 'MPHAMVU', score: powerScore, color: 'bg-white' },
                    { label: language === 'en' ? 'TOP SPEED' : 'LIWIRO', score: topSpeedScore, color: 'bg-amber-400' },
                    { label: language === 'en' ? 'GRIP' : 'KUGWIRA', score: gripScore, color: 'bg-teal-400' },
                    { label: language === 'en' ? 'NITROUS' : 'BOOST', score: nitrousScore, color: 'bg-sky-400' },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <div className="flex justify-between text-stone-300 mb-0.5">
                        <span className="tracking-wide">{stat.label}</span>
                        <span className="text-white tabular-nums font-bold">{stat.score.toFixed(1)}</span>
                      </div>
                      <div className="h-1.5 rounded-[1px] bg-stone-800 overflow-hidden">
                        <div
                          className={`h-full ${stat.color} transition-all`}
                          style={{ width: `${Math.min(100, Math.round(stat.score * 10))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live 2D Handling Balance Grid (Off-Road / Road / Race / Drift) */}
                <div className="col-span-5 flex flex-col items-center">
                  <span className="text-[8px] font-mono-tabular tracking-wider text-stone-400 mb-1">OFF-ROAD</span>
                  <div className="flex items-center gap-1 w-full justify-center">
                    <span className="text-[7px] font-mono-tabular text-stone-500">RACE</span>
                    <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 border border-white/25 bg-[#070b0e]">
                      <div className="absolute inset-2 border border-white/10" />
                      <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
                      <div className="absolute inset-y-0 left-1/2 w-px bg-white/15" />
                      <span
                        data-testid="garage-handling-dot"
                        className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] transition-all duration-200"
                        style={{ left: `${gridX}%`, top: `${gridY}%` }}
                      />
                    </div>
                    <span className="text-[7px] font-mono-tabular text-stone-500">DRIFT</span>
                  </div>
                  <span className="text-[8px] font-mono-tabular tracking-wider text-stone-400 mt-1">ROAD</span>
                </div>
              </div>
            </div>
          </div>

          {/* 1-Level Motorsport Tabs */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              onClick={() => setTab('upgrades')}
              className={`flex items-center justify-center gap-1.5 rounded-[2px] px-3 py-2 min-h-[44px] font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                tab === 'upgrades'
                  ? 'bg-white text-[#0c1215]'
                  : 'border border-white/12 bg-[#131d24] text-stone-300 hover:bg-[#1c2a33] hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{language === 'en' ? 'Performance' : 'Mphamvu'}</span>
            </button>
            <button
              onClick={() => setTab('cosmetics')}
              className={`flex items-center justify-center gap-1.5 rounded-[2px] px-3 py-2 min-h-[44px] font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                tab === 'cosmetics'
                  ? 'bg-white text-[#0c1215]'
                  : 'border border-white/12 bg-[#131d24] text-stone-300 hover:bg-[#1c2a33] hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{language === 'en' ? 'Custom & Fleet' : 'Mitundu'}</span>
            </button>
            <button
              onClick={() => setTab('radio')}
              className={`flex items-center justify-center gap-1.5 rounded-[2px] px-3 py-2 min-h-[44px] font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                tab === 'radio'
                  ? 'bg-white text-[#0c1215]'
                  : 'border border-white/12 bg-[#131d24] text-stone-300 hover:bg-[#1c2a33] hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{language === 'en' ? 'Radio Deck' : 'Wailesi'}</span>
            </button>
          </div>

          {/* Performance Upgrades (3 Build Paths × Tier 5) */}
          {tab === 'upgrades' && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-2 rounded-lg border border-teal-400/30 bg-[#0b1922] px-3 py-2 text-xs text-teal-100">
                <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
                <span>
                  {language === 'en'
                    ? 'Fair Play: 3 Build Paths (Speed, Grip, Stealth) up to Tier 5 apply in Story & Free Roam, and normalize in PvP.'
                    : 'Njira 3 za mphamvu (Liwiro, Kugwira, Kubisala) mpaka Tier 5.'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {GARAGE_UPGRADES.map((spec) => {
                  const tier = upgrades[spec.category] as number;
                  const nextCost = tier < 5 ? spec.tierCosts[tier] : null;
                  const chapterUnlocked = highestCleared + 1 >= spec.unlockLevel;
                  const canBuy = Boolean(nextCost !== null && chapterUnlocked && cash >= nextCost);

                  return (
                    <div
                      key={spec.category}
                      className="rounded-xl border border-white/15 bg-[#0b1115] p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-white">
                            {language === 'en' ? spec.nameEn : spec.nameNy}
                          </span>
                          <span className="font-mono-tabular text-xs font-bold text-amber-400">
                            TIER {tier}/5
                          </span>
                        </div>

                        <div className="mt-2 grid grid-cols-5 gap-1">
                          {[0, 1, 2, 3, 4].map((idx) => (
                            <div
                              key={idx}
                              className={`h-1.5 rounded ${idx < tier ? 'bg-amber-400' : 'bg-stone-800'}`}
                            />
                          ))}
                        </div>

                        <div className="mt-2 text-xs text-emerald-300">
                          {tier < 5
                            ? `Next: ${spec.effectsEn[tier]}`
                            : `Maxed: ${spec.effectsEn[4]}`}
                        </div>
                        <div className="mt-1 text-[11px] text-stone-400 leading-snug">
                          {language === 'en' ? spec.tradeoffEn : spec.tradeoffNy}
                        </div>
                      </div>

                      {spec.category === 'grip' && (
                        <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-white/10">
                          {(
                            [
                              ['allSeason', 'All-Season'],
                              ['tarmac', 'Tarmac Slick'],
                              ['gravel', 'Gravel Rally'],
                            ] as Array<[TyreCompound, string]>
                          ).map(([cid, label]) => (
                            <button
                              key={cid}
                              onClick={() => onSelectTyreCompound(cid)}
                              className={`rounded-lg px-2 py-1.5 min-h-[44px] text-[11px] font-semibold cursor-pointer ${
                                upgrades.tyreCompound === cid
                                  ? 'bg-teal-500 text-[#071117]'
                                  : 'bg-[#162229] text-stone-300 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        {!chapterUnlocked ? (
                          <span className="flex items-center gap-1 text-[11px] text-stone-400">
                            <Lock className="w-3.5 h-3.5 text-amber-400" />
                            <span>Clear Chapter {spec.unlockLevel - 1} to unlock</span>
                          </span>
                        ) : nextCost !== null ? (
                          <button
                            disabled={!canBuy}
                            onClick={() => onBuyUpgrade(spec.category)}
                            className="w-full rounded-xl bg-amber-500 disabled:bg-stone-800 disabled:text-stone-500 hover:bg-amber-400 px-3 py-2 min-h-[44px] font-display text-xs font-bold text-[#0c1215] cursor-pointer"
                          >
                            Install Tier {tier + 1} · MK {nextCost.toLocaleString()}
                          </button>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5 w-full rounded-xl border border-emerald-500/40 bg-emerald-950/40 py-2 min-h-[44px] text-xs font-bold text-emerald-300">
                            <Check className="w-4 h-4" />
                            <span>MAX TIER INSTALLED</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Launch Car Selector (5 distinct identities) */}
              <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                    {language === 'en'
                      ? `Launch Courier Fleet (${LAUNCH_CARS.length} Distinct Identities)`
                      : `Magalimoto Oyambira (${LAUNCH_CARS.length})`}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-stone-400">
                    {`${(cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS).length}/${PLAYER_CARS.length} Total`}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {LAUNCH_CARS.map((car) => {
                    const unlockedList = cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS;
                    const owned = unlockedList.includes(car.id) || car.unlockCostMk === 0;
                    const reqLevel = car.unlockLevel ?? 1;
                    const chapterMet = highestCleared + 1 >= reqLevel;
                    const canBuy = !owned && chapterMet && cash >= car.unlockCostMk;
                    const equipped = activeCarId === car.id;
                    const swatch = `#${car.defaultHex.toString(16).padStart(6, '0')}`;
                    return (
                      <button
                        key={car.id}
                        disabled={!owned && !canBuy}
                        onClick={() => onSelectCarModel?.(car.id)}
                        className={`text-left rounded-xl border p-2.5 min-h-[44px] ${
                          equipped
                            ? 'border-amber-400 bg-[#1f2014] cursor-pointer'
                            : owned || canBuy
                              ? 'border-white/15 bg-[#10181d] hover:border-white/35 cursor-pointer'
                              : 'border-white/10 bg-[#0b1014] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                            style={{ backgroundColor: swatch }}
                          />
                          <span className="font-display text-xs font-bold text-white truncate">
                            {language === 'en' ? car.nameEn : car.nameNy}
                          </span>
                        </div>
                        <div className="mt-1 font-mono-tabular text-[10px] text-amber-300 truncate">
                          {equipped
                            ? 'ACTIVE'
                            : owned
                              ? language === 'en'
                                ? car.classEn
                                : car.classNy
                              : !chapterMet
                                ? `Clear Ch.${reqLevel - 1}`
                                : `MK ${car.unlockCostMk.toLocaleString()}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        {/* Cosmetics */}
        {tab === 'cosmetics' && (
          <div className="mt-4 space-y-4">
            {/* Select Player Car */}
            <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                  {language === 'en'
                    ? `Garage Fleet (${(cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS).length}/${PLAYER_CARS.length} Unlocked)`
                    : `Magalimoto (${(cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS).length}/${PLAYER_CARS.length})`}
                </div>
                <span className="font-mono-tabular text-[11px] text-emerald-300">
                  {PLAYER_CARS.find((c) => c.id === activeCarId)?.[language === 'en' ? 'nameEn' : 'nameNy']}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PLAYER_CARS.map((car) => {
                  const unlockedList = cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS;
                  const owned = unlockedList.includes(car.id) || car.unlockCostMk === 0;
                  const reqLevel = car.unlockLevel ?? 1;
                  const chapterMet = highestCleared + 1 >= reqLevel;
                  const canBuy = !owned && chapterMet && cash >= car.unlockCostMk;
                  const equipped = activeCarId === car.id;
                  const swatch = `#${car.defaultHex.toString(16).padStart(6, '0')}`;
                  const spdPct = Math.round(((car.topSpeedMult - 0.78) / 0.34) * 100);
                  const gripPct = Math.round(((car.tarmacGripMult * 0.5 + car.gravelGripMult * 0.5 - 0.85) / 0.3) * 100);
                  return (
                    <button
                      key={car.id}
                      disabled={!owned && !canBuy}
                      onClick={() => onSelectCarModel?.(car.id)}
                      className={`text-left rounded-xl border p-2.5 min-h-[44px] ${
                        equipped
                          ? 'border-amber-400 bg-[#1f2014] cursor-pointer'
                          : owned || canBuy
                            ? 'border-white/15 bg-[#10181d] hover:border-white/35 cursor-pointer'
                            : 'border-white/10 bg-[#0b1014] opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0"
                            style={{ backgroundColor: swatch }}
                          />
                          <span className="font-display text-xs font-bold text-white truncate">
                            {language === 'en' ? car.nameEn : car.nameNy}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[10px] text-amber-300 shrink-0">
                          {equipped
                            ? 'ACTIVE'
                            : owned
                              ? language === 'en'
                                ? car.classEn
                                : car.classNy
                              : !chapterMet
                                ? `CH.${reqLevel - 1}`
                                : `MK ${car.unlockCostMk.toLocaleString()}`}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-tabular text-stone-400">
                        <span>SPD {Math.max(25, Math.min(100, spdPct))}%</span>
                        <span>GRP {Math.max(25, Math.min(100, gripPct))}%</span>
                        {!owned && (
                          <span className="ml-auto text-[10px] text-amber-300">
                            {canBuy ? 'UNLOCK' : 'LOCKED'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Police / Directorate Unit */}
            <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-sky-300 mb-2">
                {language === 'en' ? 'Police 990 & Directorate 040 Unit' : 'Galimoto ya Apolisi 990 / 040'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    ['car', language === 'en' ? '4×4 Patrol Vehicle' : 'Galimoto ya 4×4', 'Heavy pursuit & roadblock interceptor'],
                    ['hoverBike', language === 'en' ? 'Hover Bike Interceptor' : 'Njinga ya Hover', 'Futuristic high-agility twin-thruster unit'],
                  ] as Array<[LawVehicleChoice, string, string]>
                ).map(([choiceId, title, desc]) => (
                  <button
                    key={choiceId}
                    onClick={() => onSelectLawVehicle?.(choiceId)}
                    className={`text-left rounded-xl border p-3 min-h-[44px] cursor-pointer ${
                      activeLawVehicle === choiceId
                        ? 'border-sky-400 bg-[#112029]'
                        : 'border-white/15 bg-[#10181d] hover:border-white/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-white">{title}</span>
                      <span className="font-mono-tabular text-[11px] text-sky-300">
                        {activeLawVehicle === choiceId ? 'EQUIPPED' : 'SELECT'}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-stone-400">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Liveries */}
            <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300 mb-2.5">
                {language === 'en' ? 'Vehicle Paint & Liveries' : 'Mitundu ya Galimoto'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {COSMETIC_LIVERIES.map((item) => {
                  const owned = cosmetics.unlockedLiveries.includes(item.id);
                  const equipped = cosmetics.livery === item.id;
                  return (
                    <button
                      key={item.id}
                      disabled={!owned && cash < item.costMk}
                      onClick={() => onSelectOrBuyLivery(item.id)}
                      className={`text-left rounded-xl border p-3 min-h-[44px] cursor-pointer ${
                        equipped
                          ? 'border-amber-400 bg-[#1f2014]'
                          : 'border-white/15 bg-[#10181d] hover:border-white/35 disabled:opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                            style={{ backgroundColor: item.previewHex }}
                          />
                          <span className="font-display text-xs font-bold text-white">
                            {language === 'en' ? item.nameEn : item.nameNy}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 font-mono-tabular text-[11px]">
                        {equipped ? (
                          <span className="text-emerald-300 font-bold">EQUIPPED</span>
                        ) : owned ? (
                          <span className="text-sky-300">OWNED · Click to Equip</span>
                        ) : (
                          <span className="text-amber-300">Unlock MK {item.costMk.toLocaleString()}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Number Plates */}
            <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-sky-300 mb-2.5">
                {language === 'en' ? 'Malawian Plate Styles' : 'Manambala a Galimoto'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COSMETIC_PLATES.map((item) => {
                  const owned = cosmetics.unlockedPlates.includes(item.id);
                  const equipped = cosmetics.plateStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      disabled={!owned && cash < item.costMk}
                      onClick={() => onSelectOrBuyPlate(item.id)}
                      className={`text-left rounded-xl border p-3 min-h-[44px] cursor-pointer ${
                        equipped
                          ? 'border-sky-400 bg-[#112029]'
                          : 'border-white/15 bg-[#10181d] hover:border-white/35 disabled:opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-white">
                          {language === 'en' ? item.nameEn : item.nameNy}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-amber-300">
                          {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `MK ${item.costMk.toLocaleString()}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outfits & Boost FX */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5 space-y-2">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {language === 'en' ? 'Tadala’s Outfits' : 'Zovala za Tadala'}
                </div>
                {COSMETIC_OUTFITS.map((item) => {
                  const owned = cosmetics.unlockedOutfits.includes(item.id);
                  const equipped = cosmetics.outfit === item.id;
                  return (
                    <button
                      key={item.id}
                      disabled={!owned && cash < item.costMk}
                      onClick={() => onSelectOrBuyOutfit(item.id)}
                      className={`w-full text-left rounded-xl border p-2.5 min-h-[44px] cursor-pointer flex items-center justify-between ${
                        equipped
                          ? 'border-emerald-400 bg-[#0e2017]'
                          : 'border-white/15 bg-[#10181d] hover:border-white/35 disabled:opacity-50'
                      }`}
                    >
                      <span className="font-display text-xs font-bold text-white">
                        {language === 'en' ? item.nameEn : item.nameNy}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-amber-300">
                        {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `MK ${item.costMk.toLocaleString()}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0b1115] p-3.5 space-y-2">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                  {language === 'en' ? 'Boost Exhaust FX' : 'Lawi la Boost'}
                </div>
                {COSMETIC_BOOST_FX.map((item) => {
                  const owned = cosmetics.unlockedBoostFx.includes(item.id);
                  const equipped = cosmetics.boostFx === item.id;
                  return (
                    <button
                      key={item.id}
                      disabled={!owned && cash < item.costMk}
                      onClick={() => onSelectOrBuyBoostFx(item.id)}
                      className={`w-full text-left rounded-xl border p-2.5 min-h-[44px] cursor-pointer flex items-center justify-between ${
                        equipped
                          ? 'border-amber-400 bg-[#211a0c]'
                          : 'border-white/15 bg-[#10181d] hover:border-white/35 disabled:opacity-50'
                      }`}
                    >
                      <span className="font-display text-xs font-bold text-white">
                        {language === 'en' ? item.nameEn : item.nameNy}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-amber-300">
                        {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `MK ${item.costMk.toLocaleString()}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Radio Deck */}
        {tab === 'radio' && (
          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-stone-300">
                {language === 'en'
                  ? 'Choose your Malawi groove station by genre or enable Dynamic Radio for automatic regional switching.'
                  : 'Sankhani nyimbo za pa wailesi kapena yatsani Dynamic Radio.'}
              </p>
              {onToggleDynamicRadio && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={dynamicRadio}
                  onClick={onToggleDynamicRadio}
                  className={`rounded-lg px-3.5 min-h-[44px] font-display text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                    dynamicRadio ? 'bg-emerald-500 text-[#07140d]' : 'bg-[#162229] text-stone-300 border border-white/15'
                  }`}
                >
                  {language === 'en' ? `Dynamic Radio: ${dynamicRadio ? 'ON' : 'OFF'}` : `Dynamic Radio: ${dynamicRadio ? 'ON' : 'OFF'}`}
                </button>
              )}
            </div>
            {RADIO_TRACKS.map((trk) => {
              const locked = Boolean(trk.requiresCollectibleId && !collectedIds.includes(trk.requiresCollectibleId));
              const active = radioTrack === trk.id;
              return (
                <button
                  key={trk.id}
                  disabled={locked}
                  onClick={() => onSelectRadioTrack(trk.id)}
                  className={`w-full text-left rounded-xl border p-3.5 min-h-[44px] flex items-center justify-between cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-[#201b0e]'
                      : 'border-white/15 bg-[#0b1115] hover:border-white/30 disabled:opacity-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Disc className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-stone-400'}`} />
                    <div className="min-w-0">
                      <div className="font-display text-xs font-bold text-white truncate">
                        {language === 'en' ? trk.titleEn : trk.titleNy}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-stone-400 truncate">
                        {trk.bpm > 0
                          ? `${trk.freqLabel} · ${language === 'en' ? trk.genreEn : trk.genreNy} · ${trk.bpm} BPM · ${language === 'en' ? trk.regionEn : trk.regionNy}`
                          : `${trk.freqLabel} · ${language === 'en' ? 'Ambient World Audio' : 'Mawu a Galimoto Okha'}`}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-amber-300 whitespace-nowrap shrink-0">
                    {locked ? 'LOCKED (CASSETTE)' : active ? (dynamicRadio ? 'AUTO' : 'PLAYING') : 'SELECT'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
