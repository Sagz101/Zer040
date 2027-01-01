export type RidgeDifficulty = 'easy' | 'normal' | 'hard';

export type RidgeWaveId =
  | 'ambient'
  | 'alarm'
  | 'mobile_aa'
  | 'camp_teeth'
  | 'scramble'
  | 'climax';

export type RidgePhase =
  | 'idle'
  | 'takeoff'
  | 'approach'
  | 'assault'
  | 'extract'
  | 'debrief';

export type RidgeOutcome =
  | 'clean_clear'
  | 'partial'
  | 'abort'
  | 'fail'
  | 'friendly_fire_fail';

export type RidgeUnitKind =
  | 'hq'
  | 'fuel_dump'
  | 'aa_static'
  | 'aa_mobile'
  | 'tech_soft'
  | 'hmg_sandbag'
  | 'inf_tracers'
  | 'pad_aircraft'
  | 'bandit_heli'
  | 'escape_truck';

export interface RidgeVec2 {
  x: number;
  z: number;
}

export interface RidgeVec3 {
  x: number;
  y: number;
  z: number;
}

export interface RidgeWaveUnit {
  id: string;
  labelEn: string;
  labelNy: string;
  kind: RidgeUnitKind;
  objectiveKey: 'A' | 'B' | 'C' | 'D' | 'E' | null;
  waveId: RidgeWaveId;
  hp: number;
  maxHp: number;
  damagePerSec: number;
  fireCooldownSec: number;
  engagementRangeM: number;
  priority: number; // higher = higher AA threat
  position: RidgeVec3;
  vel: RidgeVec3;
  heading: number;
  alive: boolean;
  active: boolean;
  alerted: boolean;
  escaped: boolean;
  airborne: boolean;
  spoolTimer: number;
  spoolDurationSec: number;
  burstTimer: number;
  burstCooldown: number;
  moveWaypoints: RidgeVec2[];
  waypointIndex: number;
  movePauseTimer: number;
  isAaThreat: boolean;
  softAssistLock: boolean;
}

export interface RidgeWave {
  id: RidgeWaveId;
  trigger: string;
  units: string[];
  calloutEn: string;
  calloutNy: string;
  channel: string;
  tone: 'info' | 'warning' | 'alert';
}

export interface RidgeHellfireProjectile {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetId: string | null;
  lifeSec: number;
  maxLifeSec: number;
}

export interface RidgeTracerShot {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  lifeSec: number;
  maxLifeSec: number;
  isAa: boolean;
}

export interface RidgeExplosionEvent {
  x: number;
  y: number;
  z: number;
  radius: number;
  big: boolean;
}

export interface RidgeRadioEvent {
  channel: string;
  textEn: string;
  textNy: string;
  tone: 'info' | 'warning' | 'alert';
}

export interface RidgeDifficultyConfig {
  id: RidgeDifficulty;
  hellfires: number;
  wave2DelaySec: number;
  scrambleDelaySec: number;
  includeSandbag: boolean;
  aaAccuracyScale: number;
  aaLeadsTarget: boolean;
  counterHeliEnabled: boolean;
  heliMaxHp: number;
  cashBonusMk: number;
}

export const RIDGE_WORLD_LAYOUT = {
  // Northwestern Highland Basin — clear of Chisamba runways, city roads, Lake Malawi & Bingu Stadium
  spawnPad: { x: -460, z: -1075, radius: 38 },
  extractLz: { x: -460, z: -1075, radius: 40 },
  extractCorridorRadius: 95,
  campCenter: { x: -460, z: -1350 },
  engagementRadius: 245,
  abortLeashRadius: 680,
  noFireVillage: { x: -645, z: -1215, radius: 56 },
  hq: { x: -460, z: -1365 },
  fuelDump: { x: -422, z: -1342 },
  aaStaticA: { x: -452, z: -1410 },
  aaMobileSpawn: { x: -342, z: -1352 },
  aaMobileWaypoints: [
    { x: -385, z: -1348 },
    { x: -414, z: -1322 },
    { x: -378, z: -1305 },
    { x: -412, z: -1355 },
  ] as RidgeVec2[],
  techSoftC: { x: -486, z: -1332 },
  hmgSandbag: { x: -442, z: -1318 },
  infTracers: { x: -468, z: -1352 },
  padAircraft: { x: -522, z: -1395 },
  padEscapeWaypoints: [
    { x: -490, z: -1470 },
    { x: -410, z: -1580 },
    { x: -195, z: -1690 },
    { x: 185, z: -1740 },
  ] as RidgeVec2[],
  escapeTruck: { x: -495, z: -1315 },
  truckEscapeWaypoints: [
    { x: -435, z: -1288 },
    { x: -335, z: -1265 },
    { x: -205, z: -1255 },
    { x: -40, z: -1230 },
  ] as RidgeVec2[],
  banditHeliSpawn: { x: -615, z: -1468 },
};

export const RIDGE_DEBT_THRESHOLD_MK = 40_000;
export const RIDGE_ABORT_COOLDOWN_SEC = 120;
export const RIDGE_MAX_CONCURRENT_AA = 2;

export const RIDGE_DIFFICULTY_CONFIGS: Record<RidgeDifficulty, RidgeDifficultyConfig> = {
  easy: {
    id: 'easy',
    hellfires: 10,
    wave2DelaySec: 55,
    scrambleDelaySec: 90,
    includeSandbag: false,
    aaAccuracyScale: 0.75,
    aaLeadsTarget: false,
    counterHeliEnabled: false,
    heliMaxHp: 125,
    cashBonusMk: 220_000,
  },
  normal: {
    id: 'normal',
    hellfires: 8,
    wave2DelaySec: 40,
    scrambleDelaySec: 70,
    includeSandbag: true,
    aaAccuracyScale: 1.0,
    aaLeadsTarget: false,
    counterHeliEnabled: false,
    heliMaxHp: 100,
    cashBonusMk: 350_000,
  },
  hard: {
    id: 'hard',
    hellfires: 6,
    wave2DelaySec: 25,
    scrambleDelaySec: 50,
    includeSandbag: true,
    aaAccuracyScale: 1.18,
    aaLeadsTarget: true,
    counterHeliEnabled: true,
    heliMaxHp: 90,
    cashBonusMk: 500_000,
  },
};

export const RIDGE_WAVE_SCRIPT: RidgeWave[] = [
  {
    id: 'ambient',
    trigger: 'mission_start',
    units: ['hq', 'fuel_dump', 'pad_aircraft', 'escape_truck'],
    calloutEn: 'Foothold pad clear. Approach north ridge camp; keep civilian village to your left clear.',
    calloutNy: 'Palo loperekedwa lili bwino. Yandikirani ku msasa wa kumpoto; musamenye mudzi wa anthu.',
    channel: 'Mercy',
    tone: 'info',
  },
  {
    id: 'alarm',
    trigger: 'enter_engagement_box_or_first_shot',
    units: ['aa_static_a', 'inf_tracers'],
    calloutEn: 'Spotter: Camp is hot! Technical on the north ridge lip opening up.',
    calloutNy: 'Spotter: Msasa wayaka! Galimoto ya mfuti ku mphepete mwa phiri ikuwombera.',
    channel: '990 Air Desk',
    tone: 'warning',
  },
  {
    id: 'mobile_aa',
    trigger: 'aa_static_dead_or_timer',
    units: ['aa_mobile_b'],
    calloutEn: '040 Ops: Second gun-truck emerging from the east ravine. Stay lateral.',
    calloutNy: '040 Ops: Galimoto yachiwiri ya AA ikubwera kuchokera ku chigwa cha kummawa.',
    channel: '040 Liaison',
    tone: 'alert',
  },
  {
    id: 'camp_teeth',
    trigger: 'first_structure_hit',
    units: ['tech_soft_c', 'hmg_sandbag'],
    calloutEn: 'Intercepted: Hold the yard! Shoot the fuel dump to crack the HQ.',
    calloutNy: 'Chizindikiro: Gwirani bwalo! Phulitsani mafuta kuti mugwetse likulu.',
    channel: 'Mercy',
    tone: 'warning',
  },
  {
    id: 'scramble',
    trigger: 'timer_or_hq_below_50pct',
    units: ['pad_aircraft', 'escape_truck'],
    calloutEn: 'Warning: Their light aircraft is spooling up on the dirt pad! Stop it before launch.',
    calloutNy: 'Chenjezo: Ndege yawo ikuyatsa injini! Iyimitseni isanauluke.',
    channel: '990 Air Desk',
    tone: 'alert',
  },
  {
    id: 'climax',
    trigger: 'scramble_active_or_replay_hard',
    units: ['bandit_heli'],
    calloutEn: '040 Ops: Bandit helicopter rising from reverse slope — defend yourself and finish targets!',
    calloutNy: '040 Ops: Helikopita ya adani ikutuluka kumbuyo kwa phiri — dzitetezeni!',
    channel: '040 Liaison',
    tone: 'alert',
  },
];

export interface RidgeObjectiveStatus {
  id: 'A' | 'B' | 'C' | 'D' | 'E';
  labelEn: string;
  labelNy: string;
  done: boolean;
  failedOrEscaped: boolean;
  bonus: boolean;
  progress: number; // 0..1
}

export interface RidgeClearanceOutcomeSummary {
  outcome: RidgeOutcome;
  debtStartedMk: number;
  debtClearedMk: number;
  debtRemainingMk: number;
  cashAwardMk: number;
  penaltyMk: number;
  evidenceFragment: boolean;
  heatCleared: boolean;
  scarredInterceptorUnlocked: boolean;
  objectivesCompleted: number;
  elapsedSec: number;
  difficulty: RidgeDifficulty;
  titleEn: string;
  titleNy: string;
  noteEn: string;
  noteNy: string;
}

export interface RidgeClearanceTelemetry {
  active: boolean;
  phase: RidgePhase;
  difficulty: RidgeDifficulty;
  wave: RidgeWaveId;
  heliHp: number;
  heliMaxHp: number;
  hellfires: number;
  maxHellfires: number;
  gunCooldownPct: number;
  gunOverheat: boolean;
  flareReady: boolean;
  flareActiveSec: number;
  debtStartMk: number;
  debtRemainingMk: number;
  elapsedSec: number;
  objectives: RidgeObjectiveStatus[];
  extractDistM: number;
  campDistM: number;
  noFireWarning: boolean;
  inEngagementBox: boolean;
  scrambleActive: boolean;
  scrambleCountdownSec: number | null;
  activeAaCount: number;
  lockedTargetId: string | null;
  priorityAaId: string | null;
  priorityAaBearingRad: number | null;
  priorityAaDistM: number | null;
  warningTextEn: string | null;
  warningTextNy: string | null;
  autoExtract: boolean;
  outcomeSummary: RidgeClearanceOutcomeSummary | null;
}

export interface RidgeClearanceState {
  active: boolean;
  phase: RidgePhase;
  difficulty: RidgeDifficulty;
  wave: RidgeWaveId;
  triggeredWaves: Record<RidgeWaveId, boolean>;
  units: RidgeWaveUnit[];
  hellfires: number;
  maxHellfires: number;
  hellfireReloadSec: number;
  gunHeat: number; // 0..100
  gunOverheat: boolean;
  gunFireCooldown: number;
  flareUsed: boolean;
  flareActiveSec: number;
  heliHp: number;
  heliMaxHp: number;
  debtStartMk: number;
  debtRemainingMk: number;
  elapsedSec: number;
  combatStartedSec: number | null;
  firstStructureHit: boolean;
  scrambleTriggered: boolean;
  residualFireMode: boolean;
  despawnFadeSec: number;
  autoExtract: boolean;
  replayCount: number;
  friendlyFireHits: number;
  noFireWarning: boolean;
  nextProjectileId: number;
  hellfireProjectiles: RidgeHellfireProjectile[];
  tracers: RidgeTracerShot[];
  pendingExplosions: RidgeExplosionEvent[];
  pendingRadio: RidgeRadioEvent[];
  pendingHaptics: Array<'impact_light' | 'impact_heavy' | 'damage_warn' | 'objective' | 'success' | 'fail'>;
  pendingSfx: Array<'rocket' | 'gun' | 'explosion' | 'flare' | 'hit' | 'warning' | 'complete'>;
  outcomeSummary: RidgeClearanceOutcomeSummary | null;
  lastPlayerAimDir: RidgeVec3;
  lockedTargetId: string | null;
  damageTakenFlashSec: number;
  hitMarkerSec: number;
}

export function shouldOfferRidgeClearance(params: {
  unpaidFinesMk: number;
  ambushDebtMk: number;
  offenceCount: number;
  cashMk: number;
  careerLevel: number;
  cooldownRemainingSec?: number;
  completed?: boolean;
}): boolean {
  if ((params.cooldownRemainingSec ?? 0) > 0) return false;
  const totalDebt = Math.max(0, params.unpaidFinesMk) + Math.max(0, params.ambushDebtMk);
  if (totalDebt >= RIDGE_DEBT_THRESHOLD_MK) return true;
  if (params.offenceCount >= 2 && totalDebt > 0) return true;
  if (totalDebt > 0 && params.cashMk < totalDebt) return true;
  // Also allow replay after Chapter 1 / completion for players testing the air op
  if (params.careerLevel >= 2 && totalDebt > 0) return true;
  if (params.completed && totalDebt >= 10_000) return true;
  return false;
}

export function createIdleRidgeState(autoExtract = false): RidgeClearanceState {
  return {
    active: false,
    phase: 'idle',
    difficulty: 'normal',
    wave: 'ambient',
    triggeredWaves: {
      ambient: false,
      alarm: false,
      mobile_aa: false,
      camp_teeth: false,
      scramble: false,
      climax: false,
    },
    units: [],
    hellfires: 8,
    maxHellfires: 8,
    hellfireReloadSec: 0,
    gunHeat: 0,
    gunOverheat: false,
    gunFireCooldown: 0,
    flareUsed: false,
    flareActiveSec: 0,
    heliHp: 100,
    heliMaxHp: 100,
    debtStartMk: 0,
    debtRemainingMk: 0,
    elapsedSec: 0,
    combatStartedSec: null,
    firstStructureHit: false,
    scrambleTriggered: false,
    residualFireMode: false,
    despawnFadeSec: 0,
    autoExtract,
    replayCount: 0,
    friendlyFireHits: 0,
    noFireWarning: false,
    nextProjectileId: 1,
    hellfireProjectiles: [],
    tracers: [],
    pendingExplosions: [],
    pendingRadio: [],
    pendingHaptics: [],
    pendingSfx: [],
    outcomeSummary: null,
    lastPlayerAimDir: { x: 0, y: -0.25, z: -1 },
    lockedTargetId: null,
    damageTakenFlashSec: 0,
    hitMarkerSec: 0,
  };
}

function makeUnit(
  partial: Partial<RidgeWaveUnit> &
    Pick<RidgeWaveUnit, 'id' | 'labelEn' | 'labelNy' | 'kind' | 'waveId' | 'maxHp' | 'position'>,
): RidgeWaveUnit {
  return {
    objectiveKey: null,
    hp: partial.maxHp,
    damagePerSec: 0,
    fireCooldownSec: 2.0,
    engagementRangeM: 220,
    priority: 0,
    vel: { x: 0, y: 0, z: 0 },
    heading: 0,
    alive: true,
    active: false,
    alerted: false,
    escaped: false,
    airborne: false,
    spoolTimer: 0,
    spoolDurationSec: 10,
    burstTimer: 0,
    burstCooldown: 1.5,
    moveWaypoints: [],
    waypointIndex: 0,
    movePauseTimer: 0,
    isAaThreat: false,
    softAssistLock: false,
    ...partial,
  };
}

export function startRidgeClearanceState(params: {
  difficulty: RidgeDifficulty;
  debtMk: number;
  replayCount?: number;
  autoExtract?: boolean;
  heightAt?: (x: number, z: number) => number;
}): RidgeClearanceState {
  const cfg = RIDGE_DIFFICULTY_CONFIGS[params.difficulty];
  const h = params.heightAt ?? (() => 0);
  const pos3 = (p: RidgeVec2, yOffset = 0): RidgeVec3 => ({ x: p.x, y: h(p.x, p.z) + yOffset, z: p.z });

  const units: RidgeWaveUnit[] = [
    makeUnit({
      id: 'hq',
      labelEn: 'Camp HQ / Radio Hut',
      labelNy: 'Likulu la Msasa / Wailesi',
      kind: 'hq',
      objectiveKey: 'A',
      waveId: 'ambient',
      maxHp: 110,
      position: pos3(RIDGE_WORLD_LAYOUT.hq),
      active: true,
      softAssistLock: true,
    }),
    makeUnit({
      id: 'fuel_dump',
      labelEn: 'Fuel & Ammo Dump',
      labelNy: 'Mafuta ndi Zida',
      kind: 'fuel_dump',
      objectiveKey: 'B',
      waveId: 'ambient',
      maxHp: 72,
      position: pos3(RIDGE_WORLD_LAYOUT.fuelDump),
      active: true,
      softAssistLock: true,
    }),
    makeUnit({
      id: 'aa_static_a',
      labelEn: 'Ridge AA Technical',
      labelNy: 'Galimoto ya AA (Phiri)',
      kind: 'aa_static',
      objectiveKey: 'C',
      waveId: 'alarm',
      maxHp: 75,
      damagePerSec: 11,
      fireCooldownSec: 2.3,
      engagementRangeM: 290,
      priority: 3,
      position: pos3(RIDGE_WORLD_LAYOUT.aaStaticA),
      heading: 0,
      isAaThreat: true,
      softAssistLock: true,
    }),
    makeUnit({
      id: 'aa_mobile_b',
      labelEn: 'Ravine AA Technical',
      labelNy: 'Galimoto ya AA (Chigwa)',
      kind: 'aa_mobile',
      objectiveKey: 'C',
      waveId: 'mobile_aa',
      maxHp: 72,
      damagePerSec: 12,
      fireCooldownSec: 2.1,
      engagementRangeM: 280,
      priority: 4,
      position: pos3(RIDGE_WORLD_LAYOUT.aaMobileSpawn),
      heading: Math.PI * 0.5,
      moveWaypoints: RIDGE_WORLD_LAYOUT.aaMobileWaypoints,
      isAaThreat: true,
      softAssistLock: true,
    }),
    makeUnit({
      id: 'tech_soft_c',
      labelEn: 'Yard Technical',
      labelNy: 'Galimoto ya m\'Bwalo',
      kind: 'tech_soft',
      objectiveKey: 'C',
      waveId: 'camp_teeth',
      maxHp: 46,
      damagePerSec: 5.5,
      fireCooldownSec: 2.4,
      engagementRangeM: 230,
      priority: 1,
      position: pos3(RIDGE_WORLD_LAYOUT.techSoftC),
      heading: 0.4,
      softAssistLock: true,
    }),
    makeUnit({
      id: 'inf_tracers',
      labelEn: 'Camp Riflemen',
      labelNy: 'Alonda a Msasa',
      kind: 'inf_tracers',
      objectiveKey: null,
      waveId: 'alarm',
      maxHp: 38,
      damagePerSec: 3.5,
      fireCooldownSec: 1.9,
      engagementRangeM: 210,
      priority: 1,
      position: pos3(RIDGE_WORLD_LAYOUT.infTracers),
    }),
    makeUnit({
      id: 'pad_aircraft',
      labelEn: 'Pad Light Aircraft',
      labelNy: 'Ndege Yaing\'ono',
      kind: 'pad_aircraft',
      objectiveKey: 'D',
      waveId: 'scramble',
      maxHp: 85,
      position: pos3(RIDGE_WORLD_LAYOUT.padAircraft, 0.8),
      heading: -0.25,
      active: true,
      spoolDurationSec: params.difficulty === 'hard' ? 8 : params.difficulty === 'easy' ? 12 : 10,
      moveWaypoints: RIDGE_WORLD_LAYOUT.padEscapeWaypoints,
      softAssistLock: false, // manual lead required when airborne!
    }),
    makeUnit({
      id: 'escape_truck',
      labelEn: 'Bonus Escape Truck',
      labelNy: 'Galimoto Yothawa (Bonasi)',
      kind: 'escape_truck',
      objectiveKey: 'E',
      waveId: 'scramble',
      maxHp: 50,
      position: pos3(RIDGE_WORLD_LAYOUT.escapeTruck),
      heading: -Math.PI * 0.5,
      active: true,
      moveWaypoints: RIDGE_WORLD_LAYOUT.truckEscapeWaypoints,
      softAssistLock: true,
    }),
  ];

  if (cfg.includeSandbag) {
    units.push(
      makeUnit({
        id: 'hmg_sandbag',
        labelEn: 'HMG Sandbag Pit',
        labelNy: 'Dzenje la HMG',
        kind: 'hmg_sandbag',
        objectiveKey: null,
        waveId: 'camp_teeth',
        maxHp: 42,
        damagePerSec: 6.5,
        fireCooldownSec: 2.0,
        engagementRangeM: 245,
        priority: 2,
        position: pos3(RIDGE_WORLD_LAYOUT.hmgSandbag),
      }),
    );
  }

  const counterHeliOn = cfg.counterHeliEnabled || (params.replayCount ?? 0) >= 1;
  if (counterHeliOn) {
    units.push(
      makeUnit({
        id: 'bandit_heli',
        labelEn: 'Bandit Counter-Heli',
        labelNy: 'Helikopita ya Adani',
        kind: 'bandit_heli',
        objectiveKey: null,
        waveId: 'climax',
        maxHp: 95,
        damagePerSec: 13,
        fireCooldownSec: 2.2,
        engagementRangeM: 320,
        priority: 5,
        position: pos3(RIDGE_WORLD_LAYOUT.banditHeliSpawn, 24),
        airborne: true,
        isAaThreat: true,
        softAssistLock: false,
      }),
    );
  }

  const debtStartMk = Math.max(RIDGE_DEBT_THRESHOLD_MK, Math.round(params.debtMk));
  const state = createIdleRidgeState(params.autoExtract ?? false);
  state.active = true;
  state.phase = 'takeoff';
  state.difficulty = params.difficulty;
  state.wave = 'ambient';
  state.triggeredWaves.ambient = true;
  state.units = units;
  state.hellfires = cfg.hellfires;
  state.maxHellfires = cfg.hellfires;
  state.heliHp = cfg.heliMaxHp;
  state.heliMaxHp = cfg.heliMaxHp;
  state.debtStartMk = debtStartMk;
  state.debtRemainingMk = debtStartMk;
  state.replayCount = params.replayCount ?? 0;

  const w0 = RIDGE_WAVE_SCRIPT[0];
  state.pendingRadio.push({
    channel: w0.channel,
    textEn: w0.calloutEn,
    textNy: w0.calloutNy,
    tone: w0.tone,
  });

  return state;
}

function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function pushWaveRadio(state: RidgeClearanceState, id: RidgeWaveId): void {
  const wave = RIDGE_WAVE_SCRIPT.find((w) => w.id === id);
  if (!wave) return;
  state.pendingRadio.push({
    channel: wave.channel,
    textEn: wave.calloutEn,
    textNy: wave.calloutNy,
    tone: wave.tone,
  });
}

function triggerWave(state: RidgeClearanceState, id: RidgeWaveId): void {
  if (state.triggeredWaves[id] || state.residualFireMode) return;
  state.triggeredWaves[id] = true;
  state.wave = id;
  for (const u of state.units) {
    if (u.waveId === id && u.alive) {
      u.active = true;
      u.alerted = true;
    }
  }
  if (id === 'scramble') {
    state.scrambleTriggered = true;
    const plane = state.units.find((u) => u.id === 'pad_aircraft');
    if (plane && plane.alive) {
      plane.active = true;
      plane.alerted = true;
      plane.spoolTimer = 0.001;
    }
    const truck = state.units.find((u) => u.id === 'escape_truck');
    if (truck && truck.alive) {
      truck.active = true;
      truck.alerted = true;
    }
  }
  pushWaveRadio(state, id);
  state.pendingSfx.push('warning');
}

function updateDebtRemaining(state: RidgeClearanceState): void {
  const primaryIds = ['hq', 'fuel_dump', 'aa_static_a', 'aa_mobile_b', 'tech_soft_c', 'pad_aircraft'];
  let doneWeight = 0;
  for (const id of primaryIds) {
    const u = state.units.find((it) => it.id === id);
    if (!u) {
      doneWeight += 1;
      continue;
    }
    if (!u.alive) doneWeight += 1;
    else doneWeight += 1 - u.hp / u.maxHp;
  }
  const ratio = Math.min(1, Math.max(0, doneWeight / primaryIds.length));
  state.debtRemainingMk = Math.max(0, Math.round(state.debtStartMk * (1 - ratio)));
}

function applyDamageToUnit(
  state: RidgeClearanceState,
  unit: RidgeWaveUnit,
  damage: number,
  isStructureHit = false,
): void {
  if (!unit.alive) return;
  unit.hp = Math.max(0, unit.hp - damage);
  state.hitMarkerSec = 0.16;
  state.pendingSfx.push('hit');

  if (isStructureHit && !state.firstStructureHit) {
    state.firstStructureHit = true;
    triggerWave(state, 'camp_teeth');
  }
  if (unit.id === 'hq' && unit.hp > 0 && unit.hp <= unit.maxHp * 0.5) {
    triggerWave(state, 'scramble');
  }

  if (unit.hp <= 0) {
    unit.alive = false;
    unit.active = false;
    const isBig = unit.kind === 'hq' || unit.kind === 'fuel_dump' || unit.kind === 'pad_aircraft' || unit.kind === 'bandit_heli';
    state.pendingExplosions.push({
      x: unit.position.x,
      y: unit.position.y + 1.5,
      z: unit.position.z,
      radius: isBig ? 18 : 10,
      big: isBig,
    });
    state.pendingSfx.push('explosion');
    state.pendingHaptics.push(isBig ? 'impact_heavy' : 'objective');

    // Fuel dump triggers secondary blast that damages nearby structures and camp units!
    if (unit.kind === 'fuel_dump') {
      state.pendingRadio.push({
        channel: 'Mercy',
        textEn: 'Secondary explosion! The ammo dump tore straight into the camp.',
        textNy: 'Mafuta aphula kwambiri! Zida zawo zawononga likulu.',
        tone: 'info',
      });
      for (const other of state.units) {
        if (other.id === unit.id || !other.alive) continue;
        const d = dist2D(other.position.x, other.position.z, unit.position.x, unit.position.z);
        if (d < 46) {
          applyDamageToUnit(state, other, other.kind === 'hq' ? 42 : 34, other.kind === 'hq');
        }
      }
    } else if (unit.objectiveKey) {
      state.pendingRadio.push({
        channel: '990 Air Desk',
        textEn: `Target ${unit.objectiveKey} destroyed — ${unit.labelEn} confirmed down.`,
        textNy: `Cholinga ${unit.objectiveKey} chawonongedwa — ${unit.labelNy}.`,
        tone: 'info',
      });
    }
  }
  updateDebtRemaining(state);
}

export function getRidgeObjectives(state: RidgeClearanceState): RidgeObjectiveStatus[] {
  const unit = (id: string) => state.units.find((u) => u.id === id);
  const hq = unit('hq');
  const fuel = unit('fuel_dump');
  const techIds = ['aa_static_a', 'aa_mobile_b', 'tech_soft_c'];
  const techs = techIds.map((id) => unit(id)).filter((u): u is RidgeWaveUnit => Boolean(u));
  const deadTechs = techs.filter((u) => !u.alive).length;
  const plane = unit('pad_aircraft');
  const truck = unit('escape_truck');

  return [
    {
      id: 'A',
      labelEn: 'Camp HQ / Radio Hut',
      labelNy: 'Likulu / Wailesi',
      done: !hq?.alive,
      failedOrEscaped: false,
      bonus: false,
      progress: hq ? 1 - hq.hp / hq.maxHp : 1,
    },
    {
      id: 'B',
      labelEn: 'Fuel & Ammo Dump',
      labelNy: 'Mafuta ndi Zida',
      done: !fuel?.alive,
      failedOrEscaped: false,
      bonus: false,
      progress: fuel ? 1 - fuel.hp / fuel.maxHp : 1,
    },
    {
      id: 'C',
      labelEn: `Technicals (${deadTechs}/${techs.length})`,
      labelNy: `Magalimoto (${deadTechs}/${techs.length})`,
      done: deadTechs === techs.length,
      failedOrEscaped: false,
      bonus: false,
      progress: techs.length > 0 ? deadTechs / techs.length : 1,
    },
    {
      id: 'D',
      labelEn: plane?.escaped ? 'Light Aircraft (Escaped)' : 'Pad Light Aircraft',
      labelNy: plane?.escaped ? 'Ndege (Yathawa)' : 'Ndege ya pa Bwalo',
      done: Boolean(plane && !plane.alive),
      failedOrEscaped: Boolean(plane?.escaped),
      bonus: false,
      progress: plane ? (plane.alive ? 1 - plane.hp / plane.maxHp : 1) : 1,
    },
    {
      id: 'E',
      labelEn: truck?.escaped ? 'Bonus Truck (Escaped)' : 'Bonus: Escape Truck',
      labelNy: truck?.escaped ? 'Bonasi (Yathawa)' : 'Bonasi: Galimoto',
      done: Boolean(truck && !truck.alive),
      failedOrEscaped: Boolean(truck?.escaped),
      bonus: true,
      progress: truck ? (truck.alive ? 1 - truck.hp / truck.maxHp : 1) : 1,
    },
  ];
}

function arePrimaryObjectivesResolved(state: RidgeClearanceState): boolean {
  const objs = getRidgeObjectives(state).filter((o) => !o.bonus);
  return objs.every((o) => o.done || o.failedOrEscaped);
}

export function findRidgeLockTarget(
  state: RidgeClearanceState,
  playerPos: RidgeVec3,
  aimDir: RidgeVec3,
): RidgeWaveUnit | null {
  const len = Math.hypot(aimDir.x, aimDir.y, aimDir.z) || 1;
  const ax = aimDir.x / len;
  const ay = aimDir.y / len;
  const az = aimDir.z / len;

  let best: RidgeWaveUnit | null = null;
  let bestScore = -Infinity;

  for (const u of state.units) {
    if (!u.alive) continue;
    // Aircraft/counter-heli when airborne do NOT get strong soft-assist lock
    const isAirborneCraft = (u.kind === 'pad_aircraft' && u.airborne) || u.kind === 'bandit_heli';
    if (isAirborneCraft && !u.softAssistLock) continue;
    const dx = u.position.x - playerPos.x;
    const dy = u.position.y + 1.5 - playerPos.y;
    const dz = u.position.z - playerPos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > 420 || d < 8) continue;
    const dot = (dx * ax + dy * ay + dz * az) / d;
    if (dot < 0.72) continue;
    const score = dot * 2.2 + (u.isAaThreat && u.active ? 0.25 : 0) - d / 1200;
    if (score > bestScore) {
      bestScore = score;
      best = u;
    }
  }
  return best;
}

export function fireRidgeHellfire(
  state: RidgeClearanceState,
  playerPos: RidgeVec3,
  aimDir: RidgeVec3,
): boolean {
  if (!state.active || state.phase === 'debrief') return false;
  if (state.hellfires <= 0 || state.hellfireReloadSec > 0) return false;

  const len = Math.hypot(aimDir.x, aimDir.y, aimDir.z) || 1;
  const ax = aimDir.x / len;
  const ay = aimDir.y / len;
  const az = aimDir.z / len;

  state.hellfires -= 1;
  state.hellfireReloadSec = 0.75;
  state.lastPlayerAimDir = { x: ax, y: ay, z: az };

  const lock = findRidgeLockTarget(state, playerPos, { x: ax, y: ay, z: az });
  state.lockedTargetId = lock?.id ?? null;

  const speed = 175;
  state.hellfireProjectiles.push({
    id: state.nextProjectileId++,
    x: playerPos.x + ax * 4,
    y: playerPos.y - 1.1 + ay * 2,
    z: playerPos.z + az * 4,
    vx: ax * speed,
    vy: ay * speed,
    vz: az * speed,
    targetId: lock?.id ?? null,
    lifeSec: 0,
    maxLifeSec: 4.5,
  });

  state.pendingSfx.push('rocket');
  state.pendingHaptics.push('impact_light');

  // Firing early triggers camp alarm!
  if (!state.triggeredWaves.alarm) {
    triggerWave(state, 'alarm');
    state.combatStartedSec = state.elapsedSec;
    if (state.phase === 'takeoff' || state.phase === 'approach') {
      state.phase = 'assault';
    }
  }
  return true;
}

export function fireRidgeGun(
  state: RidgeClearanceState,
  playerPos: RidgeVec3,
  aimDir: RidgeVec3,
): boolean {
  if (!state.active || state.phase === 'debrief') return false;
  if (state.gunOverheat || state.gunFireCooldown > 0) return false;

  const len = Math.hypot(aimDir.x, aimDir.y, aimDir.z) || 1;
  const ax = aimDir.x / len;
  const ay = aimDir.y / len;
  const az = aimDir.z / len;

  state.gunFireCooldown = 0.085;
  state.gunHeat = Math.min(100, state.gunHeat + 5.2);
  if (state.gunHeat >= 100) {
    state.gunOverheat = true;
    state.pendingSfx.push('warning');
  }

  state.lastPlayerAimDir = { x: ax, y: ay, z: az };
  const spread = 0.014;
  const sx = ax + (Math.random() - 0.5) * spread;
  const sy = ay + (Math.random() - 0.5) * spread;
  const sz = az + (Math.random() - 0.5) * spread;
  const speed = 290;

  state.tracers.push({
    id: state.nextProjectileId++,
    fromPlayer: true,
    x: playerPos.x + sx * 3.5,
    y: playerPos.y - 0.8,
    z: playerPos.z + sz * 3.5,
    vx: sx * speed,
    vy: sy * speed,
    vz: sz * speed,
    lifeSec: 0,
    maxLifeSec: 1.9,
    isAa: false,
  });
  state.pendingSfx.push('gun');

  if (!state.triggeredWaves.alarm && dist2D(playerPos.x, playerPos.z, RIDGE_WORLD_LAYOUT.campCenter.x, RIDGE_WORLD_LAYOUT.campCenter.z) < 420) {
    triggerWave(state, 'alarm');
    state.combatStartedSec = state.elapsedSec;
    if (state.phase === 'takeoff' || state.phase === 'approach') state.phase = 'assault';
  }
  return true;
}

export function deployRidgeFlare(state: RidgeClearanceState): boolean {
  if (!state.active || state.phase === 'debrief' || state.flareUsed) return false;
  state.flareUsed = true;
  state.flareActiveSec = 6.5;
  state.heliHp = Math.min(state.heliMaxHp, state.heliHp + 28);
  state.pendingSfx.push('flare');
  state.pendingHaptics.push('objective');
  state.pendingRadio.push({
    channel: 'Mercy',
    textEn: 'Repair smoke deployed — hull patched (+28%) and AA locks jammed briefly.',
    textNy: 'Utsi woteteza watulutsidwa — chombo chakonzedwa (+28%) ndipo AA yasokonekera.',
    tone: 'info',
  });
  return true;
}

export function computeRidgeOutcome(
  state: RidgeClearanceState,
  outcome: RidgeOutcome,
): RidgeClearanceOutcomeSummary {
  const cfg = RIDGE_DIFFICULTY_CONFIGS[state.difficulty];
  const objs = getRidgeObjectives(state);
  const hqDone = objs.find((o) => o.id === 'A')?.done ?? false;
  const fuelDone = objs.find((o) => o.id === 'B')?.done ?? false;
  const techDone = objs.find((o) => o.id === 'C')?.done ?? false;
  const planeDone = objs.find((o) => o.id === 'D')?.done ?? false;
  const truckDone = objs.find((o) => o.id === 'E')?.done ?? false;
  const primaryCount = [hqDone, fuelDone, techDone, planeDone].filter(Boolean).length;

  let debtClearedMk = 0;
  let cashAwardMk = 0;
  let penaltyMk = 0;
  let evidenceFragment = false;
  let heatCleared = false;
  let scarredInterceptorUnlocked = false;
  let titleEn = '';
  let titleNy = '';
  let noteEn = '';
  let noteNy = '';

  if (outcome === 'clean_clear') {
    debtClearedMk = state.debtStartMk;
    cashAwardMk = cfg.cashBonusMk + (truckDone ? 80_000 : 0);
    evidenceFragment = true;
    heatCleared = true;
    scarredInterceptorUnlocked = true;
    titleEn = 'RIDGE CLEAR — DEBT WIPED';
    titleNy = 'PHIRI LATHEDWA — NGONGOLA YACHOTSEDWA';
    noteEn = 'All primary targets neutralized. Plate debt cleared, evidence recovered, and the Scarred Interceptor is unlocked in the Garage.';
    noteNy = 'Zolinga zonse zawonongedwa. Ngongole yachotsedwa, umboni wapezeka, ndipo galimoto ya Interceptor yatsegulidwa.';
  } else if (outcome === 'partial') {
    debtClearedMk = Math.round(state.debtStartMk * 0.55);
    cashAwardMk = Math.round(cfg.cashBonusMk * 0.35) + (truckDone ? 60_000 : 0);
    evidenceFragment = primaryCount >= 2;
    heatCleared = false;
    titleEn = 'PARTIAL CLEAR — EXTRACTED';
    titleNy = 'ZINA ZATHEDWA — MWABWERERA';
    noteEn = 'Logistics camp damaged and debt cut by 55%. 040 is still watching the network.';
    noteNy = 'Msasa wawonongedwa pang\'ono ndipo ngongole yachepa ndi 55%. 040 ikuyanganabe.';
  } else if (outcome === 'abort') {
    penaltyMk = 15_000;
    titleEn = 'OPERATION ABORTED';
    titleNy = 'NTCHITO YASIYIDWA';
    noteEn = 'You pulled out before clearing the camp. Debt remains plus a MK 15,000 interest fee.';
    noteNy = 'Mwabwerera musanamalize. Ngongole ikadalipo kuphatikiza MK 15,000.';
  } else if (outcome === 'friendly_fire_fail') {
    penaltyMk = 60_000;
    titleEn = 'ABORTED — NO-FIRE VIOLATION';
    titleNy = 'YASIYIDWA — MWAMENYA MUDZI';
    noteEn = 'Rounds struck the protected hillside village. Mission revoked and heavy fines added.';
    noteNy = 'Mawombero agunda mudzi wa anthu. Ntchito yayimitsidwa ndipo mlandu wakula.';
  } else {
    penaltyMk = 25_000;
    titleEn = 'AIRCRAFT LOST — RETRY READY';
    titleNy = 'NDEGE YAGWA — YESANINSO';
    noteEn = 'Helicopter lost in the ridge basin. Repair & interest bill of MK 25,000 logged. You can retry from briefing.';
    noteNy = 'Helikopita yagwa. Ndalama zokonzera MK 25,000 zaikidwa. Mutha kuyesanso.';
  }

  return {
    outcome,
    debtStartedMk: state.debtStartMk,
    debtClearedMk,
    debtRemainingMk: Math.max(0, state.debtStartMk - debtClearedMk),
    cashAwardMk,
    penaltyMk,
    evidenceFragment,
    heatCleared,
    scarredInterceptorUnlocked,
    objectivesCompleted: primaryCount + (truckDone ? 1 : 0),
    elapsedSec: Math.round(state.elapsedSec),
    difficulty: state.difficulty,
    titleEn,
    titleNy,
    noteEn,
    noteNy,
  };
}

export function finishRidgeClearance(
  state: RidgeClearanceState,
  outcome: RidgeOutcome,
): RidgeClearanceOutcomeSummary {
  const summary = computeRidgeOutcome(state, outcome);
  state.phase = 'debrief';
  state.residualFireMode = true;
  state.despawnFadeSec = 2.0;
  state.outcomeSummary = summary;
  state.hellfireProjectiles = [];
  state.tracers = [];
  state.pendingHaptics.push(outcome === 'clean_clear' || outcome === 'partial' ? 'success' : 'fail');
  state.pendingSfx.push(outcome === 'clean_clear' || outcome === 'partial' ? 'complete' : 'warning');
  return summary;
}

export function resolveExtractOutcome(state: RidgeClearanceState): RidgeOutcome {
  const objs = getRidgeObjectives(state);
  const hqDone = objs.find((o) => o.id === 'A')?.done ?? false;
  const fuelDone = objs.find((o) => o.id === 'B')?.done ?? false;
  const techDone = objs.find((o) => o.id === 'C')?.done ?? false;
  const planeDone = objs.find((o) => o.id === 'D')?.done ?? false;
  if (hqDone && fuelDone && techDone && planeDone) return 'clean_clear';
  const count = [hqDone, fuelDone, techDone, planeDone].filter(Boolean).length;
  if (hqDone || count >= 2) return 'partial';
  return 'abort';
}

function advanceAlongWaypoints(
  u: RidgeWaveUnit,
  speedMs: number,
  dt: number,
  heightAt: (x: number, z: number) => number,
  loop: boolean,
): boolean {
  if (u.moveWaypoints.length === 0) return false;
  const wp = u.moveWaypoints[u.waypointIndex];
  if (!wp) return true;
  const dx = wp.x - u.position.x;
  const dz = wp.z - u.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 6) {
    if (loop) {
      u.waypointIndex = (u.waypointIndex + 1) % u.moveWaypoints.length;
      u.movePauseTimer = 1.6;
      return false;
    }
    if (u.waypointIndex + 1 < u.moveWaypoints.length) {
      u.waypointIndex += 1;
      return false;
    }
    return true;
  }
  const nx = dx / dist;
  const nz = dz / dist;
  u.vel.x = nx * speedMs;
  u.vel.z = nz * speedMs;
  u.position.x += u.vel.x * dt;
  u.position.z += u.vel.z * dt;
  u.heading = Math.atan2(nx, nz);
  if (!u.airborne) {
    u.position.y = heightAt(u.position.x, u.position.z);
  }
  return false;
}

export function stepRidgeClearance(
  state: RidgeClearanceState,
  dt: number,
  playerPos: RidgeVec3,
  playerVel: RidgeVec3,
  playerAimDir: RidgeVec3,
  playerGrounded: boolean,
  playerSpeedMs: number,
  heightAt: (x: number, z: number) => number = () => 0,
): RidgeClearanceOutcomeSummary | null {
  if (!state.active) return null;
  if (state.phase === 'debrief') {
    state.despawnFadeSec = Math.max(0, state.despawnFadeSec - dt);
    return state.outcomeSummary;
  }

  const cfg = RIDGE_DIFFICULTY_CONFIGS[state.difficulty];
  state.elapsedSec += dt;
  state.hellfireReloadSec = Math.max(0, state.hellfireReloadSec - dt);
  state.gunFireCooldown = Math.max(0, state.gunFireCooldown - dt);
  state.flareActiveSec = Math.max(0, state.flareActiveSec - dt);
  state.damageTakenFlashSec = Math.max(0, state.damageTakenFlashSec - dt);
  state.hitMarkerSec = Math.max(0, state.hitMarkerSec - dt);

  if (state.gunHeat > 0) {
    const coolRate = state.gunOverheat ? 34 : 26;
    state.gunHeat = Math.max(0, state.gunHeat - coolRate * dt);
    if (state.gunOverheat && state.gunHeat <= 22) state.gunOverheat = false;
  }

  const aimLen = Math.hypot(playerAimDir.x, playerAimDir.y, playerAimDir.z) || 1;
  state.lastPlayerAimDir = {
    x: playerAimDir.x / aimLen,
    y: playerAimDir.y / aimLen,
    z: playerAimDir.z / aimLen,
  };
  const lock = findRidgeLockTarget(state, playerPos, state.lastPlayerAimDir);
  state.lockedTargetId = lock?.id ?? null;

  const distCamp = dist2D(playerPos.x, playerPos.z, RIDGE_WORLD_LAYOUT.campCenter.x, RIDGE_WORLD_LAYOUT.campCenter.z);
  const distExtract = dist2D(playerPos.x, playerPos.z, RIDGE_WORLD_LAYOUT.extractLz.x, RIDGE_WORLD_LAYOUT.extractLz.z);
  const inBox = distCamp <= RIDGE_WORLD_LAYOUT.engagementRadius;

  // No-fire warning if player aims toward civilian village
  const vdx = RIDGE_WORLD_LAYOUT.noFireVillage.x - playerPos.x;
  const vdz = RIDGE_WORLD_LAYOUT.noFireVillage.z - playerPos.z;
  const vDist = Math.hypot(vdx, vdz) || 1;
  const aimDotVillage = (vdx * state.lastPlayerAimDir.x + vdz * state.lastPlayerAimDir.z) / vDist;
  state.noFireWarning = vDist < 360 && aimDotVillage > 0.87;

  // Phase progression & wave triggers
  if (state.phase === 'takeoff' && distCamp < 260) {
    state.phase = 'approach';
  }
  if (!state.triggeredWaves.alarm && inBox) {
    triggerWave(state, 'alarm');
    state.combatStartedSec = state.elapsedSec;
    state.phase = 'assault';
  }

  if (state.triggeredWaves.alarm && !state.residualFireMode) {
    const combatElapsed = state.combatStartedSec !== null ? state.elapsedSec - state.combatStartedSec : 0;
    const aaStatic = state.units.find((u) => u.id === 'aa_static_a');
    if (!state.triggeredWaves.mobile_aa && ((!aaStatic?.alive) || combatElapsed >= cfg.wave2DelaySec)) {
      triggerWave(state, 'mobile_aa');
    }
    if (!state.triggeredWaves.scramble && combatElapsed >= cfg.scrambleDelaySec) {
      triggerWave(state, 'scramble');
    }
    const counterHeli = state.units.find((u) => u.id === 'bandit_heli');
    if (
      counterHeli &&
      !state.triggeredWaves.climax &&
      (state.triggeredWaves.scramble || combatElapsed >= cfg.scrambleDelaySec + 10)
    ) {
      triggerWave(state, 'climax');
    }
  }

  // Update active AI units (with max 2 concurrent AA firing cap)
  const aaCandidates = state.units
    .filter((u) => u.alive && u.active && u.isAaThreat)
    .sort((a, b) => b.priority - a.priority);
  const allowedAaIds = new Set(aaCandidates.slice(0, RIDGE_MAX_CONCURRENT_AA).map((u) => u.id));

  for (const u of state.units) {
    if (!u.alive) continue;

    if (u.kind === 'aa_mobile' && u.active) {
      if (u.movePauseTimer > 0) {
        u.movePauseTimer = Math.max(0, u.movePauseTimer - dt);
        u.vel.x = 0;
        u.vel.z = 0;
      } else {
        advanceAlongWaypoints(u, 11.5, dt, heightAt, true);
      }
    }

    if (u.kind === 'escape_truck' && u.active && u.alerted) {
      const done = advanceAlongWaypoints(u, 15.5, dt, heightAt, false);
      if (done) {
        u.escaped = true;
        u.alive = false;
        u.active = false;
        state.pendingRadio.push({
          channel: 'Mercy',
          textEn: 'The bonus truck slipped out east — stay focused on primary targets.',
          textNy: 'Galimoto ya bonasi yathawa — yang\'anani zolinga zazikulu.',
          tone: 'info',
        });
      }
    }

    if (u.kind === 'pad_aircraft' && u.active && state.scrambleTriggered) {
      if (!u.airborne) {
        u.spoolTimer += dt;
        if (u.spoolTimer >= u.spoolDurationSec) {
          u.airborne = true;
          state.pendingRadio.push({
            channel: '990 Air Desk',
            textEn: 'Aircraft airborne northbound along the valley! Stop it before it clears the ridge!',
            textNy: 'Ndege yauluka kumpoto! Iyimitse isanapite!',
            tone: 'alert',
          });
        }
      } else {
        const done = advanceAlongWaypoints(u, 42, dt, heightAt, false);
        u.position.y += (heightAt(u.position.x, u.position.z) + 52 - u.position.y) * Math.min(1, dt * 0.8);
        if (done) {
          u.escaped = true;
          u.alive = false;
          u.active = false;
          state.pendingRadio.push({
            channel: '040 Liaison',
            textEn: 'Light aircraft escaped the valley corridor. Partial credit only.',
            textNy: 'Ndege yathawa. Mudzalandira gawo lina la ngongole.',
            tone: 'warning',
          });
        }
      }
    }

    if (u.kind === 'bandit_heli' && u.active) {
      const targetAngle = state.elapsedSec * 0.42;
      const orbitR = 115;
      const tx = playerPos.x + Math.cos(targetAngle) * orbitR;
      const tz = playerPos.z + Math.sin(targetAngle) * orbitR;
      const ty = Math.max(heightAt(tx, tz) + 34, playerPos.y + 8);
      const dx = tx - u.position.x;
      const dy = ty - u.position.y;
      const dz = tz - u.position.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const speed = 28;
      u.position.x += (dx / d) * Math.min(d, speed * dt);
      u.position.y += (dy / d) * Math.min(d, 14 * dt);
      u.position.z += (dz / d) * Math.min(d, speed * dt);
      u.heading = Math.atan2(playerPos.x - u.position.x, playerPos.z - u.position.z);
    }

    // Enemy firing logic
    if (u.active && u.damagePerSec > 0) {
      if (u.isAaThreat && !allowedAaIds.has(u.id)) continue;
      const d = Math.hypot(playerPos.x - u.position.x, playerPos.y - u.position.y, playerPos.z - u.position.z);
      if (d <= u.engagementRangeM && d > 12) {
        u.burstCooldown -= dt;
        if (u.burstCooldown <= 0) {
          const residualScale = state.residualFireMode ? 0.38 : 1.0;
          const flareJam = state.flareActiveSec > 0 ? 0.25 : 1.0;
          const speedEvade = Math.max(0.55, 1 - Math.min(0.42, playerSpeedMs / 85));
          u.burstCooldown = u.fireCooldownSec * (state.residualFireMode ? 1.85 : 1.0);

          const leadTime = cfg.aaLeadsTarget && u.isAaThreat ? Math.min(1.1, d / 165) : 0;
          const aimX = playerPos.x + playerVel.x * leadTime;
          const aimY = playerPos.y + playerVel.y * leadTime * 0.5;
          const aimZ = playerPos.z + playerVel.z * leadTime;
          const dx = aimX - u.position.x;
          const dy = aimY - (u.position.y + 2.2);
          const dz = aimZ - u.position.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          const err = (0.095 / cfg.aaAccuracyScale) / (residualScale * flareJam);
          const vx = (dx / len + (Math.random() - 0.5) * err) * 165;
          const vy = (dy / len + (Math.random() - 0.5) * err) * 165;
          const vz = (dz / len + (Math.random() - 0.5) * err) * 165;

          state.tracers.push({
            id: state.nextProjectileId++,
            fromPlayer: false,
            x: u.position.x,
            y: u.position.y + 2.2,
            z: u.position.z,
            vx,
            vy,
            vz,
            lifeSec: 0,
            maxLifeSec: 2.3,
            isAa: u.isAaThreat,
          });

          // Reliable readable damage pulse so standing still under AA hurts while strafing avoids hits
          const hitChance = Math.min(0.75, 0.34 * cfg.aaAccuracyScale * residualScale * flareJam * speedEvade);
          if (Math.random() < hitChance) {
            const dmg = u.damagePerSec * (u.isAaThreat ? 0.52 : 0.36);
            state.heliHp = Math.max(0, state.heliHp - dmg);
            state.damageTakenFlashSec = 0.28;
            state.pendingHaptics.push(u.isAaThreat ? 'damage_warn' : 'impact_light');
            if (state.heliHp <= 0) {
              return finishRidgeClearance(state, 'fail');
            }
          }
        }
      }
    }
  }

  // Step Hellfire rockets
  for (let i = state.hellfireProjectiles.length - 1; i >= 0; i--) {
    const p = state.hellfireProjectiles[i];
    p.lifeSec += dt;
    if (p.targetId) {
      const t = state.units.find((u) => u.id === p.targetId && u.alive);
      if (t) {
        const dx = t.position.x - p.x;
        const dy = t.position.y + 1.8 - p.y;
        const dz = t.position.z - p.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        const speed = 175;
        const blend = Math.min(1, dt * 6.5);
        p.vx += ((dx / d) * speed - p.vx) * blend;
        p.vy += ((dy / d) * speed - p.vy) * blend;
        p.vz += ((dz / d) * speed - p.vz) * blend;
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;

    // Check friendly-fire hit on NO-FIRE village
    if (
      dist2D(p.x, p.z, RIDGE_WORLD_LAYOUT.noFireVillage.x, RIDGE_WORLD_LAYOUT.noFireVillage.z) <
        RIDGE_WORLD_LAYOUT.noFireVillage.radius &&
      p.y <= heightAt(p.x, p.z) + 18
    ) {
      state.friendlyFireHits += 1;
      state.hellfireProjectiles.splice(i, 1);
      state.pendingExplosions.push({ x: p.x, y: p.y, z: p.z, radius: 14, big: true });
      return finishRidgeClearance(state, 'friendly_fire_fail');
    }

    let hit = false;
    for (const u of state.units) {
      if (!u.alive) continue;
      const radius = u.kind === 'hq' ? 14 : u.kind === 'fuel_dump' || u.kind === 'pad_aircraft' ? 12 : 9.5;
      if (Math.hypot(p.x - u.position.x, p.y - (u.position.y + 1.8), p.z - u.position.z) <= radius) {
        state.pendingExplosions.push({ x: p.x, y: p.y, z: p.z, radius: 14, big: true });
        applyDamageToUnit(state, u, 88, u.kind === 'hq' || u.kind === 'fuel_dump');
        // Small splash radius
        for (const other of state.units) {
          if (other.id === u.id || !other.alive) continue;
          if (dist2D(other.position.x, other.position.z, p.x, p.z) < 20) {
            applyDamageToUnit(state, other, 28, other.kind === 'hq' || other.kind === 'fuel_dump');
          }
        }
        hit = true;
        break;
      }
    }

    const gy = heightAt(p.x, p.z);
    if (hit || p.y <= gy || p.lifeSec >= p.maxLifeSec) {
      if (!hit && p.y <= gy) {
        state.pendingExplosions.push({ x: p.x, y: gy + 0.5, z: p.z, radius: 10, big: false });
      }
      state.hellfireProjectiles.splice(i, 1);
    }
  }

  // Step tracers
  for (let i = state.tracers.length - 1; i >= 0; i--) {
    const tr = state.tracers[i];
    tr.lifeSec += dt;
    tr.x += tr.vx * dt;
    tr.y += tr.vy * dt;
    tr.z += tr.vz * dt;

    if (tr.fromPlayer) {
      // Friendly fire check for sustained nose gun fire into village
      if (
        dist2D(tr.x, tr.z, RIDGE_WORLD_LAYOUT.noFireVillage.x, RIDGE_WORLD_LAYOUT.noFireVillage.z) <
          RIDGE_WORLD_LAYOUT.noFireVillage.radius &&
        tr.y <= heightAt(tr.x, tr.z) + 12
      ) {
        state.friendlyFireHits += 1;
        state.tracers.splice(i, 1);
        if (state.friendlyFireHits >= 3) {
          return finishRidgeClearance(state, 'friendly_fire_fail');
        }
        state.pendingRadio.push({
          channel: '990 Air Desk',
          textEn: 'CEASE FIRE! You are hitting the protected village!',
          textNy: 'LEKANI KUWOMBERA! Mukugunda mudzi wa anthu!',
          tone: 'alert',
        });
        continue;
      }

      let hit = false;
      for (const u of state.units) {
        if (!u.alive) continue;
        const r = u.kind === 'hq' ? 12 : u.kind === 'fuel_dump' || u.kind === 'pad_aircraft' ? 10 : 7.5;
        if (Math.hypot(tr.x - u.position.x, tr.y - (u.position.y + 1.8), tr.z - u.position.z) <= r) {
          applyDamageToUnit(state, u, 13, u.kind === 'hq' || u.kind === 'fuel_dump');
          hit = true;
          break;
        }
      }
      if (hit) {
        state.tracers.splice(i, 1);
        continue;
      }
    }

    if (tr.lifeSec >= tr.maxLifeSec || tr.y < heightAt(tr.x, tr.z) - 2) {
      state.tracers.splice(i, 1);
    }
  }

  // Hard stop: when all primary objectives are resolved, shift to extraction!
  if (!state.residualFireMode && arePrimaryObjectivesResolved(state)) {
    state.residualFireMode = true;
    state.phase = 'extract';
    state.pendingRadio.push({
      channel: 'Mercy',
      textEn: 'Primary targets done! Residual fire is thin — return to the foothold pad LZ to extract.',
      textNy: 'Zolinga zazikulu zatha! Bwererani ku palo ya LZ kuti mutuluke.',
      tone: 'info',
    });
    state.pendingSfx.push('complete');
  }

  // Extraction completion
  if (state.phase === 'extract') {
    if (
      state.autoExtract &&
      distExtract <= RIDGE_WORLD_LAYOUT.extractCorridorRadius
    ) {
      return finishRidgeClearance(state, resolveExtractOutcome(state));
    }
    if (
      distExtract <= RIDGE_WORLD_LAYOUT.extractLz.radius &&
      (playerGrounded || playerSpeedMs < 14)
    ) {
      return finishRidgeClearance(state, resolveExtractOutcome(state));
    }
  }

  // Abort if player flies far outside the highland basin
  if (distCamp > RIDGE_WORLD_LAYOUT.abortLeashRadius) {
    return finishRidgeClearance(state, state.phase === 'extract' ? resolveExtractOutcome(state) : 'abort');
  }

  return null;
}

export function buildRidgeTelemetry(
  state: RidgeClearanceState,
  playerPos: RidgeVec3,
  playerHeadingRad: number,
): RidgeClearanceTelemetry {
  const objectives = getRidgeObjectives(state);
  const extractDistM = Math.round(
    dist2D(playerPos.x, playerPos.z, RIDGE_WORLD_LAYOUT.extractLz.x, RIDGE_WORLD_LAYOUT.extractLz.z),
  );
  const campDistM = Math.round(
    dist2D(playerPos.x, playerPos.z, RIDGE_WORLD_LAYOUT.campCenter.x, RIDGE_WORLD_LAYOUT.campCenter.z),
  );

  const activeAa = state.units
    .filter((u) => u.alive && u.active && u.isAaThreat)
    .sort((a, b) => b.priority - a.priority);
  const topAa = activeAa[0] ?? null;

  let priorityAaBearingRad: number | null = null;
  let priorityAaDistM: number | null = null;
  if (topAa) {
    const dx = topAa.position.x - playerPos.x;
    const dz = topAa.position.z - playerPos.z;
    priorityAaDistM = Math.round(Math.hypot(dx, dz));
    const worldAngle = Math.atan2(dx, dz);
    priorityAaBearingRad = worldAngle - playerHeadingRad;
  }

  const plane = state.units.find((u) => u.id === 'pad_aircraft');
  const scrambleCountdownSec =
    plane && plane.alive && state.scrambleTriggered && !plane.airborne
      ? Math.max(0, Math.ceil(plane.spoolDurationSec - plane.spoolTimer))
      : null;

  let warningTextEn: string | null = null;
  let warningTextNy: string | null = null;
  if (state.noFireWarning) {
    warningTextEn = 'NO-FIRE ZONE — DO NOT HIT VILLAGE';
    warningTextNy = 'MUDZI WA ANTHU — MUSAWOMBERE';
  } else if (scrambleCountdownSec !== null) {
    warningTextEn = `AIRCRAFT LAUNCHING IN ${scrambleCountdownSec}s`;
    warningTextNy = `NDEGE IKUULUKA MU ${scrambleCountdownSec}s`;
  } else if (state.phase === 'extract') {
    warningTextEn = state.autoExtract
      ? `EXTRACT CORRIDOR — ${extractDistM}m`
      : `LAND AT LZ PAD — ${extractDistM}m`;
    warningTextNy = state.autoExtract
      ? `BWERERANI KU LZ — ${extractDistM}m`
      : `TERANI PA LZ — ${extractDistM}m`;
  }

  return {
    active: state.active,
    phase: state.phase,
    difficulty: state.difficulty,
    wave: state.wave,
    heliHp: Math.round(state.heliHp),
    heliMaxHp: state.heliMaxHp,
    hellfires: state.hellfires,
    maxHellfires: state.maxHellfires,
    gunCooldownPct: Math.round(state.gunHeat),
    gunOverheat: state.gunOverheat,
    flareReady: !state.flareUsed,
    flareActiveSec: Number(state.flareActiveSec.toFixed(1)),
    debtStartMk: state.debtStartMk,
    debtRemainingMk: state.debtRemainingMk,
    elapsedSec: Math.round(state.elapsedSec),
    objectives,
    extractDistM,
    campDistM,
    noFireWarning: state.noFireWarning,
    inEngagementBox: campDistM <= RIDGE_WORLD_LAYOUT.engagementRadius,
    scrambleActive: state.scrambleTriggered,
    scrambleCountdownSec,
    activeAaCount: Math.min(RIDGE_MAX_CONCURRENT_AA, activeAa.length),
    lockedTargetId: state.lockedTargetId,
    priorityAaId: topAa?.id ?? null,
    priorityAaBearingRad,
    priorityAaDistM,
    warningTextEn,
    warningTextNy,
    autoExtract: state.autoExtract,
    outcomeSummary: state.outcomeSummary,
  };
}
