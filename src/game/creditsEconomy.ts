/**
 * ZERO40 credits economy.
 *
 * Pure, deterministic logic: no Three.js, no DOM, no Date.now().
 * Every method takes `now` (ms) so it can run on the client, the server,
 * or inside tests with identical results. For multiplayer, run it on the
 * server and send balance/ledger updates to clients.
 */

// ───────────────────────────── Config ─────────────────────────────

export type OffenceType =
  | 'speeding'
  | 'redLight'
  | 'wrongWay'
  | 'reckless'
  | 'vehicleCollision'
  | 'hitPedestrian'
  | 'hitAndRun'
  | 'fleePolice';

export interface OffenceRule {
  /** Base fine in credits. */
  fine: number;
  /** Minimum ms between fines of this type (stops per-frame charging). */
  cooldownMs: number;
}

export interface EconomyConfig {
  startingCredits: number;
  offences: Record<OffenceType, OffenceRule>;
  /** Extra fine per km/h over the limit (speeding only). */
  speedingPerKmhOver: number;
  /** Repeat offences of the same type inside the window cost more. */
  repeatWindowMs: number;
  repeatMultiplierStep: number; // 0.25 => x1.25, x1.5, ...
  repeatMultiplierMax: number; // cap, e.g. 3
  rings: {
    baseValue: number;
    /** Rings collected within this gap keep the streak alive. */
    streakWindowMs: number;
    /** Each streak step adds this fraction to the ring value (0.1 = +10%). */
    streakBonusStep: number;
    streakMax: number;
    /** Extra permanent bonus per N total rings (long-term growth). */
    milestoneEvery: number;
    milestoneBonus: number;
  };
  bandits: {
    baseReward: number; // multiplied by threat level (1..5)
    arrestBonusFraction: number; // extra if police confirm an arrest
    falseReportPenalty: number;
    reportCooldownMs: number;
  };
  plane: {
    /** Payout = stake * payoutMultiplier on a clean escape + landing. */
    payoutMultiplier: number;
    /** If the player has less than this, the stake is raised to it. */
    minimumStake: number;
    /** Landing counts as "safe" only if no police within this radius (m). */
    safeLandingPoliceRadius: number;
    /** Max vertical speed (m/s) for a landing that isn't a crash. */
    maxLandingSinkRate: number;
  };
}

export const DEFAULT_ECONOMY_CONFIG: EconomyConfig = {
  startingCredits: 10_000,
  offences: {
    speeding: { fine: 150, cooldownMs: 5_000 },
    redLight: { fine: 400, cooldownMs: 4_000 },
    wrongWay: { fine: 300, cooldownMs: 6_000 },
    reckless: { fine: 500, cooldownMs: 8_000 },
    vehicleCollision: { fine: 250, cooldownMs: 3_000 },
    hitPedestrian: { fine: 2_000, cooldownMs: 3_000 },
    hitAndRun: { fine: 2_500, cooldownMs: 15_000 },
    fleePolice: { fine: 1_000, cooldownMs: 30_000 },
  },
  speedingPerKmhOver: 12,
  repeatWindowMs: 120_000,
  repeatMultiplierStep: 0.25,
  repeatMultiplierMax: 3,
  rings: {
    baseValue: 100,
    streakWindowMs: 8_000,
    streakBonusStep: 0.1,
    streakMax: 10,
    milestoneEvery: 25,
    milestoneBonus: 500,
  },
  bandits: {
    baseReward: 1_500,
    arrestBonusFraction: 0.5,
    falseReportPenalty: 500,
    reportCooldownMs: 10_000,
  },
  plane: {
    payoutMultiplier: 5,
    minimumStake: 1_000,
    safeLandingPoliceRadius: 800,
    maxLandingSinkRate: 6,
  },
};

// ───────────────────────────── Types ─────────────────────────────

export type LedgerKind =
  | 'start'
  | 'fine'
  | 'ring'
  | 'ringMilestone'
  | 'banditReport'
  | 'banditArrestBonus'
  | 'falseReport'
  | 'planeStake'
  | 'planePayout'
  | 'planeForfeit';

export interface LedgerEntry {
  t: number;
  kind: LedgerKind;
  /** Change to the spendable balance. */
  delta: number;
  reason: string;
  balanceAfter: number;
}

export interface PlaneHeist {
  /** The money taken from the player's balance when the plane was stolen. */
  stake: number;
  startedAt: number;
}

export type PlaneOutcome =
  | { result: 'escaped'; payout: number }
  | { result: 'rejected'; reason: string }
  | { result: 'forfeited'; lost: number };

export interface LandingReport {
  /** True if the aircraft is on the ground and stopped/taxiing. */
  onGround: boolean;
  /** Vertical speed at touchdown in m/s (positive = sinking). */
  sinkRate: number;
  /** Distance in metres to the nearest active police unit (Infinity if none). */
  nearestPoliceDistance: number;
  /** True while the player still has a wanted level / is being pursued. */
  stillWanted: boolean;
  /** Aircraft destroyed or wrecked. */
  destroyed: boolean;
}

export interface EconomySnapshot {
  balance: number;
  heist: PlaneHeist | null;
  totalRings: number;
  ringStreak: number;
  lastRingAt: number;
  lastOffenceAt: Partial<Record<OffenceType, number>>;
  offenceCount: Partial<Record<OffenceType, { n: number; windowStart: number }>>;
  reportedBandits: string[];
  confirmedArrests?: string[];
  lastReportAt: number;
  ledger: LedgerEntry[];
}

type Listener = (entry: LedgerEntry) => void;

// ───────────────────────────── Wallet ─────────────────────────────

export class CreditWallet {
  private cfg: EconomyConfig;
  private s: EconomySnapshot;
  private listeners = new Set<Listener>();
  private static readonly LEDGER_LIMIT = 200;

  constructor(now = 0, cfg: EconomyConfig = DEFAULT_ECONOMY_CONFIG, snapshot?: EconomySnapshot) {
    this.cfg = cfg;
    if (snapshot) {
      const cloned = structuredClone(snapshot);
      cloned.confirmedArrests = Array.isArray(cloned.confirmedArrests) ? cloned.confirmedArrests : [];
      cloned.lastRingAt = Number.isFinite(cloned.lastRingAt) ? cloned.lastRingAt : -Infinity;
      cloned.lastReportAt = Number.isFinite(cloned.lastReportAt) ? cloned.lastReportAt : -Infinity;
      this.s = cloned;
    } else {
      this.s = {
        balance: cfg.startingCredits,
        heist: null,
        totalRings: 0,
        ringStreak: 0,
        lastRingAt: -Infinity,
        lastOffenceAt: {},
        offenceCount: {},
        reportedBandits: [],
        confirmedArrests: [],
        lastReportAt: -Infinity,
        ledger: [],
      };
      this.record(now, 'start', 0, 'Starting credits');
    }
  }

  // ── read-only views ──
  get balance(): number {
    return this.s.balance;
  }
  get heist(): Readonly<PlaneHeist> | null {
    return this.s.heist;
  }
  get ledger(): readonly LedgerEntry[] {
    return this.s.ledger;
  }
  get ringStreak(): number {
    return this.s.ringStreak;
  }
  get totalRings(): number {
    return this.s.totalRings;
  }

  /** Subscribe to every balance change (use it for HUD pop-ups: "-$400 Red light"). */
  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Save-system hook. Add this to your save data and migrate by version. */
  toSnapshot(): EconomySnapshot {
    return structuredClone(this.s);
  }

  // ───────────── 1. Traffic offences ─────────────

  /**
   * Charge a fine. Returns the amount actually charged (0 if the cooldown
   * blocked it or the balance was already empty).
   * @param overLimitKmh only used for 'speeding'.
   */
  commitOffence(type: OffenceType, now: number, overLimitKmh = 0): number {
    const rule = this.cfg.offences[type];
    const last = this.s.lastOffenceAt[type] ?? -Infinity;
    if (now - last < rule.cooldownMs) return 0;
    this.s.lastOffenceAt[type] = now;

    // Escalation for repeat offences inside the window.
    const prev = this.s.offenceCount[type];
    const inWindow = prev && now - prev.windowStart <= this.cfg.repeatWindowMs;
    const n = inWindow ? prev.n + 1 : 1;
    this.s.offenceCount[type] = { n, windowStart: inWindow ? prev.windowStart : now };
    const multiplier = Math.min(
      this.cfg.repeatMultiplierMax,
      1 + (n - 1) * this.cfg.repeatMultiplierStep,
    );

    let fine = rule.fine;
    if (type === 'speeding') fine += Math.max(0, overLimitKmh) * this.cfg.speedingPerKmhOver;
    fine = Math.round(fine * multiplier);

    // Never go negative: you can only lose what you have.
    const charged = Math.min(fine, this.s.balance);
    if (charged > 0) {
      this.record(now, 'fine', -charged, `${type} (x${multiplier.toFixed(2)})`);
    }
    return charged;
  }

  // ───────────── 2. Rings ─────────────

  /** Call once per ring pickup. Returns credits earned. */
  collectRing(now: number): number {
    const r = this.cfg.rings;
    this.s.ringStreak =
      now - this.s.lastRingAt <= r.streakWindowMs ? Math.min(this.s.ringStreak + 1, r.streakMax) : 0;
    this.s.lastRingAt = now;
    this.s.totalRings += 1;

    const value = Math.round(r.baseValue * (1 + this.s.ringStreak * r.streakBonusStep));
    this.record(now, 'ring', value, `Ring (streak ${this.s.ringStreak})`);

    let earned = value;
    if (this.s.totalRings % r.milestoneEvery === 0) {
      this.record(now, 'ringMilestone', r.milestoneBonus, `${this.s.totalRings} rings milestone`);
      earned += r.milestoneBonus;
    }
    return earned;
  }

  // ───────────── 3. Good citizenship ─────────────

  /**
   * Report a bandit to the police.
   * @param banditId  unique id of a real bandit entity (the server should verify it exists/is active)
   * @param threat    1 (petty) .. 5 (armed/dangerous)
   * @param verified  true if the bandit is actually a bandit; false penalises false reports
   */
  reportBandit(banditId: string, threat: number, verified: boolean, now: number): number {
    const b = this.cfg.bandits;
    if (now - this.s.lastReportAt < b.reportCooldownMs) return 0;
    this.s.lastReportAt = now;

    if (!verified) {
      const loss = Math.min(b.falseReportPenalty, this.s.balance);
      if (loss > 0) this.record(now, 'falseReport', -loss, 'False report');
      return -loss;
    }
    if (this.s.reportedBandits.includes(banditId)) return 0; // already paid for this one

    this.s.reportedBandits.push(banditId);
    const reward = Math.round(b.baseReward * clamp(threat, 1, 5));
    this.record(now, 'banditReport', reward, `Reported bandit ${banditId} (threat ${threat})`);
    return reward;
  }

  /** Call when police confirm an arrest of a bandit you reported. */
  confirmArrest(banditId: string, threat: number, now: number): number {
    if (!this.s.reportedBandits.includes(banditId)) return 0;
    this.s.confirmedArrests ??= [];
    if (this.s.confirmedArrests.includes(banditId)) return 0;
    this.s.confirmedArrests.push(banditId);
    const bonus = Math.round(
      this.cfg.bandits.baseReward * clamp(threat, 1, 5) * this.cfg.bandits.arrestBonusFraction,
    );
    this.record(now, 'banditArrestBonus', bonus, `Arrest confirmed ${banditId}`);
    return bonus;
  }

  // ───────────── 4. Plane theft high-stakes gamble ─────────────

  /**
   * Steal a plane: your ENTIRE balance becomes the stake and your wallet drops to 0.
   * Escape and land safely with no police near and you win stake x payoutMultiplier.
   * Get caught, shot down or crash and the stake is gone for good.
   */
  stealPlane(now: number): PlaneHeist | null {
    if (this.s.heist) return null; // already mid-heist
    const p = this.cfg.plane;
    const stake = Math.max(this.s.balance, p.minimumStake);
    const taken = this.s.balance;
    this.s.heist = { stake, startedAt: now };
    if (taken > 0) this.record(now, 'planeStake', -taken, 'Stole a plane: all credits staked');
    return this.s.heist;
  }

  /** Call when the aircraft touches down (or the player ejects/lands). */
  resolveLanding(report: LandingReport, now: number): PlaneOutcome {
    const heist = this.s.heist;
    if (!heist) return { result: 'rejected', reason: 'No active plane heist' };
    const p = this.cfg.plane;

    if (report.destroyed || (report.onGround && report.sinkRate > p.maxLandingSinkRate)) {
      return this.forfeitHeist(now, 'Plane crashed');
    }
    if (!report.onGround) return { result: 'rejected', reason: 'Not landed yet' };
    if (report.stillWanted || report.nearestPoliceDistance < p.safeLandingPoliceRadius) {
      // Landed, but not clear: the heist stays live. Keep moving and lose the police.
      return { result: 'rejected', reason: 'Police nearby or still wanted: lose them first' };
    }

    const payout = Math.round(heist.stake * p.payoutMultiplier);
    this.s.heist = null;
    this.record(now, 'planePayout', payout, `Clean escape (x${p.payoutMultiplier} of ${heist.stake})`);
    return { result: 'escaped', payout };
  }

  /** Call when the player is arrested, killed or the plane is shot down mid-heist. */
  forfeitHeist(now: number, reason = 'Caught'): PlaneOutcome {
    const heist = this.s.heist;
    if (!heist) return { result: 'rejected', reason: 'No active plane heist' };
    this.s.heist = null;
    // Balance was already taken when the plane was stolen, so nothing more to deduct.
    this.record(now, 'planeForfeit', 0, `${reason}: stake of ${heist.stake} lost`);
    return { result: 'forfeited', lost: heist.stake };
  }

  // ───────────── internals ─────────────

  private record(t: number, kind: LedgerKind, delta: number, reason: string): void {
    this.s.balance += delta;
    const entry: LedgerEntry = { t, kind, delta, reason, balanceAfter: this.s.balance };
    this.s.ledger.push(entry);
    if (this.s.ledger.length > CreditWallet.LEDGER_LIMIT) this.s.ledger.shift();
    for (const fn of this.listeners) fn(entry);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
