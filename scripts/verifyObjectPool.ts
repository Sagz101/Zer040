import assert from 'node:assert/strict';
import { ObjectPool } from '../src/game/objectPool';

interface SampleItem {
  id: number;
  active: boolean;
}

function run() {
  let nextId = 1;
  let resets = 0;

  const pool = new ObjectPool<SampleItem>(
    () => ({ id: nextId++, active: false }),
    (item) => {
      resets += 1;
      item.active = false;
    },
    2,
    3,
  );

  // 1. Pre-warmed initial instances
  assert.deepEqual(pool.stats, { created: 2, free: 2 });

  // 2. Acquire reuses pre-warmed items before calling factory
  const a = pool.acquire();
  const b = pool.acquire();
  a.active = true;
  b.active = true;
  assert.deepEqual(pool.stats, { created: 2, free: 0 });
  assert.notEqual(a, b);

  // 3. Acquire beyond free list allocates new instance
  const c = pool.acquire();
  const d = pool.acquire();
  c.active = true;
  d.active = true;
  assert.deepEqual(pool.stats, { created: 4, free: 0 });

  // 4. Release calls reset and caps retained free items at maxSize
  pool.release(a);
  pool.release(b);
  pool.release(c);
  pool.release(d); // exceeds maxSize=3, still reset, not retained
  assert.equal(resets, 4);
  assert.equal(a.active, false);
  assert.equal(b.active, false);
  assert.equal(c.active, false);
  assert.equal(d.active, false);
  assert.deepEqual(pool.stats, { created: 4, free: 3 });

  // 5. Re-acquire pops reset instances with zero extra allocations
  const reused = pool.acquire();
  assert.equal(reused.active, false);
  assert.deepEqual(pool.stats, { created: 4, free: 2 });

  // 6. maxSize is clamped to at least 1
  const tiny = new ObjectPool<{ v: number }>(() => ({ v: 0 }), (x) => (x.v = 0), 0, 0);
  const t1 = tiny.acquire();
  const t2 = tiny.acquire();
  tiny.release(t1);
  tiny.release(t2);
  assert.deepEqual(tiny.stats, { created: 2, free: 1 });

  console.log('verifyObjectPool: PASS');
}

run();
