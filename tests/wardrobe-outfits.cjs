'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const outfits = require('../assets/wardrobe-outfits.js');
const suitability = require('../assets/wardrobe-suitability.js');

const now = Date.UTC(2026, 10, 30);

function listing(id, category, values = {}) {
  return {
    id, category, name: `Test ${id}`, price: 10_000, currency: 'KRW', gender: 'unisex',
    sourceVerified: true, stock: 'in_stock', approvalId: 'private-seller-review',
    checkedAt: now - 1_000, expiresAt: now + 60_000,
    productUrl: `https://approved-test.example/products/${id}`, ...values
  };
}

function rows(products, options = {}) {
  return products.map(product => ({ product, suitability: suitability.assess(product, options) }));
}

const chosen = outfit => outfit.items.map(item => item.product.id);

test('keeps approved options regardless of stock and re-evaluates a locked replacement', () => {
  const products = [
    listing('expired', 'tops', { expiresAt: now }),
    listing('unknown-stock', 'tops', { stock: 'unknown' }),
    listing('no-approval', 'tops', { approvalId: null }),
    listing('homepage-only', 'tops', { productUrl: 'https://approved-test.example/' }),
    listing('ad', 'tops', { commercial: { sponsored: true } }),
    listing('white-top', 'tops', { fit: 'regular', color: 'white', material: 'Cotton 100%', stock: 'unknown' }),
    listing('navy-top', 'tops', { fit: 'regular', color: 'navy', price: 12_000 }),
    listing('khaki-bottom', 'bottoms', { fit: 'wide', color: 'green', material: 'Cotton 100%', price: 29_000, stock: 'out_of_stock',
      productUrl: 'https://second-approved-test.example/items/khaki-wide' }),
    listing('extra', 'accessories')
  ];
  const result = outfits.compose(rows(products), { now });
  assert.equal(result.state, 'ready');
  assert.deepEqual(chosen(result), ['white-top', 'khaki-bottom']);
  assert.deepEqual(result.items.map(item => item.product.price), [10_000, 29_000]);
  assert.equal(result.items[1].product.productUrl, products[7].productUrl);
  assert.equal(result.total, 39_000);
  assert.equal(result.currency, 'KRW');
  assert.ok(result.reasons.includes('balanced_volume'));
  assert.ok(result.reasons.includes('neutral_color_pair'));
  assert.ok(result.reasons.includes('same_listed_material'));
  assert.deepEqual(result.alternatives.tops.map(item => item.product.id), ['unknown-stock', 'navy-top']);

  const updated = outfits.compose(rows(products), { now, locked: { tops: 'navy-top', bottoms: 'khaki-bottom' } });
  assert.deepEqual(chosen(updated), ['navy-top', 'khaki-bottom']);
  assert.equal(updated.total, 41_000);
  assert.ok(!updated.reasons.includes('same_listed_material'));
  assert.equal(outfits.compose(rows(products), { now, locked: { tops: 'no-approval' } }).state, 'invalid_selection');
});

test('different body proportions favor different approved full outfits', () => {
  const products = [
    listing('top', 'tops', { fit: 'regular', color: 'white', mobility: 'free' }),
    listing('wide', 'bottoms', { fit: 'wide', color: 'black', mobility: 'free' }),
    listing('straight', 'bottoms', { fit: 'straight', color: 'black', mobility: 'free' })
  ];
  const first = { shoulderHip: { value: 1.36, basis: 'photo' }, legTorso: { value: 1.4, basis: 'photo' } };
  const second = { shoulderHip: { value: 1.02, basis: 'photo' }, legTorso: { value: 2, basis: 'photo' } };
  assert.deepEqual(chosen(outfits.compose(rows(products, { profile: first }), { now })), ['top', 'wide']);
  assert.deepEqual(chosen(outfits.compose(rows(products, { profile: second }), { now })), ['top', 'straight']);
});

test('the same body can choose a different outfit when style or activity changes', () => {
  const products = [
    listing('top', 'tops', { fit: 'regular', color: 'white', mobility: 'free' }),
    listing('city', 'bottoms', { fit: 'wide', color: 'black', mobility: 'restricted', styles: ['classic'] }),
    listing('active', 'bottoms', { fit: 'wide', color: 'black', mobility: 'free', styles: ['streetwear'] })
  ];
  const profile = { shoulderHip: { value: 1.36, basis: 'photo' } };
  assert.deepEqual(chosen(outfits.compose(rows(products, { profile, preferences: { style: 'classic' } }), { now })), ['top', 'city']);
  assert.deepEqual(chosen(outfits.compose(rows(products, { profile, preferences: { style: 'streetwear' } }), { now })), ['top', 'active']);
  const activity = outfits.compose(rows(products, { profile, preferences: { style: 'classic', comfort: 'active' } }), { now });
  assert.deepEqual(chosen(activity), ['top', 'active']);
  assert.deepEqual(activity.alternatives.bottoms, []);
});

test('enforces the whole budget and reports unknown or mixed-currency totals', () => {
  const top = listing('top', 'tops', { currency: 'USD', price: 10.10 });
  const bottom = listing('bottom', 'bottoms', { currency: 'USD', price: 15.20 });
  const atLimit = outfits.compose(rows([top, bottom]), { now, conditions: { budget: 25.30, currency: 'USD' } });
  assert.equal(atLimit.total, 25.30);
  assert.equal(atLimit.currency, 'USD');
  assert.equal(outfits.compose(rows([top, bottom]), { now, conditions: { budget: 25.29, currency: 'USD' } }).state, 'empty');
  const mixed = [top, { ...bottom, currency: 'EUR' }];
  const differentCurrencies = outfits.compose(rows(mixed), { now });
  assert.equal(differentCurrencies.state, 'ready');
  assert.equal(differentCurrencies.total, null);
  assert.equal(differentCurrencies.currency, null);
  assert.ok(differentCurrencies.reasons.includes('mixed_currency'));
  assert.equal(outfits.compose(rows(mixed), { now, conditions: { budget: 100, currency: 'USD' } }).state, 'empty');
  const missingPrice = outfits.compose(rows([top, { ...bottom, price: null }]), { now });
  assert.equal(missingPrice.total, null);
  assert.ok(missingPrice.reasons.includes('price_unconfirmed'));
});

test('adds a documented seasonal layer and omits unnecessary accessories', () => {
  const chest = cm => ({ kind: 'garment', unit: 'cm', circumferenceFields: ['chest'], rows: [{ size: 'M', chest: cm }] });
  const products = [
    listing('top', 'tops', { fit: 'regular', sizes: ['M'], sizeChart: chest(104), occasions: ['work'], seasons: ['winter'] }),
    listing('bottom', 'bottoms'),
    listing('tight-layer', 'outerwear', { stretch: 'none', fit: 'relaxed', sizes: ['M'], sizeChart: chest(98), seasons: ['winter'] }),
    listing('roomy-layer', 'outerwear', { stretch: 'none', sizes: ['M'], sizeChart: chest(122), seasons: ['winter'] }),
    listing('summer-layer', 'outerwear', { fit: 'relaxed', seasons: ['summer'] }),
    listing('event-accessory', 'accessories', { occasions: ['event'] })
  ];
  const conditions = { season: 'winter', purpose: 'work' };
  const result = outfits.compose(rows(products), { now, conditions });
  assert.deepEqual(chosen(result), ['top', 'bottom', 'roomy-layer']);
  assert.deepEqual(result.alternatives.outerwear, []);
  assert.ok(result.reasons.includes('compatible_layering'));
  assert.ok(result.reasons.includes('seller_season_match'));
  assert.ok(result.reasons.includes('seller_occasion_match'));
  assert.equal(outfits.compose(rows(products), { now, conditions, locked: { outerwear: 'tight-layer' } }).state, 'invalid_selection');
});

test('requires a complete dress outfit or eligible top and bottom', () => {
  const top = listing('top', 'tops');
  const bottom = listing('bottom', 'bottoms');
  const dress = listing('dress', 'dresses');
  assert.equal(outfits.compose(rows([top]), { now }).state, 'empty');
  assert.deepEqual(chosen(outfits.compose(rows([dress, top]), { now })), ['dress']);
  assert.equal(outfits.compose(rows([dress, top, bottom]), { now, locked: { dresses: 'dress', tops: 'top' } }).state, 'invalid_selection');
  assert.equal(outfits.compose([{ product: top }, { product: bottom, suitability: { excluded: 'size_unavailable' } }], { now }).state, 'empty');
});
