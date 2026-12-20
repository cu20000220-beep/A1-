'use strict';
// Local touch-browser regression. The clipboard is a test double. No writes
// reach the system clipboard, a seller, or an external service.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const observations = require('../assets/observed-products.json');
const images = require('../assets/product-images.json');
const root = path.resolve(__dirname, '..'), origin = 'https://link-copy.a1fashion.pages.dev';
const black = observations.products.find(row => row.variantId === '330289201');
const royal = observations.products.find(row => row.variantId === '217722766');

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (req.method() !== 'GET' || url.origin !== origin || url.pathname.startsWith('/api/')) {
      errors.push(req.method() + ' ' + req.url());
      return route.abort();
    }
    if (url.pathname === '/product-lab.html') return route.fulfill({ status: 308, headers: { Location: '/product-lab' } });
    const file = path.resolve(root, url.pathname === '/' ? 'index.html' : url.pathname === '/product-lab' ? 'product-lab.html' : url.pathname.slice(1));
    assert.ok(file.startsWith(root + path.sep));
    if (!fs.existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: file });
  });
  await page.addInitScript(() => {
    window.copies = [];
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(url) {
        window.copies.push(url);
        if (window.mode === 'deny') throw new Error('denied');
        if (window.mode === 'pending') await new Promise((_, reject) => { window.rejectCopy = reject; });
      }
    } });
  });
  // Exercise both items only within the reviewed data's original validity period.
  await page.clock.setFixedTime(new Date(Math.max(observations.observedAt, ...images.products.map(row => row.checkedAt)) + 1000));
  await page.goto(origin + '/');
  const selected = page.locator('#lab-selected-catalog'), result = page.locator('#lab-local-photo-result');
  const select = async (message, product) => {
    await page.locator('#shopping-query').fill(message);
    await page.locator('#shopping-search-form button[type=submit]').click();
    await page.locator('#shopping-discovery [data-discovery-fit="' + product.id + '"]').click();
    await selected.locator('[data-selected-catalog-buy="' + product.id + '"]').waitFor();
    await page.locator('#lab-selected-catalog[data-image-state=ready]').waitFor();
  };
  await page.locator('#ai-sample-check summary').click();
  await page.locator('#ai-sample-manual').click();
  await page.locator('#ai-reference-face-confirm').check();
  await page.locator('#ai-reference-apply').click();
  await select('검정 반팔 티셔츠 XL', black);
  const button = selected.locator('[data-catalog-copy]'), link = selected.locator('[data-selected-catalog-buy]');
  const copies = () => page.evaluate(() => window.copies);
  assert.equal(await button.innerText(), '상품 링크 복사');
  await button.evaluate(b => b.click());
  await link.evaluate((a, url) => { a.href = url; }, royal.productUrl);
  await button.click();
  assert.deepEqual(await copies(), [], 'synthetic click and tampered URL both blocked');
  await link.evaluate((a, url) => { a.href = url; }, black.productUrl);
  await button.click();
  assert.deepEqual(await copies(), [black.productUrl]);
  assert.match(await selected.locator('[data-catalog-copy-status]').innerText(), /Safari/);
  await page.locator('#lab-local-photo-consent').check();
  await page.locator('#lab-local-photo-fit').click();
  await result.waitFor();
  await page.evaluate(() => { window.mode = 'deny'; });
  await result.locator('[data-catalog-copy]').click();
  const address = result.locator('[data-catalog-address]');
  await address.waitFor();
  assert.equal(await address.inputValue(), black.productUrl);
  assert.ok(await address.evaluate(a => a.readOnly && a === document.activeElement && a.selectionStart === 0 && a.selectionEnd === a.value.length));
  assert.match(await result.locator('[data-catalog-copy-status]').innerText(), /길게 눌러/);
  await page.evaluate(() => { A1I18n.setLanguage('en'); window.mode = 'pending'; });
  assert.equal(await button.innerText(), 'Copy product link');
  assert.match(await result.locator('[data-catalog-copy-status]').innerText(), /Press and hold/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button.click();
  assert.ok(await button.isDisabled());
  await select('파랑 반팔 티셔츠 XL', royal);
  await page.evaluate(() => { window.rejectCopy(new Error('old request')); window.mode = 'allow'; });
  assert.equal(await selected.locator('[data-catalog-address]').isVisible(), false);
  assert.equal(await selected.locator('[data-catalog-copy-status]').textContent(), '');
  await button.click();
  assert.deepEqual(await copies(), [black.productUrl, black.productUrl, black.productUrl, royal.productUrl]);
  await page.locator('#lab-clear').click();
  assert.equal(await page.locator('[data-catalog-address],[data-catalog-copy]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Exact Black and Royal XL links, fallback selection, delayed denial, Korean/English and reset passed.');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.A1_CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try { await check(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
