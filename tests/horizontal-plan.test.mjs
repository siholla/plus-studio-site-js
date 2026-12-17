import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../src/modules/horizontal-scroll.js';

test('3 panels: holds and moves add up like the original timeline', () => {
  const p = buildPlan(3, 2000); // 2 moves of 1000px
  // 700 entry + 1000 move + 250 hold + 1000 move + 450 end
  assert.equal(p.total, 3400);
});

test('x stays put during holds and lands exactly on each panel', () => {
  const p = buildPlan(3, 2000);
  assert.equal(p.xAt(0), 0);
  assert.equal(p.xAt(699), 0); // entry hold
  assert.equal(p.xAt(1700), -1000); // end of move 1
  assert.equal(p.xAt(1800), -1000); // hold between panels
  assert.equal(p.xAt(2950), -2000); // end of move 2
  assert.equal(p.xAt(99999), -2000); // past the end
});

test('x is monotonic (never jumps backwards while scrolling forward)', () => {
  const p = buildPlan(4, 3000);
  let prev = 0;
  for (let o = 0; o <= p.total; o += 7) {
    const x = p.xAt(o);
    assert.ok(x <= prev + 1e-9, `x went back at offset ${o}`);
    prev = x;
  }
});

test('resize mid-animation: the same offset gives a position on the new track', () => {
  const before = buildPlan(3, 2000);
  const after = buildPlan(3, 1200); // window got narrower
  const offset = 1200; // half-way through move 1 on the old plan
  assert.ok(before.xAt(offset) < 0);
  const x = after.xAt(offset);
  assert.ok(x <= 0 && x >= -1200, 'position stays inside the new track');
});

test('panel events fire at 25% of each move', () => {
  const p = buildPlan(3, 2000);
  assert.deepEqual(
    p.events.map((e) => e.at),
    [1, 700 + 250, 700 + 1000 + 250 + 250]
  );
});

test('no overflow (very wide screen): no movement, no NaN', () => {
  const p = buildPlan(3, 0);
  for (const o of [0, 500, 1000, p.total]) assert.equal(p.xAt(o), 0);
});
