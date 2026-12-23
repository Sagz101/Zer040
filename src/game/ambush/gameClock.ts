/**
 * Pause-aware deterministic GameClock driving the Rural Bandit Ambush tick.
 */

import { AMBUSH_CONFIG } from './ambushConfig';

export class GameClock {
  private elapsedSec = 0;
  private paused = false;
  private hourOfDay: number = AMBUSH_CONFIG.clock.defaultHour;
  private dtLastSec = 0;

  public tick(rawDtSec: number, externalHourOfDay?: number): number {
    if (typeof externalHourOfDay === 'number' && Number.isFinite(externalHourOfDay)) {
      this.hourOfDay = ((externalHourOfDay % 24) + 24) % 24;
    }
    if (this.paused || !Number.isFinite(rawDtSec) || rawDtSec <= 0) {
      this.dtLastSec = 0;
      return 0;
    }
    const clamped = Math.min(AMBUSH_CONFIG.clock.maxDtSec, rawDtSec);
    this.dtLastSec = clamped;
    this.elapsedSec += clamped;
    return clamped;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getElapsedSec(): number {
    return this.elapsedSec;
  }

  public getLastDtSec(): number {
    return this.dtLastSec;
  }

  public setHourOfDay(hour: number): void {
    if (!Number.isFinite(hour)) return;
    this.hourOfDay = ((hour % 24) + 24) % 24;
  }

  public getHourOfDay(): number {
    return this.hourOfDay;
  }

  public isNight(): boolean {
    const h = this.hourOfDay;
    return h >= AMBUSH_CONFIG.clock.nightStartHour || h < AMBUSH_CONFIG.clock.nightEndHour;
  }

  public reset(elapsedSec = 0, hourOfDay: number = AMBUSH_CONFIG.clock.defaultHour): void {
    this.elapsedSec = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
    this.dtLastSec = 0;
    this.paused = false;
    this.setHourOfDay(hourOfDay);
  }

  public init(): void {}

  public update(dtSec: number): number {
    return this.tick(dtSec);
  }

  public dispose(): void {}

  public serialize(): { elapsedSec: number; hourOfDay: number; paused: boolean } {
    return {
      elapsedSec: this.elapsedSec,
      hourOfDay: this.hourOfDay,
      paused: this.paused,
    };
  }

  public deserialize(data?: { elapsedSec?: number; hourOfDay?: number; paused?: boolean } | null): void {
    if (!data) return;
    this.reset(data.elapsedSec ?? 0, data.hourOfDay ?? AMBUSH_CONFIG.clock.defaultHour);
    this.paused = Boolean(data.paused);
  }
}
