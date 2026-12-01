'use strict';

const { createHash } = require('node:crypto');
const { isIP } = require('node:net');
const { isDeepStrictEqual } = require('node:util');
const { createSourceAdapter } = require('./source-adapters.cjs');
const { assertOperatorCollectionPolicy } = require('../prepare-source-products.cjs');

const PAGE_BYTES = 1024 * 1024;
const SNAPSHOT_BYTES = 4 * PAGE_BYTES;
const MAX_PRODUCTS = 100;
const minorUnits = { KRW: 0, JPY: 0, USD: 2, EUR: 2, GBP: 2 };

class FeedError extends Error {}
const fail = code => { throw new FeedError(code); };

function checkFields(value, fields, code) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !fields.includes(key))) fail(code);
}

function checkedEndpoint(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u0020\u007f]/u.test(value)) fail('invalid_feed_endpoint');
  let url;
  try { url = new URL(value); } catch { fail('invalid_feed_endpoint'); }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash || !url.hostname.includes('.') ||
    url.hostname.endsWith('.') || isIP(url.hostname) || /\.(?:localhost|local|internal)$/i.test(url.hostname) ||
    [...url.searchParams.keys()].some(key => /redirect|return|url|callback|token|secret|key|email|session|auth|signature/i.test(key))) fail('invalid_feed_endpoint');
  return url;
}

function validateConnection(config, now) {
  checkFields(config, ['version', 'format', 'endpoint', 'pagination', 'adapter', 'collectionGrant'], 'invalid_feed_connection');
  if (config.version !== 1 || !['mapped-json', 'canonical-csv', 'woo-store-api'].includes(config.format)) fail('invalid_feed_connection');
  const endpoint = checkedEndpoint(config.endpoint), grant = config.collectionGrant;
  checkFields(grant, ['endpoint', 'accessApproved', 'storageApproved', 'evidenceRef', 'validUntil', 'revokedAt'], 'invalid_supplier_collection_grant');
  if (grant.endpoint !== endpoint.href || grant.accessApproved !== true || grant.storageApproved !== true || grant.revokedAt !== null ||
    typeof grant.evidenceRef !== 'string' || !grant.evidenceRef.trim() || grant.evidenceRef.length > 300 ||
    grant.validUntil !== null && !(typeof grant.validUntil === 'string' && Date.parse(grant.validUntil) > now)) fail('supplier_collection_not_allowed');

  const pagination = config.pagination;
  if (pagination !== undefined) {
    checkFields(pagination, ['countHeader', 'maxPages', 'totalHeader'], 'invalid_feed_pagination');
    if (!['x-wp-totalpages', 'x-total-pages'].includes(pagination.countHeader) || !Number.isInteger(pagination.maxPages) ||
      pagination.maxPages < 1 || pagination.maxPages > 25 ||
      (pagination.totalHeader !== undefined && !['x-wp-total', 'x-total-count'].includes(pagination.totalHeader)) ||
      endpoint.searchParams.has('page') || config.format === 'canonical-csv') fail('invalid_feed_pagination');
  }
  checkFields(config.adapter, ['kind', 'approvalId', 'sourceUrl', 'mapping', 'defaults'], 'invalid_feed_adapter');
  if (config.format === 'woo-store-api' && (!/\/wp-json\/wc\/store\/v1\/products\/?$/.test(endpoint.pathname) ||
    config.adapter.kind !== 'official-api' || pagination?.countHeader !== 'x-wp-totalpages' || endpoint.searchParams.has('type') ||
    config.adapter.mapping?.id !== 'verifiedListingId' || config.adapter.mapping?.price !== 'verifiedPrice' ||
    config.adapter.mapping?.currency !== 'verifiedCurrency')) fail('invalid_woo_store_connection');
  const timeAuthorized = grant.validUntil === null ? Infinity : Date.parse(grant.validUntil) - now;
  return { endpoint, pagination, timeAuthorized, adapter: createSourceAdapter(config.adapter.kind, config.adapter) };
}

async function fetchPage(url, format, maxBytes, fetchImpl, timeout, collectionDeadline) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const duration = Math.min(timeout, collectionDeadline - Date.now());
    if (duration <= 0) fail('feed_collection_timeout');
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), duration);
    try {
      const response = await fetchImpl(url.href, {
        method: 'GET', redirect: 'error', credentials: 'omit', cache: 'no-store', signal: controller.signal,
        headers: { Accept: format === 'canonical-csv' ? 'text/csv' : 'application/json' }
      });
      if (response.redirected || response.url !== url.href) fail('feed_endpoint_changed');
      if (!response.ok) {
        controller.abort();
        if (attempt === 0 && [502, 503, 504].includes(response.status) && !response.headers.has('retry-after')) continue;
        fail('supplier_http_' + response.status);
      }
      const type = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
      if (format === 'canonical-csv' ? type !== 'text/csv' : type !== 'application/json' && !/^application\/[a-z0-9.+-]+\+json$/.test(type || '')) fail('invalid_feed_content_type');
      const declaration = response.headers.get('content-length');
      if (declaration !== null && (!/^\d+$/.test(declaration) || Number(declaration) > maxBytes) || !response.body) fail('feed_page_size_invalid');
      const reader = response.body.getReader(), chunks = [];
      let bytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) fail('feed_page_size_invalid');
        chunks.push(Buffer.from(value));
      }
      const body = Buffer.concat(chunks);
      const text = new TextDecoder('utf-8', { fatal: true }).decode(body);
      return { text, headers: response.headers, bytes, sha256: createHash('sha256').update(body).digest('hex') };
    } catch (error) {
      if (error instanceof FeedError) throw error;
      fail(controller.signal.aborted ? 'feed_request_timeout' : 'feed_read_failed');
    } finally {
      clearTimeout(deadline);
      controller.abort();
    }
  }
}

function wooItems(rows, approvalId) {
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row.type !== 'string')) fail('invalid_woo_store_response');
  // A variable product's price range, permalink and image need not refer to
  // the same option. Accept only a single, simple Woo Store API listing here.
  const items = rows.filter(row => row.type === 'simple').map(row => {
    if (!Number.isSafeInteger(row.id) || row.id <= 0) fail('invalid_woo_store_product_id');
    const currency = row.prices?.currency_code, minor = row.prices?.currency_minor_unit, raw = row.prices?.price;
    if (!Object.hasOwn(minorUnits, currency) || minor !== minorUnits[currency] || typeof raw !== 'string' ||
      raw !== '' && !/^(?:0|[1-9]\d{0,10})$/.test(raw)) fail('invalid_woo_store_price');
    return { ...row, verifiedListingId: approvalId + ':' + row.id, verifiedProductId: String(row.id),
      verifiedCurrency: currency, verifiedPrice: raw === '' ? null : Number(raw) / (10 ** minor) };
  });
  return { items, omittedCount: rows.length - items.length };
}

async function collectSellerFeed(config, operatorPolicy, { now = Date.now(), fetchImpl = fetch, timeout = 10000 } = {}) {
  if (!Number.isSafeInteger(now) || now <= 0 || !Number.isInteger(timeout) || timeout < 1 || timeout > 10000) fail('invalid_collection_options');
  assertOperatorCollectionPolicy(operatorPolicy, { now });
  const { endpoint, pagination, timeAuthorized, adapter } = validateConnection(config, now);
  const products = new Map();
  const pageDigests = [];
  const deadline = Date.now() + Math.min(60000, timeAuthorized);
  let expectedPages = null, expectedTotal = null, totalBytes = 0, omittedCount = 0;
  for (let page = 1; page <= (expectedPages ?? 1); page++) {
    const url = new URL(endpoint);
    if (pagination) url.searchParams.set('page', String(page));
    const { text, headers, bytes, sha256 } = await fetchPage(url, config.format, Math.min(PAGE_BYTES, SNAPSHOT_BYTES - totalBytes), fetchImpl, timeout, deadline);
    totalBytes += bytes;
    pageDigests.push(sha256);
    let payload = config.format === 'canonical-csv' ? text : JSON.parse(text);
    let omitted = 0;
    if (config.format === 'woo-store-api') {
      const response = wooItems(payload, config.adapter.approvalId);
      payload = { items: response.items };
      omitted = response.omittedCount;
      omittedCount += omitted;
    } else if (Array.isArray(payload)) {
      payload = config.adapter.kind === 'seller-file' || config.adapter.kind === 'brand-file' ? { products: payload } : { items: payload };
    }
    const result = adapter.prepare(payload);
    if (pagination) {
      const count = headers.get(pagination.countHeader);
      if (!/^(?:0|[1-9]\d{0,2})$/.test(count || '')) fail('feed_page_count_missing');
      const pages = Number(count);
      if (Boolean(pages) !== Boolean(result.candidateCount + omitted) || pages > pagination.maxPages) fail('invalid_feed_page_count');
      if (expectedPages !== null && pages !== expectedPages) fail('feed_page_count_changed');
      expectedPages = pages;
      if (pagination.totalHeader) {
        const rawTotal = headers.get(pagination.totalHeader);
        if (!/^(?:0|[1-9]\d{0,6})$/.test(rawTotal || '')) fail('feed_listing_count_missing');
        const total = Number(rawTotal);
        if (Boolean(total) !== Boolean(pages)) fail('invalid_feed_listing_count');
        if (expectedTotal !== null && total !== expectedTotal) fail('feed_listing_count_changed');
        expectedTotal = total;
      }
    }
    for (const product of result.candidates.products) {
      const previous = products.get(product.id);
      if (previous && !isDeepStrictEqual(previous, product)) fail('conflicting_feed_product');
      if (previous && pagination?.totalHeader) fail('duplicate_counted_feed_product');
      products.set(product.id, product);
      if (products.size > MAX_PRODUCTS) fail('too_many_feed_products');
    }
    if (expectedTotal !== null && products.size + omittedCount > expectedTotal) fail('feed_listing_count_mismatch');
  }
  if (expectedTotal !== null && products.size + omittedCount !== expectedTotal) fail('feed_listing_count_mismatch');
  if (Date.now() >= deadline) fail('feed_collection_timeout');
  return {
    mode: 'https-candidate-only', sourceKind: adapter.kind, collectionStartedAt: new Date(now).toISOString(),
    pagesRead: pageDigests.length, pageDigests, omittedCount,
    reportedTotal: expectedTotal, listingCountMatched: expectedTotal !== null,
    candidates: { version: 1, products: [...products.values()] }, candidateCount: products.size, registeredProducts: 0
  };
}

module.exports = { collectSellerFeed, FeedError };
