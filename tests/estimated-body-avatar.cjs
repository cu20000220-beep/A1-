'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const avatar = import('../assets/estimated-body-avatar.js');

test('entered widths override only their regions and preserve observed/default provenance', async () => {
  const { shapeFrom } = await avatar;
  const shape = shapeFrom({
    height: 180,
    outline: { chest: .18, shoulders: .22, hips: .21, calf: .07 },
    corrections: { chest: 42, thigh: 19, waist: 500 }
  });
  assert.equal(shape.height, 180);
  assert.deepEqual(shape.front.chest, { value: 42 / 180, source: 'entered' });
  assert.deepEqual(shape.front.thigh, { value: 19 / 180, source: 'entered' });
  assert.deepEqual(shape.front.shoulders, { value: .22, source: 'front' });
  assert.deepEqual(shape.front.hips, { value: .21, source: 'front' });
  assert.deepEqual(shape.front.calf, { value: .07, source: 'front' });
  assert.equal(shape.front.waist.source, 'estimate');
  assert.deepEqual(shape.side, {});
});

test('a front-only photo supplies lengths without inferring side depth or centimeters', async () => {
  const { shapeFrom } = await avatar;
  const p = (x, y) => ({ x, y, visibility: .95 });
  const points = [p(170, 0), p(70, 0), p(150, 105), p(90, 105), null, null,
    p(150, 330), p(90, 330), p(185, 65), p(55, 65), p(190, 130), p(50, 130)];
  const shape = shapeFrom({ outline: null, points });
  assert.equal(shape.height, null);
  assert.deepEqual(shape.side, {});
  for (const key of ['shoulders', 'torso', 'legs', 'arms']) assert.equal(shape.front[key].source, 'joints');
  assert.equal(shape.front.chest.source, 'estimate');
});

test('accepted side depths come from the independent side outline, with missing regions labeled', async () => {
  const { shapeFrom } = await avatar;
  const shape = shapeFrom({ outline: { chest: .25 }, depth: { chest: .14, waist: .115, hips: .12 } });
  assert.deepEqual(shape.front.chest, { value: .25, source: 'front' });
  assert.deepEqual(shape.side.chest, { value: .14, source: 'side' });
  assert.equal(shape.side.calf.source, 'estimate');
});
