import assert from 'node:assert/strict';
import { getCapitalIntersectionLayout } from '../src/game/capitalIntersectionLayout';

const layout = getCapitalIntersectionLayout(0, 260);
assert.equal(layout.zebraCrossings.length, 24, 'four arms must each have six zebra bars');
assert.equal(layout.stopBars.length, 4, 'each approach must have a stop bar');
assert.equal(layout.keepClearLines.length, 4, 'the junction keep-clear box must be closed on four sides');
assert.equal(layout.arrows.length, 10, 'all four approaches must receive lane-direction arrows');
assert.equal(layout.tactilePads.length, 4, 'each pedestrian approach must have tactile paving');

for (const marking of [...layout.zebraCrossings, ...layout.stopBars, ...layout.keepClearLines, ...layout.tactilePads]) {
  assert.ok(Math.abs(marking.x) < 40, 'junction markings must stay within the intersection width');
  assert.ok(Math.abs(marking.z - 260) < 40, 'junction markings must be positioned around world Z=260, not the world origin');
}
for (const arrow of layout.arrows) {
  assert.ok(Math.abs(arrow.x) < 40 && Math.abs(arrow.z - 260) < 40,
    'direction arrows must remain on a junction approach');
  assert.ok(Number.isFinite(arrow.heading), 'direction arrow headings must be finite');
}

const shifted = getCapitalIntersectionLayout(100, -50);
assert.ok(shifted.zebraCrossings.every((mark) => Math.abs(mark.x - 100) < 24 && Math.abs(mark.z + 50) < 24),
  'intersection layout must remain correctly centred when placed away from the origin');
console.log('ZERO40 Capital Centre intersection layout checks passed.');
