/**
 * Deterministic Seeded PRNG (Mulberry32) with isolated named streams
 * so Director, Agents, Weapons, Police Dispatch, and Telemetry never interfere.
 */

import { AMBUSH_CONFIG } from './ambushConfig';

export class SeededRng {
  private state: number;
  private readonly initialSeed: number;

  constructor(seed: number) {
    const normalized = (seed >>> 0) || 1;
    this.initialSeed = normalized;
    this.state = normalized;
  }

  public next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  public int(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive <= minInclusive) return minInclusive;
    return minInclusive + Math.floor(this.next() * (maxInclusive - minInclusive + 1));
  }

  public chance(probability01: number): boolean {
    if (probability01 <= 0) return false;
    if (probability01 >= 1) return true;
    return this.next() < probability01;
  }

  public pick<T>(items: readonly T[]): T | null {
    if (items.length === 0) return null;
    return items[this.int(0, items.length - 1)];
  }

  public getState(): number {
    return this.state >>> 0;
  }

  public setState(state: number): void {
    this.state = (state >>> 0) || this.initialSeed;
  }

  public reset(seed = this.initialSeed): void {
    this.state = (seed >>> 0) || 1;
  }
}

export interface AmbushRngStreams {
  director: SeededRng;
  agents: SeededRng;
  weapons: SeededRng;
  police: SeededRng;
  telemetry: SeededRng;
}

export function createAmbushRngStreams(baseSeed = 0): AmbushRngStreams {
  const offset = baseSeed >>> 0;
  return {
    director: new SeededRng((AMBUSH_CONFIG.rngSeeds.director ^ offset) >>> 0),
    agents: new SeededRng((AMBUSH_CONFIG.rngSeeds.agents ^ offset) >>> 0),
    weapons: new SeededRng((AMBUSH_CONFIG.rngSeeds.weapons ^ offset) >>> 0),
    police: new SeededRng((AMBUSH_CONFIG.rngSeeds.police ^ offset) >>> 0),
    telemetry: new SeededRng((AMBUSH_CONFIG.rngSeeds.telemetry ^ offset) >>> 0),
  };
}
