'use strict';
const { confirmAnalysisCrop } = require('./helpers/confirm-analysis-crop.cjs');

const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');
const { compileCatalog } = require('../scripts/lib/product-catalog.cjs');
const { inspectProductImage } = require('../scripts/lib/product-image-file.cjs');

const root = path.resolve(__dirname, '..');
const origin = 'https://photo-avatar.a1fashion.pages.dev';
const out = process.env.A1_SHOPPING_EVIDENCE || '/workspace/work/shopping-first';
const realPose = process.env.A1_SHOPPING_REAL_POSE === '1';
const observations = require('../assets/observed-products.json');
const approvedImageUrls = new Set(require('../assets/product-images.json').products.map(product => product.imageUrl));
const mime = {
  '.json': 'application/json', '.html': 'text/html', '.js': 'text/javascript',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.wasm': 'application/wasm',
};
fs.mkdirSync(out, { recursive: true });

async function pagesRedirect(route, url) {
  if (!['/avatar-lab.html', '/product-lab.html'].includes(url.pathname)) return false;
  await route.fulfill({ status: 308, headers: { Location: url.pathname.slice(0, -5) + url.search }, body: '' });
  return true;
}

function pagesPath(url) {
  if (['/avatar-lab', '/product-lab'].includes(url.pathname)) return url.pathname.slice(1) + '.html';
  return url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
}

function mockPose() {
  window.Pose = class {
    setOptions() {}
    onResults(callback) { this.result = callback; }
    async initialize() {}
    async reset() {}
    async close() {}
    async send() {
      const points = Array.from({ length: 33 }, () => ({ x: .5, y: .5, visibility: 0 }));
      const body = { 11: [.25,.2], 12: [.75,.2], 23: [.38,.5], 24: [.62,.5],
        25: [.38,.7], 26: [.62,.7], 27: [.38,.9], 28: [.62,.9] };
      for (const [id, [x,y]] of Object.entries(body)) points[id] = { x, y, visibility: .99 };
      this.result({ poseLandmarks: points });
    }
  };
}

async function search(page, query) {
  await page.locator('#shopping-query').fill(query);
  await page.locator('#shopping-search-form button[type=submit]').click();
  await waitForRecommendations(page);
}

async function waitForRecommendations(page) {
  await page.waitForFunction(() => document.querySelector('#shopping-discovery')?.dataset.state === 'ready');
}

async function verifyPrimaryFollowups(page) {
  const discovery = page.locator('#shopping-discovery');
  const interpreted = page.locator('#shopping-interpreted');
  const black = 'wikimedia-144573623-330289201', blue = 'wikimedia-93069306-217722766';
  const blackUrl = observations.products.find(product => product.id === black).productUrl;
  const blueUrl = observations.products.find(product => product.id === blue).productUrl;
  // Use the main request form, not the separate conversation input. The
  // conversation parser alone already preserved these filters before this fix.
  await search(page, '검정 반팔 티셔츠 XL');
  assert.equal(await discovery.locator(`[data-discovery-buy="${black}"]`).getAttribute('href'), blackUrl);
  await search(page, '그럼 파랑으로');
  assert.deepEqual(await ids(discovery), [blue]);
  assert.match(await interpreted.innerText(), /XL/);
  assert.equal(await discovery.locator(`[data-discovery-buy="${blue}"]`).getAttribute('href'), blueUrl);
  await search(page, '왜 추천했어');
  assert.deepEqual(await ids(discovery), [blue]);
  await search(page, '다른 거');
  assert.deepEqual(await ids(discovery), []);
  assert.match(await interpreted.innerText(), /XL/);
  await search(page, '긴팔로');
  assert.deepEqual(await ids(discovery), []);
  assert.match(await interpreted.innerText(), /XL/);
  assert.match(await interpreted.innerText(), /파랑|blue/i);
  assert.match(await interpreted.innerText(), /긴팔|long-sleeve/i);
  await search(page, '청바지');
  assert.match(await interpreted.innerText(), /청바지|jeans/i);
  assert.doesNotMatch(await interpreted.innerText(), /XL|긴팔|long-sleeve/i);
  await page.locator('#shopping-query').fill('조건 초기화');
  await page.locator('#shopping-search-form button[type=submit]').click();
  assert.equal(await discovery.isVisible(), false);
  assert.equal(await interpreted.isVisible(), false);
  await page.locator('#shopping-query').fill('파랑으로');
  await page.locator('#shopping-search-form button[type=submit]').click();
  assert.equal(await discovery.isVisible(), false, 'a color-only first request asks for the garment');
  assert.equal(await discovery.locator('[data-discovery-id]').count(), 0);
  await page.locator('#shopping-search-reset').click();
}

async function verifyQueryValidationRecovery(page, lang) {
  const status = page.locator('#shopping-query-status');
  const discovery = page.locator('#shopping-discovery');
  await page.locator('#shopping-query').fill(lang === 'ko' ? '빨간 셔츠' : 'red shirt');
  await page.locator('#shopping-search-form button[type=submit]').click();
  assert.match(await status.innerText(), lang === 'ko' ? /색상은 아직 검색 조건으로 지원하지 않습니다/ : /color is not supported/);
  assert.equal(await discovery.isVisible(), false);

  for (const query of ['여성 흰색 셔츠', '남성 흰색 셔츠', '검정 재킷']) {
    await search(page, query);
    assert.equal(await status.innerText(), '', 'a successful search clears the previous color error');
    assert.equal(await discovery.isVisible(), true);
  }
  const language = page.locator('[data-language-select]').first();
  await language.selectOption(lang === 'ko' ? 'en' : 'ko');
  await waitForRecommendations(page);
  assert.equal(await status.innerText(), '', 'changing language cannot restore a cleared validation error');
  await language.selectOption(lang);
  await waitForRecommendations(page);

  await page.locator('#shopping-query').fill(lang === 'ko' ? '검정 제외 슬랙스' : 'slacks without black');
  await page.locator('#shopping-search-form button[type=submit]').click();
  assert.match(await status.innerText(), lang === 'ko' ? /제외 조건은 아직 해석하지 않습니다/ : /Exclusion conditions are not supported/);
  assert.doesNotMatch(await status.innerText(), lang === 'ko' ? /색상은 아직 검색 조건으로 지원하지 않습니다/ : /color is not supported/);
  assert.equal(await discovery.isVisible(), false, 'a later invalid query still removes previous results');
  await search(page, '검정 슬랙스');
  assert.equal(await status.innerText(), '', 'the next valid query also clears a different validation error');
}

async function enterProportions(page, measurements) {
  const details = page.locator('#shopping-proportion-input details').filter({ has: page.locator('[data-proportion-field]') });
  if (!await details.evaluate(node => node.open)) await details.locator('summary').click();
  for (const [field, value] of Object.entries(measurements)) {
    await details.locator(`[data-proportion-field="${field}"]`).fill(String(value));
  }
  await page.locator('#shopping-proportion-apply').click();
  await waitForRecommendations(page);
}

function proportionReasons(page, id) {
  return page.locator(`#shopping-discovery [data-discovery-id="${id}"] [data-proportion-reasons]`);
}

async function assertMeasurementsErased(page) {
  const values = await page.locator('#shopping-proportion-input [data-proportion-field]').evaluateAll(inputs => inputs.map(input => input.value));
  assert.equal(values.length, 8);
  assert.ok(values.every(value => value === ''), 'clearing proportions erases entered measurements');
}

async function verifyManualRecommendations(page, lang) {
  const consent = page.locator('#shopping-analysis-consent');
  const reasons = page.locator('#shopping-discovery [data-proportion-reasons]');
  const guidance = page.locator('#shopping-proportion-input .shopping-proportion-guidance');
  const shortId = 'musinsa-996498';
  const longId = '29cm-3423465';
  const noSleeveEvidence = '29cm-3487996';
  const manual = lang === 'ko' ? /직접 입력 치수로 계산/ : /Calculated from measurements you entered/;
  const shortSleeve = lang === 'ko' ? /상품 표기 반소매/ : /Listed Short sleeves/;
  const longSleeve = lang === 'ko' ? /상품 표기 긴소매/ : /Listed Long sleeves/;
  assert.ok(observations.products.find(product => product.id === shortId).observedFeatures.includes('반소매'));
  assert.ok(observations.products.find(product => product.id === longId).observedFeatures.includes('긴소매'));

  await search(page, '상의');
  assert.equal(await consent.isDisabled(), true);
  await enterProportions(page, { heightCm: 171.3 });
  assert.equal(await consent.isDisabled(), true, 'one measurement cannot create a ratio');
  await enterProportions(page, { armCm: 55.2 });
  assert.equal(await consent.isEnabled(), true, 'a complete pair enables consent without a photo');
  assert.equal(await consent.isChecked(), false);
  assert.equal(await reasons.count(), 0, 'an entered ratio is not used before recommendation consent');
  assert.equal(await guidance.isVisible(), false);

  await consent.check();
  await waitForRecommendations(page);
  const short = await proportionReasons(page, shortId).innerText();
  assert.match(short, manual);
  assert.match(short, shortSleeve);
  assert.equal(await proportionReasons(page, longId).count(), 0);
  assert.equal(await guidance.isVisible(), true);

  await enterProportions(page, { armCm: 69.2 });
  const long = await proportionReasons(page, longId).innerText();
  assert.match(long, manual);
  assert.match(long, longSleeve);
  assert.equal(await proportionReasons(page, shortId).count(), 0);
  assert.equal(await proportionReasons(page, noSleeveEvidence).count(), 0, 'a listed shirt without a verified sleeve feature gets no personalized label');
  assert.doesNotMatch(short + long, /171[.,]3|55[.,]2|69[.,]2/);
  assert.equal(await page.locator('#shopping-query').inputValue(), '상의', 'personalization does not replace the requested clothing category');
  const official = await page.locator('#shopping-search-results a').evaluateAll(links => links.map(link => decodeURIComponent(link.href)));
  assert.ok(official.length >= 4 && official.every(url => !/171[.,]3|55[.,]2|69[.,]2/.test(url)), 'external search addresses omit entered measurements');
  if (lang === 'ko' && page.viewportSize().width === 390) {
    await page.locator(`#shopping-discovery [data-discovery-id="${longId}"]`).screenshot({
      path: path.join(out, 'manual-proportion-seller-evidence-ko-390.png'), style: 'header{visibility:hidden!important}' });
  }

  await consent.uncheck();
  await waitForRecommendations(page);
  await assertMeasurementsErased(page);
  assert.equal(await consent.isDisabled(), true);
  assert.equal(await reasons.count(), 0);
  assert.equal(await guidance.isVisible(), false);
}

async function verifyPhotoMeasurementPriority(page, lang) {
  const consent = page.locator('#shopping-analysis-consent');
  const summary = page.locator('#shopping-proportion-input .shopping-proportion-summary');
  const photo = summary.locator('section', { has: page.getByRole('heading', {
    name: lang === 'ko' ? '사진상 추정 비율' : 'Estimated from the photo', exact: true }) });
  const manual = summary.locator('section', { has: page.getByRole('heading', {
    name: lang === 'ko' ? '직접 입력 치수로 계산한 비율' : 'Calculated from entered measurements', exact: true }) });
  const shoulder = lang === 'ko' ? '어깨 / 골반 너비' : 'Shoulder / hip width';
  const leg = lang === 'ko' ? '하체 / 상체 길이' : 'Leg / upper-body length';
  const waistband = lang === 'ko' ? /상품 표기 허리 밴딩/ : /Listed Elastic waist/;
  const manualBasis = lang === 'ko' ? /직접 입력 치수로 계산/ : /Calculated from measurements you entered/;
  assert.equal(await photo.getByText(shoulder, { exact: true }).count(), 1);
  assert.equal(await consent.isChecked(), true);

  const measured = { shoulderWidthCm: 34, hipWidthCm: 45, waistCircumferenceCm: 78.1, hipCircumferenceCm: 96.4 };
  await enterProportions(page, measured);
  assert.equal(await photo.getByText(shoulder, { exact: true }).count(), 0);
  assert.equal(await manual.getByText(shoulder, { exact: true }).count(), 1);
  assert.equal(await photo.getByText(leg, { exact: true }).count(), 1, 'an unmatched photo ratio remains available');
  for (const id of ['musinsa-1168906', 'musinsa-4644434']) {
    assert.ok(observations.products.find(product => product.id === id).observedFeatures.includes('히든 밴딩'));
    const exactReason = await proportionReasons(page, id).locator('li').filter({ hasText: waistband }).innerText();
    assert.match(exactReason, manualBasis);
    assert.doesNotMatch(exactReason, /78[.,]1|96[.,]4|높은 허리선|High rise/);
  }

  await page.locator('#shopping-proportion-reset').click();
  await waitForRecommendations(page);
  await assertMeasurementsErased(page);
  assert.equal(await manual.count(), 0);
  assert.equal(await photo.getByText(shoulder, { exact: true }).count(), 1);
  assert.equal(await consent.isChecked(), true, 'clearing manual entries preserves authorized photo proportions');
  assert.equal(await page.locator('#shopping-discovery [data-proportion-reasons] li').filter({ hasText: waistband }).count(), 0);
  await enterProportions(page, measured);
}

function ids(locator) {
  return locator.locator('[data-discovery-id]').evaluateAll(cards => cards.map(card => card.dataset.discoveryId));
}

async function showOfficialSearch(page) {
  const details = page.locator('#shopping-search > .a1-retailer-search');
  if (!await details.evaluate(node => node.open)) await details.locator(':scope > summary').click();
  assert.equal(await page.locator('#shopping-search-results').isVisible(), true);
}

async function showFilters(page) {
  await page.locator('#shopping-product-filters').evaluate(el => {
    const details = el.closest('details');
    if (details) details.open = true;
  });
}

function approvedConversationFixture(domesticUrl) {
  const now = Date.now();
  const imageUrl = 'https://images.retailer.example/private-conversation-fixture.jpg';
  const base = { approvalId: 'PRIVATE-CONVERSATION', brand: 'Private test brand', retailerName: 'Private fixture seller',
    category: 'bottoms', type: 'slacks', color: 'black', gender: 'men', stock: 'unknown', checkedAt: now - 1000,
    expiresAt: now + 3600000, sizes: ['M'], sizeChart: null, styles: [], occasions: [], tags: [], sourceVerified: true,
    imageUrl, sourceUrl: 'https://retailer.example/private-catalog' };
  return { version: 1, generatedAt: now, products: [
    { ...base, id: 'PRIVATE-DOMESTIC', name: '승인 흐름 시험 국내 슬랙스', productUrl: domesticUrl,
      currency: 'KRW', price: 39900, shippingCountries: ['KR'], stretch: 'none',
      sizeChart: { unit: 'cm', kind: 'garment', rows: [{ size: 'M', waist: 80 }], circumferenceFields: ['waist'] } },
    { ...base, id: 'PRIVATE-GB', name: '승인 흐름 시험 해외 슬랙스', productUrl: 'https://retailer.example/products/private-gb',
      currency: 'GBP', price: 32, shippingCountries: ['GB'] }
  ] };
}

async function verifyApprovedConversation(page, domesticUrl) {
  const help = page.locator('#shopping-search > .a1-style-help');
  assert.equal(await help.evaluate(node => node.open), false, 'conversation help starts collapsed');
  await help.locator(':scope > summary').click();
  assert.equal(await page.locator('#shopping-conversation-input').isVisible(), true);
  const replies = page.locator('#shopping-conversation-replies article');
  async function ask(question, expected) {
    await page.locator('#shopping-conversation-input').fill(question);
    await page.locator('#shopping-conversation-send').click();
    const reply = replies.last();
    await reply.getByText(expected, { exact: true }).waitFor();
    return reply;
  }
  let reply = await ask('여성 네이비 가디건', '조건에 맞는 추천 후보 1개를 찾았습니다.');
  assert.equal(await reply.locator('a').getAttribute('href'), '#shopping-discovery');

  reply = await ask('남성 검정 슬랙스 5만원 이하', '승인 흐름 시험 국내 슬랙스');
  assert.match(await reply.innerText(), /조건에 맞는 추천 후보 2개/);
  assert.equal(await reply.locator('a').getAttribute('href'), '#shopping-products');
  const approved = page.locator('#shopping-products [data-catalog-id="PRIVATE-DOMESTIC"]');
  assert.equal(await approved.locator('[data-catalog-buy]').getAttribute('href'), domesticUrl);
  assert.equal(await approved.locator('[data-suitability]').count(), 1);
  assert.doesNotMatch(await approved.innerText(), /조건 일치 점수/);
  assert.equal(await page.locator('#shopping-discovery [data-discovery-id="musinsa-1168906"]').count(), 0);
  assert.equal(await page.locator('#shopping-discovery [data-discovery-official] [data-discovery-id="musinsa-4644434"]').count(), 1);

  await showFilters(page);
  await page.locator('#shopping-measure-waist').fill('85');
  await page.locator('#shopping-products [data-suitability-exclusions="1"]').waitFor();
  await waitForRecommendations(page);
  assert.equal(await approved.count(), 0, 'a shorter seller-declared rigid circumference excludes the exact offer');
  assert.equal(await page.locator('#shopping-discovery [data-discovery-id="musinsa-1168906"]').count(), 0,
    'the excluded URL does not reappear under its historical observation');
  await page.locator('#shopping-measure-waist').fill('');
  await approved.waitFor();
  await page.locator('#shopping-budget').fill('');
  await page.locator('#shopping-currency').selectOption('GBP');
  await page.locator('#shopping-destination').selectOption('GB');
  reply = await ask('남성 검정 슬랙스', '승인 흐름 시험 해외 슬랙스');
  assert.equal(await reply.locator('a').getAttribute('href'), '#shopping-products');
  assert.equal(await page.locator('#shopping-discovery').isVisible(), false);
  assert.equal(await page.locator('#shopping-products [data-catalog-id="PRIVATE-DOMESTIC"]').count(), 0);
  assert.equal(await page.locator('#shopping-products [data-catalog-id="PRIVATE-GB"] [data-catalog-buy]').getAttribute('href'), 'https://retailer.example/products/private-gb');
}

function privateProductPilot() {
  const now = Date.now();
  const image = new PNG({ width: 96, height: 144 });
  const trim = [20, 224, 152];
  for (let y = 6; y < 138; y++) {
    for (let x = 16; x < 80; x++) {
      if (y > 40 && x > 43 && x < 52) continue;
      const color = x < 23 || x > 72 ? trim : [36, 38, 45];
      image.data.set([...color, 255], (y * image.width + x) * 4);
    }
  }
  const bytes = PNG.sync.write(image);
  const { sha256, width, height } = inspectProductImage(bytes);
  const imagePath = '/assets/pr14-private-test-image.png';
  const seller = 'Private browser fixture seller';
  const retailerHost = 'retailer.example';
  const sourceUrl = `https://${retailerHost}/private-test-feed`;
  const productUrl = `https://${retailerHost}/products/private-pilot?variant=black-m`;
  const id = 'PRIVATE-PILOT-BLACK-M';
  const imageUrl = origin + imagePath;
  const approvals = { version: 1, sources: [{ id: 'PRIVATE-PILOT', seller, domains: [retailerHost],
    imageDomains: [new URL(origin).hostname], rightsConfirmed: true, displayApproved: true, fittingUseApproved: true,
    storageApproved: true, storageEvidenceRef: 'Private browser fixture only',
    validUntil: new Date(now + 3600000).toISOString(), evidenceRef: 'Private browser fixture only', sourceUrl, retentionHours: 1 }] };
  const products = [{ id, approvalId: 'PRIVATE-PILOT', name: 'PRIVATE TEST ONLY · Black slacks', brand: 'Test fixture',
    retailer: seller, sourceUrl, purchaseUrl: productUrl, sourceProductId: 'private-pilot-slacks', variantId: 'black-m',
    color: 'black', category: 'bottoms', type: 'slacks', fit: 'straight', gender: 'men', price: null, currency: 'KRW',
    sizes: ['M'], offerSize: 'M', sizeSystem: 'KR', stock: 'unknown',
    imageUrl, fittingImageUrl: imageUrl, imageSha256: sha256, imageWidth: width, imageHeight: height,
    fittingImageSha256: sha256, fittingImageWidth: width, fittingImageHeight: height,
    permissionChecked: true, lastChecked: new Date(now - 1000).toISOString() }];
  const catalog = compileCatalog({ version: 1, products }, approvals, { now, inspect: true }).snapshot;
  return { catalog, bytes, imagePath, trim, id, productUrl, imageUrl, sha256 };
}

async function verifyProductPilot(page, pilot, width, lang, requests) {
  const screenshotStyle = 'header,.a1-skip-link{visibility:hidden!important}';
  await page.locator('[data-shopping-preset="남성 검정 슬랙스"]').tap();
  await waitForRecommendations(page);
  assert.equal(await page.locator('#shopping-budget').inputValue(), '');
  assert.equal(await page.locator('#ai-photo').inputValue(), '');
  const card = page.locator(`[data-catalog-id="${pilot.id}"]`);
  await card.waitFor();
  assert.match(await card.innerText(), lang === 'ko' ? /가격 미확인/ : /Price unknown/);
  assert.match(await card.innerText(), lang === 'ko' ? /추천 이유/ : /Why it matches|Recommendation reasons/i);
  assert.match(await card.locator('[data-catalog-option]').innerText(), /black.*M.*KR/i);
  await card.scrollIntoViewIfNeeded();
  assert.equal(await card.locator('img').getAttribute('src'), pilot.imageUrl);
  assert.deepEqual(await card.locator('img').evaluate(async img => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  }), [96, 144]);
  assert.equal(await card.locator('[data-catalog-buy]').getAttribute('href'), pilot.productUrl);
  const fitButton = card.locator('[data-catalog-fit]');
  assert.equal(await fitButton.getAttribute('data-catalog-fit'), pilot.id);
  assert.equal((await fitButton.boundingBox()).height >= 44, true, 'touch fitting action has at least a 44px target');
  await card.screenshot({ path: path.join(out, `private-pilot-recommendation-${lang}-${width}.png`), style: screenshotStyle });
  await fitButton.tap();
  await page.locator('#lab-selected-catalog[data-image-state="ready"]').waitFor();
  assert.equal(await page.locator('#ai-result').isVisible(), false);
  const selected = await page.evaluate(() => window.A1CatalogFitting.current());
  assert.deepEqual([selected.id, selected.sourceProductId, selected.variantId, selected.color, selected.offerSize,
    selected.fittingImageUrl, selected.fittingImageSha256, selected.productUrl],
  [pilot.id, 'private-pilot-slacks', 'black-m', 'black', 'M', pilot.imageUrl, pilot.sha256, pilot.productUrl]);
  const target = page.locator('#lab-local-fit-target');
  const consent = page.locator('#lab-local-photo-consent');
  const result = page.locator('#lab-local-photo-result');
  const fit = page.locator('#lab-local-photo-fit');
  await page.waitForFunction(() => document.querySelector('#lab-local-fit-target')?.value === 'portrait-headless');
  assert.equal(await target.isVisible(), true);
  assert.equal(await consent.isChecked(), false);
  await fit.tap();
  assert.equal(await result.isVisible(), false);
  await consent.check();
  await fit.tap();
  await result.waitFor();
  assert.equal(await result.getAttribute('data-product-id'), pilot.id);
  assert.equal(await result.getAttribute('data-fit-target'), 'portrait-headless');
  const hasSourceTrim = await page.locator('#lab-local-photo-canvas').evaluate((canvas, rgb) => {
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (rgb.every((channel, offset) => Math.abs(pixels[i + offset] - channel) <= 4)) return true;
    }
    return false;
  }, pilot.trim);
  assert.equal(hasSourceTrim, true, 'fitting contains pixels from the selected original image');
  assert.equal(await page.locator('#ai-photo').inputValue(), '');
  assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage)), []);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['a1-fashion:language']);
  assert.equal(requests.some(url => /mediapipe|\/api\/|\.glb(?:$|\?)/i.test(url)), false);
  await result.screenshot({ path: path.join(out, `private-pilot-headless-fit-${lang}-${width}.png`), style: screenshotStyle });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const buy = result.locator(`[data-result-catalog-buy="${pilot.id}"]`);
  assert.equal(await buy.getAttribute('href'), pilot.productUrl);
  assert.equal(await buy.getAttribute('referrerpolicy'), 'no-referrer');
  await Promise.all([page.waitForURL(pilot.productUrl), buy.tap()]);
  assert.equal(page.url(), pilot.productUrl);
}

async function verify(browser, width, height, lang, fixture) {
  const context = await browser.newContext({ viewport: { width, height },
    hasTouch: true, isMobile: true, deviceScaleFactor: fixture === 'pilot' ? 2 : 1,
    locale: lang === 'ko' ? 'ko-KR' : 'en-US' });
  const requests = [], pageErrors = [], routeErrors = [];
  const chosenId = 'musinsa-1168906';
  const pilot = fixture === 'pilot' ? privateProductPilot() : null;
  const chosenUrl = pilot?.productUrl || observations.products.find(p => p.id === chosenId).productUrl;
  const catalog = pilot?.catalog || (fixture === 'conversation' ? approvedConversationFixture(chosenUrl) : null);
  try {
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      try {
        assert.equal(request.method(), 'GET');
        assert.equal(request.postData(), null);
        if (url.origin !== origin) {
          if (catalog && url.href === catalog.products[0].imageUrl && !request.isNavigationRequest()) {
            assert.equal(request.headers().referer, undefined);
            await route.fulfill({ contentType: 'image/jpeg', body: fs.readFileSync(path.join(root, 'assets/photos/coat.jpg')) });
            return;
          }
          // Metadata ranking and links can work even if a seller image is unavailable.
          // Never contact these hosts in the automated browser test.
          if (!request.isNavigationRequest() && approvedImageUrls.has(url.href)) {
            assert.equal(request.headers().referer, undefined);
            await route.abort('blockedbyclient');
            return;
          }
          assert.equal(request.isNavigationRequest(), true);
          assert.equal(url.href, chosenUrl);
          assert.equal(request.headers().referer, undefined);
          requests.push(url.href);
          await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Intercepted official product link</title>' });
          return;
        }
        assert.ok(!url.pathname.startsWith('/api/'));
        for (const [key,value] of url.searchParams) {
          assert.equal(key,'v');
          assert.match(value,/^[a-z0-9-]+$/);
        }
        requests.push(url.pathname);
        if (catalog && url.pathname === '/assets/approved-products.json') {
          await route.fulfill({ contentType: 'application/json', json: catalog });
          return;
        }
        if (pilot && url.pathname === pilot.imagePath) {
          await route.fulfill({ contentType: 'image/png', body: pilot.bytes });
          return;
        }
        if (await pagesRedirect(route, url)) return;
        const file = path.resolve(root, pagesPath(url));
        assert.ok(file.startsWith(root + path.sep));
        if (url.pathname === '/favicon.ico' && !fs.existsSync(file)) {
          await route.fulfill({ status: 204, body: '' });
          return;
        }
        await route.fulfill({ body: fs.readFileSync(file),
          contentType: mime[path.extname(file)] || 'application/octet-stream' });
      } catch (error) {
        routeErrors.push(error.message);
        await route.abort('blockedbyclient').catch(() => {});
      }
    });
    const page = await context.newPage();
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.addInitScript(() => {
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        writeText: async text => { window.copiedSearch = text; }
      }});
    });
    if (!realPose) await page.addInitScript(mockPose);

    await page.goto(origin + '/', { waitUntil: 'networkidle' });
    await page.evaluate(language => A1I18n.setLanguage(language), lang);
    assert.equal(await page.locator('#main-fitting-studio #ai-photo').count(),1);
    assert.equal(await page.locator('#shopping-search').isVisible(), true);
    assert.equal(await page.locator('#avatar-root').count(), 0);
    if (pilot) {
      await verifyProductPilot(page, pilot, width, lang, requests);
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(routeErrors, []);
      console.log(`Private PR #14 product pilot ${lang} ${width}x${height} DPR 2: no photo or budget, exact variant, pinned source pixels, separate consent and intercepted variant URL passed.`);
      return;
    }
    if (catalog) {
      await verifyApprovedConversation(page, chosenUrl);
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(routeErrors, []);
      console.log('Private approved-catalog fixture: domestic and international chat matches, exact links, and historical-reference deduplication passed.');
      return;
    }
    await verifyPrimaryFollowups(page);
    if (process.env.A1_SHOPPING_CURRENT_ONLY === '1') {
      // Current-flow mode: the PR44 default-form follow-ups run against the unmodified live
      // observations. Later assertions in this file encode 2026-11-25 rankings, so they are skipped.
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(routeErrors, []);
      console.log(`Current PR44 default-form flow ${lang} ${width}x${height}: passed against live observed-products.json.`);
      return;
    }
    if(lang==='ko'){
      await search(page,'여름 티셔츠');
      const summer=page.locator('#shopping-discovery [data-discovery-id]');
      assert.deepEqual(await summer.evaluateAll(cards=>cards.map(card=>card.dataset.discoveryId).sort()),['musinsa-3765431','musinsa-996498']);
      assert.match(await summer.first().innerText(),/여름.*반소매/);
      await summer.first().locator('.product-discovery-details > summary').click();
      assert.match(await summer.first().innerText(),/소재 미확인|소재 면/);
      assert.ok((await summer.first().locator('[data-discovery-source]').getAttribute('href')).startsWith('https://www.musinsa.com/products/'));
      await showFilters(page);
      await page.locator('#shopping-season').selectOption('winter');
      await waitForRecommendations(page);
      assert.equal(await summer.count(),0);
      await page.locator('#shopping-destination').selectOption('GB');
      assert.equal(await page.locator('#shopping-discovery').isVisible(),false);
      const hosts=await page.locator('#shopping-search-results a').evaluateAll(links=>links.map(a=>new URL(a.href).hostname));
      assert.ok(hosts.includes('www.amazon.co.uk'));
      assert.ok(hosts.every(host=>['www.amazon.co.uk','www.ebay.co.uk'].includes(host)));
      await page.locator('#shopping-destination').selectOption('KR');
      await page.locator('#shopping-season').selectOption('');
      await search(page,'');
    }

    await verifyQueryValidationRecovery(page, lang);
    const discovery = page.locator('#shopping-discovery');
    await page.locator('[data-shopping-preset="남성 검정 슬랙스"]').click();
    assert.equal(await page.locator('#shopping-query').inputValue(), '남성 검정 슬랙스');
    assert.equal(await page.locator('#shopping-budget').inputValue(), '', 'the style preset does not add a budget');
    await page.waitForFunction(() => document.querySelector('#shopping-discovery')?.dataset.state === 'ready');
    assert.deepEqual((await ids(discovery)).sort(), [chosenId, 'musinsa-4644434']);
    await search(page, '남성 검정 슬랙스 5만원 이하 secretword');
    assert.deepEqual((await ids(discovery)).sort(), [chosenId, 'musinsa-4644434']);
    assert.match(await discovery.innerText(), /49,900/);
    assert.doesNotMatch(await discovery.innerText(), /재고 미확인|stock (?:unknown|unconfirmed)/i);
    assert.equal(await discovery.locator('[data-discovery-buy="'+chosenId+'"]').getAttribute('href'), chosenUrl);
    assert.equal(await discovery.evaluate(section => Boolean(
      section.compareDocumentPosition(document.querySelector('#shopping-search-results')) & Node.DOCUMENT_POSITION_FOLLOWING
    )), true, 'actual product candidates precede generic store searches');
    await showOfficialSearch(page);
    const links = page.locator('#shopping-search-results a');
    const hrefs = await links.evaluateAll(items => items.map(item => item.href));
    assert.ok(hrefs.length >= 4);
    for (const href of hrefs) assert.doesNotMatch(decodeURIComponent(href), /secretword|50000|50,000|metrics|photo/);
    assert.equal(new URL(hrefs[0]).searchParams.get('keyword'),'남성 검정 슬랙스');
    await page.locator('#shopping-search-results [data-preview-copy=copyTerm]').first().click();
    assert.equal(await page.evaluate(() => window.copiedSearch), '남성 검정 슬랙스');

    await search(page, '여성 흰색 셔츠 4만원 이하');
    assert.deepEqual(await ids(discovery), ['29cm-3487996']);
    assert.match(await discovery.innerText(), /39,900/);
    await showFilters(page);
    const size = page.locator('#shopping-size');
    await size.fill('XS');
    await page.waitForFunction(() => document.querySelector('#shopping-discovery')?.dataset.state === 'ready');
    assert.deepEqual(await ids(discovery), [], 'confirmed S/M/L labels do not match XS');
    await size.fill('M');
    await page.waitForFunction(() => document.querySelector('#shopping-discovery')?.dataset.state === 'ready');
    assert.deepEqual(await ids(discovery), ['29cm-3487996']);
    await size.fill('');

    const budget = page.locator('#shopping-budget');
    await budget.fill('35000');
    await page.waitForFunction(() => document.querySelector('#shopping-discovery')?.dataset.state === 'ready');
    assert.deepEqual(await ids(discovery), [], 'the form budget narrows the query ceiling');
    await budget.fill('45000');
    await search(page, '여성 흰색 셔츠 3만원 이하');
    assert.deepEqual(await ids(discovery), [], 'the form budget cannot relax a stricter query ceiling');
    await budget.fill('');

    await search(page, '여성 흰색 셔츠 출근용 4만원 이하');
    assert.deepEqual(await ids(discovery), [], 'an explicitly described pajama top is not workwear');

    await search(page, '여성 네이비 가디건 10만원 이하');
    const unconfirmedPrice = discovery.locator('[data-discovery-price-unconfirmed]');
    assert.deepEqual(await ids(unconfirmedPrice), ['29cm-4145774']);
    assert.match(await unconfirmedPrice.locator('[data-discovery-budget-unconfirmed]').innerText(), lang === 'ko' ? /예산 충족 여부 미확정/ : /budget match unconfirmed/);
    assert.equal(await unconfirmedPrice.locator('[data-discovery-fit],[data-avatar-sample]').count(), 0);
    assert.equal(await discovery.getAttribute('data-count'), '0', 'an unknown price cannot be counted as within budget');

    await search(page, '남성 검정 코트 5만원 이하');
    assert.deepEqual(await ids(discovery), []);
    await showOfficialSearch(page);
    assert.equal(await links.first().isVisible(), true, 'official search addresses remain available when the catalog has no match');

    await search(page, '남성 검정 슬랙스 5만원 이하');
    await page.locator('#shopping-style-button').click();
    const generic = await page.locator('#shopping-style-advice').innerText();
    assert.match(generic, lang === 'ko' ? /규칙 기반/ : /rule-based/);
    await verifyManualRecommendations(page, lang);
    await search(page, '남성 검정 슬랙스 5만원 이하');

    await page.locator('#ai-photo').setInputFiles(path.join(root,'assets/photos/man.jpg'));
    await page.locator('#ai-analyze').click();
    await confirmAnalysisCrop(page);
    await page.waitForFunction(() => !document.querySelector('#ai-result').hidden);
    if (realPose) assert.ok(requests.some(value => /pose_solution_packed_assets\.data$|pose_landmark_lite\.tflite$/.test(value)));
    assert.equal(await page.locator('#shopping-analysis-consent').isChecked(), false);
    await page.locator('#shopping-analysis-consent').check();
    await page.locator('#shopping-style-button').click();
    assert.notEqual(await page.locator('#shopping-style-advice').innerText(), generic);
    await verifyPhotoMeasurementPriority(page, lang);
    await page.locator('#shopping-analysis-consent').uncheck();
    await waitForRecommendations(page);
    assert.equal(await page.locator('#shopping-style-advice').innerText(), '');
    await assertMeasurementsErased(page);
    assert.equal(await discovery.locator('[data-proportion-reasons]').count(), 0);

    await search(page, '남성 검정 슬랙스 5만원 이하');
    await discovery.screenshot({ path: path.join(out, `recommendations-${lang}-${width}.png`),
      style: 'header{visibility:hidden!important}' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage)), []);
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['a1-fashion:language']);
    await page.locator('#ai-clear').click();
    assert.equal(await page.locator('#shopping-analysis-consent').isDisabled(), true);
    assert.equal(await page.locator('#shopping-proportion-input .shopping-proportion-summary').isVisible(), false);

    await discovery.locator('[data-discovery-buy="'+chosenId+'"]').click();
    assert.equal(page.url(), chosenUrl);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(routeErrors, []);
    console.log(`Shopping ${lang} ${width}x${height}: published product recommendations, known and unknown prices, empty results, merchant links, ${realPose ? 'real MediaPipe' : 'mocked pose'} and photo privacy passed.`);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium',
    args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const one = process.env.A1_SHOPPING_ONE || realPose;
    if (process.env.A1_SHOPPING_CURRENT_ONLY === '1') {
      await verify(browser, 820, 1180, 'ko');
      await verify(browser, 390, 844, 'en');
      return;
    }
    if (!process.env.A1_SHOPPING_PILOT_ONLY) {
      for (const [width,height] of (one ? [[390,844]] : [[820,1180],[1180,820],[390,844]])) {
        for (const lang of (one ? ['ko'] : ['ko','en'])) await verify(browser, width, height, lang);
      }
      await verify(browser, 820, 1180, 'ko', 'conversation');
    }
    await verify(browser, 744, 1133, 'ko', 'pilot');
    await verify(browser, 390, 844, 'en', 'pilot');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
