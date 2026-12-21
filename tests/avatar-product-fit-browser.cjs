'use strict';
// Run with Node + Playwright Chromium. This exercises the bundled MediaPipe
// model, the two public studio frames and local product images, with no server.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const observations = require('../assets/observed-products.json');
const images = require('../assets/product-images.json');

const root = path.resolve(__dirname, '..');
const origin = 'https://a1fashion.pages.dev';
const proof = process.env.A1_AVATAR_FIT_EVIDENCE;
const width = Number(process.env.A1_AVATAR_FIT_WIDTH || 390);
const black = 'wikimedia-144573623-330289201', royal = 'wikimedia-93069306-217722766';

async function run(browser) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 1180 },
    hasTouch: true, isMobile: true, locale: 'ko-KR', serviceWorkers: 'block'
  });
  const requests = new Set(), errors = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname;
    // Nothing can leave the browser. Only cache-version query strings are expected.
    if (url.origin !== origin || request.method() !== 'GET' || (url.search && !/^\?v=[a-z0-9.-]+$/i.test(url.search))) {
      errors.push(request.method() + ' ' + url.href);
      return route.abort();
    }
    requests.add(p);
    if (p === '/api/policy') return route.fulfill({ json: {
      localFashionEnabled: true, freeBetaMode: false, billingEnabled: false, accountRequiredForSaving: true
    } });
    if (p.endsWith('.html')) return route.fulfill({ status: 308, headers: { Location: p.slice(0, -5) } });
    const file = path.resolve(root, p === '/' ? 'index.html' : p.slice(1) + (path.extname(p) ? '' : '.html'));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      if (p !== '/favicon.ico') errors.push('missing path ' + p);
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ path: file });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => errors.push(error.message));
  // Pin catalog freshness to these records, independent of the test machine date.
  await page.clock.setFixedTime(new Date(Math.max(observations.observedAt, ...images.products.map(p => p.checkedAt)) + 1000));
  const $ = selector => page.locator(selector);
  const model = $('#studio-personal-model-select'), portrait = $('#studio-personal-model-output canvas');
  const ready = () => $('#studio-personal-model[data-state="ready"] canvas').waitFor();
  const target = $('#lab-local-fit-target'), consent = $('#lab-local-photo-consent'), apply = $('#lab-local-photo-fit');
  const result = $('#lab-local-photo-result'), canvas = $('#lab-local-photo-canvas'), hide = $('#lab-local-photo-before');
  const detail = $('#lab-avatar-detail');
  const evidence = async (name, element) => {
    if (proof) await element.screenshot({ path: path.join(proof, name + '.png') });
  };

  async function review() {
    await $('#ai-photo-reference[data-mode="ai-review"][open]').waitFor({ timeout: 135000 });
    assert.ok(await $('#ai-reference-apply').isDisabled());
    assert.ok(await $('#ai-result').isHidden());
    assert.equal(await portrait.count(), 0);
    await $('#ai-reference-face-confirm').check();
    await $('#ai-reference-apply').click();
    await $('#ai-result[data-photo-mode="ai"]').waitFor();
    assert.ok(await $('#ai-metrics dd').count() >= 2);
    assert.ok(requests.has('/assets/vendor/mediapipe/pose_landmark_lite.tflite'));
    assert.ok([...requests].some(p => p.startsWith('/assets/vendor/mediapipe/') && p.endsWith('.wasm')));
    return $('#ai-metrics dd').allTextContents();
  }

  async function enableProportions() {
    assert.equal(await $('#avatar-reference-consent').isChecked(), false);
    assert.equal(await $('#avatar-proportion-consent').isChecked(), false);
    await $('#lab-open-recommend').click();
    await ready();
    assert.ok(await $('#avatar-reference-consent').isChecked());
    assert.ok(await $('#avatar-proportion-consent').isChecked());
    assert.ok(await $('#avatar-proportion-input .shopping-proportion-summary dd').count() >= 2);
  }

  async function select(id) {
    await $('#avatar-conversation-input').fill((id === black ? '검정' : '파랑') + ' 반팔 티셔츠 XL');
    await $('#avatar-conversation-send').click();
    const card = $('#avatar-recommendation-results [data-discovery-id="' + id + '"]');
    const item = observations.products.find(p => p.id === id);
    assert.equal(item.offerSize, 'X-Large');
    assert.equal(new URL(item.productUrl).searchParams.get('variant'), item.variantId);
    assert.equal(await card.locator('[data-discovery-buy]').getAttribute('href'), item.productUrl);
    await card.locator('[data-discovery-fit]').click();
    const seller = $('#lab-selected-catalog[data-image-state="ready"] [data-selected-catalog-buy="' + id + '"]');
    await seller.waitFor();
    assert.equal(await seller.getAttribute('href'), item.productUrl);
    assert.ok(requests.has(images.products.find(p => p.id === id).imageUrl));
    await target.waitFor();
    assert.equal(await target.inputValue(), 'portrait', 'avatar recommendations default to the personalized portrait');
    if (id === royal) await $('#lab-garment-outline-suggested').click();
    return item;
  }

  async function noFit() {
    assert.equal(await consent.isChecked(), false, 'fitting consent is separate and target-specific');
    assert.ok(await result.isHidden());
    assert.equal(await canvas.evaluate(c => c.width * c.height), 1);
    assert.equal(await result.getAttribute('data-product-id'), null);
    assert.equal(await detail.getAttribute('aria-pressed'), 'false');
  }

  async function fit(item, which, suffix = '') {
    const name = (item.id === black ? 'black' : 'royal') + '-' + (which === 'male' ? 'A' : 'B') + suffix;
    if (await model.inputValue() !== which) await model.selectOption(which);
    await ready();
    await noFit();
    if (await target.inputValue() !== 'portrait') await target.selectOption('portrait');
    await noFit();
    if (await apply.isEnabled()) await apply.click();
    await noFit();
    await consent.check();
    await apply.click();
    await result.waitFor();
    assert.equal(await result.getAttribute('data-fit-target'), 'portrait');
    assert.equal(await result.getAttribute('data-pose-alignment'), 'mesh');
    assert.equal(await result.getAttribute('data-product-id'), item.id);
    assert.equal(await result.locator('[data-result-catalog-buy="' + item.id + '"]').getAttribute('href'), item.productUrl);
    assert.equal(await hide.isChecked(), false);
    await detail.waitFor();
    assert.equal(await detail.getAttribute('aria-pressed'), 'false', 'each model starts in full view');
    await evidence(name, canvas);
    // Compare the actual rendered pixels against the same frame with the
    // product hidden. An unrelated canvas, text change or empty layer fails.
    const fitted = await canvas.evaluateHandle(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data);
    const zoom = item.id === royal && !suffix;
    const fullWidth = (await canvas.boundingBox()).width;
    if (zoom) {
      await evidence(name + '-result', result);
      await detail.click();
      assert.equal(await detail.getAttribute('aria-pressed'), 'true');
      assert.ok((await canvas.boundingBox()).width > fullWidth, 'detail view enlarges the shirt');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await evidence(name + '-detail', result);
    }
    await hide.check();
    if (zoom) {
      assert.equal(await detail.getAttribute('aria-pressed'), 'true');
      await evidence(name + '-detail-base', result);
    } else await evidence(name + '-base', canvas);
    const stats = await canvas.evaluate((c, fitted) => {
      const base = document.querySelector('#studio-personal-model-output canvas');
      const w = c.width, h = c.height;
      const get = el => el.getContext('2d').getImageData(0, 0, w, h).data;
      const original = get(base), hidden = get(c);
      let changed = 0, head = 0, legs = 0, wrongBase = 0, blue = 0, dark = 0, print = 0;
      const isBlue = (r, g, b) => b > r + 55 && b > g + 30;
      // The old rectangular placement left both of MODEL A's black shoulders
      // exposed under Royal. Sample inside each personalized shoulder seam.
      const sleeves = base.fittingContour.shoulders.map(({x, y}, side) => {
        let covered = 0;
        for (let dy = 7; dy <= 13; dy++) for (let dx = 1; dx <= 7; dx++) {
          const i = ((Math.round(y) + dy) * w + Math.round(x) + (side ? -dx : dx)) * 4;
          if (isBlue(fitted[i], fitted[i+1], fitted[i+2])) covered++;
        }
        return covered;
      });
      // Follow each projected sleeve opening through the elbow to the hand.
      // Compare only these two studio fixtures to their own hand colors.
      // MODEL B's old cream sleeves have less than half the hand's R−B.
      const arms = base.fittingContour.cuffs.map((wrist, side) => {
        const elbow = base.fittingLandmarks[9 - side];
        const pit = base.fittingContour.armpits[side], edge = base.fittingContour.sleeveEnds[side];
        const start = { x: (pit.x + edge.x) / 2, y: Math.max(pit.y, edge.y) + 5 };
        const warmth = (x, y) => {
          const i = (Math.round(y) * w + Math.round(x)) * 4;
          return fitted[i] - fitted[i + 2];
        };
        const hand = [];
        for (let dy = 6; dy <= 12; dy++) for (let dx = -3; dx <= 3; dx++) {
          hand.push(warmth(wrist.x + dx, wrist.y + dy));
        }
        const reference = hand.sort((a, b) => a - b)[Math.floor(hand.length / 2)];
        let total = 0, covered = 0, run = 0, gap = 0;
        for (let y = Math.ceil(start.y); y <= wrist.y + 5; y++) {
          const [from, to] = y < elbow.y ? [start, elbow] : [elbow, wrist];
          const t = Math.min(1, (y - from.y) / (to.y - from.y));
          const x = from.x + (to.x - from.x) * t;
          let count = 0;
          for (let dx = -4; dx <= 4; dx++) {
            if (warmth(x + dx, y) >= reference * .55) count++;
          }
          total++;
          if (count >= 5) { covered++; run = 0; }
          else gap = Math.max(gap, ++run);
        }
        return { reference, total, covered, gap };
      });
      for (let y = 0; y < h * .9; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (original[i] !== hidden[i] || original[i+1] !== hidden[i+1] || original[i+2] !== hidden[i+2]) wrongBase++;
        const r = fitted[i], g = fitted[i+1], b = fitted[i+2];
        if (Math.abs(r-hidden[i]) + Math.abs(g-hidden[i+1]) + Math.abs(b-hidden[i+2]) < 24) continue;
        if (y < h * .16) head++;
        if (y > h * .72) legs++;
        if (y > h * .22 && y < h * .5 && x > w * .38 && x < w * .65) {
          changed++;
          if (isBlue(r, g, b)) blue++;
          if (Math.max(r, g, b) < 110) dark++;
          if (x > w * .46 && x < w * .59 && y < h * .32 && Math.min(r, g, b) > 160) print++;
        }
      }
      return { changed, head, legs, wrongBase, blue, dark, print, sleeves, arms, area: w * h };
    }, fitted);
    console.log(name, stats.changed, 'changed pixels on the torso');
    assert.equal(stats.wrongBase, 0, 'hidden product restores the personalized portrait');
    assert.equal(stats.head + stats.legs, 0, 'shirt stays clear of head and legs');
    assert.ok(stats.changed > .012 * stats.area, 'shirt visibly covers the torso');
    assert.ok((item.id === royal ? stats.blue : stats.dark) > .01 * stats.area, 'requested color is visible');
    assert.ok(stats.print > 100, 'the light globe print stays visible on the chest');
    if (item.id === royal) assert.ok(stats.sleeves.every(count => count >= 25), 'blue covers both shoulders');
    for (const [side, arm] of stats.arms.entries()) {
      const label = name + ' arm ' + side + ' ' + JSON.stringify(arm);
      assert.ok(arm.reference > 34 && arm.total > 50, label + ' needs a visible hand and forearm');
      assert.ok(arm.covered >= .94 * arm.total, label + ' still shows the long-sleeve base');
      assert.ok(arm.gap <= 3, label + ' should be continuous from the shirt to the hand');
    }
    await hide.uncheck();
    if (zoom) {
      assert.equal(await detail.getAttribute('aria-pressed'), 'true');
      await detail.click();
      assert.equal(await detail.getAttribute('aria-pressed'), 'false');
      assert.equal((await canvas.boundingBox()).width, fullWidth);
    }
    assert.ok(await canvas.evaluate((c, previous) => {
      const now = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      return now.every((value, i) => value === previous[i]);
    }, fitted), 'showing the garment restores the original fit');
    await fitted.dispose();
  }

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await $('#ai-sample-check summary').click();
    await $('#ai-sample-analyze').click();
    const originalMetrics = await review();
    await enableProportions();
    const first = await select(black);
    await fit(first, 'male');
    await detail.click();
    assert.equal(await detail.getAttribute('aria-pressed'), 'true');
    await fit(first, 'female');
    const shoulderSpan = () => portrait.evaluate(c => Math.abs(c.fittingLandmarks[0].x - c.fittingLandmarks[1].x));
    const span = await shoulderSpan();
    await $('#avatar-proportion-input details summary').click();
    await $('#avatar-proportion-shoulder-width-cm').fill('36');
    await $('#avatar-proportion-hip-width-cm').fill('40');
    await $('#avatar-proportion-apply').click();
    await ready();
    assert.ok(await shoulderSpan() < span, 'entered shoulder/hip ratio reshapes the model');
    await fit(first, 'female', '-adjusted');
    await $('#avatar-proportion-reset').click();
    await ready();
    await noFit();
    assert.equal(await shoulderSpan(), span, 'clearing manual values restores the analyzed proportions');
    const second = await select(royal);
    await fit(second, 'female');
    await fit(second, 'male');
    // A new photo preserves the public item, but requires a fresh crop review
    // and fitting permission. Both photos are public local project fixtures.
    await $('#ai-photo').setInputFiles(path.join(root, 'assets/photos/woman.jpg'));
    await noFit();
    assert.ok(await $('#ai-result').isHidden());
    assert.equal(await portrait.count(), 0);
    assert.equal(await page.evaluate(() => A1CatalogFitting.current()?.id), second.id);
    assert.notDeepEqual(await review(), originalMetrics);
    await ready();
    await $('#lab-garment-outline-suggested').click();
    await fit(second, 'male', '-replacement');
    await target.selectOption('photo');
    await noFit();
    await target.selectOption('portrait');
    await noFit();

    // The same Black XL was targeted at MODEL A by the avatar chat above.
    // Home preserves the consented avatar. The user may explicitly switch
    // to fitting on the analysis photo, with fresh permission.
    assert.ok(await $('#avatar-reference-consent').isChecked());
    assert.ok(await $('#avatar-proportion-consent').isChecked());
    await $('#shopping-query').fill('검정 반팔 티셔츠 XL');
    await $('#shopping-search-form button[type=submit]').click();
    await $('#shopping-discovery [data-discovery-fit="' + black + '"]').click();
    await $('#lab-selected-catalog[data-image-state=ready] [data-selected-catalog-buy="' + black + '"]').waitFor();
    await target.waitFor();
    assert.equal(await target.inputValue(), 'portrait');
    await noFit();
    await target.selectOption('photo');
    assert.equal(await target.inputValue(), 'photo');
    await noFit();
    await consent.check();
    await apply.click();
    await result.waitFor();
    assert.equal(await result.getAttribute('data-fit-target'), 'photo');
    assert.ok(await detail.isHidden(), 'portrait detail controls stay off the photo preview');
    assert.equal(await result.getAttribute('data-product-id'), black);
    assert.equal(await result.locator('[data-result-catalog-buy]').getAttribute('href'), first.productUrl);

    await $('#lab-clear').click();
    await noFit();
    assert.ok(await $('#ai-result').isHidden());
    assert.equal(await portrait.count(), 0);
    assert.equal(await page.evaluate(() => A1CatalogFitting.current()), null);
    assert.equal(await $('[data-discovery-id], [data-selected-catalog-buy], #avatar-conversation-replies article').count(), 0);
    assert.equal(await $('#ai-clean-canvas').evaluate(c => c.width * c.height), 1);
    assert.equal(await $('#avatar-reference-consent').isChecked(), false);
    assert.equal(await $('#avatar-proportion-consent').isChecked(), false);
    assert.deepEqual(errors, []);
    console.log('Bundled MediaPipe → personalized A/B → both XL variants → profile changes and cleanup passed.');
  } catch (error) {
    console.error(await $('#ai-status, #lab-local-photo-status, #studio-personal-model-status').allTextContents(), errors);
    await evidence('failure', page).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

(async () => {
  const executablePath = process.env.A1_CHROMIUM_PATH || (fs.existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
