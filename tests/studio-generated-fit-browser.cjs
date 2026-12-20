'use strict';
// Node + Playwright Chromium. Real local MediaPipe, public example photographs
// and repository assets only. Both success and failure cases run offline.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('../assets/observed-products.json');
const images = require('../assets/product-images.json');
const root = path.resolve(__dirname, '..'), origin = 'https://a1fashion.pages.dev';
const width = Number(process.env.A1_GENERATED_FIT_WIDTH || 390);
const proof = process.env.A1_GENERATED_FIT_EVIDENCE;
const black = catalog.products.find(p => p.id === 'wikimedia-144573623-330289201');
const royal = catalog.products.find(p => p.id === 'wikimedia-93069306-217722766');

async function run(browser) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 1180 }, isMobile: true,
    hasTouch: true, locale: 'ko-KR', serviceWorkers: 'block'
  });
  const errors = [], examples = [];
  let expected = null, corrupt = false, hold;
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin !== origin || req.method() !== 'GET' || (url.search && !/^\?v=[a-z0-9.-]+$/i.test(url.search))) {
      errors.push(req.method() + ' ' + url.href);
      return route.abort();
    }
    if (p === '/api/policy') return route.fulfill({ json: {
      localFashionEnabled: true, freeBetaMode: false, billingEnabled: false, accountRequiredForSaving: true
    } });
    if (p.endsWith('.html')) return route.fulfill({ status: 308, headers: { Location: p.slice(0, -5) } });
    const file = path.resolve(root, p === '/' ? 'index.html' : p.slice(1) + (path.extname(p) ? '' : '.html'));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      if (p !== '/favicon.ico') errors.push('missing path ' + p);
      return route.fulfill({ status: 404, body: '' });
    }
    if (p.startsWith('/assets/tryon-examples/')) {
      examples.push(p);
      if (p !== expected) errors.push('unexpected example request ' + p);
      // This other model is also a valid 464×1024 WebP. Its dimensions and
      // MIME type alone should not be sufficient to pass image verification.
      if (corrupt) return route.fulfill({ path: path.join(root, 'assets/tryon-examples/male-black.webp') });
      if (hold) await hold;
    }
    return route.fulfill({ path: file });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(25000);
  // Freeze only the calendar date to keep the recorded listings in their validity window.
  await page.clock.setFixedTime(new Date(Math.max(catalog.observedAt, ...images.products.map(p => p.checkedAt)) + 1000));
  const $ = selector => page.locator(selector);
  const model = $('#studio-personal-model-select'), ready = () => $('#studio-personal-model[data-state=ready] canvas').waitFor();
  const result = $('#lab-local-photo-result'), consent = $('#lab-local-photo-consent'), local = $('#lab-local-photo-canvas');
  const generated = $('#lab-generated-canvas'), toggle = $('#lab-generated-fit'), before = $('#lab-local-photo-before');
  const target = $('#lab-local-fit-target'), detail = $('#lab-avatar-detail');
  const evidence = async name => {
    if (proof) await result.screenshot({ path: path.join(proof, name + '.png') });
  };
  // Keep image data in the page. Compare digests to detect blank, stale or substituted frames.
  const digest = canvas => canvas.evaluate(async c => {
    const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)));
  });
  const example = async product => '/assets/tryon-examples/' + await model.inputValue() +
    (product === black ? '-black.webp' : '-royal.webp');

  async function review() {
    await $('#ai-photo-reference[data-mode="ai-review"][open]').waitFor({ timeout: 135000 });
    await $('#ai-reference-face-confirm').check();
    await $('#ai-reference-apply').click();
    await $('#ai-result[data-photo-mode=ai]').waitFor();
  }
  async function select(product) {
    await $('#avatar-conversation-input').fill((product === black ? '검정' : '파랑') + ' 반팔 티셔츠 XL');
    await $('#avatar-conversation-send').click();
    await $('#avatar-recommendation-results [data-discovery-fit="' + product.id + '"]').click();
    await $('#lab-selected-catalog[data-image-state=ready] [data-selected-catalog-buy="' + product.id + '"]').waitFor();
    assert.equal(await target.inputValue(), 'portrait');
    if (product === royal) await $('#lab-garment-outline-suggested').click();
  }
  async function sameProduct(product) {
    assert.equal(await result.getAttribute('data-product-id'), product.id);
    assert.equal(await result.getAttribute('data-fit-target'), 'portrait');
    const link = result.locator('[data-result-catalog-buy="' + product.id + '"]');
    assert.ok(await link.isVisible());
    assert.equal(await link.getAttribute('href'), product.productUrl);
    assert.ok(await consent.isChecked());
  }
  async function erased() {
    assert.ok(await generated.isHidden());
    assert.deepEqual(await generated.evaluate(c => [c.width, c.height]), [1, 1]);
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  }
  async function reset() {
    await erased();
    assert.ok(await toggle.isHidden() || await toggle.isDisabled());
    assert.ok(await result.isHidden());
    assert.equal(await consent.isChecked(), false);
    assert.equal(await local.evaluate(c => c.width * c.height), 1);
  }
  async function original(product, snapshot) {
    await sameProduct(product);
    await erased();
    assert.ok(await toggle.isVisible() && await toggle.isEnabled());
    assert.ok(await local.isVisible());
    if (snapshot) assert.deepEqual(await digest(local), snapshot, 'same 2D shirt survives a mode change or failure');
  }
  async function fit(product) {
    await ready();
    await reset();
    await consent.check();
    await $('#lab-local-photo-fit').click();
    await result.waitFor();
    await original(product);
    return digest(local);
  }
  async function show(product, name) {
    expected = await example(product);
    await toggle.click();
    await generated.waitFor();
    assert.ok(examples.includes(expected), 'only the opted-in model and shirt image is loaded');
    expected = null;
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.ok(await local.isHidden());
    await sameProduct(product);
    const chest = await generated.evaluate(c => {
      const pixels = c.getContext('2d').getImageData(c.width*.41, c.height*.23, c.width*.2, c.height*.18).data;
      let print = 0, dark = 0, blue = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i+3]) continue;
        if (Math.min(pixels[i], pixels[i+1], pixels[i+2]) > 160) print++;
        if (pixels[i+2] > pixels[i]+55 && pixels[i+2] > pixels[i+1]+25) blue++;
        if (Math.max(pixels[i], pixels[i+1], pixels[i+2]) < 100) dark++;
      }
      return { print, blue, dark };
    });
    assert.ok(chest.print > 150, 'the light globe print appears on the chest');
    assert.ok((product === royal ? chest.blue : chest.dark) > 5000, 'the shirt is the requested color');
    if (name) await evidence(name);
    return digest(generated);
  }

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await $('#ai-sample-check summary').click();
    await $('#ai-sample-analyze').click();
    await review();
    await $('#lab-open-recommend').click();
    await ready();
    await select(black);
    const first = await fit(black);
    assert.deepEqual(examples, [], 'no generated asset before asking for it');
    const firstGenerated = await show(black, 'A-black');
    assert.notDeepEqual(firstGenerated, first);
    const fullWidth = (await generated.boundingBox()).width;
    await detail.click();
    assert.ok((await generated.boundingBox()).width > fullWidth);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await before.check();
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.ok(await local.isVisible() && await generated.isHidden());
    assert.ok(await local.evaluate(c => {
      const portrait = document.querySelector('#studio-personal-model-output canvas');
      // Ignore the local preview disclaimer below the figure.
      const read = el => el.getContext('2d').getImageData(0, 0, c.width, Math.floor(c.height * .9)).data;
      const base = read(portrait);
      return read(c).every((value, i) => value === base[i]);
    }), 'compare restores the personalized base without the selected shirt');
    await before.uncheck();
    await generated.waitFor();
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await digest(generated), firstGenerated);
    assert.equal(await detail.getAttribute('aria-pressed'), 'true');
    await detail.click();
    await toggle.click();
    await original(black, first);
    await show(black);
    await model.selectOption('female');
    await ready();
    await reset();

    // Supply a mismatched image for a previously unrequested model. A retry must
    // still work on the same product, without overwriting the local preview.
    const second = await fit(black);
    expected = await example(black);
    corrupt = true;
    await Promise.all([page.waitForResponse(r => new URL(r.url()).pathname === expected), toggle.click()]);
    await $('#lab-generated-fit:enabled[aria-pressed=false]').waitFor();
    corrupt = false;
    expected = null;
    await original(black, second);
    const female = await show(black, 'B-black');
    await $('#avatar-proportion-input details summary').click();
    await $('#avatar-proportion-shoulder-width-cm').fill('36');
    await $('#avatar-proportion-hip-width-cm').fill('40');
    await $('#avatar-proportion-apply').click();
    await ready();
    await reset();
    await fit(black);
    assert.notDeepEqual(await show(black, 'B-black-adjusted'), female, 'new proportions change the generated frame');
    await consent.uncheck();
    await reset();

    // Generated previews cannot target the visitor's own analysis photograph.
    await target.selectOption('photo');
    await consent.check();
    await $('#lab-local-photo-fit').click();
    await result.waitFor();
    assert.equal(await result.getAttribute('data-fit-target'), 'photo');
    await erased();
    assert.ok(await toggle.isHidden());

    await select(royal);
    await fit(royal);
    await show(royal, 'B-royal');
    await model.selectOption('male');
    await fit(royal);
    // Revoke permission while the first response for this combination is in flight.
    let release;
    hold = new Promise(resolve => { release = resolve; });
    expected = await example(royal);
    try {
      await Promise.all([page.waitForRequest(r => new URL(r.url()).pathname === expected), toggle.click()]);
      await consent.uncheck();
      await reset();
    } finally { release(); hold = null; }
    await page.waitForLoadState('networkidle');
    expected = null;
    await reset();
    await fit(royal);
    await show(royal, 'A-royal');

    await $('#ai-photo').setInputFiles(path.join(root, 'assets/photos/woman.jpg'));
    await reset();
    await review();
    await ready();
    await $('#lab-garment-outline-suggested').click();
    await target.selectOption('portrait');
    await fit(royal);
    await show(royal, 'A-royal-replacement');
    await $('#lab-clear').click();
    await reset();
    assert.equal(await page.evaluate(() => A1CatalogFitting.current()), null);
    assert.deepEqual(errors, []);
    console.log(width, 'px: generated A/B, variants, opt-in, compare, zoom, failures, replacement and cleanup passed');
  } catch (error) {
    console.error(await $('#ai-status, #lab-local-photo-status, #lab-generated-fit').allTextContents(), errors);
    if (proof) await page.screenshot({ path: path.join(proof, 'failure.png') }).catch(() => {});
    throw error;
  } finally { await context.close(); }
}

(async () => {
  const executablePath = process.env.A1_CHROMIUM_PATH || (fs.existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
