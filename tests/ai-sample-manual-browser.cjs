'use strict';
// New explicit "start 2D with the public example photo" path: no AI, no WebGL, no model.
// Linux Chromium with WebGL disabled; the public example is the repository's own assets/photos/man.jpg.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { confirmAnalysisCrop } = require('./helpers/confirm-analysis-crop.cjs');

const root = path.resolve(__dirname, '..');
const origin = 'https://sample-manual.a1fashion.pages.dev';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const forbidden = /mediapipe|\.tflite|\.glb|pose_solution|\/api\//i;

// Counts every Pose construction/send and form submission; the mock only exists to detect AI use.
function instrument(noWebgl) {
  window.__ai = { ctor: 0, send: 0, submits: 0, analysisReady: 0, referenceReady: [] };
  document.addEventListener('a1:analysis-ready', () => { window.__ai.analysisReady++; });
  document.addEventListener('a1:photo-reference-ready', e => { window.__ai.referenceReady.push(e.detail?.mode); });
  document.addEventListener('submit', e => { if (e.target.id === 'ai-form') window.__ai.submits++; }, true);
  window.Pose = class {
    constructor() { window.__ai.ctor++; }
    setOptions() {} onResults(fn) { this.result = fn; }
    async initialize() {} async reset() {} async close() {}
    async send() {
      window.__ai.send++;
      const points = Array.from({ length: 33 }, (_, index) => ({ x: .5, y: .5, visibility: index < 11 ? 0 : .99 }));
      const body = { 11: [.3, .2], 12: [.7, .2], 23: [.36, .45], 24: [.64, .45], 25: [.36, .65], 26: [.64, .65], 27: [.36, .9], 28: [.64, .9] };
      for (const [index, [x, y]] of Object.entries(body)) points[index] = { x, y, visibility: .99 };
      this.result({ poseLandmarks: points });
    }
  };
  // No WebGL at all, like the devices this path is for.
  const original = HTMLCanvasElement.prototype.getContext;
  if (noWebgl) HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    return /webgl/i.test(String(type)) ? null : original.call(this, type, ...rest);
  };
}

async function open(browser, { lang = 'ko', delayExample = false, noWebgl = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    deviceScaleFactor: 1, locale: lang === 'ko' ? 'ko-KR' : 'en-US' });
  const requests = [], errors = [];
  let release; const gate = new Promise(resolve => { release = resolve; });
  let seen; const seenExample = new Promise(resolve => { seen = resolve; });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    assert.equal(request.method(), 'GET', 'nothing is uploaded');
    if (url.origin !== origin) { await route.abort('blockedbyclient'); return; }
    requests.push(url.pathname);
    if (url.pathname.endsWith('.html')) { await route.fulfill({ status: 308, headers: { Location: url.pathname.slice(0, -5) }, body: '' }); return; }
    if (url.pathname === '/assets/photos/man.jpg' && delayExample) { seen(); await gate; }
    const relative = url.pathname === '/' ? 'index.html' : ['/product-lab', '/fitting-studio'].includes(url.pathname) ? url.pathname.slice(1) + '.html' : url.pathname.slice(1);
    const file = path.resolve(root, relative);
    assert.ok(file.startsWith(root + path.sep));
    if (!fs.existsSync(file)) { await route.fulfill({ status: relative === 'favicon.ico' ? 204 : 404, body: '' }); return; }
    await route.fulfill({ body: fs.readFileSync(file), contentType: mime[path.extname(file)] || 'application/octet-stream' });
  });
  await context.addInitScript(instrument, noWebgl);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/', { waitUntil: 'networkidle' });
  await page.evaluate(language => A1I18n.setLanguage(language), lang);
  return { context, page, requests, errors, release, seenExample };
}

const ai = page => page.evaluate(() => window.__ai);
const exampleRequests = requests => requests.filter(file => file === '/assets/photos/man.jpg').length;

// Playwright scrolls offscreen inputs into view when clicking. Check the
// user's viewport first, before the next interaction can hide a regression.
async function visibleStep(page, first, last) {
  await page.waitForFunction(([first, last]) => {
    const top = document.querySelector(first)?.getBoundingClientRect();
    const bottom = document.querySelector(last)?.getBoundingClientRect();
    return top?.height && bottom?.height && top.top >= document.querySelector('header').getBoundingClientRect().bottom - 1
      && bottom.bottom <= innerHeight + 1;
  }, [first, last], { timeout: 5000 });
}

async function manualFlow(browser) {
  const t = await open(browser);
  const { page, requests } = t;
  try {
    assert.equal(await page.evaluate(() => (() => { const c = document.createElement('canvas'); return c.getContext('webgl') || c.getContext('webgl2'); })()), null, 'WebGL is unavailable');
    // Opening the region alone must not download or replace anything.
    assert.equal(exampleRequests(requests), 0);
    await page.locator('#ai-sample-check > summary').click();
    assert.equal(exampleRequests(requests), 0, 'opening the section does not download the example');
    assert.match(await page.locator('#ai-sample-check').innerText(), /대체|바꿉니다/, 'the replacement notice is shown');
    // An already-checked avatar consent must not turn the manual path into an AI run.
    const consent = page.locator('#avatar-reference-consent');
    if (await consent.count()) await consent.check();

    await page.locator('#ai-sample-manual').click();
    await page.locator('#ai-photo-reference[open]').waitFor();
    await visibleStep(page, '#ai-reference-crop', '#ai-reference-apply');
    assert.equal(exampleRequests(requests), 1);
    assert.equal(await page.locator('#ai-photo-reference').getAttribute('data-mode'), 'manual');
    assert.equal(await page.locator('#ai-reference-apply').isDisabled(), true, 'nothing is used before the face confirmation');
    assert.equal(await page.locator('#ai-result').isVisible(), false, 'no analysis result before confirmation');
    assert.equal(await page.locator('[data-discovery-id]').count(), 0, 'no clothing before an explicit request');
    let state = await ai(page);
    assert.deepEqual([state.ctor, state.send, state.submits, state.analysisReady, state.referenceReady], [0, 0, 0, 0, []],
      'no Pose, form submit, analysis or reference event before the user confirms');
    assert.equal(requests.some(file => forbidden.test(file)), false, 'no model/WebGL asset was requested: ' + requests.filter(file => forbidden.test(file)));

    await page.locator('#ai-reference-face-confirm').check();
    await page.locator('#ai-reference-apply').click();
    await page.locator('#ai-result[data-photo-mode=manual]').waitFor();
    await visibleStep(page, '#ai-canvas', '#ai-summary');
    state = await ai(page);
    assert.deepEqual([state.ctor, state.send, state.submits, state.analysisReady, state.referenceReady], [0, 0, 0, 0, ['manual']],
      'only the manual reference event exists; no AI success event or metrics were invented');
    assert.equal(await page.locator('#ai-metrics').innerText().then(value => value.trim()), '', 'no body measurements are shown');
    assert.equal(requests.some(file => forbidden.test(file)), false);

    // Recommendation entry: continue goes to the explicit search; nothing is listed until a request.
    await page.locator('#ai-reference-continue').click();
    assert.equal(await page.locator('[data-discovery-id]').count(), 0, 'continuing lists nothing by itself');
    await page.locator('#shopping-query').fill('검정 반팔 티셔츠 XL');
    await page.locator('#shopping-search-form button[type=submit], #shopping-search-form [type=submit]').first().click();
    await page.locator('#shopping-discovery [data-discovery-id]').first().waitFor({ state: 'visible' });
    assert.equal((await ai(page)).analysisReady, 0);
    assert.deepEqual(t.errors, []);
    console.log('Manual example (390px, no WebGL): button -> face confirmation -> manual 2D photo -> explicit recommendation; 0 Pose/submit/model requests.');
  } finally { await t.context.close(); }
}

async function pendingCancelAndReplace(browser) {
  // Cancel while the example is still downloading.
  let t = await open(browser, { delayExample: true });
  try {
    await t.page.locator('#ai-sample-check > summary').click();
    await t.page.locator('#ai-sample-manual').click();
    await t.seenExample;
    await t.page.locator('#ai-clear').click();
    t.release();
    await t.page.waitForLoadState('networkidle');
    assert.equal(await t.page.locator('#ai-photo-reference[open]').count(), 0, 'a late example cannot reopen a cancelled preparation');
    assert.equal(await t.page.locator('#ai-photo-preview').isVisible(), false);
    assert.equal((await ai(t.page)).submits, 0);
  } finally { await t.context.close(); }
  // Replace with the user's own photo while the example is still downloading.
  t = await open(browser, { delayExample: true });
  try {
    await t.page.locator('#ai-sample-check > summary').click();
    await t.page.locator('#ai-sample-manual').click();
    await t.seenExample;
    await t.page.locator('#ai-photo').setInputFiles(path.join(root, 'assets/photos/coat.jpg'));
    await t.page.waitForFunction(() => /coat\.jpg/.test(document.querySelector('#ai-file-info')?.textContent || ''));
    t.release();
    await t.page.waitForLoadState('networkidle');
    assert.match(await t.page.locator('#ai-file-info').innerText(), /coat\.jpg/, 'the user photo wins over the late example');
    assert.equal(await t.page.locator('#ai-photo-reference[open]').count(), 0);
    assert.equal((await ai(t.page)).submits, 0);
  } finally { await t.context.close(); }
  console.log('Pending example: cancel and photo replacement keep late example results out.');
}

async function aiButtonStillWorks(browser) {
  const t = await open(browser, { noWebgl: false });
  try {
    await t.page.locator('#ai-sample-check > summary').click();
    await t.page.locator('#ai-sample-analyze').click();
    await t.page.locator('#ai-photo-reference[data-mode=ai-review][open]').waitFor();
    await visibleStep(t.page, '#ai-reference-crop', '#ai-reference-apply');
    await t.page.locator('#ai-reference-face-confirm').check();
    await t.page.locator('#ai-reference-crop').press('PageUp');
    assert.equal(await t.page.locator('#ai-reference-face-confirm').isChecked(), false, 'a changed crop requires a fresh confirmation');
    assert.equal(await t.page.locator('#ai-reference-apply').isDisabled(), true);
    await confirmAnalysisCrop(t.page);
    await t.page.waitForFunction(() => window.__ai.analysisReady === 1);
    await visibleStep(t.page, '#ai-canvas', '#ai-metrics');
    const state = await ai(t.page);
    assert.ok(state.ctor >= 1 && state.send >= 1 && state.submits >= 1, 'the existing AI button still runs the analysis path');
    assert.deepEqual(t.errors, []);
    console.log('Existing AI example button: analysis path preserved (mocked Pose, not real inference).');
  } finally { await t.context.close(); }
}

async function english(browser) {
  const t = await open(browser, { lang: 'en' });
  try {
    await t.page.locator('#ai-sample-check > summary').click();
    assert.equal(await t.page.locator('#ai-sample-manual').innerText(), 'Start 2D with the public example photo');
    assert.match(await t.page.locator('#ai-sample-check').innerText(), /replaced by the example/);
    console.log('English copy present.');
  } finally { await t.context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.A1_CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    await manualFlow(browser);
    await pendingCancelAndReplace(browser);
    await aiButtonStillWorks(browser);
    await english(browser);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
