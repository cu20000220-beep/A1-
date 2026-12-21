'use strict';
// Playwright Chromium, offline. Exercise the normal file-picker path with a
// repository photo, the bundled pose model, and the home search (not a sample).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const catalog = require('../assets/observed-products.json');
const images = require('../assets/product-images.json');
const root = path.resolve(__dirname, '..'), origin = 'https://a1fashion.pages.dev';
const width = Number(process.env.A1_LIVE_AVATAR_WIDTH || 390);
const proof = process.env.A1_LIVE_AVATAR_EVIDENCE;
const royal = catalog.products.find(p => p.id === 'wikimedia-93069306-217722766');

async function run(browser) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 1180 },
    isMobile: true, hasTouch: true, locale: 'ko-KR', serviceWorkers: 'block'
  });
  const errors = [], requests = [];
  let failObserved = false, failApproved = false, catalogGate, releaseCatalog;
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    requests.push(p);
    if (url.origin !== origin || req.method() !== 'GET' || (url.search && !/^\?v=[a-z0-9.-]+$/i.test(url.search))) {
      errors.push(req.method() + ' ' + url.href);
      return route.abort();
    }
    if (p === '/api/policy') return route.fulfill({ json: {
      localFashionEnabled: true, freeBetaMode: false, billingEnabled: false, accountRequiredForSaving: true
    } });
    if ((failObserved && p === '/assets/observed-products.json') || (failApproved && p === '/assets/approved-products.json')) {
      return route.fulfill({status:503,body:'temporary failure'});
    }
    if (catalogGate && p === '/assets/observed-products.json') await catalogGate;
    if (p.endsWith('.html')) return route.fulfill({ status: 308, headers: { Location: p.slice(0, -5) } });
    const file = path.resolve(root, p === '/' ? 'index.html' : p.slice(1) + (path.extname(p) ? '' : '.html'));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      if (p !== '/favicon.ico') errors.push('missing path ' + p);
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ path: file });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(30000);
  await page.clock.setFixedTime(new Date(Math.max(catalog.observedAt, ...images.products.map(p => p.checkedAt)) + 1000));
  const $ = selector => page.locator(selector);
  const model = $('#studio-personal-model-select'), ready = () => $('#studio-personal-model[data-state=ready] canvas').waitFor();
  const result = $('#lab-local-photo-result'), consent = $('#lab-local-photo-consent'), target = $('#lab-local-fit-target');
  const frame = $('#lab-generated-canvas'), toggle = $('#lab-generated-fit'), again = $('#lab-regenerate-fit');
  const strength = $('#lab-fold-strength');
  const link = result.locator('[data-result-catalog-buy="' + royal.id + '"]');
  const evidence = async name => {
    if (proof) await result.screenshot({ path: path.join(proof, name + '.png') });
  };
  const checkFrame = async () => {
    await $('#lab-generated-canvas[data-generation=local]').waitFor();
    assert.equal(await result.getAttribute('data-fit-target'), 'portrait');
    assert.equal(await result.getAttribute('data-product-id'), royal.id);
    assert.equal(await link.getAttribute('href'), royal.productUrl);
    assert.ok(await link.isVisible() && await again.isVisible() && await again.isEnabled());
    assert.ok(await $('#lab-local-photo-canvas').isHidden());
  };
  const cleared = async () => {
    assert.equal(await frame.getAttribute('data-generation'), null);
    assert.deepEqual(await frame.evaluate(c => [c.width, c.height]), [1, 1]);
    assert.ok(await frame.isHidden() && await again.isHidden() && await toggle.isHidden() && await strength.isHidden());
    assert.equal(await strength.inputValue(), '100');
  };
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await $('#ai-photo').setInputFiles(path.join(root, 'assets/photos/woman.jpg'));
    await $('#ai-analyze').click();
    await $('#ai-photo-reference[data-mode=ai-review][open]').waitFor({ timeout: 135000 });
    assert.ok(await $('#ai-reference-apply').isDisabled() && await $('#ai-result').isHidden());
    await $('#ai-reference-face-confirm').check();
    await $('#ai-reference-apply').click();
    await $('#ai-result[data-photo-mode=ai]').waitFor();
    assert.ok(requests.includes('/assets/vendor/mediapipe/pose_landmark_lite.tflite'));
    assert.ok(requests.some(p => p.startsWith('/assets/vendor/mediapipe/') && p.endsWith('.wasm')));
    assert.ok(await $('#ai-metrics dd').count() >= 2);
    const studio = $('#avatar-quick-studio'), thumb = studio.locator('canvas');
    assert.ok(await studio.isHidden(), 'no personal shortcut before sharing proportions');
    await $('#lab-open-recommend').click();
    await ready();
    assert.ok(await $('#avatar-reference-consent').isChecked() && await $('#avatar-proportion-consent').isChecked());
    assert.ok(await studio.isVisible());
    assert.equal(await $('#avatar-recommendation-results [data-discovery-id]').count(), 0);
    await studio.locator('[data-quick-model=female]').tap();
    await ready();
    assert.equal(await model.inputValue(), 'female');
    assert.equal(await studio.locator('[data-quick-model=female]').getAttribute('aria-pressed'), 'true');
    assert.ok(await thumb.evaluate(c => c.width > 1 && c.height > 1));
    failObserved = failApproved = true;
    await studio.locator('[data-quick-color=black]').tap();
    const failure = studio.getByText(/원하는 색상을 다시/);
    await failure.waitFor();
    assert.ok(await failure.evaluate(el => el.getBoundingClientRect().top < innerHeight));
    // A valid but empty approved feed cannot answer for the failed catalog.
    failApproved = false;
    await studio.locator('[data-quick-color=black]').tap();
    await $('#avatar-conversation-replies article:nth-child(2)').getByText(/상품 자료를 확인할 수 없습니다/).waitFor();
    assert.ok(await failure.isVisible());
    assert.equal(await $('#avatar-recommendation-results').getAttribute('data-state'), 'error');
    failObserved = false;
    // A size change during a slow first load must supersede the XL query.
    const size = $('#avatar-quick-size'), matches = studio.getByRole('button',{name:'추천 후보 보기'});
    const cards = $('#avatar-recommendation-results [data-discovery-fit]');
    const blackM = 'wikimedia-144573623-330289195', blackXL = 'wikimedia-144573623-330289201';
    catalogGate = new Promise(resolve => { releaseCatalog = resolve; });
    const loading = page.waitForRequest('**/assets/observed-products.json');
    await studio.locator('[data-quick-color=black]').tap();
    await loading;
    await size.selectOption('M');
    assert.ok(await matches.isHidden());
    releaseCatalog();
    await $('#avatar-recommendation-results [data-discovery-fit="' + blackM + '"]').waitFor();
    assert.equal(await cards.count(), 1);
    assert.equal(await $('#avatar-conversation-replies a').count(), 1);
    assert.ok(await matches.evaluate(el => el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight));
    assert.ok(await failure.isHidden());
    // The item image loads lazily when the card approaches the viewport.
    await matches.tap();
    await $('#avatar-recommendation-results [data-discovery-fit="' + blackM + '"]:enabled').waitFor();
    // Replace an already rendered card too. No extra color tap is needed.
    await size.selectOption('XL');
    await matches.tap();
    await $('#avatar-recommendation-results [data-discovery-fit="' + blackXL + '"]:enabled').waitFor();
    assert.equal(await cards.count(), 1);
    assert.equal(await $('#avatar-conversation-replies a').count(), 1);
    // Once a typed search takes over, the picker must leave it alone.
    await $('#avatar-conversation-input').fill('파랑 반팔 티셔츠 XL');
    await $('#avatar-conversation-send').click();
    assert.ok(await matches.isHidden());
    await $('#avatar-recommendation-results [data-discovery-fit="' + royal.id + '"]:enabled').waitFor();
    const history = await $('#avatar-conversation-replies').innerText();
    await size.selectOption('M');
    assert.ok(await matches.isHidden());
    assert.equal(await cards.getAttribute('data-discovery-fit'), royal.id);
    assert.equal(await $('#avatar-conversation-replies').innerText(), history);
    await $('#shopping-query').fill('파랑 반팔 티셔츠 XL');
    await $('#shopping-search-form [type=submit]').click();
    await $('#shopping-discovery [data-discovery-fit="' + royal.id + '"]').click();
    await $('#lab-selected-catalog[data-image-state=ready] [data-selected-catalog-buy="' + royal.id + '"]').waitFor();
    assert.equal(await model.inputValue(), 'female');
    assert.equal(await target.inputValue(), 'portrait', 'home selection preserves the consented personal model');
    await $('#lab-garment-outline-suggested').click();
    assert.ok(!await consent.isChecked() && await result.isHidden());
    const direct = $('#lab-direct-fit');
    assert.ok(await direct.isVisible() && await direct.isDisabled());
    assert.ok(await again.isHidden() && await frame.isHidden());
    assert.ok(!requests.some(p => p.includes('fabric-') || p.includes('tryon-examples/')));
    await consent.check();
    assert.ok(await direct.isEnabled());
    const start = performance.now();
    await direct.click();
    await checkFrame();
    const firstMs = Math.round(performance.now() - start);
    assert.ok(requests.includes('/assets/fabric-decoder.js') && requests.includes('/assets/fabric-synthesis.js'));
    await evidence('royal-first');
    // Keep full image data inside the page. Only pixel counts leave Chromium.
    const first = await frame.evaluateHandle(c => c.getContext('2d').getImageData(0, 0, c.width, c.height));
    await page.waitForLoadState('networkidle');
    const count = requests.length;
    async function adjust(value) {
      await strength.fill(value);
      return frame.evaluate(async (c, image) => {
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        const pixels = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let changed=0, outside=0;
        for(let i=0;i<pixels.length;i+=4) {
          if (image.data[i]===pixels[i] && image.data[i+1]===pixels[i+1] && image.data[i+2]===pixels[i+2]) continue;
          const y = Math.floor(i/4/c.width);
          if (y<c.height*.16 || y>c.height*.60) outside++;
          changed++;
        }
        return {changed,outside};
      }, first);
    }
    const soft = await adjust('25');
    assert.ok(soft.changed > 500 && soft.outside===0);
    assert.deepEqual(await adjust('100'), {changed:0,outside:0});
    const refresh = performance.now();
    await again.click();
    await $('#lab-regenerate-fit:enabled').waitFor();
    await checkFrame();
    const nextMs = Math.round(performance.now() - refresh);
    const stats = await frame.evaluate((c, prev) => {
      const { width: w, height: h, data: a } = prev;
      if (c.width !== w || c.height !== h) throw Error('Regeneration resized the frame');
      const b = c.getContext('2d').getImageData(0, 0, w, h).data;
      let ink = 0, cx = 0, cy = 0, changed = 0, outside = 0, core = 0;
      // Locate the bright globe within the chest, allowing different proportions.
      for (let y = Math.round(h * .23); y < h * .36; y++) for (let x = Math.round(w * .49); x < w * .59; x++) {
        const i = 4 * (w * y + x);
        if (Math.min(a[i], a[i+1], a[i+2]) > 160) { ink++; cx += x; cy += y; }
      }
      cx /= ink; cy /= ink;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = 4 * (w * y + x);
        const delta = Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]);
        if (!delta && a[i+3] === b[i+3]) continue;
        if (y < h * .16 || y > h * .60) outside++;
        if ((x-cx)**2 + (y-cy)**2 <= 64) core++;
        if (y > h * .22 && y < h * .5 && x > w * .38 && x < w * .68 && delta >= 6 &&
            a[i+2] > a[i]+55 && b[i+2] > b[i]+55) changed++;
      }
      return { ink, changed, outside, core };
    }, first);
    await first.dispose();
    assert.ok(stats.ink > 150 && stats.changed > 350, 'visible print and new blue shirt folds ' + JSON.stringify(stats));
    assert.equal(stats.core, 0, 'print center preserved');
    assert.equal(stats.outside, 0, 'head and legs preserved');
    await evidence('royal-regenerated');
    assert.deepEqual(requests.slice(count), [], 'no network or model reload to generate another result');
    await $('#lab-local-photo-fit').click();
    assert.ok(await frame.isHidden() && await again.isHidden() && await toggle.isVisible());
    await toggle.click();
    await checkFrame();
    await $('#lab-change-style').tap();
    assert.equal(await $('#avatar-quick-size').inputValue(), 'XL');
    assert.ok(await studio.evaluate(el => el.getBoundingClientRect().top < innerHeight));
    await $('#avatar-quick-size').selectOption('M');
    for (const [color, id] of [['black','wikimedia-144573623-330289195'],['blue','wikimedia-93069306-217722762']]) {
      const item = catalog.products.find(p => p.id === id);
      assert.equal(await $('#avatar-quick-size').inputValue(), 'M');
      await studio.locator('[data-quick-color=' + color + ']').tap();
      const card = $('#avatar-recommendation-results [data-discovery-fit="' + id + '"]:enabled');
      await card.waitFor();
      assert.equal(await $('#avatar-conversation-replies a').count(), 1);
      await card.tap();
      await $('#lab-selected-catalog[data-image-state=ready] [data-selected-catalog-buy="' + id + '"]').waitFor();
      if (color === 'blue') {
        assert.ok(await direct.isHidden(), 'review the Royal outline before fitting');
        await $('#lab-garment-outline-suggested').tap();
      }
      assert.equal(await target.inputValue(), 'portrait');
      assert.ok(!await consent.isChecked() && await result.isHidden() && await direct.isDisabled());
      assert.match(await $('#lab-avatar-option').innerText(), /MODEL B.*Medium/);
      await consent.check();
      await direct.tap();
      await $('#lab-generated-canvas[data-generation=local]').waitFor();
      assert.equal(await result.getAttribute('data-product-id'), id);
      assert.equal(await result.locator('[data-result-catalog-buy]').getAttribute('href'), item.productUrl);
      if (color === 'black') {
        await $('#lab-garment-outline-redraw').tap();
        await cleared();
        assert.ok(!await consent.isChecked());
        await $('#lab-garment-photo-preview').tap({position:{x:40,y:65}});
        await $('#lab-garment-outline-restore').tap();
        await $('#lab-garment-outline-suggested').tap();
        assert.ok(await direct.isVisible() && await direct.isDisabled());
        assert.ok(!await consent.isChecked() && await result.isHidden());
        await consent.check();
        await direct.tap();
        await $('#lab-generated-canvas[data-generation=local]').waitFor();
        assert.equal(await result.getAttribute('data-product-id'), id);
        await $('#lab-change-style').tap();
      }
    }
    await consent.uncheck();
    assert.match(await $('#lab-local-photo-status').innerText(), /동의를 해제/);
    assert.ok(await direct.isDisabled());
    await cleared();
    assert.ok(await result.isHidden());
    await target.selectOption('photo');
    assert.ok(await direct.isHidden());
    await consent.check();
    await $('#lab-local-photo-fit').click();
    await result.waitFor();
    assert.equal(await result.getAttribute('data-fit-target'), 'photo');
    await cleared();
    await $('#lab-clear').click();
    await cleared();
    assert.ok(await studio.isHidden());
    assert.equal(await thumb.evaluate(c => c.width * c.height), 1);
    assert.equal(await $('#lab-avatar-option').textContent(), '');
    assert.equal(await page.evaluate(() => A1CatalogFitting.current()), null);
    assert.deepEqual(errors, []);
    console.log({ width, firstMs, nextMs, ...stats });
    console.log('File picker → local pose → MODEL B → Royal XL → new folds → Black/Royal M → revoke and reset passed');
  } catch (error) {
    console.error(await $('#ai-status, #lab-local-photo-status, #lab-generated-fit').allTextContents(), errors);
    throw error;
  } finally { releaseCatalog?.(); await context.close(); }
}

(async () => {
  const executablePath = process.env.A1_CHROMIUM_PATH || (fs.existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
