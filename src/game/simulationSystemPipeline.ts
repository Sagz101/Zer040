/** A named unit of work advanced by the engine's fixed-step simulation. */
export interface SimulationSystem {
  readonly id: string;
  readonly enabled?: boolean;
  update(dt: number): void;
}

/**
 * Runs registered systems in deterministic registration order.
 * Registration is intended for engine setup; the hot update path allocates nothing.
 */
export class SimulationSystemPipeline {
  private readonly systems: SimulationSystem[] = [];
  private readonly ids = new Set<string>();

  register(system: SimulationSystem): void {
    if (!system.id.trim()) throw new Error('Simulation system id must not be empty');
    if (this.ids.has(system.id)) throw new Error(`Simulation system "${system.id}" is already registered`);
    this.ids.add(system.id);
    this.systems.push(system);
  }

  unregister(id: string): boolean {
    const index = this.systems.findIndex((system) => system.id === id);
    if (index < 0) return false;
    this.systems.splice(index, 1);
    this.ids.delete(id);
    return true;
  }

  update(dt: number): void {
    for (const system of this.systems) {
      if (system.enabled !== false) system.update(dt);
    }
  }

  getSystemIds(): readonly string[] {
    return this.systems.map((system) => system.id);
  }
}
