'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

test('local try-on offline guards, original preservation and truthful failure states', () => {
  const script = path.resolve(__dirname, '../scripts/local-tryon/test_local_tryon.py');
  const result = spawnSync(process.env.A1_TEST_PYTHON || 'python3', ['-B', script], {
    encoding: 'utf8', timeout: 60000, maxBuffer: 1024 * 1024
  });
  assert.equal(result.error, undefined, 'Python 3.10+ is required for the local runner checks');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stderr, /Ran 14 tests/);
});
