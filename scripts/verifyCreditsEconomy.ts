import assert from 'node:assert/strict';
import { CreditWallet, DEFAULT_ECONOMY_CONFIG, type LedgerEntry } from '../src/game/creditsEconomy';

let t = 0;
const tick = (ms: number) => (t += ms);

// 1. Start with 10,000
{
  const w = new CreditWallet(t);
  assert.equal(w.balance, 10_000);
}

// 2. Offences cost money, cooldown stops per-frame charging, repeats escalate
{
  const w = new CreditWallet(t);
  const first = w.commitOffence('redLight', tick(1000));
  assert.equal(first, 400);
  assert.equal(w.commitOffence('redLight', tick(100)), 0); // cooldown
  const second = w.commitOffence('redLight', tick(5000));
  assert.equal(second, 500); // x1.25
  assert.equal(w.commitOffence('speeding', tick(1000), 40), 150 + 40 * 12);
  assert.equal(w.balance, 10_000 - 400 - 500 - 630);
}

// 3. Cannot go below zero
{
  const w = new CreditWallet(t);
  w.stealPlane(tick(1000)); // balance -> 0
  assert.equal(w.balance, 0);
  assert.equal(w.commitOffence('hitPedestrian', tick(1000)), 0);
  assert.equal(w.balance, 0);
}

// 4. Rings: streak increases value, milestone bonus
{
  const w = new CreditWallet(t);
  const a = w.collectRing(tick(1000)); // streak 0 => 100
  const b = w.collectRing(tick(1000)); // streak 1 => 110
  const c = w.collectRing(tick(1000)); // streak 2 => 120
  assert.deepEqual([a, b, c], [100, 110, 120]);
  const d = w.collectRing(tick(20_000)); // streak resets
  assert.equal(d, 100);
  for (let i = 0; i < 21; i++) w.collectRing(tick(1000));
  assert.equal(w.totalRings, 25); // milestone fired on the 25th
  assert.ok(w.ledger.some((e) => e.kind === 'ringMilestone'));
}

// 5. Reporting bandits: pays once, scales with threat, false report penalised
{
  const w = new CreditWallet(t);
  assert.equal(w.reportBandit('b1', 3, true, tick(1000)), 4500);
  assert.equal(w.reportBandit('b1', 3, true, tick(20_000)), 0); // no double pay
  assert.equal(w.reportBandit('fake', 1, false, tick(20_000)), -500);
  assert.equal(w.confirmArrest('b1', 3, tick(1000)), 2250);
  assert.equal(w.confirmArrest('b1', 3, tick(1000)), 0); // no duplicate arrest bonus
  assert.equal(w.confirmArrest('unknown', 5, tick(1000)), 0);
}

// 6. Plane: steal -> balance 0 -> clean escape pays 5x stake
{
  const w = new CreditWallet(t);
  w.commitOffence('redLight', tick(1000)); // 9,600
  w.stealPlane(tick(1000));
  assert.equal(w.balance, 0);
  assert.equal(w.stealPlane(tick(1000)), null); // cannot start second heist mid-heist

  // Landed but police close: heist stays live
  const blocked = w.resolveLanding(
    { onGround: true, sinkRate: 2, nearestPoliceDistance: 300, stillWanted: true, destroyed: false },
    tick(60_000),
  );
  assert.equal(blocked.result, 'rejected');
  assert.ok(w.heist);

  const ok = w.resolveLanding(
    { onGround: true, sinkRate: 2, nearestPoliceDistance: Infinity, stillWanted: false, destroyed: false },
    tick(60_000),
  );
  assert.deepEqual(ok, { result: 'escaped', payout: 9_600 * 5 });
  assert.equal(w.balance, 48_000);
  assert.equal(w.heist, null);
}

// 7. Plane: crash or capture forfeits the stake
{
  const w = new CreditWallet(t);
  w.stealPlane(tick(1000));
  const r = w.resolveLanding(
    { onGround: true, sinkRate: 15, nearestPoliceDistance: Infinity, stillWanted: false, destroyed: false },
    tick(1000),
  );
  assert.deepEqual(r, { result: 'forfeited', lost: 10_000 });
  assert.equal(w.balance, 0);

  // Minimum stake when balance is 0
  const minHeist = w.stealPlane(tick(1000));
  assert.equal(minHeist?.stake, DEFAULT_ECONOMY_CONFIG.plane.minimumStake);

  const w2 = new CreditWallet(t);
  w2.stealPlane(tick(1000));
  assert.equal(w2.forfeitHeist(tick(1000), 'Arrested').result, 'forfeited');
  assert.equal(w2.balance, 0);
}

// 8. Save / load round trip, listener unsubscribe, and ledger cap
{
  const w = new CreditWallet(t);
  const events: LedgerEntry[] = [];
  const unsubscribe = w.onChange((e) => events.push(e));
  w.collectRing(tick(1000));
  assert.equal(events.length, 1);
  unsubscribe();
  w.collectRing(tick(1000));
  assert.equal(events.length, 1);

  const copy = new CreditWallet(t, undefined, w.toSnapshot());
  assert.equal(copy.balance, w.balance);
  assert.equal(copy.totalRings, 2);
  for (let i = 0; i < 250; i++) copy.collectRing(tick(1000));
  assert.equal(copy.ledger.length, 200);

  // JSON round-trip with -Infinity timestamps coerced to null must still work safely
  const jsonSnap = JSON.parse(JSON.stringify(new CreditWallet(0).toSnapshot()));
  const fromJson = new CreditWallet(0, undefined, jsonSnap);
  assert.equal(fromJson.reportBandit('j1', 1, true, 0), 1500);
}

console.log('All credit economy tests passed');
