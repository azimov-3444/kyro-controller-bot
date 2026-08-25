import { test } from 'node:test';
import assert from 'node:assert';
import { parseDuration } from '../src/utils/durationParser.js';

test('parseDuration - valid durations', () => {
  assert.deepStrictEqual(parseDuration('10m'), { ms: 600000, seconds: 600, humanReadable: '10 minutes' });
  assert.deepStrictEqual(parseDuration('1m'), { ms: 60000, seconds: 60, humanReadable: '1 minute' });
  assert.deepStrictEqual(parseDuration('1h'), { ms: 3600000, seconds: 3600, humanReadable: '1 hour' });
  assert.deepStrictEqual(parseDuration('2h'), { ms: 7200000, seconds: 7200, humanReadable: '2 hours' });
  assert.deepStrictEqual(parseDuration('2d'), { ms: 172800000, seconds: 172800, humanReadable: '2 days' });
  assert.deepStrictEqual(parseDuration(' 10m '), { ms: 600000, seconds: 600, humanReadable: '10 minutes' });
});

test('parseDuration - invalid durations', () => {
  assert.strictEqual(parseDuration('10x'), null);
  assert.strictEqual(parseDuration('abc'), null);
  assert.strictEqual(parseDuration('-5m'), null);
  assert.strictEqual(parseDuration('0m'), null);
  assert.strictEqual(parseDuration(''), null);
  assert.strictEqual(parseDuration(null), null);
});
