'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { assess, compare, weights, normalizeSize } = require('../assets/wardrobe-suitability.js');
const { build } = require('../assets/proportion-profile.js');

const pants = {
  category: 'bottoms',
  fit: 'regular',
  color: 'black',
  sourceVerified: true,
  sizes: ['M', 'L']
};

test('reviewed retailer size names match their letter labels without changing numeric sizes', () => {
  for (const [name, expected] of [['Small','s'],['Medium','m'],['Large','l'],['X-Large','xl'],
    ['2X-Large','xxl'],['2XL','xxl'],['XXL','xxl'],['3X-Large','xxxl'],['3XL','xxxl'],
    ['4X-Large','xxxxl'],['4XL','xxxxl'],['95','95'],['Free(95~105)','free(95~105)']]) {
    assert.equal(normalizeSize(name), expected, name);
  }
  const product={...pants,sizes:['2X-Large'],offerSize:'2X-Large'};
  assert.equal(assess(product,{conditions:{size:'2XL'}}).excluded,null);
  assert.equal(assess(product,{conditions:{size:'XL'}}).excluded,'size_unavailable');
});

function garmentChart(rows = [{ size: 'M', waist: 78, hips: 90 }]) {
  return { kind: 'garment', unit: 'cm', circumferenceFields: ['waist', 'hips'], rows };
}

test('the ranking applies the five requested weights to documented states only', () => {
  assert.deepEqual(weights, { comfort: 35, harmony: 35, size: 15, preference: 10, season: 5 });
  const evidence = assess({
    ...pants, fit: 'wide', stretch: 'moderate', styles: ['classic'], seasons: ['autumn'], sizeChart: garmentChart()
  }, {
    conditions: { season: 'autumn' },
    profile: build({ shoulderHipRatio: 1.36, legTorsoRatio: 1.33 }),
    preferences: { style: 'classic', size: 'M', measurements: { waist: 72, hips: 86 } }
  });
  assert.equal(evidence.points, 100);
  assert.equal(evidence.coverage, 100);
  assert.equal(evidence.excluded, null);
  for (const factor of Object.values(evidence.factors)) assert.equal(factor.state, 'supported');
});

test('missing evidence stays unknown and material composition alone does not imply comfort', () => {
  const assessment = assess({ ...pants, material: '100% cotton' }, {
    preferences: { comfort: 'breathable', size: 'M', measurements: { waist: 76, hips: 94 } }
  });
  assert.equal(assessment.points, null);
  assert.equal(assessment.coverage, 0);
  assert.equal(assessment.factors.comfort.state, 'unknown');
  assert.equal(assessment.factors.size.state, 'unknown');
  assert.ok(assessment.checks.includes('listed_size_check'));
  assert.ok(assessment.checks.includes('breathability_unconfirmed'));
});

test('dimensionless body profile and local preferences independently change candidate order', () => {
  const wide = { ...pants, fit: 'wide', breathability: 'low', styles: ['casual'] };
  const straight = { ...pants, fit: 'straight', breathability: 'high', styles: ['classic'] };
  const broadShoulders = build({ shoulderHipRatio: 1.36, legTorsoRatio: 1.33 });
  const longLegs = build({ shoulderHipRatio: .88, legTorsoRatio: 2 });
  assert.ok(compare(assess(wide, { profile: broadShoulders }), assess(straight, { profile: broadShoulders })) < 0);
  assert.ok(compare(assess(straight, { profile: longLegs }), assess(wide, { profile: longLegs })) < 0);
  const active = { profile: broadShoulders, preferences: { comfort: 'breathable', style: 'classic' } };
  assert.equal(assess(wide, active).excluded, 'comfort_risk');
  assert.equal(assess(straight, active).factors.preference.state, 'supported');
  assert.ok(compare(assess(straight, active), assess(wide, active)) < 0);
});

test('a rigid item is excluded only when the selected circumference and garment size prove a conflict', () => {
  const preferences = { size: 'Ｍ', measurements: { waist: 80, hips: 99 } };
  const sizeChart = garmentChart();
  const rigid = { ...pants, stretch: 'none', sizeChart };
  assert.equal(assess(rigid, { preferences }).excluded, 'rigid_chart_too_small');
  assert.equal(assess(rigid, { preferences: { ...preferences, size: 'XL' } }).excluded, 'size_unavailable');
  const flexible = assess({ ...rigid, stretch: 'high' }, { preferences });
  assert.equal(flexible.excluded, null);
  assert.ok(flexible.checks.includes('garment_smaller_check'));
  const flat = assess({ ...rigid, sizeChart: { ...sizeChart, circumferenceFields: undefined } }, { preferences });
  assert.equal(flat.excluded, null);
  assert.equal(flat.factors.size.state, 'unknown');
  assert.ok(flat.checks.includes('chart_circumference_unconfirmed'));
  const bodyChart = assess({ ...rigid, sizeChart: { ...sizeChart, kind: 'body' } }, { preferences });
  assert.equal(bodyChart.excluded, null);
  assert.ok(bodyChart.checks.includes('body_chart_range_unconfirmed'));
  const sizeNotSelected = assess(rigid, { preferences: { measurements: preferences.measurements } });
  assert.equal(sizeNotSelected.excluded, null, 'missing chart for another available size is not a known conflict');
});

test('explicit search size and style take precedence over earlier preferences', () => {
  const product = { ...pants, offerSize: 'M', styles: ['classic'] };
  const preferences = { size: 'L', style: 'casual' };
  const result = assess(product, { conditions: { size: 'M', style: 'classic' }, preferences });
  assert.equal(result.excluded, null);
  assert.ok(result.checks.includes('listed_size_check'));
  assert.deepEqual(result.factors.preference.reasons, ['preferred_style']);
  assert.equal(assess(product, { preferences }).excluded, 'size_unavailable');
});
