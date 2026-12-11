import assert from 'node:assert/strict';
import { test } from 'node:test';

// The scorer fetches character weights on import. Use a local fixture so these tests are offline.
const originalFetch = globalThis.fetch;
const { resolveSpeedInput, runSimulation } = await (async () => {
  globalThis.fetch = async () => Response.json({});
  try {
    return await import('./relicSim');
  } finally {
    globalThis.fetch = originalFetch;
  }
})();

test('displayed speed resolves to a compatible roll, not the truncated score input', () => {
  assert.equal(resolveSpeedInput(2, 1, 'display').value, 2.3);
  assert.deepEqual(resolveSpeedInput(5, 2, 'display'), { value: 5.2, min: 4, max: 5 });
  assert.equal(resolveSpeedInput(2.6, 1, 'display').value, undefined);
  assert.equal(resolveSpeedInput(6, 2, 'display').value, undefined);
});

test('exact speed accepts only attainable totals at the selected roll count', () => {
  assert.deepEqual(resolveSpeedInput(2.6, 1, 'exact'), { value: 2.6, min: 2, max: 2.6 });
  assert.equal(resolveSpeedInput(2.4, 1, 'exact').value, undefined);
  assert.equal(resolveSpeedInput(2.6, 2, 'exact').value, undefined);
  assert.equal(resolveSpeedInput(15.6, 6, 'exact').value, 15.6);
});

test('rerolling 2.6 ties an exact 2.6 but improves a displayed 2 estimated at 2.3', () => {
  const weight = { main: {}, weight: { SpeedDelta: 1 } };
  const originalRandom = Math.random;
  Math.random = () => 0.99; // Force the highest roll (2.6).
  try {
    const exact = resolveSpeedInput(2.6, 1, 'exact').value!;
    const estimate = resolveSpeedInput(2, 1, 'display').value!;
    const simulate = (value: number) =>
      runSimulation([{ type: 'SpeedDelta', count: 1, value }], weight, 0, 1);
    assert.equal(simulate(exact).upRate, 0);
    assert.equal(simulate(estimate).upRate, 1);
  } finally {
    Math.random = originalRandom;
  }
});
