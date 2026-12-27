/**
 * Generic object pool — reduces GC spikes for particles, decals, audio voices.
 */

export class ObjectPool<T> {
  private readonly free: T[] = [];
  private readonly factory: () => T;
  private readonly reset: (item: T) => void;
  private readonly maxSize: number;
  private created = 0;

  constructor(factory: () => T, reset: (item: T) => void, initial = 0, maxSize = 256) {
    this.factory = factory;
    this.reset = reset;
    this.maxSize = Math.max(1, maxSize);
    for (let i = 0; i < initial; i++) {
      this.free.push(factory());
      this.created += 1;
    }
  }

  acquire(): T {
    const item = this.free.pop();
    if (item) return item;
    this.created += 1;
    return this.factory();
  }

  release(item: T): void {
    this.reset(item);
    if (this.free.length < this.maxSize) this.free.push(item);
  }

  get stats() {
    return { created: this.created, free: this.free.length };
  }
}
