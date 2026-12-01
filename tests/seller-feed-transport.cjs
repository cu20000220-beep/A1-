'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { collectSellerFeed } = require('../scripts/lib/seller-feed-transport.cjs');
const { compileCatalog, sha } = require('../scripts/lib/product-catalog.cjs');
const { run } = require('../scripts/sync-seller-feed.cjs');
const operator = require('../catalog/operator-collection-policy.json');

const now = Date.parse('2027-01-05T12:00:00Z');
const observed = '2027-01-05T11:00:00Z';
const endpoint = 'https://seller.example/catalog';
const mapping = { id: 'sku', name: 'name', price: 'amount', imageUrl: 'photo', purchaseUrl: 'url' };
const defaults = { brand: 'PRIVATE', retailer: 'PRIVATE SELLER', category: 'tops', gender: 'unisex', color: null, currency: 'KRW', sizes: [], lastChecked: observed };
const receipt = url => ({ endpoint: url, accessApproved: true, storageApproved: true, evidenceRef: 'Private supplier fixture', validUntil: null, revokedAt: null });
const config = { version: 1, format: 'mapped-json', endpoint,
  adapter: { kind: 'official-api', approvalId: 'private-feed', sourceUrl: endpoint, mapping, defaults }, collectionGrant: receipt(endpoint) };
const offer = (sku, amount = null) => ({ sku, amount, name: 'TEST ' + sku, photo: `https://images.seller.example/${sku}.png`, url: `https://seller.example/products/${sku}?variant=${sku}` });

function response(url, body, { status = 200, count, type = 'application/json', headers = {} } = {}) {
  const out = new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status, headers: { 'content-type': type, ...(count === undefined ? {} : { 'x-wp-totalpages': String(count) }), ...headers }
  });
  Object.defineProperty(out, 'url', { value: url });
  return out;
}

test('reads bounded seller pages, deduplicates exact listings, and keeps unknown price and inventory', async () => {
  const calls = [];
  const opts = { ...config, pagination: { countHeader: 'x-wp-totalpages', maxPages: 3 } };
  const result = await collectSellerFeed(opts, operator, { now, fetchImpl(url, request) {
    calls.push(url);
    assert.equal(request.method, 'GET');
    assert.equal(request.redirect, 'error');
    assert.equal(request.credentials, 'omit');
    assert.equal(request.headers.Authorization, undefined);
    return response(url, { items: url.endsWith('page=1') ? [offer('A', '49000')] : [offer('A', '49000'), offer('B')] }, { count: 2 });
  } });
  assert.deepEqual(calls, [endpoint + '?page=1', endpoint + '?page=2']);
  assert.equal(result.pagesRead, 2);
  assert.equal(result.collectionStartedAt, '2027-01-05T12:00:00.000Z');
  assert.deepEqual(result.pageDigests, [sha(JSON.stringify({ items: [offer('A', '49000')] })), sha(JSON.stringify({ items: [offer('A', '49000'), offer('B')] }))]);
  assert.equal(result.registeredProducts, 0);
  assert.equal(result.candidates.products[0].purchaseUrl, 'https://seller.example/products/A?variant=A');
  assert.equal(result.candidates.products[0].price, 49000);
  assert.equal(result.candidates.products[1].price, null);
  assert.equal(result.candidates.products[1].stock, 'unknown');
  assert.equal(result.candidates.products[1].lastChecked, observed);
  assert.ok(result.candidates.products.every(product => product.permissionChecked === false && !product.sourceVerified));
});

test('standing operator permission cannot substitute for expired, revoked, or different supplier access', async () => {
  const fetchImpl = () => assert.fail('must validate both grants before contacting the supplier');
  for (const change of [{ revokedAt: observed }, { validUntil: observed }, { endpoint: 'https://other.example/catalog' }, { storageApproved: false }]) {
    await assert.rejects(collectSellerFeed({ ...config, collectionGrant: { ...config.collectionGrant, ...change } }, operator, { now, fetchImpl }), /supplier_collection_not_allowed/);
  }
  await assert.rejects(collectSellerFeed(config, { ...operator, revokedAt: observed }, { now, fetchImpl }), /operator_collection_not_allowed/);
  for (const url of ['http://seller.example/products', 'https://seller.example/catalog?token=secret', 'https://127.0.0.1/catalog', 'https://seller.local/catalog', 'https://account@seller.example/']) {
    await assert.rejects(collectSellerFeed({ ...config, endpoint: url, collectionGrant: receipt(url) }, operator, { now, fetchImpl }), /invalid_feed_endpoint/);
  }
});

test('rejects redirects, multi-page inconsistencies, and conflicting product variants', async () => {
  await assert.rejects(collectSellerFeed(config, operator, { now, fetchImpl: () => response('https://outside.example/catalog', { items: [] }) }), /feed_endpoint_changed/);
  const opts = { ...config, pagination: { countHeader: 'x-wp-totalpages', maxPages: 3 } };
  for (const [counts, secondPrice, code] of [
    [[2, 3], null, /feed_page_count_changed/], [[2, 2], '53000', /conflicting_feed_product/], [[4], null, /invalid_feed_page_count/],
    [[undefined], null, /feed_page_count_missing/]
  ]) {
    let calls = 0;
    await assert.rejects(collectSellerFeed(opts, operator, { now, fetchImpl(url) {
      const index = calls++;
      return response(url, { items: [offer('A', index ? secondPrice : null)] }, { count: counts[index] });
    } }), code);
    assert.equal(calls, counts.length);
  }
});

test('retries a transient seller response once and rejects image errors, throttling, and oversized pages', async () => {
  let calls = 0;
  await assert.rejects(collectSellerFeed(config, operator, { now, fetchImpl(url) {
    calls++;
    return response(url, 'unavailable', { status: 503 });
  } }), /supplier_http_503/);
  assert.equal(calls, 2);
  for (const status of [403, 404, 429]) {
    calls = 0;
    await assert.rejects(collectSellerFeed(config, operator, { now, fetchImpl(url) {
      calls++;
      return response(url, 'bad', { status });
    } }), new RegExp('supplier_http_' + status));
    assert.equal(calls, 1);
  }
  await assert.rejects(collectSellerFeed(config, operator, { now, fetchImpl: url => response(url, 'image', { type: 'image/png' }) }), /invalid_feed_content_type/);
  await assert.rejects(collectSellerFeed(config, operator, { now, fetchImpl: url => response(url, ' '.repeat(1024 * 1024 + 1)) }), /feed_page_size_invalid/);
});

test('limits body reading to the request timeout', async () => {
  await assert.rejects(collectSellerFeed(config, operator, { now, timeout: 20, fetchImpl(url, { signal }) {
    const body = new ReadableStream({ start(controller) { signal.addEventListener('abort', () => controller.error(new Error('timed out'))); } });
    const result = new Response(body, { headers: { 'content-type': 'application/json' } });
    Object.defineProperty(result, 'url', { value: url });
    return result;
  } }), /feed_request_timeout/);
});

test('Woo Store API preserves currency precision and omits parent variations without an exact match', async () => {
  const url = 'https://seller.example/wp-json/wc/store/v1/products?per_page=25';
  const connection = { version: 1, format: 'woo-store-api', endpoint: url, collectionGrant: receipt(url),
    pagination: { countHeader: 'x-wp-totalpages', maxPages: 8 }, adapter: {
      ...config.adapter, sourceUrl: url,
      mapping: { id: 'verifiedListingId', name: 'name', price: 'verifiedPrice', currency: 'verifiedCurrency', imageUrl: 'images.0.src', purchaseUrl: 'permalink' },
      defaults: Object.fromEntries(Object.entries(defaults).filter(([key]) => key !== 'currency'))
    } };
  const simple = (id, amount, currency = 'USD', minor = 2) => ({ id, type: 'simple', name: 'TEST ' + id, images: [{ src: 'https://images.seller.example/top.png' }],
    permalink: 'https://seller.example/product/top-' + id, prices: { price: amount, currency_code: currency, currency_minor_unit: minor } });
  const result = await collectSellerFeed(connection, operator, { now, fetchImpl: request => response(request, [
    simple(1, '4899'), simple(2, '49900', 'KRW', 0), { id: 3, type: 'variable' }
  ], { count: 1 }) });
  assert.equal(result.omittedCount, 1);
  assert.deepEqual(result.candidates.products.map(p => [p.id, p.price, p.currency]), [['private-feed:1', 48.99, 'USD'], ['private-feed:2', 49900, 'KRW']]);
  await assert.rejects(collectSellerFeed(connection, operator, { now, fetchImpl: request => response(request, [simple(2, '49900', 'KRW')], { count: 1 }) }), /invalid_woo_store_price/);
});

test('canonical seller CSV works through the same private candidate pipeline', async () => {
  const csv = [
    'id,name,brand,category,color,gender,price,currency,sizes,imageUrl,retailer,purchaseUrl,lastChecked',
    'CSV-1,TEST CSV,PRIVATE,tops,,unisex,52000,KRW,[],https://images.seller.example/top.png,PRIVATE SELLER,https://seller.example/products/csv,2027-01-05T11:00:00Z'
  ].join('\n');
  const connection = { ...config, format: 'canonical-csv', adapter: { kind: 'seller-file', approvalId: 'csv-seller', sourceUrl: endpoint } };
  const result = await collectSellerFeed(connection, operator, { now, fetchImpl: url => response(url, csv, { type: 'text/csv' }) });
  assert.equal(result.candidates.products[0].id, 'CSV-1');
  assert.equal(result.candidates.products[0].price, 52000);
  assert.equal(result.candidates.products[0].permissionChecked, false);
});

test('writes fresh private snapshots without removed listings; the importer still verifies an independent hash and grant', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'private-seller-feed-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'connection.json'), first = path.join(directory, 'first.json'), refreshed = path.join(directory, 'refreshed.json');
  const reviewed = { ...config, adapter: { ...config.adapter, defaults: { ...defaults, permissionChecked: true } } };
  fs.writeFileSync(file, JSON.stringify(reviewed), { mode: 0o600 });
  const invoke = (output, fetchImpl) => run(['--config', file, '--output', output], { now, fetchImpl });
  await invoke(first, url => response(url, [offer('A', '30000'), offer('B')]));
  const refreshReport = await invoke(refreshed, url => response(url, [offer('A', '32000')]));
  const bytes = fs.readFileSync(refreshed), snapshot = JSON.parse(bytes);
  assert.equal(refreshReport.candidateFileSha256, sha(bytes));
  assert.deepEqual(JSON.parse(fs.readFileSync(first)).products.map(product => product.id), ['A', 'B']);
  assert.deepEqual(snapshot.products.map(product => product.id), ['A']);
  assert.equal(fs.statSync(refreshed).mode & 0o777, 0o600);
  const noFetch = () => assert.fail('must reject an unsafe write destination before the request');
  await assert.rejects(invoke(first, noFetch), /candidate_output_must_be_new/);
  await assert.rejects(invoke(path.join(__dirname, 'fixture-must-stay-private.json'), noFetch), /private_output_required/);
  await assert.rejects(invoke(path.join(directory, 'malformed.json'), url => response(url, 'broken JSON')), SyntaxError);
  assert.equal(fs.existsSync(path.join(directory, 'malformed.json')), false);

  assert.throws(() => compileCatalog(snapshot, { version: 1, sources: [] }, { now, inspect: true }), /permission_missing_or_expired/);
  const proof = { id: 'private-feed', kind: 'official-api', seller: 'PRIVATE SELLER', sourceUrl: endpoint,
    domains: ['seller.example'], imageDomains: ['images.seller.example'], displayApproved: true, rightsConfirmed: true,
    storageApproved: true, storageEvidenceRef: 'Private fixture storage', evidenceRef: 'Private fixture display grant', retentionHours: 24, validUntil: '2027-01-12T12:00:00Z' };
  const manifest = { version: 1, sources: [proof] };
  const review = compileCatalog(snapshot, manifest, { now, inspect: true });
  proof.inputSha256 = sha(bytes);
  proof.productsSha256 = review.digests['private-feed'];
  const approved = compileCatalog(snapshot, manifest, { now, inputSha256: sha(bytes) }).snapshot;
  assert.equal(approved.products[0].productUrl, snapshot.products[0].purchaseUrl);
  assert.equal(approved.products[0].imageUrl, snapshot.products[0].imageUrl);
  assert.throws(() => compileCatalog(snapshot, manifest, { now, inputSha256: sha('different file') }), /reviewed_file_hash_mismatch/);
});

test('checks the seller-declared total across all pages without accepting repeated or missing listings', async () => {
  const opts = { ...config, pagination: { countHeader: 'x-wp-totalpages', totalHeader: 'x-wp-total', maxPages: 3 } };
  const collect = async (pages) => {
    let calls = 0;
    return collectSellerFeed(opts, operator, { now, fetchImpl(url) {
      const { rows, count = pages.length, total } = pages[calls++];
      return response(url, { items: rows }, { count, headers: total === undefined ? {} : { 'x-wp-total': String(total) } });
    } });
  };
  const result = await collect([{ rows: [offer('A')], total: 2 }, { rows: [offer('B')], total: 2 }]);
  assert.equal(result.candidateCount, 2);
  assert.equal(result.reportedTotal, 2);
  assert.equal(result.listingCountMatched, true);
  const empty = await collect([{ rows: [], count: 0, total: 0 }]);
  assert.equal(empty.candidateCount, 0);
  assert.equal(empty.listingCountMatched, true);
  await assert.rejects(collect([{ rows: [offer('A')], total: 3 }, { rows: [offer('B')], total: 3 }]), /feed_listing_count_mismatch/);
  await assert.rejects(collect([{ rows: [offer('A')], total: 1 }, { rows: [offer('B')], total: 1 }]), /feed_listing_count_mismatch/);
  await assert.rejects(collect([{ rows: [offer('A')], total: 2 }, { rows: [offer('B')], total: 3 }]), /feed_listing_count_changed/);
  await assert.rejects(collect([{ rows: [offer('A')], total: 2 }, { rows: [offer('A')], total: 2 }]), /duplicate_counted_feed_product/);
  await assert.rejects(collect([{ rows: [offer('A')] }]), /feed_listing_count_missing/);
  await assert.rejects(collect([{ rows: [offer('A')], total: 0 }]), /invalid_feed_listing_count/);
  const unchecked = await collectSellerFeed(config, operator, { now, fetchImpl: url => response(url, [offer('A')]) });
  assert.equal(unchecked.reportedTotal, null);
  assert.equal(unchecked.listingCountMatched, false);
});
