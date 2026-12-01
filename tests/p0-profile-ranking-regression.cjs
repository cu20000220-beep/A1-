'use strict';
// Synthetic records for a regression only; never published as catalog data.
const test = require('node:test');
const assert = require('node:assert/strict');
const Discovery = require('../assets/product-discovery.js');
const Query = require('../assets/shopping-query.js');
const Profile = require('../assets/proportion-profile.js');

const now = Date.parse('2026-11-17T12:00:00Z');
function product(id, fit, feature, number) {
  const productUrl = 'https://www.musinsa.com/products/' + number;
  return {
    id, fit, name: 'Private regression fixture', brand: 'TEST',
    retailerName: '무신사', type: 'slacks', category: 'bottoms',
    color: 'black', gender: 'men', price: 40000, currency: 'KRW',
    priceKind: 'page-observation', priceNote: 'Synthetic price, not a quote.',
    sizes: ['M', 'L'], productUrl, sourceUrl: productUrl,
    checkedAt: now - 60000, stock: 'unknown', imageUrl: null,
    imageRights: 'unverified', fittingRights: 'unverified',
    sourceNote: 'Synthetic regression observation only.',
    observedFeatures: [feature]
  };
}
const wide = product('TEST-WIDE', 'wide', '와이드', 123456);
const straight = product('TEST-STRAIGHT', 'straight', '일자핏', 123457);
const snapshot = { version: 1, observedAt: now, products: [straight, wide] };
const a = Profile.build({ shoulderHipRatio: 1.36, legTorsoRatio: 1.33 });
const b = Profile.build({ shoulderHipRatio: .88, legTorsoRatio: 2 });
const query = '남성 검정 슬랙스 5만원 이하';

test('same observation set and query change ordering and evidence with local profile', () => {
  const before = JSON.stringify(snapshot);
  const first = Discovery.search(snapshot, query, { now, profile: a });
  const second = Discovery.search(snapshot, query, { now, profile: b });
  assert.deepEqual(first.candidates.map(x => x.product.id), [wide.id, straight.id]);
  assert.deepEqual(second.candidates.map(x => x.product.id), [straight.id, wide.id]);
  assert.ok(first.candidates[0].proportionReasons.some(r => r.feature === 'wide_fit'));
  assert.ok(second.candidates[0].proportionReasons.some(r => r.feature === 'straight_line'));
  assert.equal(first.candidates[0].product.productUrl, wide.productUrl);
  assert.equal(second.candidates[0].product.productUrl, straight.productUrl);
  for (const result of [first, second]) {
    for (const candidate of result.candidates) {
      assert.equal(candidate.canFit, false);
      assert.notEqual(candidate.product.sourceVerified, true);
      assert.ok(candidate.warnings.includes('image_rights_unverified'));
      assert.ok(candidate.warnings.includes('fitting_unavailable'));
    }
    assert.doesNotMatch(JSON.stringify(result), /1\.36|1\.33|0\.88|legTorsoRatio|shoulderHipRatio/);
  }
  assert.equal(JSON.stringify(snapshot), before);
});

test('explicit fit selection takes precedence over profile suggestions without changing item identity', () => {
  const conditions = { ...Query.parse(query), fit: 'straight' };
  const result = Discovery.search(snapshot, conditions, { now, profile: a });
  assert.deepEqual(result.candidates.map(x => x.product.id), [straight.id]);
  assert.equal(result.candidates[0].product.productUrl, straight.productUrl);
  assert.equal(result.excluded.find(x => x.product.id === wide.id).reason, 'fit_mismatch');
  assert.equal(result.candidates[0].canFit, false);
});
