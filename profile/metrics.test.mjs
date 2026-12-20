import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { languageShares, streaks } from './metrics.mjs';

const empty = { count: 0, start: null, end: null };
const day = (date, count = 1) => ({ date, count });

test('empty calendars and inactive years have no streak dates', () => {
  for (const calendar of [[], [day('2025-01-01', 0)]]) {
    assert.deepEqual(streaks(calendar), { total: 0, current: empty, longest: empty });
  }
});

test('streaks span leap days, stop at gaps, and count days rather than events', () => {
  const days = [
    day('2024-03-01', 8), day('2024-02-28'), day('2024-02-29'),
    day('2024-03-04'), day('2024-03-05', 0),
  ];
  const longest = { count: 3, start: '2024-02-28', end: '2024-03-01' };
  assert.deepEqual(streaks(days), {
    total: 11, longest, current: { count: 1, start: '2024-03-04', end: '2024-03-04' },
  });
  assert.deepEqual(streaks([...days, day('2024-03-06', 0)]), { total: 11, longest, current: empty });
});

test('language rounding is stable and small languages share an Other cell group', () => {
  assert.deepEqual(languageShares({ CSS: 0 }), []);
  assert.deepEqual(languageShares({ C: 1, B: 1, A: 1 }), [
    { name: 'A', percent: 34 }, { name: 'B', percent: 33 }, { name: 'C', percent: 33 },
  ]);
  assert.deepEqual(languageShares({ JS: 70, CSS: 20, Go: 6, Ruby: 4 }, 3), [
    { name: 'JS', percent: 70 }, { name: 'CSS', percent: 20 }, { name: 'Other', percent: 10 },
  ]);
  assert.deepEqual(languageShares({ CSS: 1, JS: 999 }), [{ name: 'JS', percent: 100 }]);
});

test('sample covers a full contiguous year and fills the 100-cell grid', async () => {
  const sample = JSON.parse(await readFile(new URL('./sample.json', import.meta.url), 'utf8'));
  assert.equal(sample.days.length, 365);
  sample.days.forEach(({ date, level, count }, i) => {
    assert.equal(Date.parse(date), Date.UTC(2025, 0, 1 + i));
    assert.ok(Number.isInteger(level) && level >= 0 && level <= 4);
    assert.equal(level === 0, count === 0);
  });
  assert.equal(languageShares(sample.languages).reduce((sum, s) => sum + s.percent, 0), 100);
});
